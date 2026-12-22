import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { events, orders, restaurants } from "@/db/schema";
import { timingSafeEqualStrings } from "@/domain/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const configuredPassword = process.env.INSIGHTS_PASSWORD;
  if (!configuredPassword) {
    return NextResponse.json(
      { code: "UNAUTHORIZED", message: "INSIGHTS_PASSWORD is not configured on the server." },
      { status: 503 }
    );
  }

  const provided =
    req.headers.get("x-insights-password") ??
    new URL(req.url).searchParams.get("password") ??
    "";
  if (!provided || !timingSafeEqualStrings(provided, configuredPassword)) {
    return NextResponse.json(
      { code: "UNAUTHORIZED", message: "Invalid insights password." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(req.url);
  const includeSynthetic = searchParams.get("includeSynthetic") !== "false";

  const db = getDb();
  const orderRows = includeSynthetic
    ? await db
        .select({ order: orders, city: restaurants.city, cuisine: restaurants.cuisine })
        .from(orders)
        .leftJoin(restaurants, eq(orders.restaurantId, restaurants.id))
    : await db
        .select({ order: orders, city: restaurants.city, cuisine: restaurants.cuisine })
        .from(orders)
        .leftJoin(restaurants, eq(orders.restaurantId, restaurants.id))
        .where(eq(orders.isSynthetic, false));

  const eventRows = includeSynthetic
    ? await db.select().from(events)
    : await db.select().from(events).where(eq(events.isSynthetic, false));

  const activeOrders = orderRows.filter((r) => !r.order.cancelledAt);
  const totalOrders = activeOrders.length;
  const revenue = activeOrders.reduce((s, r) => s + r.order.totalRupees, 0);
  const subtotalSum = activeOrders.reduce((s, r) => s + r.order.subtotalRupees, 0);
  const deliverySum = activeOrders.reduce((s, r) => s + r.order.deliveryFeeRupees, 0);
  // Estimated profit assumption: 20% commission on subtotal + delivery fee
  const estimatedProfit = Math.round(subtotalSum * 0.2 + deliverySum);
  const avgOrderValue = totalOrders > 0 ? Math.round(revenue / totalOrders) : 0;

  // Top dishes (aggregates only)
  const dishCounts = new Map<string, { name: string; count: number; revenue: number }>();
  for (const { order } of activeOrders) {
    for (const item of order.itemsSnapshot) {
      const prev = dishCounts.get(item.dishId) ?? { name: item.name, count: 0, revenue: 0 };
      prev.count += item.quantity;
      prev.revenue += item.price * item.quantity;
      dishCounts.set(item.dishId, prev);
    }
  }
  const topDishes = [...dishCounts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  // Peak hours (IST)
  const hourBuckets = new Array<number>(24).fill(0);
  const istFormatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    hour12: false,
  });
  for (const { order } of activeOrders) {
    const h = Number(istFormatter.format(order.placedAt)) % 24;
    hourBuckets[h]++;
  }
  const peakHours = hourBuckets
    .map((count, hour) => ({ hour: `${String(hour).padStart(2, "0")}:00`, count }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);

  // City & cuisine splits
  const citySplitMap = new Map<string, { city: string; orders: number; revenue: number }>();
  const cuisineSplitMap = new Map<string, { cuisine: string; orders: number; revenue: number }>();
  const userOrderCounts = new Map<string, number>();

  for (const { order, city, cuisine } of activeOrders) {
    const c = city ?? "Unknown";
    const cs = citySplitMap.get(c) ?? { city: c, orders: 0, revenue: 0 };
    cs.orders++;
    cs.revenue += order.totalRupees;
    citySplitMap.set(c, cs);

    const cu = cuisine ?? "Unknown";
    const cus = cuisineSplitMap.get(cu) ?? { cuisine: cu, orders: 0, revenue: 0 };
    cus.orders++;
    cus.revenue += order.totalRupees;
    cuisineSplitMap.set(cu, cus);

    userOrderCounts.set(order.userId, (userOrderCounts.get(order.userId) ?? 0) + 1);
  }

  const repeatCustomers = [...userOrderCounts.values()].filter((c) => c >= 2).length;
  const totalCustomers = userOrderCounts.size;

  // Funnel & unmet demand (no named allergens / PII)
  const previews = eventRows.filter((e) => e.eventType === "cart_preview").length;
  const placedEvents = eventRows.filter((e) => e.eventType === "order_placed").length;
  const previewDropOffPct =
    previews > 0 ? Math.max(0, Math.round(((previews - placedEvents) / previews) * 100)) : 0;

  const unmetEvents = eventRows.filter(
    (e) =>
      e.eventType === "search_no_result" ||
      e.eventType === "search_unmet_budget" ||
      e.eventType === "search_unmet_safety"
  );
  const unmetByReason = new Map<string, { reason: string; eventType: string; city: string; count: number }>();
  for (const e of unmetEvents) {
    const key = `${e.eventType}|${e.city ?? "All"}|${e.reason ?? "unknown"}`;
    const row = unmetByReason.get(key) ?? {
      reason: e.reason ?? "unknown",
      eventType: e.eventType,
      city: e.city ?? "All",
      count: 0,
    };
    row.count++;
    unmetByReason.set(key, row);
  }
  const unmetDemand = [...unmetByReason.values()].sort((a, b) => b.count - a.count).slice(0, 15);

  const recommendedActions: string[] = [];
  if (unmetDemand.some((u) => u.eventType === "search_unmet_budget")) {
    recommendedActions.push(
      "Introduce combo/half-portion SKUs under ₹250–₹300 total (after ₹25 delivery + 5% tax) to capture unmet budget demand."
    );
  }
  if (unmetDemand.some((u) => u.eventType === "search_unmet_safety")) {
    recommendedActions.push(
      "Onboard more allergen-free and Jain-friendly dishes in high-volume cities to reduce safety-filtered zero-result searches."
    );
  }
  if (previewDropOffPct > 20) {
    recommendedActions.push(
      `Preview-to-order drop-off is ${previewDropOffPct}%. Surface delivery fee & ETA earlier in search cards to lower checkout surprise.`
    );
  }
  if (peakHours[0]) {
    recommendedActions.push(
      `Staff kitchen prep and courier supply around peak hour ${peakHours[0].hour} IST (${peakHours[0].count} orders) to keep ETAs under 30 min.`
    );
  }
  recommendedActions.push(
    "Promote high-margin repeat bundles for the top 3 cuisines to grow repeat customer share and estimated commission."
  );

  return NextResponse.json({
    includeSynthetic,
    profitAssumption: "Estimated profit assumes 20% commission on subtotal + delivery fee (dataset has no cost data).",
    kpis: {
      totalOrders,
      revenueRupees: revenue,
      avgOrderValueRupees: avgOrderValue,
      estimatedProfitRupees: estimatedProfit,
      repeatCustomers,
      totalCustomers,
      previews,
      placedEvents,
      previewDropOffPct,
    },
    topDishes,
    peakHours,
    citySplit: [...citySplitMap.values()].sort((a, b) => b.revenue - a.revenue),
    cuisineSplit: [...cuisineSplitMap.values()].sort((a, b) => b.revenue - a.revenue),
    unmetDemand,
    recommendedActions: recommendedActions.slice(0, 5),
  });
}
