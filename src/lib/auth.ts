/**
 * Household passcode auth.
 *
 * Deliberately not an identity system: it is a lock on the front door so the
 * URL is not world-readable, plus a name to attribute edits to. Uses `jose`
 * so the same verify path works in Edge middleware and in route handlers.
 */
import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "recikeep_session";
/** A cookbook you have to re-authenticate into every week is an annoying cookbook. */
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export interface Session {
  name: string;
}

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET is missing or too short (need >= 32 chars). Generate one with: " +
        'node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"',
    );
  }
  return new TextEncoder().encode(secret);
}

export function householdMembers(): string[] {
  const raw = process.env.HOUSEHOLD_MEMBERS ?? "";
  const names = raw
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  // Falls back to the household itself so the picker is correct out of the box
  // even if HOUSEHOLD_MEMBERS is never set. The env var still overrides it.
  return names.length > 0 ? names : ["Clint", "Kristen"];
}

/**
 * Constant-time comparison so a wrong passcode cannot be recovered by timing
 * how long the rejection takes.
 */
export function passcodeMatches(candidate: string): boolean {
  const expected = process.env.HOUSEHOLD_PASSCODE ?? "";
  if (!expected) return false;

  const a = new TextEncoder().encode(candidate);
  const b = new TextEncoder().encode(expected);
  // Comparing lengths directly would leak length, so fold it into the result
  // and still walk the full longer buffer.
  let mismatch = a.length === b.length ? 0 : 1;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    mismatch |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return mismatch === 0;
}

export async function createSessionToken(name: string): Promise<string> {
  return new SignJWT({ name })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(secretKey());
}

export async function verifySessionToken(
  token: string | undefined,
): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    const name = typeof payload.name === "string" ? payload.name : null;
    return name ? { name } : null;
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: SESSION_MAX_AGE_SECONDS,
};
