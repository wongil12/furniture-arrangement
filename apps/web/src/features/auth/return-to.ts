const SAFE_ROUTE_PATTERNS = [
  /^\/layouts\/?$/,
  /^\/drafts\/new\/?$/,
  /^\/drafts\/[A-Za-z0-9_-]+\/?$/,
  /^\/posts\/[A-Za-z0-9_-]+\/?$/,
  /^\/posts\/[A-Za-z0-9_-]+\/proposals\/new\/?$/,
  /^\/posts\/[A-Za-z0-9_-]+\/proposals\/[A-Za-z0-9_-]+\/?$/,
  /^\/posts\/[A-Za-z0-9_-]+\/proposals\/[A-Za-z0-9_-]+\/comparison\/?$/,
];

export function safeReturnTo(input: string, origin: string): string | null {
  if (!input || /[\u0000-\u001F\\]/.test(input) || /%2f|%5c/i.test(input)) return null;
  let parsed: URL;
  try {
    parsed = new URL(input, origin);
  } catch {
    return null;
  }
  if (parsed.origin !== origin || parsed.username || parsed.password) return null;
  if (!SAFE_ROUTE_PATTERNS.some((pattern) => pattern.test(parsed.pathname))) return null;
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export function safeRecoveryHandle(input: string): string | null {
  return /^[A-Za-z0-9_-]{16,128}$/.test(input) ? input : null;
}

export function loginHref(loginPath: string, returnTo: string, origin: string, recoveryHandle?: string): string {
  const safe = safeReturnTo(returnTo, origin) ?? "/layouts";
  const target = new URL(loginPath, origin);
  if (target.origin !== origin || !target.pathname.startsWith("/auth/")) {
    throw new TypeError("Login path must be a same-origin /auth route.");
  }
  target.searchParams.set("returnTo", safe);
  if (recoveryHandle !== undefined) {
    const handle = safeRecoveryHandle(recoveryHandle);
    if (!handle) throw new TypeError("Recovery handle must be 16-128 URL-safe characters.");
    target.searchParams.set("recovery", handle);
  }
  return `${target.pathname}${target.search}`;
}
