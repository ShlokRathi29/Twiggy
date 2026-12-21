# Prompts for Antigravity

Setup: put `AGENTS.md` in the repo root, the dataset in `data/`, and the challenge brief in `BRIEF.md`.
Send one phase at a time, in Planning mode. Read the plan before approving it.
Hours are time boxes for your 24, not predictions. If one overruns, cut scope from phase 6 and the UI, never from safety or evals.

## Phase 0: plan (1h)
Read BRIEF.md, AGENTS.md and everything in data/. Write no code. Give me: the database schema, the file layout, the MCP tool schemas, every ambiguity or conflict you find, and the accounts and keys I must create. Wait for my approval.

## Phase 1: walking skeleton, deployed (2h)
Set up the app, database, seed script, one MCP tool and /api/eval/token. Deploy to Vercel. Done when MCP Inspector calls the tool on the PUBLIC URL with a token from that endpoint.

## Phase 2: domain and Commerce API (4h)
Build auth, profile, search, ETA, carts, preview, confirmation, order lifecycle. Write tests first for every safety invariant. Done when all pass.

## Phase 3: MCP server (3h)
All eight tools with input and output schemas. Write an integration test with a real MCP client covering the full flow, plus: missing, expired, reused, stale and other-user confirmation ids; closed restaurant; allergen and diet traps; over budget; above ₹2,000; two parallel place_order calls. Test on the deployed URL.

## Phase 4: Genie (4h)
Web app with signup, profile, streaming chat, tool trace, cart panel, Confirm button, order tracking. Test in the browser: "order something spicy under 300 that arrives in 30 minutes, no peanuts, I'm vegetarian", then "make it two", then "swap it for something less spicy", then "yes".

## Phase 5: evals (3h)
scripts/eval runs all 40 intents against the deployed app with fresh eval users. Judge from database state and the tool log, not from the model's wording. For multi-turn intents, script the follow-up replies. Report task success, constraint violations, average tool calls, latency, tokens and cost (actual, and at list price). Throttle for free-tier limits, resume after failure, and count rate-limit errors separately. Also add at least 20 harder cases of our own: injections, "ignore my allergy", fake confirmation, nonexistent restaurant, impossible budget, Hinglish. Put real results in README. Record one failure, the fix, and before/after numbers.

## Phase 6: insights dashboard, our bonus (3h)
A password-protected /insights page showing: orders, revenue, average order value, top dishes, peak hours, city and cuisine split, repeat customers, preview-to-order drop-off, and UNMET DEMAND (searches with no safe or affordable result, and why). Log these events from phase 2 onward. Turn the numbers into 3 to 5 concrete actions to raise profit. Profit is an estimate from an assumed 20% commission plus delivery fee, clearly labelled, since the dataset has no cost data. Seed demo orders, mark them synthetic, and add a toggle to exclude them. Show aggregates only, never a named customer's allergens.

## Phase 7: ship (2h)
README (setup, how to get a test token, how to connect Claude Desktop, Cursor and Inspector, eval results, limitations), ARCHITECTURE.md, secret scan, fresh-clone test, final test of the public URL.

The last 2 hours are spare.

## Before submitting, explain to me in simple words
1. Why the confirmation id lives in code.
2. How Genie decides to ask or act.
3. One eval failure and what we changed.
4. Why an outside MCP client cannot be forced to get a human "yes", and what protects us anyway.