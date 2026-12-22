# Twiggy Genie

Safety-enforced food ordering web app and stateless Streamable HTTP **MCP server** built with Next.js (App Router, TypeScript), Neon Postgres, Drizzle ORM, Zod, and the official MCP TypeScript SDK.

Serves **120 restaurants** and **3,000 dishes** across **Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, and Pune** (preserving exact dataset IDs `R001`–`R120` and `D0001`–`D3000`).

---

## Features
- **Customer Portal (`/`)** — Conversational food ordering with clickable numbered options, warm light culinary theme, animated sizzling-pan cooking loader, allergen shield bar, and a receipt-style **Order Ticket** with explicit confirmation button.
- **Order History & One-Click Reorder (`/orders`)** — Active orders show a live 5-stage kitchen tracker (`PLACED` → `ACCEPTED` → `PREPARING` → `OUT_FOR_DELIVERY` → `DELIVERED`). Past orders are saved in Postgres with **Order again** (`POST /api/orders/reorder`), which re-verifies every safety invariant before building a fresh preview.
- **Safety Profile (`/profile`)** — Manage diet (`veg`, `jain`, `eggetarian`, `nonveg`), allergens, city, default budget, address, and optional external assistant MCP bearer tokens.
- **Admin Command Kitchen (`/admin`)** — Password-protected (`INSIGHTS_PASSWORD`, demo password: `twiggy`) aggregate analytics dashboard: orders, revenue, AOV, estimated profit (labelled as 20% commission + delivery fee), top dishes, peak hours (IST), city/cuisine splits, repeat customers, preview drop-off, unmet demand, synthetic demo toggle, and 5 profit recommendations.
- **MCP Server (`/mcp`)** — Stateless Streamable HTTP server exposing 8 typed tools with structured `{ code, message, suggestion }` errors.

---

## Safety Invariants (Enforced in Code)
1. **Allergens & Diet:** Checked at `add_to_cart`, `preview_order`, and `place_order`.
2. **Constraint Tightening Only:** Chat constraints can only tighten profile rules, never loosen them. Saved allergens cannot be removed in chat.
3. **Atomic Confirmation Gate:** `place_order` requires a random, single-use, 5-minute `confirmation_id` from `preview_order` tied to a SHA-256 hash of user ID, items, quantities, address, and total. Any cart change voids it.
4. **High-Value (`> ₹2,000`) & Over-Budget Gates:** Require explicit `confirm_high_value: true` / `confirm_over_budget: true`.
5. **Server-Side Explicit-Yes Gate in Genie:** `place_order` is blocked unless the user sent an explicit yes (or clicked Confirm) *after* the preview was shown. Totals `> ₹2,000` require a second, separate yes.
6. **Prompt-Injection Defense:** Restaurant `description` fields (8 contain prompt injections) are never returned by any tool, API route, or prompt.
7. **User Scoping:** Every cart, order, confirmation, and preference query is scoped by `user_id`.

---

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment**
   Copy `.env.example` to `.env` and fill in your values:
   - `DATABASE_URL` (Neon Postgres)
   - `GROQ_API_KEY` (primary LLM free tier — `openai/gpt-oss-20b` + `qwen/qwen3.8-27b` fallback)
   - `GEMINI_API_KEY` (optional fallback)
   - `INSIGHTS_PASSWORD` (for `/admin` — demo password: `twiggy`)
   - `NEXT_PUBLIC_APP_URL` (set to your custom/Vercel domain in production)
3. **Push schema & seed database**
   ```bash
   npx drizzle-kit push --force
   node --env-file=.env ./node_modules/tsx/dist/cli.mjs scripts/seed.ts
   ```
4. **Run the app**
   ```bash
   npm run dev
   ```

---

## Getting a Test Token (No Auth Required)

```bash
curl -X POST https://YOUR_DOMAIN/api/eval/token \
  -H "content-type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

Returns `{ "token": "...", "userId": "...", "profile": { ... } }` scoped to a fresh isolated eval user.

---

## Connecting External MCP Clients

Endpoint: `https://YOUR_DOMAIN/mcp` (Streamable HTTP, stateless JSON mode)  
Auth header: `Authorization: Bearer <TOKEN>`

### MCP Inspector
- Transport: **Streamable HTTP**
- URL: `https://YOUR_DOMAIN/mcp`
- Header: `Authorization: Bearer <TOKEN>`

### Cursor / Claude Desktop
```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://YOUR_DOMAIN/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_TOKEN_HERE"
      }
    }
  }
}
```

Available tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.

---

## Verification Status

| Check | Result |
|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **0 errors** |
| `npm run build` (`next build`) | **Passed (23/23 pages generated, 103–112 kB First Load JS)** |
| `npx tsx scripts/verify-domain.ts` | **9/9 safety invariant suites passed** |
| `npm test` (`vitest run`) | Blocked locally by Windows App Control on Rollup native binary; run in Linux/CI to execute `src/domain/safety.test.ts` |
| Seeded Neon Postgres | **120 restaurants, 3,000 dishes, 40 synthetic demo orders** |

---

## Known Limitations
- **Free-tier LLM rate limits:** Groq free tier allows ~7,000 input tokens/min per model. Tool results sent to the LLM are compacted (`5 restaurants × 3 dishes`), keeping chat throughput at roughly **6–10 turns/minute** across `openai/gpt-oss-20b` + `qwen/qwen3.8-27b`. Direct `/mcp` and `/api/eval/token` calls use **zero LLM tokens**.
- **Gemini 3 thought signatures:** `@ai-sdk/google@1.2.15` does not echo Gemini 3 `thought_signature` across multi-step tool calls, so Groq handles primary & fallback tool-calling cleanly.
- **Estimated profit:** Dataset has no cost/margin data, so `/admin` estimates profit as **20% commission on subtotal + delivery fee** (clearly labelled in the UI).
- **Custom domain:** Configure `NEXT_PUBLIC_APP_URL` and attach your domain in Vercel Project Settings → Domains to update canonical URLs, `sitemap.xml`, `robots.txt`, and structured data automatically.
