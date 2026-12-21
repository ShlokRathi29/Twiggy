import type {
  CartConstraints,
  CartRecord,
  ConfirmationRecord,
  DishRecord,
  OrderRecord,
  RestaurantRecord,
  UserProfile,
} from "./types";

export interface DomainEventInput {
  eventType:
    | "search_no_result"
    | "search_unmet_budget"
    | "search_unmet_safety"
    | "cart_preview"
    | "order_placed"
    | "order_cancelled";
  city: string | null;
  reason?: string | null;
  meta?: Record<string, unknown>;
  isSynthetic?: boolean;
}

export interface PlaceOrderTransactionInput {
  userId: string;
  confirmationId: string;
  now: Date;
  expectedCartHash: string;
  order: Omit<OrderRecord, "id" | "placedAt" | "cancelledAt">;
}

export interface DomainRepository {
  getUserById(userId: string): Promise<UserProfile | null>;

  listRestaurantsByCity(city: string): Promise<RestaurantRecord[]>;
  listAllRestaurants(): Promise<RestaurantRecord[]>;
  getRestaurantById(restaurantId: string): Promise<RestaurantRecord | null>;
  listDishesByRestaurant(restaurantId: string): Promise<DishRecord[]>;
  listDishesByRestaurantIds(restaurantIds: string[]): Promise<DishRecord[]>;
  getDishById(dishId: string): Promise<DishRecord | null>;

  getCartByUserId(userId: string): Promise<CartRecord | null>;
  saveCart(input: {
    userId: string;
    restaurantId: string | null;
    constraints: CartConstraints;
    items: Array<{ dishId: string; quantity: number }>;
  }): Promise<CartRecord>;
  clearCart(userId: string): Promise<void>;

  voidUnusedConfirmationsForUser(userId: string, now: Date): Promise<void>;
  createConfirmation(record: Omit<ConfirmationRecord, "createdAt" | "usedAt" | "voidedAt">): Promise<ConfirmationRecord>;
  getConfirmationById(confirmationId: string): Promise<ConfirmationRecord | null>;

  /**
   * Atomically marks confirmation used (if unused, unvoided, unexpired, owned by user, hash matches),
   * creates the order, and clears the cart. Returns null if the confirmation was already consumed/invalid.
   */
  consumeConfirmationAndCreateOrder(input: PlaceOrderTransactionInput): Promise<OrderRecord | null>;

  getOrderByIdForUser(orderId: string, userId: string): Promise<OrderRecord | null>;
  listOrdersForUser(userId: string): Promise<OrderRecord[]>;
  cancelOrderForUser(orderId: string, userId: string, cancelledAt: Date): Promise<OrderRecord | null>;

  logEvent(event: DomainEventInput): Promise<void>;
}
