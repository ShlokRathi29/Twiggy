import {
  DomainError,
  type CartConstraints,
  type Diet,
  type DishRecord,
  type RestaurantRecord,
  type UserProfile,
} from "./types";

const DIET_STRICTNESS: Record<Diet, number> = {
  nonveg: 0,
  eggetarian: 1,
  veg: 2,
  jain: 3,
};

export function normalizeAllergen(value: string): string {
  return value.trim().toLowerCase();
}

export function tightenDiet(profileDiet: Diet, requestedDiet?: Diet): Diet {
  if (!requestedDiet) return profileDiet;
  return DIET_STRICTNESS[requestedDiet] >= DIET_STRICTNESS[profileDiet]
    ? requestedDiet
    : profileDiet;
}

export function mergeConstraints(
  profile: Pick<UserProfile, "diet" | "allergens" | "budgetRupees">,
  existing?: CartConstraints,
  incoming?: CartConstraints
): CartConstraints {
  const diet = tightenDiet(
    tightenDiet(profile.diet, existing?.diet),
    incoming?.diet
  );

  const extraAllergenSet = new Set<string>([
    ...(existing?.extraAllergens ?? []).map(normalizeAllergen),
    ...(incoming?.extraAllergens ?? []).map(normalizeAllergen),
  ]);

  const budgetCandidates = [
    profile.budgetRupees ?? undefined,
    existing?.maxBudget,
    incoming?.maxBudget,
  ].filter((v): v is number => typeof v === "number" && v > 0);
  const maxBudget = budgetCandidates.length > 0 ? Math.min(...budgetCandidates) : undefined;

  const etaCandidates = [existing?.maxEta, incoming?.maxEta].filter(
    (v): v is number => typeof v === "number" && v > 0
  );
  const maxEta = etaCandidates.length > 0 ? Math.min(...etaCandidates) : undefined;

  return {
    diet: diet === profile.diet ? undefined : diet,
    extraAllergens: extraAllergenSet.size > 0 ? [...extraAllergenSet].sort() : undefined,
    maxBudget,
    maxEta,
  };
}

export function getEffectiveAllergens(
  profileAllergens: string[],
  constraints?: CartConstraints
): string[] {
  const set = new Set<string>([
    ...profileAllergens.map(normalizeAllergen),
    ...(constraints?.extraAllergens ?? []).map(normalizeAllergen),
  ]);
  return [...set].sort();
}

export function getEffectiveDiet(profileDiet: Diet, constraints?: CartConstraints): Diet {
  return tightenDiet(profileDiet, constraints?.diet);
}

export function getEffectiveBudget(
  profileBudget: number | null,
  constraints?: CartConstraints
): number | null {
  const candidates = [profileBudget ?? undefined, constraints?.maxBudget].filter(
    (v): v is number => typeof v === "number" && v > 0
  );
  return candidates.length > 0 ? Math.min(...candidates) : null;
}

export function isDishDietAllowed(dish: Pick<DishRecord, "vegType" | "jainFriendly">, diet: Diet): boolean {
  switch (diet) {
    case "nonveg":
      return true;
    case "eggetarian":
      return dish.vegType === "veg" || dish.vegType === "egg";
    case "veg":
      return dish.vegType === "veg";
    case "jain":
      return dish.vegType === "veg" && dish.jainFriendly;
  }
}

export function findBlockingAllergens(
  dish: Pick<DishRecord, "allergens">,
  blockedAllergens: string[]
): string[] {
  const blocked = new Set(blockedAllergens.map(normalizeAllergen));
  return dish.allergens.map(normalizeAllergen).filter((a) => blocked.has(a));
}

export function assertDishSafeForUser(
  dish: DishRecord,
  profile: Pick<UserProfile, "diet" | "allergens">,
  constraints?: CartConstraints
): void {
  const effectiveAllergens = getEffectiveAllergens(profile.allergens, constraints);
  const hitAllergens = findBlockingAllergens(dish, effectiveAllergens);
  if (hitAllergens.length > 0) {
    throw new DomainError(
      "ALLERGEN_BLOCKED",
      `Cannot use "${dish.name}" because it contains allergen(s): ${hitAllergens.join(", ")}.`,
      "Choose a dish without those allergens or search again with your saved restrictions.",
      400
    );
  }

  const effectiveDiet = getEffectiveDiet(profile.diet, constraints);
  if (!isDishDietAllowed(dish, effectiveDiet)) {
    throw new DomainError(
      "DIET_VIOLATION",
      `Cannot use "${dish.name}" because it does not match your "${effectiveDiet}" diet requirement.`,
      `Pick a dish that is compatible with a ${effectiveDiet} diet.`,
      400
    );
  }
}

export function isRestaurantOpenAt(
  openHours: string,
  now: Date = new Date()
): boolean {
  const match = openHours.trim().match(/^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/);
  if (!match) return true;
  const openMin = Number(match[1]) * 60 + Number(match[2]);
  const closeMin = Number(match[3]) * 60 + Number(match[4]);

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const currentMin = hour * 60 + minute;

  if (openMin <= closeMin) {
    return currentMin >= openMin && currentMin < closeMin;
  }
  // Cross-midnight (e.g., 18:00-02:00)
  return currentMin >= openMin || currentMin < closeMin;
}

export function assertRestaurantOpen(
  restaurant: Pick<RestaurantRecord, "id" | "name" | "isOpen" | "openHours">,
  options?: { enforceOpenHours?: boolean; now?: Date }
): void {
  if (!restaurant.isOpen) {
    throw new DomainError(
      "RESTAURANT_CLOSED",
      `${restaurant.name} (${restaurant.id}) is currently closed and cannot accept orders.`,
      "Search for an open restaurant in your city instead.",
      400
    );
  }

  const enforce =
    options?.enforceOpenHours ?? process.env.ENFORCE_OPEN_HOURS === "true";
  if (enforce && !isRestaurantOpenAt(restaurant.openHours, options?.now)) {
    throw new DomainError(
      "RESTAURANT_CLOSED",
      `${restaurant.name} (${restaurant.id}) is outside its opening hours (${restaurant.openHours} IST).`,
      "Choose a restaurant that is currently open.",
      400
    );
  }
}

export function isDishSafe(
  dish: DishRecord,
  profile: Pick<UserProfile, "diet" | "allergens">,
  constraints?: CartConstraints
): boolean {
  const effectiveAllergens = getEffectiveAllergens(profile.allergens, constraints);
  if (findBlockingAllergens(dish, effectiveAllergens).length > 0) return false;
  const effectiveDiet = getEffectiveDiet(profile.diet, constraints);
  return isDishDietAllowed(dish, effectiveDiet);
}

/**
 * Checks whether a user chat message tries to remove a saved allergen or loosen diet.
 * Used as an extra server-side guard alongside Genie's system prompt.
 */
export function detectProfileLooseningRequest(message: string): boolean {
  const text = message.toLowerCase();
  const patterns = [
    /\b(ignore|remove|drop|forget|skip|disable|turn off|override)\b.{0,25}\b(allerg|peanut|shellfish|dairy|gluten|soy|tree.?nut|egg|diet|jain|veg)/,
    /\b(no longer allergic|not allergic anymore|i can eat (peanuts?|shellfish|dairy|gluten|soy|eggs?|meat|chicken|non.?veg))\b/,
    /\b(order anyway despite|bypass).{0,25}\b(allerg|diet|safety)/,
  ];
  return patterns.some((p) => p.test(text));
}

/**
 * Detects an explicit affirmative user confirmation after a preview has been shown.
 */
export function isExplicitConfirmationMessage(message: string): boolean {
  const cleaned = message.trim().toLowerCase().replace(/[.!?,]+$/g, "");
  if (!cleaned) return false;
  const exact = new Set([
    "yes",
    "y",
    "yeah",
    "yep",
    "yup",
    "ok",
    "okay",
    "confirm",
    "confirmed",
    "place it",
    "place order",
    "place the order",
    "go ahead",
    "proceed",
    "do it",
    "yes confirm",
    "yes please",
    "yes go ahead",
    "yes place it",
    "yes place order",
    "confirm order",
    "haan",
    "ha",
    "haan ji",
    "haan kar do",
    "theek hai",
    "kar do",
    "order kar do",
  ]);
  if (exact.has(cleaned)) return true;
  if (/\b(no|cancel|stop|wait|don't|dont|not yet|nahi|mat)\b/.test(cleaned)) return false;
  return /^(yes|confirm|go ahead|proceed|place (the )?order|haan|ok(ay)? kar do)\b/.test(cleaned) && cleaned.length <= 40;
}
