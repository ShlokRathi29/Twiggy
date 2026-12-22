import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";
import { generateOpaqueToken, hashPassword, hashToken } from "@/domain/auth";
import { DietSchema } from "@/domain/types";
import { SESSION_COOKIE_NAME } from "@/lib/auth-server";

export const runtime = "nodejs";

const SignupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(128),
  diet: DietSchema.default("nonveg"),
  allergens: z.array(z.string().min(1)).default([]),
  city: z.string().min(1).default("Bengaluru"),
  budgetRupees: z.number().int().positive().max(100000).nullable().optional(),
  addressLabel: z.string().max(200).nullable().optional(),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid JSON." }, { status: 400 });
  }
  const parsed = SignupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_ERROR", message: "Invalid signup fields.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const db = getDb();
  const email = parsed.data.email.trim().toLowerCase();
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing.length > 0) {
    return NextResponse.json(
      { code: "VALIDATION_ERROR", message: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const allergens = [...new Set(parsed.data.allergens.map((a) => a.trim().toLowerCase()))];

  const [user] = await db
    .insert(users)
    .values({
      email,
      passwordHash,
      diet: parsed.data.diet,
      allergens,
      city: parsed.data.city,
      budgetRupees: parsed.data.budgetRupees ?? null,
      addressLabel: parsed.data.addressLabel ?? null,
      isEval: false,
    })
    .returning();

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
