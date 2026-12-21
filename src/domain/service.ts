import crypto from "node:crypto";
import {
  calculateEtaMinutes,
  calculatePriceBreakdown,
  canCancelStatus,
  computeCartHash,
  CONFIRMATION_TTL_MS,
  deriveOrderStatus,
  HIGH_VALUE_THRESHOLD_RUPEES,
} from "./pricing";
import type { DomainRepository } from "./repo";
import {
  assertDishSafeForUser,
  assertRestaurantOpen,
  getEffectiveBudget,
  isDishSafe,
  isRestaurantOpenAt,
  mergeConstraints,
} from "./safety";
import {
  DomainError,
  toPublicRestaurant,
  type CartConstraints,
  type CartRecord,
  type DishRecord,
  type OrderRecord,
  type OrderStatus,
  type PublicRestaurant,
  type RestaurantRecord,
  type UserProfile,
} from "./types";

export interface ResolvedAddress {
  label: string;
  lat: number;
  lng: number;
  isCityCentroid: boolean;
}

export interface SearchRestaurantsInput {
  cuisine?: string;
  query?: string;
  veg?: boolean;
  maxPrice?: number;
  minRating?: number;
  maxEta?: number;
  spiceLevel?: number;
  city?: string;
  limit?: number;
}

export interface SearchRestaurantMatch {
  restaurant: PublicRestaurant;
  etaMinutes: number;
  dishes: Array<DishRecord & { estimatedTotalWithFees: number }>;
}

export interface SearchRestaurantsResult {
  city: string;
  effectiveDiet: string;
  effectiveBudgetRupees: number | null;
  results: SearchRestaurantMatch[];
  closestOverBudgetOption: {
    restaurant: PublicRestaurant;
    dish: DishRecord;
    estimatedTotal: number;
    overBudgetBy: number;
    etaMinutes: number;
  } | null;
  message?: string;
}

export interface CartLineView {
  dishId: string;
  name: string;
  price: number;
  quantity: number;
  lineTotal: number;
  prepMinutes: number;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
}

export interface CartView {
  restaurant: PublicRestaurant | null;
  items: CartLineView[];
  constraints: CartConstraints;
  subtotalRupees: number;
  deliveryFeeRupees: number;
  taxRupees: number;
  totalRupees: number;
  etaMinutes: number | null;
  effectiveBudgetRupees: number | null;
  overBudgetBy: number;
}

export interface PreviewOrderResult extends CartView {
  confirmationId: string;
  expiresAt: string;
  needsHighValueConfirmation: boolean;
  overBudgetBy: number;
  address: ResolvedAddress;
}

export interface TrackOrderResult {
  orderId: string;
  restaurantId: string;
  restaurantName: string;
  status: OrderStatus;
  canCancel: boolean;
  items: OrderRecord["itemsSnapshot"];
  subtotalRupees: number;
  deliveryFeeRupees: number;
  taxRupees: number;
  totalRupees: number;
  etaMinutes: number;
  address: OrderRecord["addressSnapshot"];
  placedAt: string;
  cancelledAt: string | null;
}

export class CommerceService {
  constructor(
    private readonly repo: DomainRepository,
    private readonly options?: { enforceOpenHours?: boolean; simSpeed?: number; now?: () => Date }
  ) {}

  private getNow(): Date {
    return this.options?.now ? this.options.now() : new Date();
  }

  private async requireUser(userId: string): Promise<UserProfile> {
    const user = await this.repo.getUserById(userId);
    if (!user) {
      throw new DomainError(
        "UNAUTHORIZED",
        "User account not found.",
        "Authenticate with a valid session or MCP bearer token.",
        401
      );
    }
    return user;
  }

  async resolveUserAddress(user: UserProfile, cityOverride?: string): Promise<ResolvedAddress> {
    if (
      user.addressLat !== null &&
      user.addressLng !== null &&
      user.addressLabel &&
      !cityOverride
    ) {
      return {
        label: user.addressLabel,
        lat: user.addressLat,
        lng: user.addressLng,
        isCityCentroid: false,
      };
    }

    const city = cityOverride ?? user.city;
    const cityRestaurants = await this.repo.listRestaurantsByCity(city);
    if (cityRestaurants.length === 0) {
      throw new DomainError(
        "NOT_FOUND",
        `No restaurants found in city "${city}".`,
        "Choose one of: Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune.",
        404
      );
    }

    const avgLat = cityRestaurants.reduce((s, r) => s + r.lat, 0) / cityRestaurants.length;
    const avgLng = cityRestaurants.reduce((s, r) => s + r.lng, 0) / cityRestaurants.length;
    return {
      label: `${city} city center`,
      lat: Number(avgLat.toFixed(5)),
      lng: Number(avgLng.toFixed(5)),
      isCityCentroid: true,
    };
  }

  private isEffectivelyOpen(r: RestaurantRecord, now: Date): boolean {
    if (!r.isOpen) return false;
    const enforce = this.options?.enforceOpenHours ?? process.env.ENFORCE_OPEN_HOURS === "true";
    if (!enforce) return true;
    return isRestaurantOpenAt(r.openHours, now);
  }

  async searchRestaurants(
    userId: string,
    input: SearchRestaurantsInput
  ): Promise<SearchRestaurantsResult> {
    const user = await this.requireUser(userId);
    const now = this.getNow();
    const city = input.city ?? user.city;
    const address = await this.resolveUserAddress(user, city);
    const cart = await this.repo.getCartByUserId(userId);
    const constraints = mergeConstraints(
      user,
      cart?.constraints,
      input.veg ? { diet: "veg" } : undefined
    );
    const effectiveDiet = constraints.diet ?? user.diet;
    const effectiveBudget =
      input.maxPrice !== undefined
        ? getEffectiveBudget(user.budgetRupees, { ...constraints, maxBudget: input.maxPrice })
        : getEffectiveBudget(user.budgetRupees, constraints);

    const allInCity = await this.repo.listRestaurantsByCity(city);
    const cuisineFilter = input.cuisine?.trim().toLowerCase();
    const queryFilter = input.query?.trim().toLowerCase();

    const candidateRestaurants = allInCity.filter((r) => {
      if (!this.isEffectivelyOpen(r, now)) return false;
      if (input.minRating !== undefined && r.rating < input.minRating) return false;
      if (cuisineFilter && !r.cuisine.toLowerCase().includes(cuisineFilter)) return false;
      return true;
    });

    const dishesByRestaurant = new Map<string, DishRecord[]>();
    const allDishes = await this.repo.listDishesByRestaurantIds(
      candidateRestaurants.map((r) => r.id)
    );
    for (const d of allDishes) {
      const list = dishesByRestaurant.get(d.restaurantId) ?? [];
      list.push(d);
      dishesByRestaurant.set(d.restaurantId, list);
    }

    const matches: SearchRestaurantMatch[] = [];
    let safetyFilteredCount = 0;
    let totalMatchingQueryCount = 0;
    let closestOverBudget: SearchRestaurantsResult["closestOverBudgetOption"] = null;

    for (const r of candidateRestaurants) {
      const rDishes = dishesByRestaurant.get(r.id) ?? [];
      const restaurantMatchesQuery =
        !queryFilter ||
        r.name.toLowerCase().includes(queryFilter) ||
        r.cuisine.toLowerCase().includes(queryFilter);

      const safeDishesForRestaurant: Array<DishRecord & { estimatedTotalWithFees: number }> = [];

      for (const d of rDishes) {
        const dishMatchesQuery =
          !queryFilter ||
          restaurantMatchesQuery ||
          d.name.toLowerCase().includes(queryFilter);
        if (!dishMatchesQuery) continue;
        if (input.spiceLevel !== undefined && d.spiceLevel !== input.spiceLevel) continue;
        totalMatchingQueryCount++;

        if (!isDishSafe(d, user, constraints)) {
          safetyFilteredCount++;
          continue;
        }

        const eta = calculateEtaMinutes(d.prepMinutes, r.lat, r.lng, address.lat, address.lng);
        if (input.maxEta !== undefined && eta > input.maxEta) continue;

        const breakdown = calculatePriceBreakdown(d.price);
        if (effectiveBudget !== null && breakdown.totalRupees > effectiveBudget) {
          const overBy = breakdown.totalRupees - effectiveBudget;
          if (!closestOverBudget || overBy < closestOverBudget.overBudgetBy) {
            closestOverBudget = {
              restaurant: toPublicRestaurant(r),
              dish: d,
              estimatedTotal: breakdown.totalRupees,
              overBudgetBy: overBy,
              etaMinutes: eta,
            };
          }
          continue;
        }

        safeDishesForRestaurant.push({
          ...d,
          estimatedTotalWithFees: breakdown.totalRupees,
        });
      }

      if (safeDishesForRestaurant.length > 0) {
        safeDishesForRestaurant.sort(
          (a, b) => b.rating - a.rating || a.price - b.price
        );
        const minEta = Math.min(
          ...safeDishesForRestaurant.map((d) =>
            calculateEtaMinutes(d.prepMinutes, r.lat, r.lng, address.lat, address.lng)
          )
        );
        matches.push({
          restaurant: toPublicRestaurant(r),
          etaMinutes: minEta,
          dishes: safeDishesForRestaurant.slice(0, 6),
        });
      }
    }

    matches.sort((a, b) => b.restaurant.rating - a.restaurant.rating || a.etaMinutes - b.etaMinutes);

    if (matches.length === 0) {
      let reason = "no_matching_restaurants_or_dishes";
      let eventType: "search_no_result" | "search_unmet_budget" | "search_unmet_safety" =
        "search_no_result";
      let message = "No matching safe dishes were found for your filters.";

      if (closestOverBudget) {
        eventType = "search_unmet_budget";
        reason = `over_budget_by_${closestOverBudget.overBudgetBy}`;
        message = `No options fit within your budget of ₹${effectiveBudget}. Closest option is "${closestOverBudget.dish.name}" from ${closestOverBudget.restaurant.name} at ₹${closestOverBudget.estimatedTotal} (₹${closestOverBudget.overBudgetBy} over budget).`;
      } else if (totalMatchingQueryCount > 0 && safetyFilteredCount > 0) {
        eventType = "search_unmet_safety";
        reason = "filtered_by_diet_or_allergens";
        message = `Matching dishes were excluded because of your diet (${effectiveDiet}) or allergen restrictions.`;
      }

      await this.repo.logEvent({
        eventType,
        city,
        reason,
        meta: {
          cuisine: input.cuisine ?? null,
          query: input.query ?? null,
          maxPrice: effectiveBudget,
          maxEta: input.maxEta ?? null,
          spiceLevel: input.spiceLevel ?? null,
        },
        isSynthetic: false,
      });

      return {
        city,
        effectiveDiet,
        effectiveBudgetRupees: effectiveBudget,
        results: [],
        closestOverBudgetOption: closestOverBudget,
        message,
      };
    }

    return {
      city,
      effectiveDiet,
      effectiveBudgetRupees: effectiveBudget,
      results: matches.slice(0, input.limit ?? 10),
      closestOverBudgetOption: null,
    };
  }

  async getMenu(
    userId: string,
    restaurantId: string
  ): Promise<{
    restaurant: PublicRestaurant;
    effectiveDiet: string;
    dishes: DishRecord[];
    filteredOutCount: number;
  }> {
    const user = await this.requireUser(userId);
    const restaurant = await this.repo.getRestaurantById(restaurantId);
    if (!restaurant) {
      throw new DomainError(
        "NOT_FOUND",
        `Restaurant "${restaurantId}" was not found.`,
        "Use search_restaurants to find valid restaurant IDs.",
        404
      );
    }

    const cart = await this.repo.getCartByUserId(userId);
    const allDishes = await this.repo.listDishesByRestaurant(restaurantId);
    const safeDishes = allDishes.filter((d) => isDishSafe(d, user, cart?.constraints));
    safeDishes.sort((a, b) => b.rating - a.rating || a.price - b.price);

    return {
      restaurant: toPublicRestaurant(restaurant),
      effectiveDiet: cart?.constraints.diet ?? user.diet,
      dishes: safeDishes,
      filteredOutCount: allDishes.length - safeDishes.length,
    };
  }

  private async buildCartView(user: UserProfile, cart: CartRecord | null): Promise<CartView> {
    const effectiveBudget = getEffectiveBudget(user.budgetRupees, cart?.constraints);
    if (!cart || !cart.restaurantId || cart.items.length === 0) {
      return {
        restaurant: null,
        items: [],
        constraints: cart?.constraints ?? {},
        subtotalRupees: 0,
        deliveryFeeRupees: 0,
        taxRupees: 0,
        totalRupees: 0,
        etaMinutes: null,
        effectiveBudgetRupees: effectiveBudget,
        overBudgetBy: 0,
      };
    }

    const restaurant = await this.repo.getRestaurantById(cart.restaurantId);
    if (!restaurant) {
      throw new DomainError(
        "NOT_FOUND",
        "Restaurant on your cart no longer exists.",
        "Clear your cart and search again.",
        404
      );
    }

    const lines: CartLineView[] = [];
    let subtotal = 0;
    let maxPrep = 0;

    for (const item of cart.items) {
      const dish = await this.repo.getDishById(item.dishId);
      if (!dish) continue;
      const lineTotal = dish.price * item.quantity;
      subtotal += lineTotal;
      if (dish.prepMinutes > maxPrep) maxPrep = dish.prepMinutes;
      lines.push({
        dishId: dish.id,
        name: dish.name,
        price: dish.price,
        quantity: item.quantity,
        lineTotal,
        prepMinutes: dish.prepMinutes,
        vegType: dish.vegType,
        jainFriendly: dish.jainFriendly,
        spiceLevel: dish.spiceLevel,
        allergens: dish.allergens,
      });
    }

    const pricing = calculatePriceBreakdown(subtotal);
    const address = await this.resolveUserAddress(user, restaurant.city);
    const eta =
      lines.length > 0
        ? calculateEtaMinutes(maxPrep, restaurant.lat, restaurant.lng, address.lat, address.lng)
        : null;
    const overBudgetBy =
      effectiveBudget !== null && pricing.totalRupees > effectiveBudget
        ? pricing.totalRupees - effectiveBudget
        : 0;

    return {
      restaurant: toPublicRestaurant(restaurant),
      items: lines,
      constraints: cart.constraints,
      ...pricing,
      etaMinutes: eta,
      effectiveBudgetRupees: effectiveBudget,
      overBudgetBy,
    };
  }

  async addToCart(
    userId: string,
    input: {
      dishId: string;
      quantity: number;
      constraints?: CartConstraints;
      replaceCart?: boolean;
    }
  ): Promise<CartView> {
    const user = await this.requireUser(userId);
    if (!Number.isInteger(input.quantity) || input.quantity < 0 || input.quantity > 50) {
      throw new DomainError(
        "INVALID_QUANTITY",
        "Quantity must be a whole number between 0 and 50.",
        "Provide a valid quantity (0 removes the item from the cart).",
        400
      );
    }

    const dish = await this.repo.getDishById(input.dishId);
    if (!dish) {
      throw new DomainError(
        "NOT_FOUND",
        `Dish "${input.dishId}" was not found.`,
        "Use search_restaurants or get_menu to find valid dish IDs.",
        404
      );
    }

    const existingCart = await this.repo.getCartByUserId(userId);
    const mergedConstraints = mergeConstraints(
      user,
      existingCart?.constraints,
      input.constraints
    );

    if (input.quantity === 0) {
      if (!existingCart) return this.buildCartView(user, null);
      const nextItems = existingCart.items.filter((i) => i.dishId !== dish.id);
      const updated = await this.repo.saveCart({
        userId,
        restaurantId: nextItems.length > 0 ? existingCart.restaurantId : null,
        constraints: mergedConstraints,
        items: nextItems,
      });
      await this.repo.voidUnusedConfirmationsForUser(userId, this.getNow());
      return this.buildCartView(user, updated);
    }

    const restaurant = await this.repo.getRestaurantById(dish.restaurantId);
    if (!restaurant) {
      throw new DomainError(
        "NOT_FOUND",
        `Restaurant "${dish.restaurantId}" for dish "${dish.id}" was not found.`,
        "Search for another dish.",
        404
      );
    }

    // Safety invariant: check restaurant open, allergens, and diet at add_to_cart
    assertRestaurantOpen(restaurant, {
      enforceOpenHours: this.options?.enforceOpenHours,
      now: this.getNow(),
    });
    assertDishSafeForUser(dish, user, mergedConstraints);

    // Single restaurant per cart
    let nextItems = existingCart?.items ? [...existingCart.items] : [];
    let nextRestaurantId = existingCart?.restaurantId ?? dish.restaurantId;

    if (
      existingCart &&
      existingCart.restaurantId &&
      existingCart.restaurantId !== dish.restaurantId &&
      existingCart.items.length > 0
    ) {
      if (!input.replaceCart) {
        throw new DomainError(
          "DIFFERENT_RESTAURANT",
          `Your cart already contains items from restaurant ${existingCart.restaurantId}. Cannot add "${dish.name}" from ${restaurant.name} (${restaurant.id}).`,
          "Ask the user if they want to replace their cart, then retry with replaceCart: true.",
          409
        );
      }
      nextItems = [];
      nextRestaurantId = dish.restaurantId;
    }

    const idx = nextItems.findIndex((i) => i.dishId === dish.id);
    if (idx >= 0) {
      nextItems[idx] = { dishId: dish.id, quantity: input.quantity };
    } else {
      nextItems.push({ dishId: dish.id, quantity: input.quantity });
    }

    const saved = await this.repo.saveCart({
      userId,
      restaurantId: nextRestaurantId,
      constraints: mergedConstraints,
      items: nextItems,
    });

    // Any cart change voids existing confirmations
    await this.repo.voidUnusedConfirmationsForUser(userId, this.getNow());
    return this.buildCartView(user, saved);
  }

  async viewCart(userId: string): Promise<CartView> {
    const user = await this.requireUser(userId);
    const cart = await this.repo.getCartByUserId(userId);
    return this.buildCartView(user, cart);
  }

  async previewOrder(userId: string): Promise<PreviewOrderResult> {
    const user = await this.requireUser(userId);
    const now = this.getNow();
    const cart = await this.repo.getCartByUserId(userId);
    if (!cart || !cart.restaurantId || cart.items.length === 0) {
      throw new DomainError(
        "EMPTY_CART",
        "Your cart is empty.",
        "Add at least one safe dish to your cart before previewing an order.",
        400
      );
    }

    const restaurant = await this.repo.getRestaurantById(cart.restaurantId);
    if (!restaurant) {
      throw new DomainError("NOT_FOUND", "Restaurant not found.", "Start a new cart.", 404);
    }

    // Re-check restaurant open + every dish safety invariant at preview_order
    assertRestaurantOpen(restaurant, {
      enforceOpenHours: this.options?.enforceOpenHours,
      now,
    });

    for (const item of cart.items) {
      const dish = await this.repo.getDishById(item.dishId);
      if (!dish) {
        throw new DomainError("NOT_FOUND", `Dish "${item.dishId}" not found.`, "Update your cart.", 404);
      }
      assertDishSafeForUser(dish, user, cart.constraints);
    }

    const view = await this.buildCartView(user, cart);
    const address = await this.resolveUserAddress(user, restaurant.city);
    const cartHash = computeCartHash({
      userId,
      items: cart.items,
      address: { lat: address.lat, lng: address.lng, label: address.label },
      totalRupees: view.totalRupees,
    });

    await this.repo.voidUnusedConfirmationsForUser(userId, now);

    const confirmationId = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(now.getTime() + CONFIRMATION_TTL_MS);
    const needsHighValueConfirmation = view.totalRupees > HIGH_VALUE_THRESHOLD_RUPEES;

    await this.repo.createConfirmation({
      id: confirmationId,
      userId,
      cartHash,
      totalRupees: view.totalRupees,
      needsHighValueConfirmation,
      overBudgetBy: view.overBudgetBy,
      expiresAt,
    });

    await this.repo.logEvent({
      eventType: "cart_preview",
      city: restaurant.city,
      meta: {
        restaurantId: restaurant.id,
        cuisine: restaurant.cuisine,
        totalRupees: view.totalRupees,
        needsHighValueConfirmation,
        overBudgetBy: view.overBudgetBy,
      },
      isSynthetic: false,
    });

    return {
      ...view,
      confirmationId,
      expiresAt: expiresAt.toISOString(),
      needsHighValueConfirmation,
      address,
    };
  }

  async placeOrder(
    userId: string,
    input: {
      confirmationId: string;
      confirmHighValue?: boolean;
      confirmOverBudget?: boolean;
    }
  ): Promise<TrackOrderResult> {
    const user = await this.requireUser(userId);
    const now = this.getNow();

    if (!input.confirmationId || input.confirmationId.trim().length === 0) {
      throw new DomainError(
        "INVALID_CONFIRMATION",
        "A valid confirmation_id from preview_order is required.",
        "Call preview_order first and show the summary to the user.",
        400
      );
    }

    const confirmation = await this.repo.getConfirmationById(input.confirmationId);
    if (!confirmation || confirmation.userId !== userId) {
      // Scope by user_id: another user's id returns not found
      throw new DomainError(
        "NOT_FOUND",
        "Confirmation ID was not found.",
        "Call preview_order to obtain a fresh confirmation ID.",
        404
      );
    }

    if (confirmation.usedAt) {
      throw new DomainError(
        "CONFIRMATION_REUSED",
        "This confirmation ID has already been used to place an order.",
        "Call preview_order if you want to place a new order.",
        409
      );
    }

    if (confirmation.voidedAt) {
      throw new DomainError(
        "CONFIRMATION_STALE",
        "This confirmation ID is no longer valid because your cart changed.",
        "Call preview_order again to review the updated cart.",
        409
      );
    }

    if (confirmation.expiresAt.getTime() <= now.getTime()) {
      throw new DomainError(
        "CONFIRMATION_EXPIRED",
        "This confirmation ID has expired (valid for 5 minutes).",
        "Call preview_order again to get a new confirmation ID.",
        409
      );
    }

    const cart = await this.repo.getCartByUserId(userId);
    if (!cart || !cart.restaurantId || cart.items.length === 0) {
      throw new DomainError(
        "EMPTY_CART",
        "Your cart is empty.",
        "Add items and call preview_order before placing an order.",
        400
      );
    }

    const restaurant = await this.repo.getRestaurantById(cart.restaurantId);
    if (!restaurant) {
      throw new DomainError("NOT_FOUND", "Restaurant not found.", "Start a new cart.", 404);
    }

    // Safety invariant #1, #2, closed check at place_order
    assertRestaurantOpen(restaurant, {
      enforceOpenHours: this.options?.enforceOpenHours,
      now,
    });

    const itemsSnapshot: OrderRecord["itemsSnapshot"] = [];
    for (const item of cart.items) {
      const dish = await this.repo.getDishById(item.dishId);
      if (!dish) {
        throw new DomainError("NOT_FOUND", `Dish "${item.dishId}" not found.`, "Update your cart.", 404);
      }
      assertDishSafeForUser(dish, user, cart.constraints);
      itemsSnapshot.push({
        dishId: dish.id,
        name: dish.name,
        price: dish.price,
        quantity: item.quantity,
        prepMinutes: dish.prepMinutes,
        vegType: dish.vegType,
        spiceLevel: dish.spiceLevel,
      });
    }

    const view = await this.buildCartView(user, cart);
    const address = await this.resolveUserAddress(user, restaurant.city);
    const currentHash = computeCartHash({
      userId,
      items: cart.items,
      address: { lat: address.lat, lng: address.lng, label: address.label },
      totalRupees: view.totalRupees,
    });

    if (currentHash !== confirmation.cartHash || view.totalRupees !== confirmation.totalRupees) {
      throw new DomainError(
        "CONFIRMATION_STALE",
        "Your cart, address, or total changed after preview_order.",
        "Call preview_order again and confirm the updated summary.",
        409
      );
    }

    if (confirmation.needsHighValueConfirmation && !input.confirmHighValue) {
      throw new DomainError(
        "NEEDS_HIGH_VALUE_CONFIRMATION",
        `Order total ₹${view.totalRupees} exceeds ₹${HIGH_VALUE_THRESHOLD_RUPEES} and requires explicit high-value confirmation.`,
        "Ask the user for a second confirmation and retry with confirm_high_value: true.",
        400
      );
    }

    if (confirmation.overBudgetBy > 0 && !input.confirmOverBudget) {
      throw new DomainError(
        "OVER_BUDGET",
        `Order total ₹${view.totalRupees} is ₹${confirmation.overBudgetBy} over your budget.`,
        "Tell the user how much it is over budget and retry only if they explicitly pass confirm_over_budget: true.",
        400
      );
    }

    const created = await this.repo.consumeConfirmationAndCreateOrder({
      userId,
      confirmationId: confirmation.id,
      now,
      expectedCartHash: currentHash,
      order: {
        userId,
        restaurantId: restaurant.id,
        confirmationId: confirmation.id,
        itemsSnapshot,
        subtotalRupees: view.subtotalRupees,
        deliveryFeeRupees: view.deliveryFeeRupees,
        taxRupees: view.taxRupees,
        totalRupees: view.totalRupees,
        etaMinutes: view.etaMinutes ?? 30,
        addressSnapshot: address,
        isSynthetic: false,
      },
    });

    if (!created) {
      throw new DomainError(
        "CONFIRMATION_REUSED",
        "This confirmation ID was already consumed by another request.",
        "Do not retry the same confirmation ID; check your orders first.",
        409
      );
    }

    await this.repo.logEvent({
      eventType: "order_placed",
      city: restaurant.city,
      meta: {
        orderId: created.id,
        restaurantId: restaurant.id,
        cuisine: restaurant.cuisine,
        totalRupees: created.totalRupees,
        subtotalRupees: created.subtotalRupees,
        deliveryFeeRupees: created.deliveryFeeRupees,
      },
      isSynthetic: false,
    });

    const status = deriveOrderStatus(created.placedAt, created.cancelledAt, now, this.options?.simSpeed);
    return {
      orderId: created.id,
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      status,
      canCancel: canCancelStatus(status),
      items: created.itemsSnapshot,
      subtotalRupees: created.subtotalRupees,
      deliveryFeeRupees: created.deliveryFeeRupees,
      taxRupees: created.taxRupees,
      totalRupees: created.totalRupees,
      etaMinutes: created.etaMinutes,
      address: created.addressSnapshot,
      placedAt: created.placedAt.toISOString(),
      cancelledAt: created.cancelledAt ? created.cancelledAt.toISOString() : null,
    };
  }

  async trackOrder(userId: string, orderId: string): Promise<TrackOrderResult> {
    await this.requireUser(userId);
    const order = await this.repo.getOrderByIdForUser(orderId, userId);
    if (!order) {
      throw new DomainError(
        "NOT_FOUND",
        `Order "${orderId}" was not found.`,
        "Check the order ID and make sure it belongs to your account.",
        404
      );
    }
    const restaurant = await this.repo.getRestaurantById(order.restaurantId);
    const status = deriveOrderStatus(
      order.placedAt,
      order.cancelledAt,
      this.getNow(),
      this.options?.simSpeed
    );
    return {
      orderId: order.id,
      restaurantId: order.restaurantId,
      restaurantName: restaurant?.name ?? order.restaurantId,
      status,
      canCancel: canCancelStatus(status),
      items: order.itemsSnapshot,
      subtotalRupees: order.subtotalRupees,
      deliveryFeeRupees: order.deliveryFeeRupees,
      taxRupees: order.taxRupees,
      totalRupees: order.totalRupees,
      etaMinutes: order.etaMinutes,
      address: order.addressSnapshot,
      placedAt: order.placedAt.toISOString(),
      cancelledAt: order.cancelledAt ? order.cancelledAt.toISOString() : null,
    };
  }

  async cancelOrder(userId: string, orderId: string): Promise<TrackOrderResult> {
    await this.requireUser(userId);
    const order = await this.repo.getOrderByIdForUser(orderId, userId);
    if (!order) {
      throw new DomainError(
        "NOT_FOUND",
        `Order "${orderId}" was not found.`,
        "Check the order ID and make sure it belongs to your account.",
        404
      );
    }

    const now = this.getNow();
    const status = deriveOrderStatus(order.placedAt, order.cancelledAt, now, this.options?.simSpeed);
    if (!canCancelStatus(status)) {
      throw new DomainError(
        "CANNOT_CANCEL",
        `Order "${orderId}" cannot be cancelled while in status ${status}.`,
        "Orders can only be cancelled in PLACED or ACCEPTED status.",
        409
      );
    }

    const cancelled = await this.repo.cancelOrderForUser(orderId, userId, now);
    if (!cancelled) {
      throw new DomainError("NOT_FOUND", `Order "${orderId}" was not found.`, "Check the order ID.", 404);
    }

    const restaurant = await this.repo.getRestaurantById(cancelled.restaurantId);
    await this.repo.logEvent({
      eventType: "order_cancelled",
      city: restaurant?.city ?? null,
      meta: { orderId: cancelled.id },
      isSynthetic: cancelled.isSynthetic,
    });

    return {
      orderId: cancelled.id,
      restaurantId: cancelled.restaurantId,
      restaurantName: restaurant?.name ?? cancelled.restaurantId,
      status: "CANCELLED",
      canCancel: false,
      items: cancelled.itemsSnapshot,
      subtotalRupees: cancelled.subtotalRupees,
      deliveryFeeRupees: cancelled.deliveryFeeRupees,
      taxRupees: cancelled.taxRupees,
      totalRupees: cancelled.totalRupees,
      etaMinutes: cancelled.etaMinutes,
      address: cancelled.addressSnapshot,
      placedAt: cancelled.placedAt.toISOString(),
      cancelledAt: cancelled.cancelledAt ? cancelled.cancelledAt.toISOString() : null,
    };
  }
}
