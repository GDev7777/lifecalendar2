import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isSessionValid } from "@/lib/access";

// Gates the editor and the cloud APIs behind the SITE_PASSWORD login cookie. /api/life is not here:
// it checks its own `key=` parameter, because the iPhone Shortcut has no cookie and because a
// cookie-authorised PNG would be cached by the CDN under a URL anyone could then fetch.
export async function proxy(req: NextRequest) {
  if (await isSessionValid(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Log in first" }, { status: 401, headers: { "cache-control": "no-store" } });
  }
  const login = new URL("/login", req.url);
  login.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/settings/:path*", "/api/config/:path*", "/api/bg/:path*"],
};
