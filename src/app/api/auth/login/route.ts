import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  householdMembers,
  passcodeMatches,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/auth";

const LoginBody = z.object({
  passcode: z.string(),
  name: z.string().trim().min(1).max(60),
});

export async function POST(request: Request) {
  const parsed = LoginBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a name and passcode." }, { status: 400 });
  }

  const { passcode, name } = parsed.data;
  if (!passcodeMatches(passcode)) {
    return NextResponse.json({ error: "That passcode isn't right." }, { status: 401 });
  }

  // Only accept names from the configured list so the attribution field can't
  // be used to inject arbitrary text.
  const members = householdMembers();
  const matched = members.find(
    (member) => member.toLowerCase() === name.toLowerCase(),
  );
  if (!matched) {
    return NextResponse.json({ error: "Pick who you are." }, { status: 400 });
  }

  const response = NextResponse.json({ ok: true, name: matched });
  response.cookies.set(
    SESSION_COOKIE,
    await createSessionToken(matched),
    sessionCookieOptions,
  );
  return response;
}
