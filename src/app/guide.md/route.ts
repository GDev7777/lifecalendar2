import { buildGuide } from "@/lib/guide";

// The guide for AI assistants, as plain Markdown. It holds nothing personal, so it is public and cacheable.
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(buildGuide(), {
    headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
