import { SESSION_COOKIE, SESSION_MAX_AGE, safeEqualStr, safeNextPath, sessionToken, sitePassword } from "@/lib/access";

export const runtime = "nodejs";

/** Slows down password guessing a little. There is no free rate limiter, so use a long password. */
const FAIL_DELAY_MS = 1000;

function redirectTo(req: Request, path: string): Response {
  return new Response(null, {
    status: 303,
    headers: { location: new URL(path, req.url).toString(), "cache-control": "no-store" },
  });
}

export async function POST(req: Request) {
  const password = sitePassword();
  const form = await req.formData().catch(() => null);
  const next = safeNextPath(form?.get("next"));
  if (!password) return redirectTo(req, next);

  const given = form?.get("password");
  if (typeof given !== "string" || !(await safeEqualStr(given, password))) {
    await new Promise((r) => setTimeout(r, FAIL_DELAY_MS));
    return redirectTo(req, `/login?error=1&next=${encodeURIComponent(next)}`);
  }

  const res = redirectTo(req, next);
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  res.headers.append(
    "set-cookie",
    `${SESSION_COOKIE}=${await sessionToken(password)}; Path=/; Max-Age=${SESSION_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`,
  );
  return res;
}
