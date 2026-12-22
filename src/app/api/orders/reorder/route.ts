import { NextResponse } from "next/server";
import { z } from "zod";
import { DrizzleRepository } from "@/db/repo";
import { CommerceService } from "@/domain/service";
import { DomainError } from "@/domain/types";
import { requireUserFromRequestOrCookie } from "@/lib/auth-server";

export const runtime = "nodejs";

const ReorderSchema = z.object({
  orderId: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const user = await requireUserFromRequestOrCookie(req);
    const body = await req.json().catch(() => null);
    const parsed = ReorderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { code: "VALIDATION_ERROR", message: "Valid orderId is required." },
        { status: 400 }
      );
    }

    const repo = new DrizzleRepository();
    const service = new CommerceService(repo);
    const order = await repo.getOrderByIdForUser(parsed.data.orderId, user.id);
    if (!order) {
      throw new DomainError(
        "NOT_FOUND",
        "Order not found.",
        "Pick an order from your own order history.",
        404
      );
    }

    // Re-add every item through CommerceService so allergen, diet, and open-status checks run again
    let first = true;
    for (const item of order.itemsSnapshot) {
      await service.addToCart(user.id, {
        dishId: item.dishId,
        quantity: item.quantity,
        replaceCart: first,
      });
      first = false;
    }

    const preview = await service.previewOrder(user.id);
    return NextResponse.json({ ok: true, preview });
  } catch (err) {
    if (err instanceof DomainError) {
      return NextResponse.json(err.toJSON(), { status: err.status });
    }
    return NextResponse.json(
      { code: "INTERNAL_ERROR", message: err instanceof Error ? err.message : "Failed to reorder." },
      { status: 500 }
    );
  }
}
