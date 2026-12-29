/**
 * CookieBeam Consent DevKit — the consent history every framework binding shares.
 *
 * The consent changes observed on this page since the SDK started recording
 * (the first subscriber). History is
 * in-memory and page-scoped by design: the durable, cross-visit audit trail
 * lives server-side in consent_logs — a browser SDK must not hold long-term
 * per-visitor records of its own.
 *
 * Entries come from the runtime's window events. The new core fires
 * `cookiebeam_categories_changed` immediately followed by
 * `cookiebeam:consentUpdate` (rich detail) for the same change, so a
 * bare entry recorded from the first event is upgraded in place when the
 * detail-carrying event arrives.
 */

import {
  CATEGORIES_CHANGED_EVENT,
  CONSENT_UPDATE_EVENT,
  getConsentSnapshot,
  getCookieBeamApi,
  subscribeToConsent,
  toAcceptType,
  type ConsentAcceptType,
  type ConsentUpdateEventDetail,
} from './consentStore.js';

export interface ConsentHistoryEntry {
  /** ISO timestamp — from the runtime's event detail when available, else recorded locally. */
  readonly timestamp: string;
  readonly categories: readonly string[];
  readonly acceptType: ConsentAcceptType | null;
  /**
   * initial            — consent state found when recording started, or when
   *                    the runtime became ready or restored a stored choice
   * consent_update     — rich `cookiebeam:consentUpdate` event (new core)
   * categories_changed — bare `cookiebeam_categories_changed` event (either runtime)
   */
  readonly source: 'initial' | 'consent_update' | 'categories_changed';
}

const MAX_HISTORY_ENTRIES = 100;

const EMPTY_HISTORY: readonly ConsentHistoryEntry[] = Object.freeze([]);

let entries: ConsentHistoryEntry[] = [];
let cachedList: readonly ConsentHistoryEntry[] = EMPTY_HISTORY;
let cacheStale = false;
let recorderStarted = false;
const listeners = new Set<() => void>();

function entryKey(entry: Pick<ConsentHistoryEntry, 'categories' | 'acceptType'>): string {
  return `${entry.acceptType ?? ''}|${[...entry.categories].sort().join(',')}`;
}

function notifyListeners(): void {
  cacheStale = true;
  for (const listener of listeners) listener();
}

function pushEntry(entry: ConsentHistoryEntry): void {
  entries.push(entry);
  if (entries.length > MAX_HISTORY_ENTRIES) {
    entries = entries.slice(entries.length - MAX_HISTORY_ENTRIES);
  }
  notifyListeners();
}

function entryFromCurrentState(
  source: ConsentHistoryEntry['source'],
): ConsentHistoryEntry | null {
  const snapshot = getConsentSnapshot();
  if (!snapshot.isReady) return null;
  return {
    timestamp: new Date().toISOString(),
    categories: snapshot.acceptedCategories,
    acceptType: snapshot.acceptType,
    source,
  };
}

function isUpdateDetail(value: unknown): value is ConsentUpdateEventDetail {
  if (value == null || typeof value !== 'object') return false;
  const detail = value as Partial<ConsentUpdateEventDetail>;
  return Array.isArray(detail.categories) && typeof detail.timestamp === 'string';
}

function recordEvent(event?: Event): void {
  const last = entries[entries.length - 1];

  if (event?.type === CONSENT_UPDATE_EVENT) {
    const detail = (event as CustomEvent).detail;
    if (!isUpdateDetail(detail)) return;
    // A withdrawal's event still names the accept type that was withdrawn.
    const current = getConsentSnapshot();
    const withdrawn = current.isReady && !current.hasConsent;
    const entry: ConsentHistoryEntry = {
      timestamp: detail.timestamp,
      categories: Object.freeze([...detail.categories]),
      acceptType: withdrawn ? null : toAcceptType(detail.acceptType),
      source: 'consent_update',
    };
    // The core fires categories_changed right before this event for the same
    // change — upgrade that bare entry instead of appending a duplicate.
    // On a withdrawal the bare entry is empty, while the detail lists the necessary categories.
    const sameChange = last && last.source === 'categories_changed' &&
      (entryKey(last) === entryKey(entry) || (withdrawn && last.acceptType === null && last.categories.length === 0));
    if (sameChange) {
      entries[entries.length - 1] = entry;
      notifyListeners();
      return;
    }
    if (last && entryKey(last) === entryKey(entry)) return;
    pushEntry(entry);
    return;
  }

  // categories_changed (either runtime, no detail) is a change. Readiness
  // (poll, cookiebeam:ready) and a restored stored choice
  // (cookiebeam:consentRestored) only reveal the state already in place.
  const source: ConsentHistoryEntry['source'] =
    event?.type === CATEGORIES_CHANGED_EVENT ? 'categories_changed' : 'initial';
  const entry = entryFromCurrentState(source);
  if (!entry) return;
  // Same rule as the seed in ensureRecorder: no choice yet, nothing to record.
  if (source === 'initial' && entry.categories.length === 0) return;
  if (last && entryKey(last) === entryKey(entry)) return;
  pushEntry(entry);
}

function ensureRecorder(): void {
  if (recorderStarted || typeof window === 'undefined') return;
  recorderStarted = true;

  // Intentionally never unsubscribed: recording must not lose changes that
  // happen while nobody is subscribed.
  subscribeToConsent(recordEvent);

  // Seed with the state already present when recording starts (if the
  // runtime is up and the visitor holds consent).
  if (getCookieBeamApi()) {
    const initial = entryFromCurrentState('initial');
    if (initial && initial.categories.length > 0) {
      pushEntry(initial);
    }
  }
}

export function subscribeToConsentHistory(onChange: () => void): () => void {
  ensureRecorder();
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export function getConsentHistory(): readonly ConsentHistoryEntry[] {
  if (cacheStale || (cachedList === EMPTY_HISTORY && entries.length > 0)) {
    cachedList = Object.freeze([...entries]);
    cacheStale = false;
  }
  return cachedList;
}

export function getServerConsentHistory(): readonly ConsentHistoryEntry[] {
  return EMPTY_HISTORY;
}
