# SHRAMIK

**Custom Hiring Centre Operations & Dispatch Management System.**

A working operations web application for Custom Hiring Centres (CHCs) that rent
agricultural machinery to farmers. Staff record requests received by phone,
WhatsApp, walk-in or referral; the system checks availability, prevents double
bookings, tracks dispatch and returns, and keeps maintenance out of the schedule.

SHRAMIK is an independent product. It is **not** a government portal and has no
government affiliation, scheme data or external government integration.

---

## Run it

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

### Starting from empty

There is **no demo data**. A fresh browser shows the public portal, and the
workspace starts with zero machines, operators and bookings. You fill it in
through the normal screens:

1. Sign in with Google, or create a centre email account on the register page.
2. *Machinery → Add machine* for each implement you hire out.
3. *Operators → Add operator* for the people who drive them.
4. Record requests in *Bookings*.

Browsers that still hold the old demonstration centre (`chc_demo_uttarakhand`)
have it purged on first load by a one-time IndexedDB migration; any real records
in the same browser are kept.

---

## Sign-in and storage

The app has exactly two modes, decided by whether `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` are set. There is no third, half-configured state.

**1. Supabase mode (the real deployment).** Supabase Auth handles accounts —
email + password, and Google if the provider is enabled — and Postgres holds
the workspace: centres, memberships, customers, machinery, operators, bookings,
dispatch, returns, maintenance, activity, notifications, AI logs, provider
profiles, farmer requests, quotes and reviews. Every table is protected by Row
Level Security: `is_member(chc_id)` for workspace data, `is_provider()` for
farmers' requests. A new account gets an empty workspace named
*"<FirstName>'s Custom Hiring Centre"*, which you rename in *Settings*.

A farmer never creates an account. `submit_service_request()` returns a
one-time access token for that request; the token is the only credential, it is
stored in that browser, and providers have no `SELECT` privilege on the column
that holds it.

**2. Local mode (no backend configured).** Accounts are hashed with SHA-256 in
the browser and every record is written to IndexedDB on this device, exactly as
before. The login page and the workspace say which mode is active.

In both modes IndexedDB remains a cache: the last snapshot is written on every
change and reloaded at startup, so a dropped connection never blanks a screen.

Google accounts have no local password; the change-password and reset screens
say so instead of pretending to reset an email. In Supabase mode, *Forgot
password* sends Supabase's own reset email rather than setting a password in the
browser.

---

## What is implemented

- **Public portal** — utility bar, institutional masthead, search, horizontal
  navigation, hero with an image slideshow, features, workflow, operator
  section, a media gallery (`#media`), formal footer. No demo statistics or demo
  credentials anywhere on the page.
- **Home-page media** — a full-width photograph banner above the hero that plays
  by itself: the only controls are slide dots and a pause button at the bottom
  centre (autoplay, arrow keys, pauses on hover/focus and under
  `prefers-reduced-motion`), plus a four-photo gallery below it. All photographs
  are freely licensed stock images, credited under the gallery.
- **Authentication** — Google sign-in plus local register/login/logout, password
  reset and password change, and one-click demo-free workspace creation.
- **Dashboard** — seven clickable KPI boxes, today's bookings, pending requests,
  dispatch status, availability, upcoming returns, maintenance alerts, weekly
  booking chart, utilisation chart and activity log. Every figure is computed
  from stored records and shows an empty state when there are none.
- **Bookings** — request register with search, status/date/category/machine
  filters, sorting, pagination and CSV export; add/edit form with live
  availability check; detail page with status flow, allocation, dispatch/return
  records, rental record, notes and an auditable status timeline.
- **Machinery** — inventory with card and table views, derived statuses, next
  booking, service warnings, add/edit, deactivation, detail page with booking,
  dispatch, return and maintenance history plus 30-day utilisation.
- **Scheduling** — day timeline and week grid grouped by machinery or operator,
  with overlapping reservations flagged, plus unassigned-request list.
- **Dispatch board** — ready-to-dispatch, out-in-the-field, overdue returns and
  recent returns; dispatch and return dialogs with meter readings, condition,
  damage, missing accessories and fuel.
- **Operators** — register, skills, working hours, availability, today's
  assignments, activation.
- **Maintenance** — services, repairs, breakdowns and inspections, cost, next
  service date, closing a record, alerts; open records withhold a machine.
- **Reports** — bookings, completions, cancellations, revenue recorded,
  outstanding amounts, overdue returns, downtime, maintenance cost, most booked
  machinery and utilisation, filterable by period, machine and status, with CSV
  exports.
- **AI booking request extractor** — paste a message, review extracted fields,
  apply to a draft form. Never auto-saves; never overrides a conflict.
- **PWA** — manifest, generated icons, service worker (`chcflow-v3` cache),
  offline fallback page, install button, online/offline and pending-sync
  indicators. A route whose code was never cached offline shows an in-app
  offline notice (`src/components/RouteFallback.tsx`) instead of a blank page.
- **Offline drafts** — IndexedDB persistence, queued offline bookings marked
  *provisional*, verification on reconnect with deterministic conflict checks,
  conflict reporting and retry.

### Honest feature status

| Capability | Status |
| --- | --- |
| Shared backend | Implemented on Supabase (Postgres + Auth + RLS + three RPCs); inactive until `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set and `supabase/schema.sql` has been run |
| Google sign-in | Implemented through Supabase Auth; needs the Google provider enabled in the Supabase dashboard |
| Farmer request → vendor quote → locked booking | Implemented; in Supabase mode the request, the quote and the price-locked booking are server records, not browser state |
| Remote record storage | Implemented in Supabase mode (`src/lib/remote.ts` writes a snapshot diff to Postgres); local mode keeps records in IndexedDB only |
| WhatsApp / SMS integration | **Not implemented** — requests are recorded manually |
| Live GPS / vehicle tracking | **Not implemented** |
| Government / scheme integration | **Not implemented, not claimed** |
| AI provider | Only when `VITE_AI_PROXY_URL` is configured; otherwise local rules |
| Machinery photographs | Field exists in the schema; no upload UI yet |
| Hindi UI | Navigation, headings, statuses, the booking form (labels, hints, validation messages), the booking register (table headers, filters, empty states) and the help topics/FAQs translated; dashboard and other module body copy, landing-page copy and toast messages remain English |
| Multi-centre tenancy | Data model supports it; the MVP workspace manages one centre per account |

---

## Architecture

```
src/
  app/          routing shell (lazy-loaded pages)
  components/   UI kit, badges, charts, brand, media/Slideshow, RouteFallback
  features/     booking form + dialogs, machinery form, shared status metadata
  layouts/      public portal and app workspace layouts
  lib/          IndexedDB cache and the Supabase snapshot/push layer (remote.ts)
  locales/      English and Hindi translation dictionaries
  pages/        public pages and workspace pages
  services/     catalog, supabase client, farmer RPCs, marketplace rules, scheduling, analytics, AI, reconcile
  state/        AppContext: session, persistence, mutations, sync queue
  types/        domain model
  utils/        date, currency, CSV helpers
supabase/schema.sql   tables, RLS policies and the farmer RPCs (run once in the SQL editor)
public/               manifest, service worker, offline page, icons, hero and gallery images
```

### Data persistence

The UI reads one typed object (`Database`), so no screen knows where it came
from. `src/state/AppContext.tsx` is the only writer:

```
commit()  →  clone → apply → re-derive machinery status
          →  IndexedDB cache (always)
          →  pushChanges(prev, next)   (Supabase mode)
```

`src/lib/remote.ts` maps that object onto Postgres and back. Each table stores
`id` and `chc_id` as real columns — so RLS, indexes and joins work — and the
record itself as `jsonb` in `data`. Consequence: the database never drifts from
the TypeScript types, and adding an optional field to an interface needs no
migration. `pushChanges` diffs two snapshots, writes one upsert per changed
table, and **only sends rows whose `chcId` is one of the caller's own
workspaces** — a farmer's cached copy of a vendor's machine is never pushed
back under the farmer's identity.

Workspace/identity tables (`centres`, `memberships`) are written first and in
order, because the tenant rows reference them.

First run on a browser that already holds local data: if the signed-in account
has no workspaces yet, `uploadLocalWorkspace()` uploads the existing device
database (centre, machines, operators, bookings, dispatch, returns, maintenance,
provider profile) instead of replacing it, so nothing an installation already
recorded is lost. Farmer requests are not uploaded — they belong to the farmer,
not to the vendor workspace, and a vendor has no write access to them.

`supabase/schema.sql` is the whole backend: tables, indexes, RLS policies, the
`is_member()` / `is_provider()` helpers, and the three functions the anonymous
farmer flow uses. Prices are never stored on a request; `approve_service_quote()`
re-reads the quote on the server before creating the booking, so a tampered
browser cannot lock a price the vendor never offered.

### Deterministic scheduling rules

`src/services/scheduling.ts` is the single source of truth:

- Active booking statuses occupy machinery and operator time
  (confirmed, scheduled, dispatched, in progress).
- A machine cannot be double-booked; maintenance, open breakdown/inspection
  records and inactive machines block allocation.
- Operators cannot be double-booked, and assignments outside recorded working
  hours are reported.
- Tractor/vehicle allocations are checked the same way.
- Conflicts return a human-readable message naming the machine/operator and the
  clashing booking, plus available alternatives of the same category.
- Booking status transitions are validated with an explicit transition table.
- Machinery status is derived from bookings and maintenance
  (`src/services/reconcile.ts`), so inventory can never contradict the register.

### Offline and synchronisation

- Offline booking creation writes locally, marks the booking **provisional** and
  enqueues a sync operation with a stable id.
- Verification runs at launch, when connectivity returns, and from
  *Settings → Offline changes*.
- Each queued booking is re-checked against the centre register. Success clears
  the provisional flag; a conflict leaves it provisional, records the reason and
  raises a notification.
- Because no remote server is configured in this build, verification compares
  against the register stored on this device. That limitation is stated in the
  UI.
- Offline, a route that has never been opened on the device cannot fetch its
  code chunk. An error boundary around the router catches that and shows the
  offline notice with a reload action; uncached subresources answer `504` rather
  than an HTML page so the failure is reported instead of parsed as a script.

---

## Environment

Copy `.env.example` to `.env` and fill in what you need.

### Supabase (accounts and data)

1. Create a Supabase project.
2. *SQL Editor → New query*: paste the contents of `supabase/schema.sql` and
   run it. It is idempotent, so running it again after an update is safe.
3. Copy *Project Settings → API → Project URL* and the `anon` (publishable) key
   into `.env`:

   ```
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>
   ```

   The anon key is safe in the browser bundle; the service role key never is.
4. *Authentication → Providers → Email*: turn **Confirm email** off for a demo,
   so registration signs the person straight in. Left on, the app tells them to
   confirm the address first.
5. *Authentication → URL configuration*: Site URL `http://localhost:5173`, plus
   `http://localhost:5173/login` as a redirect URL. For Google sign-in, enable
   *Providers → Google* with a Google Cloud OAuth client (authorised redirect
   URI `https://<project-ref>.supabase.co/auth/v1/callback`).

The app decides its mode from these two variables alone. With them absent it
still builds and runs — the Google button is disabled, the login page says which
variables are missing, and all data stays on the device.

### AI extraction (optional)

- `VITE_AI_PROXY_URL` — URL of a server-side proxy that accepts
  `{ text, task: "extract_booking" }` and returns `{ fields, warnings }`.
  Provider API keys stay on that server; never put a key in a `VITE_` variable.
- Without it, the extractor uses the deterministic local parser and says so.

---

## Verification performed

- `npx tsc --noEmit` — passes.
- `npm run build` — passes (exit 0), bundle written to `dist/`; every workspace
  page is code-split.
- Source audit — no remaining demo seed module, `isDemo` flag, demo reset
  action, demo credentials or demo banners; the only demo references left are
  the deliberate `LEGACY_DEMO_*` ids used by the migration cleanup.
- Service worker — `public/sw.js` regenerated as `chcflow-v2`, precaching the
  shell, the offline page and the five home-page images. In the production build
  it registers, activates and controls the page (`chcflow-v2-shell` and
  `chcflow-v2-runtime` populated).
- Manifest and icons — manifest parses, `start_url` `/app` is inside scope `/`,
  and every declared icon resolves as `image/png` with its declared pixel size
  (192×192 and 512×512; 512×512 also declared `maskable`).
- Offline fallback — with the server stopped, a hard navigation to a route never
  loaded on the device (`/app/maintenance`) renders the offline notice rather
  than a blank page, using the cached shell.
- Offline booking — with the network unavailable a booking saved through the form
  was stored `provisional` with a pending `booking.create` sync operation and a
  warning notification. On reconnect the pending operation was verified
  automatically (status `synced`, `provisional` cleared, timeline note “Offline
  booking verified against the centre register”).
- Sync conflict — when a confirmed booking for the same machine and window
  existed at verification time, the offline booking stayed `provisional`, its
  operation was marked `conflict` with the message “Super Seeder (SS-01) is
  already assigned 10 Dec 2026 from 10:00 am to 2:00 pm (booking BKG-2026-009,
  confirmed)”, and the detail page banner said “This booking is provisional”.
- Production preview on `127.0.0.1:4173` — landing slideshow and gallery render
  with all five images served, login page shows the Google button in its
  disabled/unconfigured state, register creates an empty workspace, and no demo
  centre survives the IndexedDB migration.

### Supabase integration

- `npx tsc --noEmit` and `npm run build` pass with the new layer.
- Local mode (no `.env`) still runs the whole app from IndexedDB, so the backend
  is additive rather than a rewrite.
- **Not verified:** no Supabase project credentials were available here, so the
  SQL in `supabase/schema.sql` has not been executed, and no sign-in, RLS policy
  or RPC has been exercised against a live database. Before trusting it, run
  `supabase/schema.sql` and check: a second account cannot see the first
  account's machinery; a signed-out browser can still submit a request and read
  its quotes; a provider cannot read `requests.access_token`.

Also not performed here: a real Google round trip, install-on-Android,
background sync on a physical device, screen-reader and full keyboard audits,
cross-browser testing and load testing.

---

## Known limitations

1. **The backend is only live once configured.** Without `VITE_SUPABASE_URL`
   and `VITE_SUPABASE_ANON_KEY` (and `supabase/schema.sql` having been run) the
   app keeps every record in this browser's IndexedDB and says so on the login
   page. Clearing site data then removes it.
2. **Conflicts are last-write-wins per row.** Two people editing the same
   booking at the same moment keep the later write; there is no field-level
   merge. The local scheduling rules still prevent double-booking on one device.
3. **Password reset** only sends email in Supabase mode. In local mode no mail
   service exists, so the screen says so and lets a device account set a new
   password.
4. **Hindi coverage is partial.** Translated: navigation, headings, statuses,
   the booking form (labels, hints, validation messages, availability panel), the
   booking register (table headers, filters, sort options, empty states,
   provisional/payment badges) and the help topics with their FAQs. Still
   English: dashboard and the machinery, operators, maintenance, reports and
   settings body copy, the landing page, the AI extractor panel, and toast
   messages. Untranslated keys fall back to English, so a new key never renders
   as a raw identifier.
5. **No uploads** for machinery photographs; the schema has the column.
6. **No background sync guarantee**; verification also runs on launch and on
   reconnection without assuming browser Background Sync support.
7. **No WhatsApp/messaging integration.** The request source is metadata only.
8. **Maintenance alerts are date-based.** Hour meters are recorded and carried
   into dispatch/return, but no hour-interval service trigger is configured.
9. **Machine status is derived.** Choosing “reserved”, “dispatched” or “in use”
   by hand is not possible — those follow the booking register.
10. **Photographs are illustrative stock images** (Wikimedia Commons, CC BY,
    CC BY-SA and public domain), not pictures of a specific centre's machines.
    Credits and licence links are shown under the gallery.
11. **Farmer quotes refresh on open, not in real time.** Supabase Realtime is
    not wired up: the farmer's screen re-reads quotes when it opens or when
    *दोबारा देखें* is pressed, and the vendor's inbox re-reads requests when it
    opens.

---

## Deployment

This build deploys to Vercel as a static site. Vite writes plain files to
`dist/`; `vercel.json` at the repository root supplies the SPA rewrite that keeps
client-side routes working:

```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
```

Without it, a direct visit to `/app`, `/login` or `/kaam` returns a 404 from
Vercel's filesystem, because those paths exist only in `react-router`, not as
files. Vercel checks for a real file first, so `index.html`, the assets, the
manifest and `sw.js` are still served normally and only unknown paths fall back
to the app shell.

### Steps

1. Push this folder to a Git repository (GitHub, GitLab or Bitbucket). There is no
   `.git` directory in this copy yet, so run `git init` first if you need one.
2. In Vercel: **Add New → Project**, import the repository, and let it detect
   Vite. If the settings are blank, enter them explicitly:

   | Setting | Value |
   | --- | --- |
   | Framework preset | Vite |
   | Build command | `npm run build` |
   | Output directory | `dist` |
   | Install command | `npm install` |
   | Node version | 20.x or newer |

   The build command type-checks as well (`tsc --noEmit && vite build`), so a
   type error fails the deploy instead of shipping broken JavaScript.
3. Add the environment variables (see below) for **Production** and **Preview**
   before the first deploy — Vite inlines them at build time, so a site built
   without them stays in local mode even if you add them later.
4. Deploy, then copy the assigned domain (for example
   `https://shramik.vercel.app`) into Supabase's URL configuration — step 5 — and
   click **Redeploy** if you changed a variable.
5. **Supabase → Authentication → URL Configuration**:

   - *Site URL*: `https://<your-app>.vercel.app`
   - *Redirect URLs*: add every origin the app can return to:

     ```
     http://localhost:5173/login
     https://<your-app>.vercel.app/login
     https://*-<your-team>.vercel.app/login
     ```

     The wildcard entry covers Vercel preview deployments, whose hostnames change
     on every push. Google sign-in fails with a redirect error if `/login` for the
     deployed origin is missing here.
6. **Google sign-in** additionally needs the Google Cloud OAuth client's
   *Authorized JavaScript origins* to include `https://<your-app>.vercel.app`, and
   its *Authorized redirect URI* to stay `https://<project-ref>.supabase.co/auth/v1/callback`.
   The OAuth client secret is pasted only into Supabase → Providers → Google; it
   is never a `VITE_` variable and must not be committed.

### Environment variables on Vercel

| Variable | Required | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes for the shared backend | `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Yes for the shared backend | The public anon key. Safe in a browser bundle; **never** the service role key |
| `VITE_AI_PROXY_URL` | No | Omit or leave empty to use the built-in rule-based extractor |

Add them in **Settings → Environment Variables**, scoped to Production and
Preview. Only variables prefixed with `VITE_` reach the frontend; anything else
set there is invisible to this app. Changing a value has no effect until a new
deployment is built.

With both Supabase variables absent the deployed site still runs, in local mode:
accounts and records live in each visitor's browser.

### After the first deploy

- Open `/` and `/app` directly (not just via a link) to confirm the rewrite works.
- Sign up, reload, and confirm the workspace still loads — that proves the
  Supabase keys were baked into the bundle.
- Check the browser console for a `VITE_SUPABASE_*` warning on `/login`; it means
  the variable was missing at build time.
- The service worker caches the app shell, so after a new deploy a reload may
  still show the previous build until it updates. If a release looks stale, use
  a hard reload or unregister the worker.

### Deploying from the CLI instead

```bash
npm run build
npx vercel deploy --prod
```

Set the same three variables with `npx vercel env add VITE_SUPABASE_URL` (and so
on) before deploying, and `npx vercel` will still use `vercel.json` for the
rewrite. Any static host works the same way: serve `dist/` over HTTPS with a
fallback to `index.html` for unknown paths. PWA installation requires HTTPS on
real devices.

---

## Farmer assistant, voice and AI proxy

- **Floating assistant** (bottom-right of every `/kaam` screen): `src/features/farmer/Assistant.tsx`. It reads only this device's own request and the quotes sent for it, answers in Hindi, and links into the real booking steps. It cannot confirm a booking or state a price that is not in that data.
- **Voice in:** Web Speech API (`VoiceInput.tsx`), starts only on tap. Chrome/Edge send audio to the browser vendor to transcribe; unsupported browsers see the text box only.
- **Voice out:** browser speech synthesis (`Speak.tsx`), shown only when the device has a Hindi voice.
- **AI proxy:** `api/ai.ts` (Vercel function). Set `VITE_AI_PROXY_URL=/api/ai` and the server-side keys in `.env.example`. Without them the assistant runs in a labelled "basic mode" with local rules.
- Test the provider layer offline: `npx tsx scripts/test-ai-layer.ts`.
- Logo files: `public/brand/`. Current status and gaps: `AUDIT.md`.
