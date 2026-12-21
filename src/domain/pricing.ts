import crypto from "node:crypto";
import type { OrderStatus } from "./types";

export const DEFAULT_DELIVERY_FEE_RUPEES = Number(process.env.DELIVERY_FEE_RUPEES ?? 25);
export const DEFAULT_TAX_RATE = Number(process.env.TAX_RATE ?? 0.05);
export const HIGH_VALUE_THRESHOLD_RUPEES = 2000;
export const CONFIRMATION_TTL_MS = 5 * 60 * 1000;

export interface PriceBreakdown {
  subtotalRupees: number;
  deliveryFeeRupees: number;
  taxRupees: number;
  totalRupees: number;
}

export function calculatePriceBreakdown(
  subtotalRupees: number,
  options?: { deliveryFeeRupees?: number; taxRate?: number }
): PriceBreakdown {
  const deliveryFeeRupees =
    subtotalRupees > 0 ? (options?.deliveryFeeRupees ?? DEFAULT_DELIVERY_FEE_RUPEES) : 0;
  const taxRupees = subtotalRupees > 0 ? Math.round(subtotalRupees * (options?.taxRate ?? DEFAULT_TAX_RATE)) : 0;
  const totalRupees = Math.round(subtotalRupees + deliveryFeeRupees + taxRupees);
  return {
    subtotalRupees: Math.round(subtotalRupees),
    deliveryFeeRupees,
    taxRupees,
    totalRupees,
  };
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function calculateEtaMinutes(
  maxPrepMinutes: number,
  restaurantLat: number,
  restaurantLng: number,
  userLat: number,
  userLng: number
): number {
  const km = haversineKm(restaurantLat, restaurantLng, userLat, userLng);
  // 25 km/h = 2.4 min per km
  return maxPrepMinutes + Math.ceil(km * 2.4);
}

export function computeCartHash(input: {
  userId: string;
  items: Array<{ dishId: string; quantity: number }>;
  address: { lat: number; lng: number; label: string };
  totalRupees: number;
}): string {
  const normalized = {
    userId: input.userId,
    items: [...input.items]
      .sort((a, b) => a.dishId.localeCompare(b.dishId))
      .map((i) => ({ dishId: i.dishId, quantity: i.quantity })),
    address: {
      lat: Number(input.address.lat.toFixed(5)),
      lng: Number(input.address.lng.toFixed(5)),
      label: input.address.label,
    },
    totalRupees: input.totalRupees,
  };
  return crypto.createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}

export function deriveOrderStatus(
  placedAt: Date,
  cancelledAt: Date | null,
  now: Date = new Date(),
  simSpeed: number = Number(process.env.SIM_SPEED ?? 1)
): OrderStatus {
  if (cancelledAt) return "CANCELLED";
  const speed = Number.isFinite(simSpeed) && simSpeed > 0 ? simSpeed : 1;
  const elapsedMinutes = ((now.getTime() - placedAt.getTime()) / 60000) * speed;
  if (elapsedMinutes < 2) return "PLACED";
  if (elapsedMinutes < 5) return "ACCEPTED";
  if (elapsedMinutes < 15) return "PREPARING";
  if (elapsedMinutes < 30) return "OUT_FOR_DELIVERY";
  return "DELIVERED";
}

export function canCancelStatus(status: OrderStatus): boolean {
  return status === "PLACED" || status === "ACCEPTED";
}
