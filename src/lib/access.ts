// Site password gate. Web Crypto only, so this runs on the Edge (/api/life), in Node route handlers and
// in the proxy. No imports: the node test runner loads it directly.
//
// One env var, SITE_PASSWORD, derives two separate secrets:
//   - session token: the value of the httpOnly login cookie that unlocks /settings and the cloud APIs
//   - api token:     the `key=` query parameter every /api/life URL must carry
// They are different HMACs, so a leaked Shortcut URL (api token) cannot be turned into a login cookie.
// Changing SITE_PASSWORD rotates both: everyone logs in again and every Shortcut URL needs the new key.
// When SITE_PASSWORD is unset the site stays fully open, as before.

export const SESSION_COOKIE = "lc_session";
/** One year. The cookie is the only thing that keeps you logged in. */
export const SESSION_MAX_AGE = 60 * 60 * 24 * 365;

const SESSION_LABEL = "life-calendar:session:v1";
const API_LABEL = "life-calendar:api:v1";

export function sitePassword(): string | null {
  const pw = process.env.SITE_PASSWORD;
  return pw ? pw : null;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret: string, label: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(label));
  return toBase64Url(new Uint8Array(sig));
}

export function sessionToken(password: string): Promise<string> {
  return hmac(password, SESSION_LABEL);
}

export function apiToken(password: string): Promise<string> {
  return hmac(password, API_LABEL);
}

/**
 * Constant-time string compare. Both sides are hashed first so the loop length never depends on the
 * secret's length.
 */
export async function safeEqualStr(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** True when the gate is off, or the cookie value is the current session token. */
export async function isSessionValid(
  cookieValue: string | undefined | null,
  password = sitePassword(),
): Promise<boolean> {
  if (!password) return true;
  if (!cookieValue) return false;
  return safeEqualStr(cookieValue, await sessionToken(password));
}

/** True when the gate is off, or `key` is the current api token. */
export async function isApiKeyValid(key: string | null, password = sitePassword()): Promise<boolean> {
  if (!password) return true;
  if (!key) return false;
  return safeEqualStr(key, await apiToken(password));
}

/** Where to go after login. Only same-site paths; anything else falls back to /settings. */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string") return "/settings";
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/settings";
  if (/[\u0000-\u001f\\]/.test(next)) return "/settings";
  return next;
}
