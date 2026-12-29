'use client';

/**
 * CookieBeam Consent DevKit — ConsentGate.
 *
 * Renders children only while the visitor has accepted the given consent
 * category; re-renders automatically when consent changes.
 *
 *   <ConsentGate category="analytics">
 *     <AnalyticsWidget />
 *   </ConsentGate>
 *
 * Until the banner runtime has loaded (and on the server) the gate is
 * closed — consent-dependent content must fail closed, never open.
 */

import type { ReactNode } from 'react';
import { useConsent } from './useConsent.js';

export interface ConsentGateProps {
  /** Consent category that must be accepted (e.g. 'analytics', 'marketing'). */
  category: string;
  /** Content shown only with consent. */
  children: ReactNode;
  /** Optional content shown while consent is absent (e.g. a placeholder with an "enable" prompt). */
  fallback?: ReactNode;
}

export function ConsentGate({ category, children, fallback = null }: ConsentGateProps) {
  const { isReady, isCategoryAccepted } = useConsent();

  if (!isReady || !isCategoryAccepted(category)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
}
