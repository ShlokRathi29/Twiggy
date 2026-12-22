import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { orders, restaurants } from "@/db/schema";
import { canCancelStatus, deriveOrderStatus } from "@/domain/pricing";
import { DomainError } from "@/domain/types";
import { requireUserFromRequestOrCookie } from "@/lib/auth-server";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    const user = await requireUserFromRequestOrCookie(req);
    const db = getDb();
    const rows = await db
      .select({
        order: orders,
        restaurantName: restaurants.name,
      })
      .from(orders)
      .leftJoin(restaurants, eq(orders.restaurantId, restaurants.id))
      .where(eq(orders.userId, user.id))
      .orderBy(desc(orders.placedAt))
      .limit(50);

    const now = new Date();
    const result = rows.map(({ order, restaurantName }) => {
      const status = deriveOrderStatus(order.placedAt, order.cancelledAt, now);
      return {
        orderId: order.id,
        restaurantId: order.restaurantId,
        restaurantName: restaurantName ?? order.restaurantId,
        status,
        canCancel: canCancelStatus(status),
        items: order.itemsSnapshot,
        subtotalRupees: order.subtotalRupees,
        deliveryFeeRupees: order.deliveryFeeRupees,
        taxRupees: order.taxRupees,
        totalRupees: order.totalRupees,
        etaMinutes: order.etaMinutes,
        placedAt: order.placedAt.toISOString(),
        cancelledAt: order.cancelledAt ? order.cancelledAt.toISOString() : null,
      };
    });

    return NextResponse.json({ orders: result });
  } catch (err) {
    if (err instanceof DomainError) {
      return NextResponse.json(err.toJSON(), { status: err.status });
    }
    return NextResponse.json({ code: "INTERNAL_ERROR", message: "Failed to load orders." }, { status: 500 });
  }
}
