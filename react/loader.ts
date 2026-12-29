/**
 * CookieBeam Consent DevKit — the loader URL and tag attributes every
 * framework binding shares. No framework import here.
 */

/** Public banner IDs are UUIDs (`cookie_banners.public_banner_id`). */
const PUBLIC_BANNER_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Environment slugs, as the dashboard validates them. */
const ENVIRONMENT_SLUG_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;
const ENVIRONMENT_SLUG_MAX = 50;

export const COOKIEBEAM_CDN_ORIGIN = 'https://cdn.cookiebeam.com';

export interface CookieBeamLoaderUrlOptions {
  /** Public banner ID (a UUID), shown under Install & publish → Install. */
  bannerId: string;
  /**
   * Environment slug, for example `'staging'`. Omit it on your live site: the
   * default loader serves what is published to production. Never put an
   * environment loader on the live site.
   */
  environment?: string;
}

/**
 * The loader URL for a banner (and optional environment), or `null` when the
 * banner ID or environment slug is not in the format CookieBeam issues.
 */
export function getCookieBeamLoaderUrl({ bannerId, environment }: CookieBeamLoaderUrlOptions): string | null {
  const id = typeof bannerId === 'string' ? bannerId.trim() : '';
  if (!PUBLIC_BANNER_ID_RE.test(id)) return null;
  if (environment === undefined) {
    return `${COOKIEBEAM_CDN_ORIGIN}/banner/${id.toLowerCase()}/default/loader.js`;
  }
  if (
    typeof environment !== 'string' ||
    environment.length > ENVIRONMENT_SLUG_MAX ||
    !ENVIRONMENT_SLUG_RE.test(environment)
  ) {
    return null;
  }
  return `${COOKIEBEAM_CDN_ORIGIN}/banner/${id.toLowerCase()}/env/${environment}/loader.js`;
}

function isAllowedSrc(src: string): boolean {
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return false;
  }
  if (url.protocol === 'https:') return true;
  // Plain http only for a local development server.
  return url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
}

/**
 * Keeps Cloudflare Rocket Loader and page optimisers from deferring or bundling the loader. The same list as
 * the install snippet in the CookieBeam dashboard (a test compares them).
 */
export const OPTIMIZER_ATTRIBUTES = {
  'data-cfasync': 'false',
  'data-no-optimize': '1',
  'data-no-defer': '1',
  'data-no-minify': '1',
  'data-noptimize': '1',
  nowprocket: '1',
  'data-pagespeed-no-defer': '1',
};

interface CookieBeamLoaderCommonProps {
  /**
   * CSP nonce for the tag. Pass the per-request nonce your `script-src` policy
   * uses. The loader adds the banner runtime with createElement, so a
   * nonce-based policy also needs `'strict-dynamic'` (or must allow
   * https://cdn.cookiebeam.com).
   */
  nonce?: string;
}

export type CookieBeamLoaderProps = CookieBeamLoaderCommonProps &
  (
    | (CookieBeamLoaderUrlOptions & { src?: never })
    | {
        /** The full loader URL as copied from the dashboard, instead of `bannerId`. */
        src: string;
        bannerId?: never;
        environment?: never;
      }
  );

/** The `src` for the loader tag, or `null` when the props name no valid banner. */
export function getLoaderSrc(props: CookieBeamLoaderProps): string | null {
  if (typeof props.src === 'string') return isAllowedSrc(props.src) ? props.src : null;
  return getCookieBeamLoaderUrl({ bannerId: props.bannerId as string, environment: props.environment });
}

let reportedInvalidProps = false;

/** Logs once that `name` left the loader out, and what it needs. */
export function reportInvalidLoader(name: string): void {
  if (reportedInvalidProps) return;
  reportedInvalidProps = true;
  // eslint-disable-next-line no-console -- published package: the app logger is not available to customers.
  console.error(`[CookieBeam] ${name} rendered nothing: ${LOADER_HELP}`);
}

/** What a valid loader configuration looks like, for error messages. */
export const LOADER_HELP =
  'pass the public banner ID (a UUID from Install & publish → Install), ' +
  'an optional environment slug, or a full https loader URL as `src`.';
