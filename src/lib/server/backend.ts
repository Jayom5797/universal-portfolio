import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";

const url = () => process.env.AMPLIFY_BACKEND_URL ?? "";
const key = () => process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? "";

/** The signed-in user of the current request, or null. Reads the session cookie the browser client writes. */
export async function getServerUser(): Promise<{ id: string; email?: string } | null> {
  if (!url() || !key()) return null;
  const auth = createServerAuth({ baseUrl: `${url()}/auth`, publishableKey: key(), cookies: await cookies() });
  const { data } = await auth.getUser();
  const user = data?.user as { id?: string; email?: string } | null | undefined;
  return user?.id ? { id: user.id, email: user.email } : null;
}

/** Anonymous Data API client: RLS lets it read published snapshots only. */
export function anonClient() {
  return createClient(url(), key());
}
