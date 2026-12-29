// CommonJS consumer: resolves the "require" condition (dist/cjs).
import sdk = require('@cookiebeam/react');

export const url: string | null = sdk.getCookieBeamLoaderUrl({ bannerId: '3f2b8c1e-7a4d-4e1b-9c2a-5d6e7f8a9b0c' });
export const api: sdk.CookieBeamApi | null = null;
