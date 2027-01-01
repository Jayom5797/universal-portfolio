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

/** Asks for a password reset email. The answer is the same whether or not the address has an account. */
export async function requestPasswordReset(email: string): Promise<string> {
  return (await api<{ message: string }>("/api/auth/forgot", { method: "POST", body: { email } })).message;
}

/** Sets a new password with the token from a reset email. The token works once. */
export async function resetPassword(token: string, password: string): Promise<void> {
  await api<{ ok: true }>("/api/auth/reset", { method: "POST", body: { token, password } });
}
