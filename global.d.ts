/**
 * Global typings for the CookieBeam browser runtime.
 *
 * Opt in from any TypeScript file (or a `.d.ts` in your project):
 *
 *   /// <reference types="@cookiebeam/react/global" />
 *
 * Then `window.CookieBeam`, `window.CookieBeamGTM` and the runtime's DOM
 * events are typed:
 *
 *   window.addEventListener('cookiebeam:consentUpdate', (e) => e.detail.categories);
 *
 * The globals are optional: they exist only once the loader's runtime has
 * loaded. Shipped as a source file (not compiled) so it stays a pure type
 * declaration with no runtime counterpart.
 */
import type {
  CookieBeamApi,
  CookieBeamDocumentEventMap,
  CookieBeamGtmApi,
  CookieBeamWindowEventMap,
} from './dist/esm/types.js';

declare global {
  interface Window {
    /** CookieBeam runtime API; present once the banner runtime has loaded. */
    CookieBeam?: CookieBeamApi;
    /** Helper object for tag-manager templates; present once the runtime has started. */
    CookieBeamGTM?: CookieBeamGtmApi;
  }

  // Interface merging adds the runtime's events to addEventListener's overloads.
  interface WindowEventMap extends CookieBeamWindowEventMap {}
  interface DocumentEventMap extends CookieBeamDocumentEventMap {}
}

export {};
