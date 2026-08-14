import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken, type Session } from "@/lib/auth";

/**
 * Reads the session in a Server Component or route handler.
 *
 * Middleware already rejects unauthenticated requests, so this returning null
 * means something is misconfigured rather than that a user snuck through.
 */
export async function currentSession(): Promise<Session | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}
