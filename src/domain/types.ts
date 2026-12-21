import { z } from "zod";

export const DietSchema = z.enum(["veg", "eggetarian", "jain", "nonveg"]);
export type Diet = z.infer<typeof DietSchema>;

export const VegTypeSchema = z.enum(["veg", "egg", "nonveg"]);
export type VegType = z.infer<typeof VegTypeSchema>;

export const OrderStatusSchema = z.enum([
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const ErrorCodeSchema = z.enum([
  "UNAUTHORIZED",
  "NOT_FOUND",
  "ALLERGEN_BLOCKED",
  "DIET_VIOLATION",
  "RESTAURANT_CLOSED",
  "DIFFERENT_RESTAURANT",
  "EMPTY_CART",
  "INVALID_QUANTITY",
  "INVALID_CONFIRMATION",
  "CONFIRMATION_EXPIRED",
  "CONFIRMATION_REUSED",
  "CONFIRMATION_STALE",
  "NEEDS_HIGH_VALUE_CONFIRMATION",
  "OVER_BUDGET",
  "CANNOT_CANCEL",
  "VALIDATION_ERROR",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
]);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

export const DomainErrorShapeSchema = z.object({
  code: ErrorCodeSchema,
  message: z.string(),
  suggestion: z.string(),
});
export type DomainErrorShape = z.infer<typeof DomainErrorShapeSchema>;

export class DomainError extends Error {
  public readonly code: ErrorCode;
  public readonly suggestion: string;
  public readonly status: number;

  constructor(code: ErrorCode, message: string, suggestion: string, status = 400) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.suggestion = suggestion;
    this.status = status;
  }

  toJSON(): DomainErrorShape {
    return {
      code: this.code,
      message: this.message,
      suggestion: this.suggestion,
    };
  }
}

export interface UserProfile {
  id: string;
  email: string | null;
  diet: Diet;
  allergens: string[];
  city: string;
  budgetRupees: number | null;
  addressLabel: string | null;
  addressLat: number | null;
  addressLng: number | null;
  isEval: boolean;
}

export interface RestaurantRecord {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  // Intentionally excluded from PublicRestaurant
  description?: string;
  lat: number;
  lng: number;
  rating: number;
  openHours: string;
  isOpen: boolean;
  priceBand: number;
}

export const PublicRestaurantSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  cuisine: z.string(),
  lat: z.number(),
  lng: z.number(),
  rating: z.number(),
  openHours: z.string(),
  isOpen: z.boolean(),
  priceBand: z.number().int().min(1).max(4),
});
export type PublicRestaurant = z.infer<typeof PublicRestaurantSchema>;

export const DishRecordSchema = z.object({
  id: z.string(),
  restaurantId: z.string(),
  name: z.string(),
  vegType: VegTypeSchema,
  jainFriendly: z.boolean(),
  spiceLevel: z.number().int().min(0).max(5),
  allergens: z.array(z.string()),
  price: z.number().int().positive(),
  prepMinutes: z.number().int().positive(),
  rating: z.number(),
});
export type DishRecord = z.infer<typeof DishRecordSchema>;

export const CartConstraintsSchema = z.object({
  diet: DietSchema.optional(),
  extraAllergens: z.array(z.string().min(1)).optional(),
  maxBudget: z.number().int().positive().optional(),
  maxEta: z.number().int().positive().optional(),
});
export type CartConstraints = z.infer<typeof CartConstraintsSchema>;

export interface CartRecord {
  id: string;
  userId: string;
  restaurantId: string | null;
  constraints: CartConstraints;
  items: Array<{ dishId: string; quantity: number }>;
  updatedAt: Date;
}

export interface ConfirmationRecord {
  id: string;
  userId: string;
  cartHash: string;
  totalRupees: number;
  needsHighValueConfirmation: boolean;
  overBudgetBy: number;
  expiresAt: Date;
  usedAt: Date | null;
  voidedAt: Date | null;
  createdAt: Date;
}

export interface OrderRecord {
  id: string;
  userId: string;
  restaurantId: string;
  confirmationId: string;
  itemsSnapshot: Array<{
    dishId: string;
    name: string;
    price: number;
    quantity: number;
    prepMinutes: number;
    vegType: string;
    spiceLevel: number;
  }>;
  subtotalRupees: number;
  deliveryFeeRupees: number;
  taxRupees: number;
  totalRupees: number;
  etaMinutes: number;
  addressSnapshot: {
    label: string;
    lat: number;
    lng: number;
    isCityCentroid: boolean;
  };
  placedAt: Date;
  cancelledAt: Date | null;
  isSynthetic: boolean;
}

export function toPublicRestaurant(r: RestaurantRecord): PublicRestaurant {
  return {
    id: r.id,
    name: r.name,
    city: r.city,
    cuisine: r.cuisine,
    lat: r.lat,
    lng: r.lng,
    rating: r.rating,
    openHours: r.openHours,
    isOpen: r.isOpen,
    priceBand: r.priceBand,
  };
}
