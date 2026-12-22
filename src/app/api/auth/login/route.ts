import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";
import { generateOpaqueToken, hashToken, verifyPassword } from "@/domain/auth";
import { SESSION_COOKIE_NAME } from "@/lib/auth-server";

export const runtime = "nodejs";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid JSON." }, { status: 400 });
  }
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Email and password required." }, { status: 400 });
  }

  const db = getDb();
  const email = parsed.data.email.trim().toLowerCase();
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !user.passwordHash) {
    return NextResponse.json({ code: "UNAUTHORIZED", message: "Invalid email or password." }, { status: 401 });
  }

  const ok = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!ok) {
    return NextResponse.json({ code: "UNAUTHORIZED", message: "Invalid email or password." }, { status: 401 });
  }

  const rawSession = generateOpaqueToken(32);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({
    userId: user.id,
    tokenHash: hashToken(rawSession),
    expiresAt,
  });

  const res = NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      diet: user.diet,
      allergens: user.allergens,
      city: user.city,
      budgetRupees: user.budgetRupees,
      addressLabel: user.addressLabel,
    },
  });
  res.cookies.set(SESSION_COOKIE_NAME, rawSession, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
  return res;
}
