# SHRAMIK — project instructions

## Farmer UI: visuals over text (standing rule)

**A farmer must be able to complete a booking without reading a sentence.**

Pictures are the interface. Hindi text is a label attached to a picture, never the thing being read.

- Every choice is a **picture tile** with a 2–3 word Hindi label. No dropdowns, no category lists, no free-text fields except the optional voice/text box.
- **No paragraph on a farmer screen.** Maximum one line of supporting text, six words.
- **Numbers are shown as objects.** "2 एकड़" sits next to field pictograms. "₹2,800" is large, with inclusion icons (operator, diesel, tractor, transport) ticked or crossed.
- **Each quote card shows thumbnails** of the machine, operator and transport, so the total is attached to something visible.
- **Status is a four-picture progress strip**, not a status word and not a sentence timeline.
- **Speak everything important.** One speaker icon per screen reads the question and the total.
- **Text is the fallback.** Screens must still work if images fail to load, but the image is the primary path.

### The 30/70 budget

Roughly **30% text, 70% images, icons and slideshows** on every farmer screen. Measured at 360 px width: if text blocks fill more than a third of the visible page height, the screen is wrong — rework it before review.

- **One autoplaying slideshow per screen** (the hero). Other visuals animate on tap or focus, never on a timer.
- **Real photography only** — the actual machine, the actual operation, in an Indian field. No stock illustrations, no generated art.
- **Reuse `src/components/media/Slideshow.tsx`.** It already handles autoplay, pause, keyboard and `prefers-reduced-motion`. Do not write a second carousel.
- Images ≤ 150 KB at 720 px wide, lazy-loaded; first slide eager.

Test before every review: hand the phone to someone who cannot read Hindi comfortably and ask them to book a rotavator. If they need help, the screen failed — not the user.

Vendor screens are the opposite: dense tables, calendar, inbox. Farmer and vendor must never look like the same product.

## Product scope

Machinery rental and agricultural service booking only. No mandi rates, no e-commerce, no advisory, no community.

Primary USP: an itemised, comparable, **locked quote** before dispatch (भाड़ा पक्का). Supporting: signed job sheet with condition photographs, and Hindi/Hinglish voice intake.

## Code conventions

- React 18 + Vite 5 + TypeScript, React Router 6, Tailwind. Do not rewrite the stack.
- Reuse `src/services/scheduling.ts` (conflict engine, status transitions) and `src/services/reconcile.ts` — never bypass them.
- AI keys stay server-side behind `VITE_AI_PROXY_URL` (`src/services/ai.ts`). Never call a model with a key from the browser.
- Prices are computed from the vendor rate card by arithmetic, never estimated by a model.
- Photos are compressed client-side (~200 KB) before storage.
