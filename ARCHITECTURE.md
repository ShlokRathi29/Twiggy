# Twiggy Genie — Architecture

```mermaid
flowchart LR
  User["Customer Browser (/)"] --> Chat["POST /api/chat"]
  External["Claude / Cursor / Inspector"] --> MCP["POST /mcp (Streamable HTTP)"]
  Chat -->|"MCP Client + Bearer Token"| MCP
  MCP --> Domain["src/domain/ (Safety & Business Rules)"]
  Reorder["POST /api/orders/reorder"] --> Domain
  Admin["Admin Portal (/admin)"] --> Insights["GET /api/insights"]
  Domain --> Repo["src/db/repo.ts (Drizzle ORM)"]
  Repo --> Neon["Neon Postgres"]
  Insights --> Neon
```

## Layer Separation
- **`src/domain/`** — Pure business and safety rules shared by every entrypoint:
  - `safety.ts` — allergen blocking, diet hierarchy (`jain` > `veg` > `eggetarian` > `nonveg`), constraint tightening, open-hours IST cross-midnight check, profile-loosening detector, explicit-yes parser (including Hinglish).
  - `pricing.ts` — subtotal + ₹25 delivery fee + 5% tax (rounded), Haversine ETA (25 km/h), SHA-256 cart hash, derived order lifecycle (`PLACED` → `ACCEPTED` → `PREPARING` → `OUT_FOR_DELIVERY` → `DELIVERED`), cancel rules.
  - `service.ts` — all 8 commerce operations + unmet-demand and funnel event logging.
  - `auth.ts` — bcrypt password hashing, 32-byte random opaque token generation, SHA-256 token hashing, timing-safe comparison.
- **`src/mcp/server.ts` & `src/app/mcp/route.ts`** — Thin MCP wrapper with `enableJsonResponse: true` for reliable serverless stateless execution. Strips restaurant `description` fields before leaving the domain layer.
- **`src/app/api/chat/route.ts`** — Reaches commerce **exclusively via `/mcp`** as an official MCP client. Enforces server-side `chatConfirmSignals` so the model can never forge a user's explicit confirmation (including a second yes above ₹2,000). Compacts verbose search/menu payloads strictly for the LLM to stay under free-tier token limits while leaving `/mcp` full-fidelity.
- **`src/db/schema.ts`** — Neon Postgres tables: `users`, `sessions`, `mcp_tokens`, `restaurants`, `dishes`, `carts`, `cart_items`, `confirmations`, `orders`, `events`, `chat_confirm_signals`.
- **`src/app/api/insights/route.ts`** — Password-protected aggregate analytics (no PII or named allergens), synthetic demo order toggle, and rule-based profit recommendations.
- **SEO & Production Hygiene:** `src/lib/seo.ts`, `src/app/sitemap.ts`, `src/app/robots.ts`, `public/llms.txt`, `src/app/icon.tsx`, `src/app/opengraph-image.tsx`, `src/app/not-found.tsx`, `src/components/Breadcrumbs.tsx`, and `productionBrowserSourceMaps: false` in `next.config.ts`.
