import { Location } from '@angular/common';
import { Router } from '@angular/router';

/** Keys used by AuthenticationService — must stay in sync. */
const AUTH_STORAGE_KEYS = [
  'mifosXCredentials',
  'mifosXOAuthTokenDetails',
  'mifosXTwoFactorAuthenticationToken',
  'mifosXOriginalCredentials',
  'mifosXImpersonation'
] as const;

const CREDENTIALS_STORAGE_KEY = 'mifosXCredentials';

/**
 * A tab opened with `noopener` starts with empty sessionStorage, so AuthenticationGuard
 * would send it to login. Copy the current session into localStorage long enough for
 * that tab to read it. `reclaimMirroredSessionAuth` moves a non-Remember-me copy back
 * into sessionStorage so the login still ends when the browser closes.
 */
export function mirrorSessionAuthToLocalStorageForNewTab(): void {
  for (const key of AUTH_STORAGE_KEYS) {
    const sessionValue = sessionStorage.getItem(key);
    if (sessionValue != null) {
      localStorage.setItem(key, sessionValue);
    }
  }
}

/**
 * Move a session-only login that was mirrored into localStorage back into this tab's
 * sessionStorage, then delete the localStorage copy.
 */
export function reclaimMirroredSessionAuth(): void {
  const credentialsRaw =
    sessionStorage.getItem(CREDENTIALS_STORAGE_KEY) || localStorage.getItem(CREDENTIALS_STORAGE_KEY);
  if (!credentialsRaw) {
    return;
  }

  let rememberMe = false;
  try {
    rememberMe = !!JSON.parse(credentialsRaw).rememberMe;
  } catch {
    return;
  }
  if (rememberMe) {
    return;
  }

  for (const key of AUTH_STORAGE_KEYS) {
    const sessionValue = sessionStorage.getItem(key);
    const localValue = localStorage.getItem(key);
    if (sessionValue == null && localValue != null) {
      sessionStorage.setItem(key, localValue);
    }
    localStorage.removeItem(key);
  }
}

/**
 * Builds the hash URL for an in-app route (e.g. `#/dte-preview?loanTransactionId=10`).
 */
export function buildAppRouteExternalUrl(
  router: Router,
  location: Location,
  commands: unknown[],
  queryParams?: Record<string, string | number | boolean | null | undefined>
): string {
  const tree = router.createUrlTree(commands, { queryParams });
  return location.prepareExternalUrl(router.serializeUrl(tree));
}

/**
 * Absolute URL for opening or sharing (e.g. `http://localhost:4200/#/dte-preview?...`).
 * Uses `origin/#/path` — same pattern as other in-app `window.open` calls in this project.
 */
export function buildAppRouteAbsoluteUrl(
  router: Router,
  location: Location,
  commands: unknown[],
  queryParams?: Record<string, string | number | boolean | null | undefined>
): string {
  const external = buildAppRouteExternalUrl(router, location, commands, queryParams);
  const hash = external.startsWith('#') ? external : `#${external}`;
  return `${window.location.origin}/${hash}`;
}

/**
 * Opens an in-app route in a new tab. Required because the app uses hash routing (`useHash: true`).
 * Uses Location.prepareExternalUrl (same mechanism as router links).
 */
export function openAppRouteInNewTab(
  router: Router,
  location: Location,
  commands: unknown[],
  queryParams?: Record<string, string | number | boolean | null | undefined>
): void {
  mirrorSessionAuthToLocalStorageForNewTab();
  const absoluteUrl = buildAppRouteAbsoluteUrl(router, location, commands, queryParams);
  window.open(absoluteUrl, '_blank', 'noopener,noreferrer');
}
