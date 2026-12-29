# Changelog

All notable changes to `@cookiebeam/react` are listed here. The package follows [Semantic Versioning](https://semver.org/).

## 0.1.2

- No API or behavior changes
- Added setup, privacy signals, troubleshooting and support sections to the README
- Added IAB TCF v2.4 section to the README
- Added layout and styling section to README
- Added TanStack Start setup guide and a note about React 19 reordering `async` script tags above the loader to README
- Added banner screenshot to the README
- Bug-report link now points to the contact page
- Updated npm keywords and package metadata

## 0.1.1 (2026-12-29)

- Fix `acceptCategories` docs to clarify it sets the full choice, not an additive selection.

## 0.1.0 (2026-12-28)

First public release.

- `<CookieBeamScript>` renders the banner loader tag (`bannerId`, optional `environment`, or a copied `src`; optional CSP `nonce`). Server-rendered, synchronous, no `async`/`defer`.
- `getCookieBeamLoaderUrl()` returns the loader URL for a banner and environment.
- `useConsent()`, `ConsentGate` and `useConsentHistory()` read consent from the page's runtime. They fail closed on the server and until the runtime is ready, and update on `cookiebeam:ready`, `cookiebeam:consentRestored`, `cookiebeam:consentUpdate` and `cookiebeam_categories_changed`.
- Types for `window.CookieBeam`, `window.CookieBeamGTM` and the runtime's events, exported from the package and as a global opt-in (`/// <reference types="@cookiebeam/react/global" />`).
- ESM and CommonJS builds with type declarations.
