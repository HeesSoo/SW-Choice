import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_MAX_AGE, signSessionToken, verifySessionToken } from "./token";

export const SESSION_COOKIE = "sw_choice_session";

export async function createSession(userId: string) {
  const token = await signSessionToken(userId, process.env.SESSION_SECRET);
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_MAX_AGE });
}

export async function verifySession(): Promise<{ userId: string } | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token, process.env.SESSION_SECRET);
}

export async function requireSession() {
  const session = await verifySession();
  if (!session) redirect("/login");
  return session;
}

export async function clearSession() { (await cookies()).delete(SESSION_COOKIE); }
