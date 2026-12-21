import crypto from "node:crypto";
import type { DomainEventInput, DomainRepository, PlaceOrderTransactionInput } from "./repo";
import type {
  CartConstraints,
  CartRecord,
  ConfirmationRecord,
  DishRecord,
  OrderRecord,
  RestaurantRecord,
  UserProfile,
} from "./types";

export class InMemoryRepository implements DomainRepository {
  public users = new Map<string, UserProfile>();
  public restaurants = new Map<string, RestaurantRecord>();
  public dishes = new Map<string, DishRecord>();
  public carts = new Map<string, CartRecord>();
  public confirmations = new Map<string, ConfirmationRecord>();
  public orders = new Map<string, OrderRecord>();
  public events: DomainEventInput[] = [];

  async getUserById(userId: string) {
    return this.users.get(userId) ?? null;
  }

  async listRestaurantsByCity(city: string) {
    const target = city.trim().toLowerCase();
    return [...this.restaurants.values()].filter((r) => r.city.toLowerCase() === target);
  }

  async listAllRestaurants() {
    return [...this.restaurants.values()];
  }

  async getRestaurantById(restaurantId: string) {
    return this.restaurants.get(restaurantId) ?? null;
  }

  async listDishesByRestaurant(restaurantId: string) {
    return [...this.dishes.values()].filter((d) => d.restaurantId === restaurantId);
  }

  async listDishesByRestaurantIds(restaurantIds: string[]) {
    const set = new Set(restaurantIds);
    return [...this.dishes.values()].filter((d) => set.has(d.restaurantId));
  }

  async getDishById(dishId: string) {
    return this.dishes.get(dishId) ?? null;
  }

  async getCartByUserId(userId: string) {
    return this.carts.get(userId) ?? null;
  }

  async saveCart(input: {
    userId: string;
    restaurantId: string | null;
    constraints: CartConstraints;
    items: Array<{ dishId: string; quantity: number }>;
  }): Promise<CartRecord> {
    const existing = this.carts.get(input.userId);
    const cart: CartRecord = {
      id: existing?.id ?? crypto.randomUUID(),
      userId: input.userId,
      restaurantId: input.restaurantId,
      constraints: input.constraints,
      items: input.items,
      updatedAt: new Date(),
    };
    this.carts.set(input.userId, cart);
    return cart;
  }

  async clearCart(userId: string) {
    this.carts.delete(userId);
  }

  async voidUnusedConfirmationsForUser(userId: string, now: Date) {
    for (const [id, c] of this.confirmations.entries()) {
      if (c.userId === userId && !c.usedAt && !c.voidedAt) {
        this.confirmations.set(id, { ...c, voidedAt: now });
      }
    }
  }

  async createConfirmation(
    record: Omit<ConfirmationRecord, "createdAt" | "usedAt" | "voidedAt">
  ): Promise<ConfirmationRecord> {
    const created: ConfirmationRecord = {
      ...record,
      usedAt: null,
      voidedAt: null,
      createdAt: new Date(),
    };
    this.confirmations.set(record.id, created);
    return created;
  }

  async getConfirmationById(confirmationId: string) {
    return this.confirmations.get(confirmationId) ?? null;
  }

  async consumeConfirmationAndCreateOrder(
    input: PlaceOrderTransactionInput
  ): Promise<OrderRecord | null> {
    const c = this.confirmations.get(input.confirmationId);
    if (!c) return null;
    if (c.userId !== input.userId) return null;
    if (c.usedAt || c.voidedAt) return null;
    if (c.expiresAt.getTime() <= input.now.getTime()) return null;
    if (c.cartHash !== input.expectedCartHash) return null;

    // Atomically mark used
    this.confirmations.set(input.confirmationId, { ...c, usedAt: input.now });
    const order: OrderRecord = {
      id: crypto.randomUUID(),
      ...input.order,
      placedAt: input.now,
      cancelledAt: null,
    };
    this.orders.set(order.id, order);
    this.carts.delete(input.userId);
    return order;
  }

  async getOrderByIdForUser(orderId: string, userId: string) {
    const o = this.orders.get(orderId);
    if (!o || o.userId !== userId) return null;
    return o;
  }

  async listOrdersForUser(userId: string) {
    return [...this.orders.values()].filter((o) => o.userId === userId);
  }

  async cancelOrderForUser(orderId: string, userId: string, cancelledAt: Date) {
    const o = this.orders.get(orderId);
    if (!o || o.userId !== userId) return null;
    const updated: OrderRecord = { ...o, cancelledAt };
    this.orders.set(orderId, updated);
    return updated;
  }

  async logEvent(event: DomainEventInput) {
    this.events.push(event);
  }
}
