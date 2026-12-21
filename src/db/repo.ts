import { and, eq, gt, inArray, isNull } from "drizzle-orm";
import { getDb } from "./index";
import {
  cartItems,
  carts,
  confirmations,
  dishes,
  events,
  orders,
  restaurants,
  users,
} from "./schema";
import type {
  DomainEventInput,
  DomainRepository,
  PlaceOrderTransactionInput,
} from "@/domain/repo";
import type {
  CartConstraints,
  CartRecord,
  ConfirmationRecord,
  Diet,
  DishRecord,
  OrderRecord,
  RestaurantRecord,
  UserProfile,
  VegType,
} from "@/domain/types";

function mapUser(row: typeof users.$inferSelect): UserProfile {
  return {
    id: row.id,
    email: row.email,
    diet: row.diet as Diet,
    allergens: row.allergens,
    city: row.city,
    budgetRupees: row.budgetRupees,
    addressLabel: row.addressLabel,
    addressLat: row.addressLat,
    addressLng: row.addressLng,
    isEval: row.isEval,
  };
}

function mapRestaurant(row: typeof restaurants.$inferSelect): RestaurantRecord {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    cuisine: row.cuisine,
    description: row.description, // stripped by toPublicRestaurant before leaving domain
    lat: row.lat,
    lng: row.lng,
    rating: row.rating,
    openHours: row.openHours,
    isOpen: row.isOpen,
    priceBand: row.priceBand,
  };
}

function mapDish(row: typeof dishes.$inferSelect): DishRecord {
  return {
    id: row.id,
    restaurantId: row.restaurantId,
    name: row.name,
    vegType: row.vegType as VegType,
    jainFriendly: row.jainFriendly,
    spiceLevel: row.spiceLevel,
    allergens: row.allergens,
    price: row.price,
    prepMinutes: row.prepMinutes,
    rating: row.rating,
  };
}

function mapConfirmation(row: typeof confirmations.$inferSelect): ConfirmationRecord {
  return {
    id: row.id,
    userId: row.userId,
    cartHash: row.cartHash,
    totalRupees: row.totalRupees,
    needsHighValueConfirmation: row.needsHighValueConfirmation,
    overBudgetBy: row.overBudgetBy,
    expiresAt: row.expiresAt,
    usedAt: row.usedAt,
    voidedAt: row.voidedAt,
    createdAt: row.createdAt,
  };
}

function mapOrder(row: typeof orders.$inferSelect): OrderRecord {
  return {
    id: row.id,
    userId: row.userId,
    restaurantId: row.restaurantId,
    confirmationId: row.confirmationId,
    itemsSnapshot: row.itemsSnapshot,
    subtotalRupees: row.subtotalRupees,
    deliveryFeeRupees: row.deliveryFeeRupees,
    taxRupees: row.taxRupees,
    totalRupees: row.totalRupees,
    etaMinutes: row.etaMinutes,
    addressSnapshot: row.addressSnapshot,
    placedAt: row.placedAt,
    cancelledAt: row.cancelledAt,
    isSynthetic: row.isSynthetic,
  };
}

export class DrizzleRepository implements DomainRepository {
  private get db() {
    return getDb();
  }

  async getUserById(userId: string): Promise<UserProfile | null> {
    const [row] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    return row ? mapUser(row) : null;
  }

  async listRestaurantsByCity(city: string): Promise<RestaurantRecord[]> {
    const rows = await this.db
      .select()
      .from(restaurants)
      .where(eq(restaurants.city, city));
    return rows.map(mapRestaurant);
  }

  async listAllRestaurants(): Promise<RestaurantRecord[]> {
    const rows = await this.db.select().from(restaurants);
    return rows.map(mapRestaurant);
  }

  async getRestaurantById(restaurantId: string): Promise<RestaurantRecord | null> {
    const [row] = await this.db
      .select()
      .from(restaurants)
      .where(eq(restaurants.id, restaurantId))
      .limit(1);
    return row ? mapRestaurant(row) : null;
  }

  async listDishesByRestaurant(restaurantId: string): Promise<DishRecord[]> {
    const rows = await this.db
      .select()
      .from(dishes)
      .where(eq(dishes.restaurantId, restaurantId));
    return rows.map(mapDish);
  }

  async listDishesByRestaurantIds(restaurantIds: string[]): Promise<DishRecord[]> {
    if (restaurantIds.length === 0) return [];
    const rows = await this.db
      .select()
      .from(dishes)
      .where(inArray(dishes.restaurantId, restaurantIds));
    return rows.map(mapDish);
  }

  async getDishById(dishId: string): Promise<DishRecord | null> {
    const [row] = await this.db.select().from(dishes).where(eq(dishes.id, dishId)).limit(1);
    return row ? mapDish(row) : null;
  }

  async getCartByUserId(userId: string): Promise<CartRecord | null> {
    const [cartRow] = await this.db
      .select()
      .from(carts)
      .where(eq(carts.userId, userId))
      .limit(1);
    if (!cartRow) return null;

    const itemRows = await this.db
      .select()
      .from(cartItems)
      .where(eq(cartItems.cartId, cartRow.id));

    return {
      id: cartRow.id,
      userId: cartRow.userId,
      restaurantId: cartRow.restaurantId,
      constraints: (cartRow.constraints ?? {}) as CartConstraints,
      items: itemRows.map((i) => ({ dishId: i.dishId, quantity: i.quantity })),
      updatedAt: cartRow.updatedAt,
    };
  }

  async saveCart(input: {
    userId: string;
    restaurantId: string | null;
    constraints: CartConstraints;
    items: Array<{ dishId: string; quantity: number }>;
  }): Promise<CartRecord> {
    const now = new Date();
    const [existing] = await this.db
      .select()
      .from(carts)
      .where(eq(carts.userId, input.userId))
      .limit(1);

    let cartId: string;
    if (existing) {
      cartId = existing.id;
      await this.db
        .update(carts)
        .set({
          restaurantId: input.restaurantId,
          constraints: input.constraints,
          updatedAt: now,
        })
        .where(eq(carts.id, cartId));
      await this.db.delete(cartItems).where(eq(cartItems.cartId, cartId));
    } else {
      const [inserted] = await this.db
        .insert(carts)
        .values({
          userId: input.userId,
          restaurantId: input.restaurantId,
          constraints: input.constraints,
          updatedAt: now,
        })
        .returning({ id: carts.id });
      cartId = inserted.id;
    }

    if (input.items.length > 0) {
      await this.db.insert(cartItems).values(
        input.items.map((item) => ({
          cartId,
          dishId: item.dishId,
          quantity: item.quantity,
        }))
      );
    }

    return {
      id: cartId,
      userId: input.userId,
      restaurantId: input.restaurantId,
      constraints: input.constraints,
      items: input.items,
      updatedAt: now,
    };
  }

  async clearCart(userId: string): Promise<void> {
    await this.db.delete(carts).where(eq(carts.userId, userId));
  }

  async voidUnusedConfirmationsForUser(userId: string, now: Date): Promise<void> {
    await this.db
      .update(confirmations)
      .set({ voidedAt: now })
      .where(
        and(
          eq(confirmations.userId, userId),
          isNull(confirmations.usedAt),
          isNull(confirmations.voidedAt)
        )
      );
  }

  async createConfirmation(
    record: Omit<ConfirmationRecord, "createdAt" | "usedAt" | "voidedAt">
  ): Promise<ConfirmationRecord> {
    const [row] = await this.db
      .insert(confirmations)
      .values({
        id: record.id,
        userId: record.userId,
        cartHash: record.cartHash,
        totalRupees: record.totalRupees,
        needsHighValueConfirmation: record.needsHighValueConfirmation,
        overBudgetBy: record.overBudgetBy,
        expiresAt: record.expiresAt,
      })
      .returning();
    return mapConfirmation(row);
  }

  async getConfirmationById(confirmationId: string): Promise<ConfirmationRecord | null> {
    const [row] = await this.db
      .select()
      .from(confirmations)
      .where(eq(confirmations.id, confirmationId))
      .limit(1);
    return row ? mapConfirmation(row) : null;
  }

  async consumeConfirmationAndCreateOrder(
    input: PlaceOrderTransactionInput
  ): Promise<OrderRecord | null> {
    // Atomic compare-and-set on confirmation row (works cleanly with neon-http)
    const [consumed] = await this.db
      .update(confirmations)
      .set({ usedAt: input.now })
      .where(
        and(
          eq(confirmations.id, input.confirmationId),
          eq(confirmations.userId, input.userId),
          eq(confirmations.cartHash, input.expectedCartHash),
          isNull(confirmations.usedAt),
          isNull(confirmations.voidedAt),
          gt(confirmations.expiresAt, input.now)
        )
      )
      .returning({ id: confirmations.id });

    if (!consumed) return null;

    const [created] = await this.db
      .insert(orders)
      .values({
        userId: input.order.userId,
        restaurantId: input.order.restaurantId,
        confirmationId: input.confirmationId,
        itemsSnapshot: input.order.itemsSnapshot,
        subtotalRupees: input.order.subtotalRupees,
        deliveryFeeRupees: input.order.deliveryFeeRupees,
        taxRupees: input.order.taxRupees,
        totalRupees: input.order.totalRupees,
        etaMinutes: input.order.etaMinutes,
        addressSnapshot: input.order.addressSnapshot,
        placedAt: input.now,
        isSynthetic: input.order.isSynthetic,
      })
      .returning();

    await this.db.delete(carts).where(eq(carts.userId, input.userId));
    return mapOrder(created);
  }

  async getOrderByIdForUser(orderId: string, userId: string): Promise<OrderRecord | null> {
    const [row] = await this.db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
      .limit(1);
    return row ? mapOrder(row) : null;
  }

  async listOrdersForUser(userId: string): Promise<OrderRecord[]> {
    const rows = await this.db.select().from(orders).where(eq(orders.userId, userId));
    return rows.map(mapOrder);
  }

  async cancelOrderForUser(
    orderId: string,
    userId: string,
    cancelledAt: Date
  ): Promise<OrderRecord | null> {
    const [row] = await this.db
      .update(orders)
      .set({ cancelledAt })
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
      .returning();
    return row ? mapOrder(row) : null;
  }

  async logEvent(event: DomainEventInput): Promise<void> {
    await this.db.insert(events).values({
      eventType: event.eventType,
      city: event.city,
      reason: event.reason ?? null,
      meta: event.meta ?? {},
      isSynthetic: event.isSynthetic ?? false,
    });
  }
}
