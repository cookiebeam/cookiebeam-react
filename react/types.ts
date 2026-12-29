/**
 * Types for the CookieBeam browser runtime's public API (`window.CookieBeam`)
 * and the DOM events it dispatches.
 *
 * This module has no runtime code and no React import, so it can be used on
 * its own: `import type { CookieBeamApi } from '@cookiebeam/react'` (or the
 * package for your framework), or
 * `/// <reference types="@cookiebeam/react/global" />` to type `window`
 * directly.
 *
 * The shapes mirror the runtime source (`CookieBeamPublicAPI`,
 * `UserPreferences`, `ConsentUpdateDetail` and `CookieBeamGTMBridge`) and
 * the public reference at
 * https://cookiebeam.com/docs/api-reference/browser-api. Only the documented
 * surface is typed; the UMD global also carries internal exports that are not
 * part of the contract and may change without notice.
 */

/** How the visitor's current choice was made. */
export type ConsentAcceptType = 'all' | 'custom' | 'necessary';

/** One category, several, or the `'all'` / `'necessary'` shortcuts. */
export type ConsentCategoryInput = string | readonly string[] | 'all' | 'necessary';

/** A cookie name, or a pattern matching cookie names. */
export type CookiePattern = string | RegExp;

/** Google Consent Mode v2 signal names the runtime reports. */
export type ConsentModeKey =
  | 'ad_storage'
  | 'ad_user_data'
  | 'ad_personalization'
  | 'analytics_storage'
  | 'functionality_storage'
  | 'personalization_storage'
  | 'security_storage';

export type ConsentModeSignal = 'granted' | 'denied';

/** Return value of `CookieBeam.getUserPreferences()`. */
export interface CookieBeamUserPreferences {
  readonly acceptType: ConsentAcceptType;
  readonly acceptedCategories: readonly string[];
  readonly rejectedCategories: readonly string[];
  /** Accepted services, keyed by category. */
  readonly acceptedServices: Readonly<Record<string, readonly string[]>>;
  /** Rejected services, keyed by category. */
  readonly rejectedServices: Readonly<Record<string, readonly string[]>>;
}

/**
 * `event.detail` of `cookiebeam:consentUpdate` and `cookiebeam:consentRestored`.
 */
export interface ConsentUpdateEventDetail {
  /** Accepted categories. */
  readonly categories: readonly string[];
  /** Google Consent Mode signals, `granted` or `denied` per key. */
  readonly consentMode: Readonly<Partial<Record<ConsentModeKey, ConsentModeSignal>>>;
  /** ISO 8601 timestamp of the choice. */
  readonly timestamp: string;
  readonly acceptType: ConsentAcceptType;
  /**
   * Only on a `cookiebeam:consentRestored` that restates an automatic default
   * narrowed by a privacy signal or a stored US opt-out. It is not a visitor
   * choice: listeners that count choices should skip it.
   */
  readonly isDefaultState?: true;
  /** Set with `isDefaultState` when Global Privacy Control or Do Not Track narrowed the default. */
  readonly privacySignalHonored?: true;
  /** Set with `isDefaultState` when a stored US opt-out narrowed the default. */
  readonly usOptOutHonored?: true;
}

/** Return value of `CookieBeam.getConsent()`. */
export interface CookieBeamConsentRecord {
  readonly categories: string[];
  readonly timestamp: string | null;
  readonly isValid: boolean;
}

/** Return value of `CookieBeam.getConsentDetails()`. */
export interface CookieBeamConsentDetails {
  readonly necessary: boolean;
  readonly preferences: boolean;
  readonly analytics: boolean;
  readonly marketing: boolean;
}

/** Return value of `CookieBeam.getTcfState()` on banners with IAB TCF enabled. */
export interface CookieBeamTcfState {
  readonly loaded: boolean;
  readonly cmpId: number;
  readonly cmpVersion: number;
  readonly gvlVersion: number | null;
  readonly tcString: string | null;
  readonly additionalConsent: string | null;
  readonly purposeConsents: Readonly<Record<number, boolean>>;
  readonly vendorConsents: Readonly<Record<number, boolean>>;
  readonly specialFeatureOptins: Readonly<Record<number, boolean>>;
}

/**
 * The public API the loader installs as `window.CookieBeam`.
 *
 * The global exists once the runtime script has loaded; the loader then calls
 * `run()` with the published configuration. Until `run()` has finished, the
 * methods that read or change consent throw an error saying the runtime has
 * not been initialized. Wait for the `cookiebeam:ready` event, or use the
 * React hooks, which handle this.
 */
export interface CookieBeamApi {
  // Modal control
  /** Show the consent banner. */
  show(createModal?: boolean): Promise<void>;
  /** Hide the consent banner. */
  hide(): void;
  /** Open the preferences modal. */
  showPreferences(): Promise<void>;
  /** Close the preferences modal. */
  hidePreferences(): void;

  // Read consent state
  /** Whether the visitor has a valid, current consent record. */
  validConsent(): boolean;
  /** Whether a category (for example `analytics`) is accepted. */
  acceptedCategory(category: string): boolean;
  /** Whether a service within a category is accepted. */
  acceptedService(service: string, category: string): boolean;
  /**
   * Whether the named browser cookie exists and has a non-empty value.
   * Not a consent check: use `acceptedCategory` for that.
   */
  validCookie(cookieName: string): boolean;
  /** The full preference snapshot. */
  getUserPreferences(): CookieBeamUserPreferences;
  /** Read the consent cookie, or one field of it (for example `'categories'`). */
  getCookie(field?: string, cookieName?: string): unknown;
  /** Read the active runtime configuration, or one field of it. */
  getConfig(field?: string): unknown;
  /** IAB TCF state, or `null` when TCF is not enabled on the banner. */
  getTcfState(): CookieBeamTcfState | null;

  // Change consent state
  /** Accept categories, optionally excluding some. */
  acceptCategory(categories?: ConsentCategoryInput, excludedCategories?: string[]): void;
  /** Accept one service, several, or `'all'` services within a category. */
  acceptService(service: string | string[] | 'all', category: string): void;
  /** Clear the consent state, optionally deleting the consent cookie too. */
  reset(deleteCookie?: boolean): void;

  // Utilities
  /** Switch the banner language. */
  setLanguage(code: string, forceUpdate?: boolean): Promise<boolean>;
  /** Load an external script once; resolves `true` when it has loaded. */
  loadScript(src: string, attrs?: Readonly<Record<string, string>>): Promise<boolean>;
  /** Store custom data on the consent record. */
  setCookieData(props: { value: unknown; mode?: 'update' | 'overwrite' }): boolean;
  /** Delete cookies by name or pattern, optionally scoped by path and domain. */
  eraseCookies(cookies: CookiePattern | CookiePattern[], path?: string, domain?: string): void;
  /**
   * Initialize the runtime. The loader already calls this; calling it again
   * with a new config destroys and recreates the runtime.
   */
  run(config?: Record<string, unknown>): Promise<void>;
  /** Tear the runtime down and remove its listeners. */
  destroy(): void;

  // Consent helpers, added to window.CookieBeam while run() starts the runtime
  /** `{ categories, timestamp, isValid }` for the current record. */
  getConsent?(): CookieBeamConsentRecord;
  /** Whether a category is accepted. */
  hasConsent?(category: string): boolean;
  /** The four standard categories as booleans. */
  getConsentDetails?(): CookieBeamConsentDetails;
  /** Accept a category, several, `'all'` or `'necessary'`. */
  updateConsent?(categories: ConsentCategoryInput): void;
  /** Whether the banner or the preferences modal is open. */
  isBannerVisible?(): boolean;
  /** Show the consent banner. */
  showBanner?(): void;
}

/** `window.CookieBeamGTM`, the helper object tag-manager templates use. */
export interface CookieBeamGtmApi {
  readonly version: string;
  getConsent(): CookieBeamConsentRecord;
  hasConsent(category: string): boolean;
  getConsentDetails(): CookieBeamConsentDetails;
  updateConsent(categories: ConsentCategoryInput): void;
  isBannerVisible(): boolean;
  showBanner(): void;
  showPreferences(): void;
  getConfig(): { mode: string; autoShow: boolean; revision: number; gtmEnabled: boolean };
}

/** The runtime finished initializing. Dispatched on `window`; no detail. */
export const READY_EVENT = 'cookiebeam:ready';
/** Consent changed. Dispatched on `window` with {@link ConsentUpdateEventDetail}. */
export const CONSENT_UPDATE_EVENT = 'cookiebeam:consentUpdate';
/**
 * A valid stored choice was re-applied on page load (nothing changed).
 * Dispatched on `window` with {@link ConsentUpdateEventDetail}.
 */
export const CONSENT_RESTORED_EVENT = 'cookiebeam:consentRestored';
/** Accepted categories changed (older event name). Dispatched on `window`; no detail. */
export const CATEGORIES_CHANGED_EVENT = 'cookiebeam_categories_changed';
/** `reset(true)` deleted an existing consent record. Dispatched on `document`; no detail. */
export const CONSENT_WITHDRAWN_EVENT = 'cookiebeam:consentWithdrawn';

/** Events the runtime dispatches on `window`, keyed by name. */
export interface CookieBeamWindowEventMap {
  'cookiebeam:ready': Event;
  'cookiebeam:consentUpdate': CustomEvent<ConsentUpdateEventDetail>;
  'cookiebeam:consentRestored': CustomEvent<ConsentUpdateEventDetail>;
  cookiebeam_categories_changed: Event;
}

/** Events the runtime dispatches on `document`, keyed by name. */
export interface CookieBeamDocumentEventMap {
  'cookiebeam:consentWithdrawn': Event;
}
