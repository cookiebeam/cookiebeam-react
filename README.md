# @cookiebeam/react

React components and hooks for [CookieBeam](https://cookiebeam.com), a consent management platform. `<CookieBeamScript>` puts the banner's loader tag in the server-rendered HTML so the banner runs in the browser as early as possible, and hooks like `useConsent` and `ConsentGate` let your app read and react to the visitor's choice without hydration mismatches. The banner's design, text and regional rules are configured in the CookieBeam dashboard, not in code.

![CookieBeam consent banner in the bottom-left corner of a coffee shop website, showing three buttons: Accept all cookies, Reject non-essential cookies, and Cookie settings.](https://cookiebeam.com/images/npm/react-banner.png)

## What you get

- `<CookieBeamScript>` renders the banner's loader tag on the server as a Server Component with no JavaScript of its own; supports an optional CSP nonce
- `useConsent`, `ConsentGate` and `useConsentHistory` read the visitor's consent and update when it changes
- TypeScript types for `window.CookieBeam` and its DOM events
- No hydration mismatch; ESM and CommonJS builds with no dependencies beyond the React peer dependency
- Banner design, text, regions and languages are configured in the dashboard; publish changes without a code change or redeploy
- Scripts, embeds and requests can be held back until the visitor accepts their category (switch from Observe to Adaptive or Lockdown under Site settings > Blocking)
- Google Consent Mode v2 signals sent automatically, on every plan including Free
- Stored consent records on every plan, with a monthly allowance on Free

The package doesn't bundle the consent runtime. It talks to the one the loader installs on the page, so your app never ships a second copy of the banner or disagrees with it.

## Before you start

You need a CookieBeam account. The Free plan covers one site and doesn't require a card. [Sign up](https://cookiebeam.com/sign-up) or see [pricing](https://cookiebeam.com/pricing).

Your public banner ID is in the dashboard under **Install & publish > Install**.

This package requires React 18 or newer. Production builds were checked with Next.js 14.2 (React 18.3) and Next.js 16.5 (React 19.3).

## Install

```sh
npm install @cookiebeam/react
```

## Add the loader

The loader has to run before every tracker it holds back, so it must be a plain, synchronous `<script>` placed first in `<head>`, above Google Tag Manager, gtag.js and any other tag. Don't make it `async` or `defer`, and don't use Next.js `<Script strategy="beforeInteractive">`: that isn't parser-blocking.

Render `<CookieBeamScript>` **once**, in the root layout. Find your public banner ID under **Install & publish → Install** in the dashboard.

### Next.js App Router

```tsx
// app/layout.tsx
import { headers } from 'next/headers';
import { CookieBeamScript } from '@cookiebeam/react';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Only if your middleware sets a per-request CSP nonce.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html lang="en">
      <head>
        <CookieBeamScript bannerId="YOUR-PUBLIC-BANNER-ID" nonce={nonce} />
      </head>
      <body>{children}</body>
    </html>
  );
}
```

`CookieBeamScript` has no state or effects, so it renders as a Server Component and ships no JavaScript of its own.

### Next.js Pages Router

```tsx
// pages/_document.tsx
import { Html, Head, Main, NextScript } from 'next/document';
import { CookieBeamScript } from '@cookiebeam/react';

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <CookieBeamScript bannerId="YOUR-PUBLIC-BANNER-ID" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
```

### TanStack Start

```tsx
// src/routes/__root.tsx
import type { ReactNode } from 'react';
import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router';
import { CookieBeamScript } from '@cookiebeam/react';

export const Route = createRootRoute({ shellComponent: Shell, component: Outlet });

function Shell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <CookieBeamScript bannerId="YOUR-PUBLIC-BANNER-ID" />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
```

Place `<CookieBeamScript>` first in `<head>`, before `<HeadContent />`, so the loader runs before any tracker that follows it. Checked with TanStack Start 1.170 and React 19.3.

### Tags that load with `async` (React 19)

React 19 moves each `<script async src="...">` that a component renders to the top of `<head>`, above the loader, no matter where you wrote it. A tag that lands above the loader can fire before the banner has started.

Don't render Google Tag Manager or another third-party tag as `<script async src>`. Write it as an inline script (the vendor's own snippet, with `dangerouslySetInnerHTML`) after `<CookieBeamScript>`. An inline script stays where you put it and runs after the loader.

This applies to every React 19 framework (Next.js, TanStack Start, and others), not only to one router.

### Client-only apps (Vite, Create React App)

React never runs a `<script>` it creates in the browser, so `<CookieBeamScript>` does nothing in an app without server rendering. Paste the loader tag into `index.html` instead:

```html
<script id="CookieBeam" src="https://cdn.cookiebeam.com/banner/YOUR-PUBLIC-BANNER-ID/default/loader.js" type="text/javascript" data-cfasync="false" data-no-optimize="1" data-no-defer="1" data-no-minify="1" data-noptimize="1" nowprocket="1" data-pagespeed-no-defer="1"></script>
```

The hooks below work the same either way.

### Props

| Prop | Type | Notes |
|---|---|---|
| `bannerId` | `string` | Public banner ID (a UUID). Renders `https://cdn.cookiebeam.com/banner/<id>/default/loader.js`. |
| `environment` | `string` | Optional environment slug, for example `staging`. Renders `/banner/<id>/env/<slug>/loader.js`. Never use an environment loader on your live site. |
| `src` | `string` | The full loader URL copied from the dashboard, instead of `bannerId`. Must be `https` (plain `http` only for `localhost`). |
| `nonce` | `string` | CSP nonce. The loader adds the runtime with `createElement`, so a nonce-based `script-src` also needs `'strict-dynamic'`, or must allow `https://cdn.cookiebeam.com`. |

An invalid banner ID, slug or URL renders nothing and logs one console error, rather than breaking the page.

`getCookieBeamLoaderUrl({ bannerId, environment })` returns the same URL (or `null`) if you need it elsewhere.

Use one CookieBeam installation per page. If the loader is already in your HTML or in Google Tag Manager, don't add `<CookieBeamScript>` as well.

## Read consent

```tsx
'use client';
import { ConsentGate, useConsent } from '@cookiebeam/react';

export function Analytics() {
  const { isReady, isCategoryAccepted } = useConsent();
  if (!isReady) return null;
  return isCategoryAccepted('analytics') ? <p>Analytics on</p> : <p>Analytics off</p>;
}

export function VideoEmbed() {
  return (
    <ConsentGate category="marketing" fallback={<p>Accept marketing cookies to watch this video.</p>}>
      <iframe src="https://www.youtube-nocookie.com/embed/VIDEO_ID" title="Video" />
    </ConsentGate>
  );
}
```

The hooks fail closed. On the server, during hydration and until the runtime has initialized, `useConsent()` reports `isReady: false` and no accepted categories, and `ConsentGate` renders its fallback. That keeps the server HTML and the first client render identical, so there's no hydration mismatch. The hook then updates on the runtime's `cookiebeam:ready`, `cookiebeam:consentRestored`, `cookiebeam:consentUpdate` and `cookiebeam_categories_changed` events.

`useConsent()` returns:

| Field | Meaning |
|---|---|
| `isReady` | The runtime has initialized and answers consent queries. |
| `hasConsent` | The visitor holds a valid, current consent record. |
| `acceptType` | `'all'`, `'custom'`, `'necessary'` or `null`. |
| `acceptedCategories` | Accepted category names. |
| `isCategoryAccepted(category)` | `true` only with valid consent that includes the category. |
| `acceptCategories(categories)` | Accept categories (`'all'`, `'necessary'`, one name, or an array). Sets the visitor's full choice: any category not in the list is refused, even one previously accepted. |
| `showPreferences()` | Open the preferences modal. |

To accept an additional category without losing the visitor's existing choices, spread `acceptedCategories` into the array:

```tsx
const { isReady, acceptCategories, acceptedCategories } = useConsent();
<button
  type="button"
  disabled={!isReady}
  onClick={() => acceptCategories([...acceptedCategories, 'marketing'])}
>
  Accept marketing cookies
</button>
```

`useConsentHistory()` records the consent changes seen in this page session, for debugging and in-app audit views.

### A "Cookie settings" link

Render a plain button. Either call the hook:

```tsx
const { showPreferences } = useConsent();
<button type="button" onClick={() => showPreferences()}>Cookie settings</button>
```

or use the runtime's data attribute, which needs no JavaScript:

```html
<button type="button" data-cb="show-preferencesModal">Cookie settings</button>
```

Don't put `data-cb` on an element whose click your code cancels with `preventDefault()` (a router `<Link>`, for example): the runtime ignores clicks that were already default-prevented.

## Layout and styling

The React package has no layout, color or style props. Layout and styling are set in the CookieBeam dashboard on your site's Banner design page and reach visitors when you publish. No code change needed.

Layouts: box, cloud and bar, with wide and inline variants and nine positions. 21 theme presets. Colors, fonts, corners, buttons, logo, dark mode and entrance animation are all configurable. Some options, such as custom CSS in the designer, need a paid plan.

You can also set these from code with the [REST API design endpoints](https://cookiebeam.com/docs/api-reference/banner-design). The banner's CSS class names are [documented and stable](https://cookiebeam.com/docs/api-reference/script-attributes).

Full reference: [Appearance docs](https://cookiebeam.com/docs/configure/appearance)

## Google Consent Mode and other privacy signals

The loader sends Google Consent Mode v2 default signals before any Google tags that follow it, then sends an update after the visitor chooses. No extra code needed. Available on every plan, including Free. [Docs](https://cookiebeam.com/docs/integrations/google-consent-mode)

Global Privacy Control is detected and can be honored on every plan. [Docs](https://cookiebeam.com/docs/configure/privacy-signals)

IAB GPP for US privacy signals (`window.__gpp`) and IAB TCF v2.4 are available on Professional plans and above, turned on per banner. [GPP docs](https://cookiebeam.com/docs/integrations/gpp)

## IAB TCF

CookieBeam is a registered IAB Europe CMP (ID 526) and supports TCF v2.4. TCF is for sites whose ad vendors need a TC string.

You turn TCF on per banner in the dashboard (Professional plans and above). No extra props or components are needed: `<CookieBeamScript>` sets up `__tcfapi` automatically. Place it before ad tags like Prebid or Google Publisher Tag, because a tag that loads first won't find `__tcfapi`.

The visitor's TCF choices also set CookieBeam categories, so `useConsent` and `ConsentGate` keep working as usual.

Call `window.CookieBeam.getTcfState()` to read the TC string and purpose/vendor consents. It returns `null` when TCF isn't active. The return type is exported as `CookieBeamTcfState`.

[Setup guide](https://cookiebeam.com/docs/integrations/iab-tcf)

## Type `window.CookieBeam`

Every type is exported (`CookieBeamApi`, `ConsentUpdateEventDetail`, `CookieBeamUserPreferences` and so on). To type the globals and events directly, add one line to any `.d.ts` or source file:

```ts
/// <reference types="@cookiebeam/react/global" />

window.CookieBeam?.acceptedCategory('analytics');
window.addEventListener('cookiebeam:consentUpdate', (event) => {
  console.log(event.detail.categories, event.detail.consentMode);
});
```

`window.CookieBeam` is optional in these types because it exists only once the runtime has loaded. Its consent methods throw until the loader's `run()` has finished, so wait for `cookiebeam:ready` (or use the hooks, which handle this).

## Troubleshooting

**The banner doesn't appear.** Make sure it's published and the hostname is in the banner's authorized domains (the console will say "Domain not authorized"). A visitor who already made a choice won't see it again, so try a private window. A regional rule can also hide it for certain locations.

**Nothing renders and there's a console error.** The banner ID isn't a valid UUID. Copy it from Install & publish > Install in the dashboard. If the ID is in the right format but doesn't belong to a banner, the component renders normally but the request for loader.js fails (check the Network panel).

**Trackers still run before the visitor chooses.** New banners start in Observe mode, which doesn't block anything automatically. Switch to Adaptive or Lockdown under Site settings > Blocking. Also check that no tag sits above the loader and that the loader tag isn't set to async or defer.

**`isReady` stays `false`.** The loader tag is missing or was blocked by a Content Security Policy or browser extension. The hooks will report no consent until the loader runs. [CSP guide](https://cookiebeam.com/docs/install/content-security-policy)

**Banner doesn't load in Vite or another client-only setup.** React won't execute a script tag it creates in the browser. Paste the loader tag directly in `index.html` instead (see the "Client-only apps" section above).

**The loader is installed twice.** If you added it in code and in Google Tag Manager, use one or the other. [More troubleshooting](https://cookiebeam.com/docs/operations/troubleshoot-banner)

## Documentation

- [Install with a script tag](https://cookiebeam.com/docs/install/script-tag)
- [Install in Next.js (App Router)](https://cookiebeam.com/docs/install/frameworks/nextjs-app-router) and [Pages Router](https://cookiebeam.com/docs/install/frameworks/nextjs-pages-router)
- [Content Security Policy](https://cookiebeam.com/docs/install/content-security-policy)
- [Read consent on the server](https://cookiebeam.com/docs/install/server-side)
- [Browser API and events](https://cookiebeam.com/docs/api-reference/browser-api)
- [Next.js cookie consent with App Router](https://cookiebeam.com/guides/nextjs-cookie-consent-app-router)
- [React cookie consent guide](https://cookiebeam.com/guides/react-cookie-consent-guide)
- [Cookie consent for single-page apps](https://cookiebeam.com/guides/cookie-consent-single-page-apps-spa)

## Support

Questions or issues: [cookiebeam.com/contact](https://cookiebeam.com/contact) or support@cookiebeam.com. Security reports: [cookiebeam.com/security](https://cookiebeam.com/security). Other platforms: [Android and iOS SDKs](https://cookiebeam.com/docs/install/mobile), [WordPress plugin](https://wordpress.org/plugins/cookiebeam/).

## License

See [LICENSE](./LICENSE).
