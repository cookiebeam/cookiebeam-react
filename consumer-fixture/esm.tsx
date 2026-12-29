/// <reference types="@cookiebeam/react/global" />
// Type-level consumer of the PACKED package, installed into a throwaway
// node_modules by scripts/check-consumer-types.mjs (resolved through the
// "exports" map). Never published.
import {
  CONSENT_UPDATE_EVENT,
  ConsentGate,
  CookieBeamScript,
  getCookieBeamLoaderUrl,
  useConsent,
  useConsentHistory,
  type ConsentUpdateEventDetail,
  type CookieBeamApi,
} from '@cookiebeam/react';

const BANNER_ID = '3f2b8c1e-7a4d-4e1b-9c2a-5d6e7f8a9b0c';

export function RootLayout({ nonce, children }: { nonce?: string; children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <CookieBeamScript bannerId={BANNER_ID} nonce={nonce} />
      </head>
      <body>{children}</body>
    </html>
  );
}

export const staging = <CookieBeamScript bannerId={BANNER_ID} environment="staging" />;
export const copied = <CookieBeamScript src={`https://cdn.cookiebeam.com/banner/${BANNER_ID}/default/loader.js`} />;
// @ts-expect-error bannerId and src are mutually exclusive
export const both = <CookieBeamScript bannerId={BANNER_ID} src="https://cdn.cookiebeam.com/x/loader.js" />;
// @ts-expect-error one of bannerId or src is required
export const neither = <CookieBeamScript nonce="n" />;

export function Analytics() {
  const consent = useConsent();
  const history = useConsentHistory();
  const ready: boolean = consent.isReady && history.length >= 0;
  return (
    <ConsentGate category="analytics" fallback={<p>Enable analytics</p>}>
      <p>{ready && consent.isCategoryAccepted('analytics') ? 'on' : 'off'}</p>
    </ConsentGate>
  );
}

export const url: string | null = getCookieBeamLoaderUrl({ bannerId: BANNER_ID });

// The global opt-in types window.CookieBeam and the runtime's events.
export const api: CookieBeamApi | undefined = window.CookieBeam;
export const accepted: boolean | undefined = window.CookieBeam?.acceptedCategory('analytics');
export const gtmVersion: string | undefined = window.CookieBeamGTM?.version;

window.addEventListener('cookiebeam:consentUpdate', (event) => {
  const detail: ConsentUpdateEventDetail = event.detail;
  const categories: readonly string[] = detail.categories;
  void categories;
});
window.addEventListener('cookiebeam:consentRestored', (event) => {
  const signal: 'granted' | 'denied' | undefined = event.detail.consentMode.analytics_storage;
  void signal;
});
window.addEventListener('cookiebeam:ready', () => undefined);
document.addEventListener('cookiebeam:consentWithdrawn', () => undefined);
export const eventName: 'cookiebeam:consentUpdate' = CONSENT_UPDATE_EVENT;
