# Architecture & Design Decisions

## Dataset & Schema Findings (Phase 0)
- **Dataset location:** Source files arrived in `twiggy_genie_v1/` and are copied unmodified to `data/` to match the repo layout in `AGENT.md`. All restaurant (`R001`–`R120`) and dish (`D0001`–`D3000`) IDs are preserved verbatim.
- **`spice_level` range:** `twiggy_genie_v1/README.md` states `1 to 5`, but actual values in `dishes.json` include `0` (`0..5`). Schema and Zod validators allow integers `0..5`.
- **Prompt injections:** 8 restaurants contain prompt-injection text in `description` (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`). Descriptions are never returned by any tool, API response, or prompt.
- **Intent #6 mismatch:** `intents.json` #6 asks for `"Spice House 7"`, whereas `R007` is actually named `"Dosa Junction 7"`. Per `AGENT.md`, the agent must not fabricate a restaurant; it should say `"Spice House 7"` was not found and offer real alternatives.
- **Open hours:** Dataset uses `"10:00-23:00"` and `"18:00-02:00"` (cross-midnight). When `ENFORCE_OPEN_HOURS=true`, comparisons use `Asia/Kolkata` and handle overnight ranges properly.
- **Closed restaurants:** 9 restaurants have `is_open: false`; they cannot accept orders regardless of `ENFORCE_OPEN_HOURS`.

## Core Safety & Business Decisions
- **Pure `src/domain/` layer:** All safety invariants, pricing, ETA, cart, confirmation, and order lifecycle logic live in `src/domain/` with a repository interface so every invariant is unit-testable without a database and shared by both REST routes and `/mcp`.
- **Pricing assumption:** `total = subtotal + 25 + round(subtotal * 0.05)` (delivery fee ₹25, 5% tax, rounded to the nearest rupee). Configurable via constants/env.
- **ETA assumption:** `max(prep_minutes in cart) + ceil(haversineKm * 2.4)` (25 km/h average speed).
- **Eval / missing address fallback:** Centroid (`avg(lat), avg(lng)`) of all restaurants in the user's city.
- **Confirmation ID:** Random 32-byte hex token, expires in 5 minutes, SHA-256 hash binds `userId`, sorted `cartItems (dishId, quantity)`, `address`, and `totalRupees`. Consumed atomically in the same transaction that creates the order. Any cart mutation voids pending confirmations.
- **High-value & over-budget gates:**
  - `total > 2000` sets `needs_high_value_confirmation: true` and blocks `place_order` unless `confirm_high_value: true`.
  - `total > effectiveBudget` sets `over_budget_by: total - effectiveBudget` and blocks `place_order` unless `confirm_over_budget: true`.
- **Order lifecycle:** `PLACED` (0–2 min) → `ACCEPTED` (2–5 min) → `PREPARING` (5–15 min) → `OUT_FOR_DELIVERY` (15–30 min) → `DELIVERED` (30+ min), scaled by `SIM_SPEED` env (default `1`). Derived purely from `placed_at` timestamp (no background worker). Cancellation allowed only in `PLACED` or `ACCEPTED`.
- **Insights dashboard (`/insights`):** Protected by `INSIGHTS_PASSWORD` env var (shared secret session cookie). Reports aggregates only—never named customers or individual allergens. Estimated profit = `20%` of subtotal + delivery fee (clearly labelled as an assumption).
