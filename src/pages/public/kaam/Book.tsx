import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Phone, PhoneCall, Send, ShieldCheck, Tractor } from 'lucide-react';
import { FarmerShell } from '../../../features/farmer/FarmerShell';
import { findOperation, rupees } from '../../../features/farmer/demo';
import { workForCategory } from '../../../services/marketplace';
import { useApp } from '../../../state/AppContext';

/**
 * Step 4 — the locked quote (भाड़ा पक्का).
 *
 * The farmer approves a quote the vendor actually sent. Approval is the only
 * action that creates a booking, and it is performed by shared backend logic so
 * the vendor's dispatch screens receive a normal booking record.
 */
export default function Book() {
  const [params] = useSearchParams();
  const { db, approveQuote } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState<{ bookingId: string } | null>(null);

  const quote = db.quotes.find((q) => q.id === params.get('quote'));
  const request = quote ? db.requests.find((r) => r.id === quote.requestId) : undefined;
  const machine = quote ? db.machinery.find((m) => m.id === quote.machineryId) : undefined;
  const chc = quote ? db.centres.find((c) => c.id === quote.chcId) : undefined;
  const vendor = quote ? db.vendors.find((v) => v.chcId === quote.chcId) : undefined;
  const operator = quote?.operatorId
    ? db.operators.find((o) => o.id === quote.operatorId)
    : undefined;
  const op = findOperation(workForCategory(request?.categoryId));

  const total = quote?.total ?? 0;

  const lock = async () => {
    if (!quote || busy) return;
    setError(null);
    setBusy(true);
    const result = await approveQuote(quote.id);
    setBusy(false);
    if (!result.ok || !result.id) {
      setError(result.error ?? 'बुकिंग नहीं हो पाई। फिर कोशिश करें।');
      return;
    }
    setLocked({ bookingId: result.id });
  };

  if (locked) {
    return (
      <FarmerShell
        step={4}
        title="बुक हो गया"
        backTo="/"
        speak={`दाम पक्का, ${rupees(total)}`}
      >
        <div className="px-3 pt-6">
          <div className="animate-pop mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green text-white">
            <CheckCircle2 size={36} aria-hidden="true" />
          </div>
          <h1 className="mt-3 text-center text-[22px] text-navy">दाम पक्का हो गया</h1>
          <p className="mt-1 text-center text-[13px] text-slate">
            {chc?.name} · {op?.hi} · {request?.acres ?? quote?.acres} एकड़
          </p>

          <div className="mt-4 rounded-gov border-2 border-green bg-white p-3 text-center">
            <p className="text-[11.5px] uppercase tracking-wide text-slate">कुल दाम</p>
            <p className="text-[30px] font-bold leading-tight text-navy">{rupees(total)}</p>
            <p className="mt-0.5 text-[11.5px] text-slate">बुकिंग संख्या {locked.bookingId}</p>
          </div>

          {/* AGENTS.md: status is a four-picture strip, not a sentence timeline. */}
          <ol className="mt-4 flex items-stretch gap-1.5" aria-label="बुकिंग के चार चरण">
            {[
              { Icon: Send, hi: 'वेंडर को सूचना', done: true },
              { Icon: PhoneCall, hi: 'वेंडर की पुष्टि', done: true },
              { Icon: Tractor, hi: 'मशीन खेत पर', done: false },
              { Icon: CheckCircle2, hi: 'काम पूरा', done: false },
            ].map(({ Icon, hi, done }) => (
              <li key={hi} className="flex-1">
                <span
                  className={`flex h-12 items-center justify-center ${
                    done ? 'bg-green text-white' : 'bg-[#EEF2F8] text-slate'
                  }`}
                >
                  <Icon size={22} aria-hidden="true" />
                </span>
                <span className="sr-only">
                  {hi} — {done ? 'हो गया' : 'बाकी'}
                </span>
              </li>
            ))}
          </ol>

          <div className="mt-4 grid gap-2">
            {chc?.phone ? (
              <a
                href={`tel:${chc.phone}`}
                className="btn btn-primary h-12 justify-center no-underline"
              >
                <Phone size={17} /> वेंडर को कॉल करें
              </a>
            ) : (
              <p className="rounded-gov border border-line bg-white px-3 py-2 text-center text-[12.5px] text-slate">
                वेंडर का नंबर प्रोफ़ाइल में नहीं है
              </p>
            )}
            <Link to="/" className="btn btn-outline h-12 justify-center no-underline">
              होम पर जाएं
            </Link>
          </div>

          <p className="mt-2 text-center text-[11px] text-slate">
            डेमो: भुगतान अभी ऑनलाइन नहीं होता
          </p>
        </div>
      </FarmerShell>
    );
  }

  if (!quote) {
    return (
      <FarmerShell step={4} title="बुकिंग" backTo="/kaam/quotes">
        <div className="px-3 pt-6 text-center">
          <p className="text-[15px] font-semibold text-navy">कोई दाम नहीं मिला</p>
          <Link to="/kaam" className="btn btn-primary mt-3 h-11 w-full justify-center no-underline">
            काम चुनें
          </Link>
        </div>
      </FarmerShell>
    );
  }

  return (
    <FarmerShell
      step={4}
      title="बुकिंग"
      backTo={`/kaam/quotes?req=${quote.requestId}`}
      speak={`आपका दाम ${rupees(total)}`}
      bar={
        <button
          type="button"
          onClick={lock}
          disabled={busy}
          className="btn btn-primary h-12 w-full justify-center text-[16px]"
        >
          {busy ? 'पक्का कर रहे हैं…' : `${rupees(total)} पर पक्का करें`}
        </button>
      }
    >
      <div className="px-3 pt-4">
        <h1 className="text-[20px] leading-tight text-navy">आपका दाम</h1>

        <div className="mt-3 rounded-gov border border-line bg-white p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-navy">{chc?.name ?? 'वेंडर'}</p>
              <p className="text-[11.5px] text-slate">
                {vendor?.village || vendor?.district || '—'}
                {operator ? ` · ${operator.name}` : ''}
              </p>
            </div>
            <span className="badge border-green bg-[#EAF4EC] text-green">
              <ShieldCheck size={11} /> पक्का
            </span>
          </div>

          <dl className="mt-2 space-y-1.5 border-t border-line pt-2">
            {quote.lines.map((line) => (
              <div key={line.kind} className="flex items-start justify-between gap-3 text-[12.5px]">
                <dt>
                  <span className="font-semibold text-ink">{line.hi}</span>
                  <span className="block text-[11px] text-slate">{line.detail}</span>
                </dt>
                <dd className="shrink-0 font-semibold tabular-nums text-navy">
                  {line.amount === 0 ? 'शामिल' : rupees(line.amount)}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-2 flex items-end justify-between border-t border-line pt-2">
            <p className="text-[13px] text-slate">
              {op?.hi} · {quote.acres} एकड़
            </p>
            <p className="text-[24px] font-bold leading-none text-navy">{rupees(total)}</p>
          </div>
        </div>

        <div className="mt-3 rounded-gov border border-line bg-white p-3 text-[13px]">
          <p className="font-semibold text-navy">{request?.farmerName}</p>
          <p className="text-slate">{request?.mobile}</p>
          <p className="text-slate">
            {request?.village ? `${request.village}, ` : ''}
            {request?.district} · {request?.requiredDate}
          </p>
        </div>

        {machine && (
          <div className="mt-3 flex items-center gap-2 rounded-gov border border-line bg-white p-2">
            {machine.photoUrl && (
              <img
                src={machine.photoUrl}
                alt=""
                width={120}
                height={90}
                loading="lazy"
                className="h-14 w-20 object-cover"
              />
            )}
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-semibold text-navy">
                {machine.brand} {machine.model || machine.name}
              </p>
              <p className="text-[11px] text-slate">{machine.assetId}</p>
            </div>
          </div>
        )}

        {error && <p className="field-error mt-3">{error}</p>}
        <p className="mt-3 text-[11.5px] text-slate">दाम नहीं बदलेगा</p>
      </div>
    </FarmerShell>
  );
}
