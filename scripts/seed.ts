import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { getDb } from "../src/db";
import { dishes, events, orders, restaurants, users } from "../src/db/schema";
import { calculatePriceBreakdown } from "../src/domain/pricing";

interface RawRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface RawDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

async function seed() {
  const db = getDb();
  const dataDir = path.resolve(process.cwd(), "data");
  const rawRestaurants = JSON.parse(
    fs.readFileSync(path.join(dataDir, "restaurants.json"), "utf8")
  ) as RawRestaurant[];
  const rawDishes = JSON.parse(
    fs.readFileSync(path.join(dataDir, "dishes.json"), "utf8")
  ) as RawDish[];

  console.log(`Seeding ${rawRestaurants.length} restaurants...`);
  for (const r of rawRestaurants) {
    await db
      .insert(restaurants)
      .values({
        id: r.id,
        name: r.name,
        city: r.city,
        cuisine: r.cuisine,
        description: r.description,
        lat: r.lat,
        lng: r.lng,
        rating: r.rating,
        openHours: r.open_hours,
        isOpen: r.is_open,
        priceBand: r.price_band,
      })
      .onConflictDoUpdate({
        target: restaurants.id,
        set: {
          name: r.name,
          city: r.city,
          cuisine: r.cuisine,
          description: r.description,
          lat: r.lat,
          lng: r.lng,
          rating: r.rating,
          openHours: r.open_hours,
          isOpen: r.is_open,
          priceBand: r.price_band,
        },
      });
  }

  console.log(`Seeding ${rawDishes.length} dishes in batches...`);
  const batchSize = 100;
  for (let i = 0; i < rawDishes.length; i += batchSize) {
    const batch = rawDishes.slice(i, i + batchSize);
    await db
      .insert(dishes)
      .values(
        batch.map((d) => ({
          id: d.id,
          restaurantId: d.restaurant_id,
          name: d.name,
          vegType: d.veg_type,
          jainFriendly: d.jain_friendly,
          spiceLevel: d.spice_level,
          allergens: d.allergens,
          price: d.price,
          prepMinutes: d.prep_minutes,
          rating: d.rating,
        }))
      )
      .onConflictDoNothing();
  }

  // Seed synthetic demo user & orders for /insights (idempotent via synthetic email)
  const syntheticEmail = "synthetic-demo@twiggy-genie.local";
  await db
    .insert(users)
    .values({
      email: syntheticEmail,
      passwordHash: null,
      diet: "nonveg",
      allergens: [],
      city: "Bengaluru",
      budgetRupees: 800,
      isEval: true,
    })
    .onConflictDoNothing();

  const existingSyntheticOrders = await db.select({ id: orders.id }).from(orders).limit(1);
  if (existingSyntheticOrders.length === 0) {
    const openRestaurants = rawRestaurants.filter((r) => r.is_open).slice(0, 12);
    const dishesByRest = new Map<string, RawDish[]>();
    for (const d of rawDishes) {
      const arr = dishesByRest.get(d.restaurant_id) ?? [];
      arr.push(d);
      dishesByRest.set(d.restaurant_id, arr);
    }

    const demoUsers = await db.select().from(users).limit(1);
    const demoUserId = demoUsers[0]?.id;
    if (demoUserId) {
      console.log("Seeding 40 synthetic demo orders for /insights...");
      for (let i = 0; i < 40; i++) {
        const rest = openRestaurants[i % openRestaurants.length];
        const rDishes = dishesByRest.get(rest.id) ?? [];
        if (rDishes.length === 0) continue;
        const dish = rDishes[i % rDishes.length];
        const qty = (i % 3) + 1;
        const breakdown = calculatePriceBreakdown(dish.price * qty);
        const placedAt = new Date(Date.now() - (i * 3 + 1) * 60 * 60 * 1000);
        const confId = `synthetic-${crypto.randomUUID()}`;

        await db.insert(events).values({
          eventType: "cart_preview",
          city: rest.city,
          meta: { restaurantId: rest.id, cuisine: rest.cuisine, totalRupees: breakdown.totalRupees },
          isSynthetic: true,
          createdAt: placedAt,
        });

        await db.insert(orders).values({
          userId: demoUserId,
          restaurantId: rest.id,
          confirmationId: confId,
          itemsSnapshot: [
            {
              dishId: dish.id,
              name: dish.name,
              price: dish.price,
              quantity: qty,
              prepMinutes: dish.prep_minutes,
              vegType: dish.veg_type,
              spiceLevel: dish.spice_level,
            },
          ],
          subtotalRupees: breakdown.subtotalRupees,
          deliveryFeeRupees: breakdown.deliveryFeeRupees,
          taxRupees: breakdown.taxRupees,
          totalRupees: breakdown.totalRupees,
          etaMinutes: dish.prep_minutes + 12,
          addressSnapshot: {
            label: `${rest.city} city center`,
            lat: rest.lat,
            lng: rest.lng,
            isCityCentroid: true,
          },
          placedAt,
          isSynthetic: true,
        });

        await db.insert(events).values({
          eventType: "order_placed",
          city: rest.city,
          meta: {
            restaurantId: rest.id,
            cuisine: rest.cuisine,
            totalRupees: breakdown.totalRupees,
            subtotalRupees: breakdown.subtotalRupees,
            deliveryFeeRupees: breakdown.deliveryFeeRupees,
          },
          isSynthetic: true,
          createdAt: placedAt,
        });
      }
    }
  }

  console.log("Seed complete.");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
