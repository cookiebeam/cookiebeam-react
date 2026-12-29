'use client';

/**
 * CookieBeam Consent DevKit — useConsent.
 *
 * React hook over the shared consent store (consentStore.ts). It subscribes
 * via `useSyncExternalStore`; the store polls until the runtime answers (React
 * often hydrates before the loader's runtime has finished initializing).
 */

import { useCallback, useSyncExternalStore } from 'react';

import {
  acceptCategories,
  getConsentSnapshot,
  getServerConsentSnapshot,
  isCategoryAcceptedIn,
  showPreferences,
  subscribeToConsent,
  type ConsentCategoryInput,
  type ConsentSnapshot,
} from './consentStore.js';

export {
  getConsentSnapshot,
  getCookieBeamApi,
  getServerConsentSnapshot,
  subscribeToConsent,
  type ConsentCategoryInput,
  type ConsentSnapshot,
  type CookieBeamWindowApi,
} from './consentStore.js';

export interface UseConsentResult extends ConsentSnapshot {
  /** True when the given category is currently accepted. */
  isCategoryAccepted(category: string): boolean;
  /**
   * Save the visitor's choice: 'all', 'necessary', or every category they accept. A list is the whole
   * choice, as in a preferences form: a category that isn't in it is refused, one accepted earlier too.
   * Called before the runtime has started, it is applied when it has.
   */
  acceptCategories(categories: ConsentCategoryInput): void;
  /** Open the banner's preference management UI, once the runtime has started. */
  showPreferences(): void;
}

/**
 * React hook exposing the visitor's live consent state.
 *
 * SSR-safe: on the server (and before the banner script loads) it reports
 * `isReady: false` with no accepted categories.
 */
export function useConsent(): UseConsentResult {
  const snapshot = useSyncExternalStore(
    subscribeToConsent,
    getConsentSnapshot,
    getServerConsentSnapshot,
  );

  const isCategoryAccepted = useCallback(
    (category: string) => isCategoryAcceptedIn(snapshot, category),
    [snapshot],
  );

  return {
    ...snapshot,
    isCategoryAccepted,
    acceptCategories,
    showPreferences,
  };
}
