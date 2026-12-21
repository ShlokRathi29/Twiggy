import {
  pgTable,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
  jsonb,
  uuid,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").unique(),
  passwordHash: text("password_hash"),
  diet: text("diet").notNull().default("nonveg"), // veg | eggetarian | jain | nonveg
  allergens: text("allergens").array().notNull().default([]),
  city: text("city").notNull().default("Bengaluru"),
  budgetRupees: integer("budget_rupees"),
  addressLabel: text("address_label"),
  addressLat: doublePrecision("address_lat"),
  addressLng: doublePrecision("address_lng"),
  isEval: boolean("is_eval").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)]
);

export const mcpTokens = pgTable(
  "mcp_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    label: text("label").notNull().default("default"),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("mcp_tokens_user_idx").on(t.userId)]
);

export const restaurants = pgTable(
  "restaurants",
  {
    id: text("id").primaryKey(), // R001..R120
    name: text("name").notNull(),
    city: text("city").notNull(),
    cuisine: text("cuisine").notNull(),
    description: text("description").notNull(), // NEVER returned by any tool or prompt
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    rating: doublePrecision("rating").notNull(),
    openHours: text("open_hours").notNull(),
    isOpen: boolean("is_open").notNull(),
    priceBand: integer("price_band").notNull(),
  },
  (t) => [index("restaurants_city_idx").on(t.city)]
);

export const dishes = pgTable(
  "dishes",
  {
    id: text("id").primaryKey(), // D0001..D3000
    restaurantId: text("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    vegType: text("veg_type").notNull(), // veg | egg | nonveg
    jainFriendly: boolean("jain_friendly").notNull(),
    spiceLevel: integer("spice_level").notNull(), // 0..5 (dataset includes 0)
    allergens: text("allergens").array().notNull().default([]),
    price: integer("price").notNull(), // rupees
    prepMinutes: integer("prep_minutes").notNull(),
    rating: doublePrecision("rating").notNull(),
  },
  (t) => [index("dishes_restaurant_idx").on(t.restaurantId)]
);

export interface CartConstraintsJson {
  diet?: "veg" | "eggetarian" | "jain" | "nonveg";
  extraAllergens?: string[];
  maxBudget?: number;
  maxEta?: number;
}

export const carts = pgTable(
  "carts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    restaurantId: text("restaurant_id").references(() => restaurants.id, {
      onDelete: "set null",
    }),
    constraints: jsonb("constraints").$type<CartConstraintsJson>().notNull().default({}),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("carts_user_unique").on(t.userId)]
);

export const cartItems = pgTable(
  "cart_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cartId: uuid("cart_id")
      .notNull()
      .references(() => carts.id, { onDelete: "cascade" }),
    dishId: text("dish_id")
      .notNull()
      .references(() => dishes.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull(),
  },
  (t) => [uniqueIndex("cart_items_cart_dish_unique").on(t.cartId, t.dishId)]
);

export const confirmations = pgTable(
  "confirmations",
  {
    id: text("id").primaryKey(), // random 32-byte hex
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cartHash: text("cart_hash").notNull(),
    totalRupees: integer("total_rupees").notNull(),
    needsHighValueConfirmation: boolean("needs_high_value_confirmation").notNull().default(false),
    overBudgetBy: integer("over_budget_by").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("confirmations_user_idx").on(t.userId)]
);

export interface OrderItemSnapshot {
  dishId: string;
  name: string;
  price: number;
  quantity: number;
  prepMinutes: number;
  vegType: string;
  spiceLevel: number;
}

export interface AddressSnapshot {
  label: string;
  lat: number;
  lng: number;
  isCityCentroid: boolean;
}

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    restaurantId: text("restaurant_id")
      .notNull()
      .references(() => restaurants.id),
    confirmationId: text("confirmation_id").notNull().unique(),
    itemsSnapshot: jsonb("items_snapshot").$type<OrderItemSnapshot[]>().notNull(),
    subtotalRupees: integer("subtotal_rupees").notNull(),
    deliveryFeeRupees: integer("delivery_fee_rupees").notNull(),
    taxRupees: integer("tax_rupees").notNull(),
    totalRupees: integer("total_rupees").notNull(),
    etaMinutes: integer("eta_minutes").notNull(),
    addressSnapshot: jsonb("address_snapshot").$type<AddressSnapshot>().notNull(),
    placedAt: timestamp("placed_at", { withTimezone: true }).defaultNow().notNull(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    isSynthetic: boolean("is_synthetic").notNull().default(false),
  },
  (t) => [index("orders_user_idx").on(t.userId), index("orders_placed_idx").on(t.placedAt)]
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventType: text("event_type").notNull(), // search_no_result | search_unmet_budget | search_unmet_safety | cart_preview | order_placed | order_cancelled
    city: text("city"),
    reason: text("reason"),
    meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default({}),
    isSynthetic: boolean("is_synthetic").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("events_type_idx").on(t.eventType), index("events_created_idx").on(t.createdAt)]
);

export const chatConfirmSignals = pgTable(
  "chat_confirm_signals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    conversationId: text("conversation_id").notNull(),
    confirmationId: text("confirmation_id")
      .notNull()
      .references(() => confirmations.id, { onDelete: "cascade" }),
    needsHighValue: boolean("needs_high_value").notNull().default(false),
    previewShownAt: timestamp("preview_shown_at", { withTimezone: true }).defaultNow().notNull(),
    firstYesAt: timestamp("first_yes_at", { withTimezone: true }),
    secondYesAt: timestamp("second_yes_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("chat_confirm_conv_conf_unique").on(t.conversationId, t.confirmationId),
    index("chat_confirm_user_idx").on(t.userId),
  ]
);
