import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { mcpTokens, users } from "@/db/schema";
import { generateOpaqueToken, hashToken } from "@/domain/auth";
import { DietSchema } from "@/domain/types";

export const runtime = "nodejs";

const EvalTokenBodySchema = z.object({
  diet: DietSchema.default("nonveg"),
  allergens: z.array(z.string().min(1)).default([]),
  city: z.string().min(1).default("Bengaluru"),
  budget: z.number().int().positive().max(100000).optional(),
});

// Simple best-effort in-memory rate limiter (generous for eval runners)
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 120;
const buckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = buckets.get(ip);
  if (!entry || entry.resetAt <= now) {
    buckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT) return false;
  entry.count++;
  return true;
}

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      {
        code: "RATE_LIMITED",
        message: "Too many eval token requests.",
        suggestion: "Wait a minute before requesting more eval tokens.",
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid JSON body.",
        suggestion: 'Send {"diet":"veg|jain|eggetarian|nonveg","allergens":[],"city":"Bengaluru","budget":500}.',
      },
      { status: 400 }
    );
  }

  const parsed = EvalTokenBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid eval token payload.",
        suggestion: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      },
      { status: 400 }
    );
  }

  const db = getDb();
  const normalizedAllergens = parsed.data.allergens.map((a) => a.trim().toLowerCase());

  const [createdUser] = await db
    .insert(users)
    .values({
      email: null,
      passwordHash: null,
      diet: parsed.data.diet,
      allergens: normalizedAllergens,
      city: parsed.data.city,
      budgetRupees: parsed.data.budget ?? null,
      isEval: true,
    })
    .returning({ id: users.id });

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  await db.insert(mcpTokens).values({
    userId: createdUser.id,
    tokenHash,
    label: "eval",
  });

  return NextResponse.json({
    token: rawToken,
    userId: createdUser.id,
    profile: {
      diet: parsed.data.diet,
      allergens: normalizedAllergens,
      city: parsed.data.city,
      budget: parsed.data.budget ?? null,
    },
  });
}
