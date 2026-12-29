/**
 * CookieBeam Consent DevKit — React SDK.
 *
 * Client-side bindings over the CookieBeam banner runtime's public browser
 * API (window.CookieBeam / legacy window.CookieConsent), plus the loader tag.
 * Zero runtime dependencies beyond React; safe under SSR (reports no consent
 * until the banner runtime has initialized).
 *
 * No 'use client' here on purpose: the hook modules carry their own
 * directive, and CookieBeamScript stays usable as a Server Component.
 */

export {
  useConsent,
  getCookieBeamApi,
  getConsentSnapshot,
  getServerConsentSnapshot,
  subscribeToConsent,
  type ConsentSnapshot,
  type CookieBeamWindowApi,
  type UseConsentResult,
} from './useConsent.js';

export { ConsentGate, type ConsentGateProps } from './ConsentGate.js';

export { useConsentHistory, type ConsentHistoryEntry } from './useConsentHistory.js';

export {
  CookieBeamScript,
  getCookieBeamLoaderUrl,
  COOKIEBEAM_CDN_ORIGIN,
  type CookieBeamScriptProps,
  type CookieBeamLoaderUrlOptions,
} from './CookieBeamScript.js';

export {
  READY_EVENT,
  CONSENT_UPDATE_EVENT,
  CONSENT_RESTORED_EVENT,
  CATEGORIES_CHANGED_EVENT,
  CONSENT_WITHDRAWN_EVENT,
  type ConsentAcceptType,
  type ConsentCategoryInput,
  type ConsentModeKey,
  type ConsentModeSignal,
  type ConsentUpdateEventDetail,
  type CookieBeamApi,
  type CookieBeamConsentDetails,
  type CookieBeamConsentRecord,
  type CookieBeamDocumentEventMap,
  type CookieBeamGtmApi,
  type CookieBeamTcfState,
  type CookieBeamUserPreferences,
  type CookieBeamWindowEventMap,
  type CookiePattern,
} from './types.js';
