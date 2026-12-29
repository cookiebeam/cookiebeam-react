/**
 * CookieBeam Consent DevKit — the consent store every framework binding shares.
 *
 * Reads the CookieBeam banner runtime's public browser API from the window
 * global (`window.CookieBeam`, or `window.CookieConsent` on pages still running
 * the legacy runtime). It never bundles the runtime, so an app can't ship a
 * second copy of the CMP or desync from the one the banner script installed.
 *
 * No framework import here: React's hooks and the Vue, Svelte and Astro
 * packages are thin layers over this file.
 */

import {
  CATEGORIES_CHANGED_EVENT,
  CONSENT_RESTORED_EVENT,
  CONSENT_UPDATE_EVENT,
  READY_EVENT,
  type ConsentAcceptType,
  type ConsentCategoryInput,
  type ConsentUpdateEventDetail,
} from './types.js';

export {
  CATEGORIES_CHANGED_EVENT,
  CONSENT_UPDATE_EVENT,
  type ConsentAcceptType,
  type ConsentCategoryInput,
  type ConsentUpdateEventDetail,
};

/**
 * Structural subset of the runtime's public API that the DevKit calls.
 * Kept minimal so that older runtimes satisfy it too.
 * The full new-core surface is typed as `CookieBeamApi`.
 */
export interface CookieBeamWindowApi {
  acceptedCategory(category: string): boolean;
  validConsent(): boolean;
  getUserPreferences(): {
    acceptType: ConsentAcceptType;
    acceptedCategories: readonly string[];
    rejectedCategories: readonly string[];
  };
  acceptCategory(categories?: ConsentCategoryInput, excludedCategories?: string[]): void;
  showPreferences(): Promise<void> | void;
  getCookie?(field?: string, cookieName?: string): unknown;
  /** The core's runtime object. `purposeAllowed` applies privacy signals and US opt-outs to a stored choice. */
  getRuntime?(): {
    purposeAllowed?(resource: { category: string }): boolean;
    getConsentState?(): { isDefaultState?: boolean };
  } | null;
}

export interface ConsentSnapshot {
  /** True once the banner runtime has initialized and answers consent queries. */
  readonly isReady: boolean;
  /** True when the visitor holds a valid (non-expired, current-revision) consent. */
  readonly hasConsent: boolean;
  /** `null` without a valid consent. */
  readonly acceptType: ConsentAcceptType | null;
  /** The categories that may run now. Empty without a valid consent, after a withdrawal too. */
  readonly acceptedCategories: readonly string[];
}

const EMPTY_CATEGORIES: readonly string[] = Object.freeze([]);

const SERVER_SNAPSHOT: ConsentSnapshot = Object.freeze({
  isReady: false,
  hasConsent: false,
  acceptType: null,
  acceptedCategories: EMPTY_CATEGORIES,
});

const ACCEPT_TYPES: readonly ConsentAcceptType[] = ['all', 'custom', 'necessary'];

/**
 * The runtime's accept type, or `null` when there is none. The core reports
 * `''` until the visitor has chosen; the SDK's contract is `null` for that.
 */
export function toAcceptType(value: unknown): ConsentAcceptType | null {
  return ACCEPT_TYPES.includes(value as ConsentAcceptType) ? (value as ConsentAcceptType) : null;
}

/** How often to look for the runtime global while it hasn't loaded yet. */
const RUNTIME_POLL_INTERVAL_MS = 250;

/**
 * Resolves the runtime's public API from the window global, preferring the
 * new core (`CookieBeam`) over the legacy fork (`CookieConsent`).
 */
export function getCookieBeamApi(): CookieBeamWindowApi | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    CookieBeam?: Partial<CookieBeamWindowApi>;
    CookieConsent?: Partial<CookieBeamWindowApi>;
  };
  for (const candidate of [w.CookieBeam, w.CookieConsent]) {
    if (
      candidate &&
      typeof candidate.acceptedCategory === 'function' &&
      typeof candidate.getUserPreferences === 'function' &&
      typeof candidate.validConsent === 'function'
    ) {
      return candidate as CookieBeamWindowApi;
    }
  }
  return null;
}

// Snapshot cache: useSyncExternalStore requires getSnapshot to be
// referentially stable between store changes, or React loops re-rendering.
let cachedSnapshot: ConsentSnapshot = SERVER_SNAPSHOT;
let cachedKey = '';

/** Subscribers to call once the runtime answers, and the one timer that looks for it. */
const subscribers = new Set<() => void>();
let pollTimer: ReturnType<typeof setInterval> | undefined;

/**
 * Looks for the runtime while somebody is subscribed. Started from every "not ready" answer, not only at
 * subscribe time: the light path swaps its stand-in for the core on demand, and the core sends no second
 * ready event, so a component that rendered in between would stay closed for good.
 */
function watchForRuntime(): void {
  if (pollTimer !== undefined || subscribers.size === 0) return;
  pollTimer = setInterval(() => {
    if (!getConsentSnapshot().isReady) return;
    stopWatching();
    for (const notify of [...subscribers]) notify();
  }, RUNTIME_POLL_INTERVAL_MS);
}

function stopWatching(): void {
  clearInterval(pollTimer);
  pollTimer = undefined;
}

function notReady(): ConsentSnapshot {
  cachedKey = '';
  cachedSnapshot = SERVER_SNAPSHOT;
  watchForRuntime();
  return cachedSnapshot;
}

/**
 * Current consent as a cached, frozen snapshot (identity-stable until change).
 *
 * `isReady` is true only once the runtime answers. The global exists as soon
 * as the runtime script has loaded, but its methods throw until the loader's
 * `run()` has finished; that window reports not ready, so a hydrating page
 * does not settle on "ready, no consent" before `cookiebeam:ready`.
 */
export function getConsentSnapshot(): ConsentSnapshot {
  const api = getCookieBeamApi();
  if (!api) return notReady();

  let hasConsent = false;
  let acceptType: ConsentAcceptType | null = null;
  let categories: readonly string[] = EMPTY_CATEGORIES;
  try {
    hasConsent = api.validConsent() === true;
    const prefs = api.getUserPreferences();
    // Without a valid consent the core lists its defaults, which in an opt-out region name every
    // category. After a withdrawal that would read as "all accepted".
    if (hasConsent) {
      acceptType = toAcceptType(prefs.acceptType);
      const stored: readonly string[] = Array.isArray(prefs.acceptedCategories) ? prefs.acceptedCategories : EMPTY_CATEGORIES;
      // The stored choice can hold a category a privacy signal or a US opt-out withholds today. The
      // core gates its own scripts with purposeAllowed, so the gate asks the same question.
      const runtime = api.getRuntime?.();
      categories = typeof runtime?.purposeAllowed === 'function'
        ? stored.filter((category) => runtime.purposeAllowed!({ category }))
        : stored;
    }
  } catch {
    // Runtime loaded but run() has not finished: not ready, no consent.
    return notReady();
  }

  const key = [
    'ready',
    hasConsent ? '1' : '0',
    acceptType ?? '',
    [...categories].sort().join(','),
  ].join('|');

  if (key !== cachedKey) {
    cachedKey = key;
    cachedSnapshot = Object.freeze({
      isReady: true,
      hasConsent,
      acceptType,
      acceptedCategories: Object.freeze([...categories]),
    });
  }
  return cachedSnapshot;
}

export function getServerConsentSnapshot(): ConsentSnapshot {
  return SERVER_SNAPSHOT;
}

/**
 * Window events that can change what getConsentSnapshot() returns:
 * - `cookiebeam:ready`             — run() finished (new core)
 * - `cookiebeam:consentRestored`   — stored choice re-applied at load (new core)
 * - `cookiebeam:consentUpdate`     — choice changed, with detail (new core)
 * - `cookiebeam_categories_changed` — choice changed (both generations)
 */
const SUBSCRIBED_EVENTS = [
  READY_EVENT,
  CONSENT_RESTORED_EVENT,
  CONSENT_UPDATE_EVENT,
  CATEGORIES_CHANGED_EVENT,
] as const;

/**
 * Subscribes to consent changes. The callback is registered directly as the
 * DOM listener, so it receives the triggering Event when there is one
 * (useConsentHistory relies on this to read the rich detail payload);
 * useSyncExternalStore simply ignores the argument.
 *
 * While the runtime is absent or not yet initialized, polls until it answers,
 * then invokes the callback (with no event) so subscribers re-read the
 * snapshot. The legacy runtime fires no ready event, so the poll is what
 * catches it.
 */
export function subscribeToConsent(onChange: (event?: Event) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;

  for (const name of SUBSCRIBED_EVENTS) window.addEventListener(name, onChange);

  const notify = () => onChange();
  subscribers.add(notify);
  getConsentSnapshot(); // not ready: starts looking for the runtime

  return () => {
    for (const name of SUBSCRIBED_EVENTS) window.removeEventListener(name, onChange);
    subscribers.delete(notify);
    if (subscribers.size === 0) stopWatching();
  };
}

/** What a visitor asked for before the runtime could answer, the last request of each kind. */
const waitingActions = new Map<'accept' | 'show', (api: CookieBeamWindowApi) => void>();
let stopWaiting: (() => void) | undefined;
/** When the waiting accept was asked for. */
let acceptAskedAt = 0;

/** Whether the visitor made a choice of their own since then, whichever event did or didn't say so. */
function choseSinceAsked(api: CookieBeamWindowApi): boolean {
  try {
    if (!api.validConsent()) return false;
    if (api.getCookie?.('isDefaultState') === true) return false;
    // Core moves consentTimestamp with every choice, and lastConsentTimestamp also when the site stores
    // its own data. The legacy runtime keeps the first choice's time in consentTimestamp.
    const at = api.getCookie?.(api.getRuntime ? 'consentTimestamp' : 'lastConsentTimestamp');
    return Date.parse(String(at ?? '')) >= acceptAskedAt;
  } catch {
    return false;
  }
}

/** Runs the action now, or as soon as the runtime has started: until then its methods throw. */
function whenReady(kind: 'accept' | 'show', action: (api: CookieBeamWindowApi) => void): void {
  if (typeof window === 'undefined') return;
  const api = getCookieBeamApi();
  if (api && getConsentSnapshot().isReady) {
    action(api);
    return;
  }
  waitingActions.set(kind, action);
  if (kind === 'accept') acceptAskedAt = Date.now();
  stopWaiting ??= subscribeToConsent((event) => {
    const ready = getConsentSnapshot().isReady ? getCookieBeamApi() : null;
    if (!ready) return;
    // A choice made in the banner is newer than what was asked for before. The core also announces the
    // defaults it writes at load; those are no choice, and don't replace one.
    const changed = event?.type === CATEGORIES_CHANGED_EVENT || event?.type === CONSENT_UPDATE_EVENT;
    if ((changed && ready.getRuntime?.()?.getConsentState?.().isDefaultState !== true) || choseSinceAsked(ready)) {
      waitingActions.delete('accept');
    }
    stopWaiting?.();
    stopWaiting = undefined;
    const actions = [...waitingActions.values()];
    waitingActions.clear();
    for (const run of actions) {
      try {
        run(ready);
      } catch (error) {
        // One failing must not lose the other.
        // eslint-disable-next-line no-console -- published package: the app logger is not available to customers.
        console.error('[CookieBeam]', error);
      }
    }
  });
}

/**
 * Save the visitor's choice: 'all', 'necessary', or every category they accept. A list is the whole
 * choice, as in a preferences form: a category that isn't in it is refused, one accepted earlier too.
 * Called before the runtime has started, it is applied when it has.
 */
export function acceptCategories(categories: ConsentCategoryInput): void {
  whenReady('accept', (api) => api.acceptCategory(categories));
}

/** Open the banner's preference management UI, once the runtime has started. */
export function showPreferences(): void {
  whenReady('show', (api) => void api.showPreferences());
}

/** Whether a snapshot allows a category: only with a valid consent that includes it. */
export function isCategoryAcceptedIn(snapshot: ConsentSnapshot, category: string): boolean {
  return snapshot.hasConsent && snapshot.acceptedCategories.includes(category);
}
