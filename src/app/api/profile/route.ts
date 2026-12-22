import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { mcpTokens, users } from "@/db/schema";
import { DietSchema, DomainError } from "@/domain/types";
import { requireUserFromRequestOrCookie } from "@/lib/auth-server";

export const runtime = "nodejs";

const UpdateProfileSchema = z.object({
  diet: DietSchema.optional(),
  allergens: z.array(z.string().min(1)).optional(),
  city: z.string().min(1).optional(),
  budgetRupees: z.number().int().positive().max(100000).nullable().optional(),
  addressLabel: z.string().max(200).nullable().optional(),
});

export async function GET(req: Request) {
  try {
    const user = await requireUserFromRequestOrCookie(req);
    const db = getDb();
    const tokens = await db
      .select({
        id: mcpTokens.id,
        label: mcpTokens.label,
        revokedAt: mcpTokens.revokedAt,
        createdAt: mcpTokens.createdAt,
      })
      .from(mcpTokens)
      .where(eq(mcpTokens.userId, user.id));

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        diet: user.diet,
        allergens: user.allergens,
        city: user.city,
        budgetRupees: user.budgetRupees,
        addressLabel: user.addressLabel,
      },
      tokens,
    });
  } catch (err) {
    if (err instanceof DomainError) {
      return NextResponse.json(err.toJSON(), { status: err.status });
    }
    return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to load profile." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireUserFromRequestOrCookie(req);
    const body = await req.json();
    const parsed = UpdateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { code: "VALIDATION_ERROR", message: "Invalid profile update.", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const db = getDb();
    const [updated] = await db
      .update(users)
      .set({
        ...(parsed.data.diet !== undefined ? { diet: parsed.data.diet } : {}),
        ...(parsed.data.allergens !== undefined
          ? { allergens: [...new Set(parsed.data.allergens.map((a) => a.trim().toLowerCase()))] }
          : {}),
        ...(parsed.data.city !== undefined ? { city: parsed.data.city } : {}),
        ...(parsed.data.budgetRupees !== undefined ? { budgetRupees: parsed.data.budgetRupees } : {}),
        ...(parsed.data.addressLabel !== undefined ? { addressLabel: parsed.data.addressLabel } : {}),
      })
      .where(eq(users.id, user.id))
      .returning();

    return NextResponse.json({
      user: {
        id: updated.id,
        email: updated.email,
        diet: updated.diet,
        allergens: updated.allergens,
        city: updated.city,
        budgetRupees: updated.budgetRupees,
        addressLabel: updated.addressLabel,
      },
    });
  } catch (err) {
    if (err instanceof DomainError) {
      return NextResponse.json(err.toJSON(), { status: err.status });
    }
    return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to update profile." }, { status: 500 });
  }
}
