# SHRAMIK — codebase audit and upgrade status

Audited from the uploaded `shramik.zip`. This file is the honest state of the repo, not a wish list.

## Architecture found
- **Frontend:** Vite 5 + React 18 + TypeScript + Tailwind 3 + React Router 6 (SPA, PWA with service worker). No Next.js, no server framework.
- **Backend:** Supabase (Postgres + Auth + RLS). `supabase/schema.sql` defines `profiles, centres, memberships, requests` plus generated per-entity tables (machinery, operators, bookings, dispatches, returns, maintenance, quotes, reviews, …) storing each record as `jsonb` with `id` + `chc_id` columns, and three RPCs: `submit_service_request`, `service_request_bundle`, `approve_service_quote`.
- **Modes:** Supabase mode (needs `VITE_SUPABASE_URL` + anon key) or local mode (IndexedDB). Tested only in local mode; the SQL has never been run against a live project (stated in README).
- **Auth:** Supabase Auth email/password + Google (needs provider enabled). No OTP.
- **Deploy:** Vercel static site (`vercel.json` SPA rewrite).

## Working (per source + README; not re-run here, no `npm install` possible offline)
Vendor/CHC workspace: dashboard, bookings with conflict engine and status transitions (`services/scheduling.ts`), machinery, operators, maintenance, dispatch/return, reports, offline queue. Farmer flow: work → field details → quotes → book, with itemised vendor quotes and server-side price lock on approval. Anubhav 3-word review type exists.

## Added in this upgrade
| Item | Where | Verified |
|---|---|---|
| New logo (mark, lockup, PWA icons incl. maskable) | `public/brand/*`, `public/icons/*`, `components/brand/Logo.tsx` | Rendered and viewed; not run in a browser |
| Server-side AI layer: provider fallback, retry/timeout, 429 handling, JSON validation, price-grounding guard | `api/ai.ts`, `api/_lib/ai.ts` | 10 unit tests with mocked fetch pass (`npx tsx scripts/test-ai-layer.ts`); **never called against a real provider** |
| Speech-to-text (Web Speech API, tap to start, editable text, fallback) | `features/farmer/VoiceInput.tsx` | Type-checked against stubs only; needs a Chrome/Android test |
| Text-to-speech (only offered when a Hindi voice exists) | `features/farmer/Speak.tsx` | same |
| Floating farmer assistant on every farmer screen; basic rule mode when no AI | `features/farmer/Assistant.tsx`, `services/assistant.ts` | Not built or run (no node_modules offline) |

**Run `npm install && npm run build` first.** New React files could not be compiled here.

## Free-tier reality check (looked up 28 Nov 2026)
- **OpenRouter:** `:free` models cost $0 but 20 req/min and **50 req/day** per account (1,000/day after $10 lifetime credits). Fine for a demo, thin for judges clicking quickly.
- **Adaption:** OpenAI-compatible endpoint with per-token prices listed by third parties; I found no free tier. Treat as paid until their docs say otherwise.
- **Sarvam:** official docs say ₹100 free credits on signup; STT ~₹30/hour, TTS Bulbul v3 ₹30/10k chars. Not free beyond that, so voice uses the browser's free engines by default.

## Not done (needs real work, in this order)
1. Farmer + vendor **demo accounts/seed + reset script** (needs a Supabase project and service key; keep it out of the browser).
2. **Admin panel, inspector role, asset ID + QR, condition reports, disputes** (new tables + RLS).
3. **Payments** (Razorpay Route eligibility and webhook verification must be checked against their current terms; demo-simulation mode first).
4. Vendor **operator assignment gate** before an operator-assisted booking confirms (Operators page exists; the gate on quote approval is not enforced server-side).
5. **Serviceability filter** by distance/radius on the server (today matching is by category/district in `services/marketplace.ts`).
6. Mobile OTP, Hindi coverage of vendor screens, image upload.
7. LICENSE (MIT proposed; confirm ownership of the stock photos in `public/images` — they are CC BY/CC BY-SA and need attribution).

## Conflict to resolve
`AGENTS.md` says farmer and vendor screens "must never look like the same product" (picture-first farmer UI, no paragraphs). The master prompt says keep one design language. I followed `AGENTS.md` for farmer screens (same palette and components, picture-first layout). Tell me if you want it the other way.
