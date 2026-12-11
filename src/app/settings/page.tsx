import { apiToken, sitePassword } from "@/lib/access";
import Editor from "./Editor";

// The proxy has already checked the login cookie. Render per request so the api token is never baked
// into a prerendered page.
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const password = sitePassword();
  return <Editor apiKey={password ? await apiToken(password) : null} canLogout={password !== null} />;
}
