import { api } from "@/lib/api-client";

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
}

/** The signed-in user, or null for a visitor. Browser code only. */
export async function fetchUser(): Promise<AuthUser | null> {
  const { user } = await api<{ user: AuthUser | null }>("/api/auth/me");
  return user;
}

export async function signUp(input: { email: string; password: string; name: string }): Promise<AuthUser> {
  return (await api<{ user: AuthUser }>("/api/auth/signup", { method: "POST", body: input })).user;
}

export async function signIn(input: { email: string; password: string }): Promise<AuthUser> {
  return (await api<{ user: AuthUser }>("/api/auth/signin", { method: "POST", body: input })).user;
}

export async function signOut(): Promise<void> {
  await api<{ ok: true }>("/api/auth/signout", { method: "POST", body: {} });
}
