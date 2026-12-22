import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { mcpTokens } from "@/db/schema";
import { generateOpaqueToken, hashToken } from "@/domain/auth";
import { DomainError } from "@/domain/types";
import { requireUserFromRequestOrCookie } from "@/lib/auth-server";

export const runtime = "nodejs";

const CreateTokenSchema = z.object({
  label: z.string().min(1).max(60).default("default"),
});

export async function POST(req: Request) {
  try {
    const user = await requireUserFromRequestOrCookie(req);
    const body = await req.json().catch(() => ({}));
    const parsed = CreateTokenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ code: "VALIDATION_ERROR", message: "Invalid label." }, { status: 400 });
    }

    const rawToken = generateOpaqueToken(32);
    const db = getDb();
    const [created] = await db
      .insert(mcpTokens)
      .values({
        userId: user.id,
        tokenHash: hashToken(rawToken),
        label: parsed.data.label,
      })
      .returning({
        id: mcpTokens.id,
        label: mcpTokens.label,
        createdAt: mcpTokens.createdAt,
      });

    // Shown once
    return NextResponse.json({
      token: rawToken,
      meta: created,
    });
  } catch (err) {
    if (err instanceof DomainError) {
      return NextResponse.json(err.toJSON(), { status: err.status });
    }
    return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to create token." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireUserFromRequestOrCookie(req);
    const { searchParams } = new URL(req.url);
    const tokenId = searchParams.get("id");
    if (!tokenId) {
      return NextResponse.json({ code: "VALIDATION_ERROR", message: "Token id required." }, { status: 400 });
    }
    const db = getDb();
    await db
      .update(mcpTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(mcpTokens.id, tokenId), eq(mcpTokens.userId, user.id)));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof DomainError) {
      return NextResponse.json(err.toJSON(), { status: err.status });
    }
    return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to revoke token." }, { status: 500 });
  }
}
