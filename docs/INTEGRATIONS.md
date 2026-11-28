# Adding the external APIs

This is the setup guide for the six services SHRAMIK needs beyond what it already
has (Supabase Auth + PostgREST, and the `/api/extract` AI proxy).

The order matters. Do them one at a time, in this order, and test each one before
starting the next:

1. **Supabase Storage** — no new vendor, no payment, works today.
2. **Resend** — email to the centre's staff when a new request arrives.
3. **WhatsApp Cloud API** — the farmer's confirmation, in Hindi.
4. **Sarvam** — Hindi voice in and out (optional, pay-as-you-go).
5. **Nominatim** — village lookup (optional, and read the warning in its section).
6. **Razorpay** — payments. Last, and only when the marketplace is actually used.

Two rules apply to every one of them:

* **No key ever starts with `VITE_`** unless it is designed to be public (only
  `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and the Razorpay *key id* are).
  Everything else lives in Vercel → Settings → Environment Variables, or in
  `.env` for `vercel dev`. `.env` is already git-ignored.
* **Every integration must degrade gracefully.** `/api/extract` already returns
  `503` when it is not configured and the app falls back to the local parser.
  Copy that pattern: a missing key is a warning in the UI, never a crash and
  never a blocked booking.

---

## 0. Where the keys go

| Variable | Where | Used by |
| --- | --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | nothing yet — see Storage below, you probably do **not** need it |
| `RESEND_API_KEY`, `MAIL_FROM` | server only | `api/notify.js` |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_API_VERSION`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANG` | server only | `api/notify.js` |
| `SARVAM_API_KEY` | server only | `api/voice.js` |
| `NOMINATIM_URL`, `NOMINATIM_USER_AGENT` | server only | `api/village.js` |
| `RAZORPAY_KEY_ID` | public | browser checkout |
| `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | server only | `api/payments.js` |

Add them on Vercel with:

> Project → Settings → Environment Variables → Add New → pick **Production**,
> **Preview** and **Development** → paste the value → **Save**, then redeploy.

A deployed function does not see a new variable until it is redeployed. Locally,
`vercel dev` reads `.env`, so the same values can sit there for development.

---

## 1. Supabase Storage — machinery photos (start here)

`MachineryForm` currently takes a **photo URL** (`src/types/index.ts`,
`photoUrl?: string`). Vendors paste links from Google Photos, which break. Storage
gives you permanent, correctly-sized images with no new account.

### 1.1 Create the bucket

Dashboard → **Storage** → **New bucket**:

* Name: `machinery`
* Public bucket: **on** (machinery photos are shown on the public `/kaam` pages,
  so private + signed URLs would only add latency)
* File size limit: `2 MB`
* Allowed MIME types: `image/jpeg, image/png, image/webp`

### 1.2 Policies

Run in the SQL editor. Path convention is `<centre_id>/<file>`, so a member can
only write inside their own centre's folder:

```sql
-- Public read (the /kaam pages are public).
create policy machinery_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'machinery');

-- Only a member of the centre may upload into that centre's folder.
create policy machinery_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'machinery'
    and public.is_member((storage.foldername(name))[1])
  );

create policy machinery_update on storage.objects
  for update to authenticated
  using (bucket_id = 'machinery' and public.is_member((storage.foldername(name))[1]));

create policy machinery_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'machinery' and public.is_member((storage.foldername(name))[1]));
```

`public.is_member(text)` is the function `supabase/schema.sql` already defines —
that is why the folder has to start with the centre id.

### 1.3 Upload from the browser

No server route and no service-role key: the signed-in user's own token is
enough. Add this next to the existing fields in `MachineryForm`:

```ts
import { supabase } from '../../services/supabase';

async function uploadPhoto(centreId: string, file: File): Promise<string> {
  // Resize before upload so a 4 MB phone photo does not become the page weight.
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob: Blob = await new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b!), 'image/webp', 0.82),
  );

  const path = `${centreId}/${crypto.randomUUID()}.webp`;
  const { error } = await supabase!.storage
    .from('machinery')
    .upload(path, blob, { contentType: 'image/webp', upsert: false });
  if (error) throw error;

  return supabase!.storage.from('machinery').getPublicUrl(path).data.publicUrl;
}
```

Keep the URL field as a fallback (`photoUrl` stays a string), and put a file
input beside it. `deviceStorage`/`remote.ts` need no change: the URL is just a
value in the record.

**Free tier:** 1 GB storage and 5 GB egress per month on the free plan. At
~90 KB per WebP that is roughly 11,000 machines — far more than one centre
will ever list. Watch egress, not storage: the `/kaam` pages are public.

**Test it:** open Machinery → Add machine → pick a photo → save → reload the
page in a private window. The image should still load (proves public read).

---

## 2. Resend — email the centre when a request arrives

Goal: the vendor gets an email the moment a farmer's request lands, with the
farmer's name, village, machine and date. Nothing about the farmer's phone
number beyond what the centre already sees.

### 2.1 Account and domain

1. Sign up at <https://resend.com> (free: **3,000 emails/month, 100/day**).
2. **Domains → Add Domain** → enter the domain you own, e.g. `shramik.in`.
   Resend shows SPF and DKIM records; add them at your registrar (Cloudflare,
   GoDaddy, Hostinger — wherever the domain's DNS lives). Verification is
   usually minutes, sometimes an hour.
3. Send from a subdomain, e.g. `alerts@mail.shramik.in`. It protects the root
   domain's reputation.
4. **API Keys → Create** → permission **Sending access** → copy the `re_…` value.

Until the domain verifies you can only send to your own address using
`onboarding@resend.dev`, which is fine for testing the code path.

### 2.2 Server route

Create `api/notify.js`. It is a **web-standard** handler (`POST(request)`), the
form Vercel recommends for new functions, and it is not an open relay: it
refuses to send unless the recipient is one the centre stored.

```js
/**
 * POST /api/notify — email a centre's staff about a new request.
 * Body: { centreId, requestId, to, subject, text }
 * The caller must be signed in; the browser never picks an arbitrary recipient.
 */
import { createClient } from '@supabase/supabase-js';

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

export async function POST(request) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return json(503, { error: 'Email is not configured.' });

  const auth = request.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return json(401, { error: 'Sign in first.' });

  // Verify the caller with their own token, not a service role key.
  const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: auth } },
  });
  const { data: userData, error: userError } = await db.auth.getUser();
  if (userError || !userData?.user) return json(401, { error: 'Session is not valid.' });

  const body = await request.json().catch(() => null);
  const centreId = typeof body?.centreId === 'string' ? body.centreId : '';
  const to = typeof body?.to === 'string' ? body.to.trim() : '';
  const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
  const text = typeof body?.text === 'string' ? body.text : '';
  if (!centreId || !to || !subject || !text) return json(400, { error: 'Missing fields.' });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return json(400, { error: 'Bad address.' });

  // RLS on the caller's client decides whether they may read this centre.
  const { data: centre, error } = await db.from('centres').select('id, data').eq('id', centreId).maybeSingle();
  if (error || !centre) return json(403, { error: 'Not your centre.' });

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.MAIL_FROM ?? 'SHRAMIK <alerts@example.in>',
      to: [to],
      reply_to: process.env.MAIL_REPLY_TO || undefined,
      subject,
      text,
    }),
  });

  if (!res.ok) {
    console.error('[shramik] resend failed', res.status, await res.text());
    return json(502, { error: 'The email provider rejected the message.' });
  }
  return json(200, { ok: true });
}
```

Env to add:

```
RESEND_API_KEY=re_...
MAIL_FROM=SHRAMIK <alerts@mail.yourdomain.in>
MAIL_REPLY_TO=you@yourdomain.in
SUPABASE_URL=https://aodfpicigwswzkbrcvbo.supabase.co
SUPABASE_ANON_KEY=<the same anon key as VITE_SUPABASE_ANON_KEY>
```

(The `SUPABASE_*` pair is only for this server route; it is the *anon* key, not
the service-role key, and it is safe there because RLS still applies.)

### 2.3 Calling it

In `AppContext.tsx`, after `submitServiceRequest`/`approveServiceQuote` succeeds
for a signed-in centre, fire and forget:

```ts
if (supabase) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (token) {
    void fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        centreId,
        to: centre.staffEmail,
        subject: `New request: ${request.category} — ${request.village}`,
        text: `${request.farmerName} (${request.mobile}) needs a ${request.category} on ${request.requiredDate}.`,
      }),
    }).catch(() => {});
  }
}
```

Do not await it: a slow inbox must never delay the booking. Log failures on the
server only, so the vendor's UI is unaffected.

**Test it:** `curl` the route with a real session token, or trigger it from the
UI. Check Resend → **Emails** shows `delivered`, not just `sent`.

**Watch out for:** the 100/day cap (fine for one centre, not for a launch), and
the fact that a `.vercel.app` domain cannot be verified — you need your own
domain for real recipients.

---

## 3. WhatsApp Cloud API — the farmer's confirmation

This is the one that actually changes outcomes: the farmer gets a Hindi message
with the machine, date and the centre's number, so he does not have to call back.

**First, the honest constraint.** A business can send a *free-form* message only
inside the **24-hour customer service window** — i.e. after the farmer has
messaged or called you. Outside that window you may only send a **pre-approved
template**. So the realistic design is:

* Farmer sends "ट्रैक्टर चाहिए कल" on WhatsApp → webhook → `/api/extract` fills the
  form → the reply is a free-form message (window is open, it's free).
* Farmer is entered by staff by phone instead → you may only send the template.
  Register it as **Utility**, in Hindi, with 3 variables.

### 3.1 Account

1. <https://business.facebook.com> → create a Business portfolio (needs a phone
   number for verification; you can use your own).
2. <https://developers.facebook.com/apps> → **Create app** → type **Business** →
   add the **WhatsApp** product.
3. **WhatsApp → API Setup** gives you a **test number** and a temporary token
   (24 h). Add your own phone as a test recipient, send `hello_world` with the
   button on that page. If that message arrives, the account works.
4. **Permanent token:** Business Settings → **Users → System users** → add a
   system user (Admin) → **Generate token** → app = your app → permissions
   `whatsapp_business_messaging`, `whatsapp_business_management` → copy the token.
   The token on the API Setup page expires; this one does not.
5. Copy the **Phone number ID** (not the phone number) from API Setup.
6. **Add your real number** (Business Settings → WhatsApp accounts → Phone
   numbers), verify it by SMS, set the display name. Add a payment method before
   you go past the test allowance.

### 3.2 The template

**WhatsApp Manager → Message templates → Create**:

* Category: **Utility**
* Name: `request_confirmed`
* Language: **Hindi (`hi`)**
* Body:

  ```
  नमस्ते {{1}}, आपका {{2}} {{3}} को बुक हो गया है। केंद्र: {{4}}
  ```

Approval is usually minutes, sometimes a day. Note the exact language code the
template was approved under — `hi` and `hi_IN` are different to Meta, and sending
with the wrong one fails with error `132001`.

### 3.3 Server route

Add this to the same `api/notify.js`, or a second handler `api/whatsapp.js`:

```js
async function sendWhatsApp(toDigits, variables) {
  const version = process.env.WHATSAPP_API_VERSION ?? 'v23.0';
  const id = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const token = process.env.WHATSAPP_TOKEN;
  if (!token || !id) return { skipped: 'WhatsApp is not configured.' };

  // Meta wants E.164 without the plus: 91XXXXXXXXXX
  const to = toDigits.replace(/\D/g, '').replace(/^0/, '').replace(/^(?!91)/, '91');

  const res = await fetch(`https://graph.facebook.com/${version}/${id}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to,
      type: 'template',
      template: {
        name: process.env.WHATSAPP_TEMPLATE_NAME ?? 'request_confirmed',
        language: { code: process.env.WHATSAPP_TEMPLATE_LANG ?? 'hi' },
        components: [
          {
            type: 'body',
            parameters: variables.map((text) => ({ type: 'text', text: String(text) })),
          },
        ],
      },
    }),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    // 132001 = template name/language mismatch, 132000 = wrong parameter count.
    console.error('[shramik] whatsapp failed', res.status, payload?.error?.code);
    return { error: payload?.error?.message ?? 'rejected' };
  }
  return { id: payload?.messages?.[0]?.id };
}
```

Env:

```
WHATSAPP_TOKEN=EAA...
WHATSAPP_PHONE_NUMBER_ID=1234567890
WHATSAPP_API_VERSION=v23.0
WHATSAPP_TEMPLATE_NAME=request_confirmed
WHATSAPP_TEMPLATE_LANG=hi
```

Use the Graph version your app's API Setup page shows — Meta raises it
periodically, and an old version keeps working for a long time.

**Cost:** messages inside the 24-hour service window are free. Utility templates
outside it are charged a few paise each in India (check Meta's current rate
card); the **test number is free**. A 200 response means Meta *accepted* it, not
that it arrived — delivery statuses come later on a webhook, and you do not need
them for v1.

**Inbound (the good version):** point the app's WhatsApp webhook at a new
`api/whatsapp-hook.js`, verify with `WHATSAPP_VERIFY_TOKEN` (the GET challenge),
then `POST` → `extractBookingRequest(text)` → create the request against the
centre that owns that phone number ID. Start with the outbound template; add the
inbound later, because it needs a mapping from phone number ID → centre.

**SMS instead?** MSG91/Gupshup need **DLT registration** first: entity
registration, then a template registered on the DLT portal, then 1–2 weeks of
waiting. WhatsApp needs none of that. Do WhatsApp first; if you ever need SMS
(for farmers without WhatsApp), start the DLT paperwork weeks in advance —
it is the longest lead time in this whole list.

---

## 4. Sarvam — Hindi voice

Two features, both optional and both pay-as-you-go:

* **Speech to text** — the staff plays a farmer's voice note and the form fills
  itself. Same `/api/extract` contract, so the validation still applies.
* **Text to speech** — read a confirmation aloud to a farmer who cannot read.

### 4.1 Account

Sign up at <https://dashboard.sarvam.ai>, generate an API key (**Developers →
API Keys**). Sarvam gives starter credits; after that it is pay-per-use, so keep
this behind a feature flag and never call it in a loop.

Auth header is **`api-subscription-key`**, not `Authorization: Bearer`. That is
the single most common failure with this provider.

### 4.2 Route

`api/voice.js`:

```js
const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

export async function POST(request) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) return json(503, { error: 'Voice is not configured.' });

  const type = new URL(request.url).searchParams.get('type');

  if (type === 'stt') {
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return json(400, { error: 'Send an audio file.' });
    if (file.size > 4 * 1024 * 1024) return json(413, { error: 'Recording is too long.' });

    const upstream = new FormData();
    upstream.set('file', file, file.name || 'note.webm');
    upstream.set('model', 'saaras:v4');
    upstream.set('mode', 'transcribe');
    upstream.set('language_code', 'hi-IN');

    const res = await fetch('https://api.sarvam.ai/speech-to-text', {
      method: 'POST',
      headers: { 'api-subscription-key': key },
      body: upstream,
    });
    if (!res.ok) return json(502, { error: 'Transcription failed.' });
    const data = await res.json();
    return json(200, { transcript: data.transcript ?? '' });
  }

  if (type === 'tts') {
    const body = await request.json().catch(() => null);
    const text = typeof body?.text === 'string' ? body.text.slice(0, 400) : '';
    if (!text) return json(400, { error: 'Send text.' });

    const res = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: { 'api-subscription-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        language_code: 'hi-IN',
        model: 'bulbul:v4-flash',
        speaker: process.env.SARVAM_SPEAKER ?? 'anushka',
      }),
    });
    if (!res.ok) return json(502, { error: 'Speech failed.' });
    const data = await res.json();
    return Response.json({ audio: data.audios?.[0] ?? null }); // base64 WAV
  }

  return json(400, { error: 'Use ?type=stt or ?type=tts.' });
}
```

### 4.3 Recording in the browser

```ts
const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
const chunks: Blob[] = [];
recorder.ondataavailable = (e) => chunks.push(e.data);
recorder.start();
// stop after the farmer stops talking; 30 s is the REST limit
recorder.onstop = async () => {
  const form = new FormData();
  form.append('file', new Blob(chunks, { type: 'audio/webm' }), 'note.webm');
  const res = await fetch('/api/voice?type=stt', { method: 'POST', body: form });
  const { transcript } = await res.json();
  // feed `transcript` into the same form the text extractor fills
};
```

Then send the transcript to `/api/extract` as usual — you get the same
validation, the same warnings, no new code path.

### 4.4 Limits that bite

* **30 seconds per REST request.** Longer audio needs their Batch API. Cap the
  recording in the UI.
* **Microphone needs a secure context**: `https://` or `http://localhost`. It
  will not work over your LAN IP on a phone.
* Base64 WAV for TTS is large: convert to an object URL and revoke it when done.
* Free alternative: the browser's `SpeechRecognition` / `speechSynthesis` with
  `lang="hi-IN"`. Chrome-only, quality varies, but costs nothing — a good
  fallback when `SARVAM_API_KEY` is missing.

Env: `SARVAM_API_KEY=sk_...`, optional `SARVAM_SPEAKER=anushka`.

---

## 5. Nominatim — village lookup (read this before building it)

**The policy is stricter than most people assume.** The public instance
(<https://nominatim.openstreetmap.org>) allows **at most 1 request per second**,
requires an identifying `User-Agent` or `Referer`, requires you to **cache**
results, and **forbids autocomplete/typeahead queries** ("search-as-you-type is
not permitted"; do one request when the field is submitted, not per keystroke).
Bulk geocoding is also out. Ignoring this gets your IP blocked — and on Vercel
your function shares IPs with strangers, so you may be blocked for reasons that
are not yours.

So, two honest options:

**Option A (recommended): ship a village list, no API.**
Uttarakhand has ~16,000 villages; the districts you serve have far fewer. Export
the ones you care about (data.gov.in / the district census list) into
`src/data/villages.json` and filter it in memory. It is instant, works offline,
costs nothing, and never breaks. This fits the app's offline-first design far
better than a network call.

**Option B: Nominatim for confirming a typed village, one request on blur.**

```js
// api/village.js
const cache = new Map(); // per warm instance; add a DB table if you need it to survive

export async function GET(request) {
  const q = new URL(request.url).searchParams.get('q')?.trim() ?? '';
  if (q.length < 3) return Response.json({ results: [] });
  if (cache.has(q)) return Response.json({ results: cache.get(q) });

  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', `${q}, Uttarakhand, India`);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('limit', '5');
  url.searchParams.set('countrycodes', 'in');

  const res = await fetch(url, {
    headers: {
      // A real contact, or you will be blocked.
      'User-Agent': process.env.NOMINATIM_USER_AGENT ?? 'Shramik/1.0 (you@yourdomain.in)',
      'Accept-Language': 'hi,en',
    },
  });
  if (!res.ok) return Response.json({ results: [] }, { status: 502 });

  const rows = await res.json();
  const results = rows.map((r) => ({
    label: r.display_name.split(',').slice(0, 2).join(',').trim(),
    lat: Number(r.lat),
    lon: Number(r.lon),
  }));
  cache.set(q, results);
  return Response.json({ results });
}
```

Call it on **blur/submit only**, debounce nothing (there is nothing to debounce
if it is not per keystroke), and store the chosen village on the record so you
never look it up twice. If you later add distance-based matching, you need the
lat/lon anyway — but geocode the centre's village once, by hand, not per request.

Env: `NOMINATIM_USER_AGENT=Shramik/1.0 (you@yourdomain.in)`.

Alternatives if you outgrow it: **Photon** (komoot, free, allows autocomplete,
self-hostable) or your own Nominatim/Postgres container. Do not scrape the
public instance.

---

## 6. Razorpay — payments (do this last)

Fee is real: **~2% + GST per transaction**, no free tier, and live mode needs
KYC (PAN, bank account, business proof) which takes a day or two. Test mode works
immediately with no KYC, so build against test mode and switch keys at the end.

### 6.1 Keys

Dashboard → **Account & Settings → API Keys → Generate**:

* **Key ID** (`rzp_test_…` / `rzp_live_…`) — public, safe in the bundle
* **Key Secret** — server only, never in the browser

Add a **webhook secret** in Settings → Webhooks when you create the webhook.

### 6.2 The flow, correctly

```
booking confirmed
   → POST /api/payments?action=create   (server creates the Order, amount in paise)
   → browser opens Razorpay Checkout with that order_id
   → on success Razorpay returns payment_id, order_id, signature
   → POST /api/payments?action=verify   (server verifies the signature)
   → server marks the booking paid, then (optionally) emails the receipt
```

Rules that matter:

* **Amount comes from the quote arithmetic, never from the browser.** The server
  recomputes `total` from the rate card; the client's number is only a display.
* **One Order per payment attempt.** A failed payment needs a fresh order id.
* **Verify on the server.** Without this, anyone can `curl` your callback and
  mark a booking paid.

`api/payments.js`:

```js
import crypto from 'node:crypto';

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

const authHeader = () =>
  'Basic ' +
  Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');

export async function POST(request) {
  const action = new URL(request.url).searchParams.get('action');
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    return json(503, { error: 'Payments are not configured.' });
  }

  if (action === 'create') {
    const body = await request.json().catch(() => null);
    const rupees = Number(body?.amount);
    if (!Number.isFinite(rupees) || rupees < 1) return json(400, { error: 'Bad amount.' });

    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { Authorization: authHeader(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: Math.round(rupees * 100), // paise, integer
        currency: 'INR',
        receipt: String(body.bookingId ?? '').slice(0, 40),
        notes: { bookingId: body.bookingId ?? '' },
      }),
    });
    const order = await res.json();
    if (!res.ok) return json(502, { error: order?.error?.description ?? 'Order failed.' });
    return json(200, { orderId: order.id, keyId: process.env.RAZORPAY_KEY_ID, amount: order.amount });
  }

  if (action === 'verify') {
    const body = await request.json().catch(() => null);
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: sig } = body ?? {};
    if (!orderId || !paymentId || !sig) return json(400, { error: 'Missing payment fields.' });

    const expected = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    const ok =
      expected.length === sig.length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
    if (!ok) return json(400, { error: 'Signature does not match.' });

    return json(200, { verified: true, orderId, paymentId });
  }

  return json(400, { error: 'Use action=create or action=verify.' });
}
```

Browser side — load Checkout from Razorpay's script (not npm) and hand it the
`orderId` from your server:

```ts
const order = await fetch('/api/payments?action=create', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ amount: booking.total, bookingId: booking.id }),
}).then((r) => r.json());

const rzp = new window.Razorpay({
  key: order.keyId,
  order_id: order.orderId,
  amount: order.amount,
  currency: 'INR',
  name: 'SHRAMIK',
  description: `Booking ${booking.id}`,
  theme: { color: '#2f6b3a' },
  handler: (response) => {
    void fetch('/api/payments?action=verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(response),
    }).then((r) => r.json()).then((r) => { if (r.verified) markPaid(booking.id); });
  },
});
rzp.open();
```

`<script src="https://checkout.razorpay.com/v1/checkout.js"></script>` in
`index.html`, or load it lazily only on the payment button.

### 6.3 Webhook (the source of truth)

Checkout's `handler` runs in the browser and can be blocked by a closed tab. The
webhook is what you trust for "money actually arrived":

1. Dashboard → Settings → **Webhooks → Add**: URL
   `https://your-app.vercel.app/api/razorpay-hook`, secret = a long random
   string, events `payment.captured`, `payment.failed`, `refund.processed`.
2. Verify with **the raw body**, not a re-serialised object. On Vercel, write the
   function with the web-standard signature so the body stays unread until you
   ask for it:

```js
// api/razorpay-hook.js  — raw body is available because nothing parsed it yet
import crypto from 'node:crypto';

export async function POST(request) {
  const raw = await request.text(); // exact bytes Razorpay signed
  const signature = request.headers.get('x-razorpay-signature') ?? '';
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(raw)
    .digest('hex');

  const ok =
    expected.length === signature.length &&
    crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  if (!ok) return new Response('bad signature', { status: 400 });

  const event = JSON.parse(raw);
  // payment.captured → mark the booking paid (idempotent: keyed by payment id)
  return Response.json({ received: true });
}
```

Never `JSON.stringify(req.body)` and check that: key order and whitespace change
and the HMAC will not match. If you cannot get the raw string in your runtime,
fall back to *fetching the payment from Razorpay's API* and checking
`status === 'captured'`, `order_id` and `amount` — that is authoritative too, just
slower.

Env:

```
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
```

The key id can also be exposed as `VITE_RAZORPAY_KEY_ID` if the browser needs it
before the first request; the secret must never be.

**Test mode:** use card `4111 1111 1111 1111`, any future expiry, any CVV; UPI
test handles are in Razorpay's docs. Confirm the webhook fires by watching
Vercel → Functions → Logs.

---

## 7. Order of work, and what "done" means

| Step | Time | Done when |
| --- | --- | --- |
| Storage | 30 min | a machine photo survives a reload in a private window |
| Resend | 1 h + DNS | Resend shows `delivered` for a real inbox |
| WhatsApp | 2–4 h + template review | `hello_world` arrives on your phone, then the Hindi template |
| Sarvam | 1 h | a 10-second Hindi clip comes back as text |
| Nominatim | 30 min | a typed village resolves; second lookup hits the cache |
| Razorpay | 4 h + KYC | a test payment marks a booking paid, and the webhook logs `captured` |

Things to do *before* Razorpay, because money makes mistakes expensive:

* Server-side booking numbering (two staff can currently mint the same id).
* The `btree_gist` exclusion so one machine cannot be double-booked.
* The `legal@shramik.example` placeholder in the legal pages replaced with a real
  mailbox, and a named grievance officer — Razorpay KYC and Google OAuth
  branding both ask for it.

And do not add all six at once. Each one fails differently, and a week of
"which key is missing?" is worse than an afternoon per integration.
