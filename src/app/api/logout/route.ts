import { SESSION_COOKIE } from "@/lib/access";

export const runtime = "nodejs";

export async function POST(req: Request) {
  return new Response(null, {
    status: 303,
    headers: {
      location: new URL("/login", req.url).toString(),
      "cache-control": "no-store",
      "set-cookie": `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`,
    },
  });
}
