/**
 * CookieBeam Consent DevKit — CookieBeamScript.
 *
 * Renders the banner loader as a plain, synchronous `<script>` tag, the same
 * tag the dashboard's "Direct installation" tab gives you:
 *
 *   <script id="CookieBeam" src="https://cdn.cookiebeam.com/banner/<id>/default/loader.js" data-cfasync="false" …>
 *
 * Why it must be early and synchronous: the loader holds back trackers that
 * load AFTER it (pre-consent blocking, Google Consent Mode defaults, the TCF
 * stub). A loader that runs late, or async/deferred, cannot undo requests that
 * have already gone out. So render this once, first in `<head>`, in the root
 * layout (App Router) or `pages/_document.tsx` (Pages Router), above Google Tag
 * Manager, gtag.js and any other tag. Next.js `<Script strategy="beforeInteractive">`
 * is not a substitute: it is not parser-blocking.
 *
 * Server rendering is what puts the tag in the HTML. React never executes a
 * `<script>` it creates on the client, so this component does nothing in a
 * client-only app (Vite, Create React App): there, paste the tag into
 * index.html instead. The same rule is why a client re-render or navigation
 * cannot load the loader a second time.
 *
 * No 'use client' directive: it has no state or effects, so it renders as a
 * Server Component and ships no JavaScript of its own.
 */

import { getLoaderSrc, OPTIMIZER_ATTRIBUTES, reportInvalidLoader, type CookieBeamLoaderProps } from './loader.js';

export { COOKIEBEAM_CDN_ORIGIN, getCookieBeamLoaderUrl, type CookieBeamLoaderUrlOptions } from './loader.js';

export type CookieBeamScriptProps = CookieBeamLoaderProps;

/**
 * The CookieBeam loader tag. Render it once, first in `<head>`.
 *
 * Renders nothing (and logs one console error) when the banner ID,
 * environment slug or `src` is not valid, rather than breaking the page.
 */
export function CookieBeamScript(props: CookieBeamScriptProps) {
  const src = getLoaderSrc(props);
  if (!src) {
    reportInvalidLoader('<CookieBeamScript>');
    return null;
  }

  // Synchronous on purpose: no async or defer (see the module comment).
  // Browsers hide the nonce attribute after parsing, so the hydrated DOM
  // never matches the server's nonce; suppressHydrationWarning covers that.
  return <script id="CookieBeam" src={src} {...OPTIMIZER_ATTRIBUTES} nonce={props.nonce || undefined} suppressHydrationWarning />;
}
