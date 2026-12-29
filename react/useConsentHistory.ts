'use client';

/** CookieBeam Consent DevKit — useConsentHistory, the React hook over consentHistory.ts. */

import { useSyncExternalStore } from 'react';
import {
  getConsentHistory,
  getServerConsentHistory,
  subscribeToConsentHistory,
  type ConsentHistoryEntry,
} from './consentHistory.js';

export type { ConsentHistoryEntry } from './consentHistory.js';

/**
 * React hook returning the page-scoped consent change history, oldest first.
 * Returns a new frozen array identity only when an entry is added/upgraded.
 */
export function useConsentHistory(): readonly ConsentHistoryEntry[] {
  return useSyncExternalStore(subscribeToConsentHistory, getConsentHistory, getServerConsentHistory);
}
