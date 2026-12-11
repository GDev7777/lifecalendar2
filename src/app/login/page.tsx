import { redirect } from "next/navigation";
import { safeNextPath, sitePassword } from "@/lib/access";
import { buttonClass, inputClass, Logo } from "../settings/ui";

type Props = { searchParams: Promise<{ next?: string | string[]; error?: string | string[] }> };

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;
  const next = safeNextPath(Array.isArray(params.next) ? params.next[0] : params.next);
  if (!sitePassword()) redirect(next);
  const failed = params.error !== undefined;

  return (
    <main
      className="flex min-h-screen items-center justify-center bg-neutral-950 px-4 text-neutral-100"
      style={{ backgroundImage: "radial-gradient(ellipse at 50% 0%, rgba(249,115,22,0.16), transparent 60%)" }}
    >
      <div className="w-full max-w-sm rounded-3xl border border-neutral-800 bg-neutral-900/80 p-6 shadow-2xl">
        <header className="flex items-center gap-3">
          <Logo size={36} />
          <div>
            <p className="text-[11px] font-semibold tracking-[0.2em] text-orange-400 uppercase">Life Calendar</p>
            <h1 className="text-lg leading-tight font-semibold">Log in to edit</h1>
          </div>
        </header>
        <p className="mt-4 text-sm text-neutral-400">This editor is private. Enter the site password.</p>
        <form method="post" action="/api/login" className="mt-5 space-y-3">
          <input type="hidden" name="next" value={next} />
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-neutral-400">Password</span>
            <input
              type="password"
              name="password"
              required
              autoFocus
              autoComplete="current-password"
              aria-invalid={failed || undefined}
              className={`${inputClass} ${failed ? "border-red-400" : ""}`}
            />
          </label>
          {failed ? <p className="text-sm text-red-400">Wrong password.</p> : null}
          <button type="submit" className={buttonClass("primary", "w-full py-3")}>
            Log in
          </button>
        </form>
        <p className="mt-5 text-center text-xs text-neutral-500">Your wallpaper link keeps working without logging in.</p>
      </div>
    </main>
  );
}
