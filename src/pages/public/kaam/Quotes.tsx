import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, ChevronDown, Clock, Fuel, ImageOff, MapPin, Truck, X } from 'lucide-react';
import { FarmerShell } from '../../../features/farmer/FarmerShell';
import { findOperation, rupees } from '../../../features/farmer/demo';
import { openQuotesFor, ratingSummary, workForCategory } from '../../../services/marketplace';
import { NearbyMachines } from '../../../features/farmer/NearbyMachines';
import { useApp } from '../../../state/AppContext';

/**
 * AGENTS.md: each quote card shows thumbnails of the machine, operator and
 * transport, so the total is attached to something visible, with each one
 * ticked or crossed.
 */
function Thumb({ src, label, included }: { src?: string; label: string; included: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="relative block h-11 w-11 shrink-0 overflow-hidden rounded-[2px] border border-line bg-[#F1F4F9]">
      {src && !failed ? (
        <img
          src={src}
          alt=""
          width={88}
          height={88}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center">
          <ImageOff size={15} className="text-slate" aria-hidden="true" />
        </span>
      )}
      <span
        className={`absolute bottom-0 right-0 flex h-4 w-4 items-center justify-center ${
          included ? 'bg-green text-white' : 'bg-[#B3261E] text-white'
        }`}
        aria-hidden="true"
      >
        {included ? <Check size={10} /> : <X size={10} />}
      </span>
      <span className="sr-only">
        {label} — {included ? 'शामिल' : 'अलग'}
      </span>
    </span>
  );
}

export default function Quotes() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { db, backend, refreshFarmerRequest } = useApp();
  const [openId, setOpenId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const requestId = params.get('req');

  // With a backend the quotes live on the server; pull them when the screen
  // opens and when the farmer asks again. Local mode needs no round trip.
  useEffect(() => {
    if (backend === 'supabase' && requestId) void refreshFarmerRequest(requestId);
  }, [backend, requestId, refreshFarmerRequest]);

  const op = findOperation(params.get('op'));
  const request = db.requests.find((r) => r.id === requestId);
  const acres = request?.acres ?? (Number(params.get('acres') ?? '1') || 1);

  const quotes = useMemo(
    () => (request ? openQuotesFor(db.quotes, request.id) : []),
    [db.quotes, request],
  );
  const approved = request ? db.quotes.find((q) => q.requestId === request.id && q.status === 'approved') : undefined;

  const backTo = request ? '/kaam/khet' : '/kaam';

  return (
    <FarmerShell
      step={3}
      title="सही दाम"
      backTo={backTo}
      speak={`${op?.hi ?? 'काम'}, ${acres} एकड़। ${
        quotes.length > 0 ? `सबसे कम दाम ${rupees(quotes[0].total)}` : 'अभी कोई दाम नहीं आया'
      }`}
    >
      <div className="px-3 pt-3">
        <h1 className="text-[20px] leading-tight text-navy">
          {op?.hi ?? 'काम'} · {acres} एकड़
        </h1>
        <p className="mt-0.5 text-[12.5px] text-slate">
          {request ? `${request.district} · ${request.id}` : 'कोई छिपा शुल्क नहीं'}
        </p>

        {approved && (
          <div className="mt-2 flex items-center gap-2 rounded-gov border-2 border-green bg-[#EAF4EC] px-2.5 py-2">
            <Check size={18} className="text-green" aria-hidden="true" />
            <p className="flex-1 text-[13px] font-semibold text-green">दाम पक्का हो गया</p>
            <p className="text-[15px] font-bold tabular-nums text-navy">{rupees(approved.total)}</p>
          </div>
        )}

        <p className="mt-2 border border-[#F0D9AE] bg-[#FFF9EC] px-2 py-1 text-[11px] text-[#6b5423]">
          दाम वेंडर के रेट कार्ड से · कोई AI अनुमान नहीं
        </p>

        {!request && (
          <div className="mt-4 rounded-gov border border-line bg-white p-4 text-center">
            <p className="text-[15px] font-semibold text-navy">पहले खेत की जानकारी भरें</p>
            <Link to="/kaam" className="btn btn-primary mt-3 h-11 w-full justify-center no-underline">
              काम चुनें
            </Link>
          </div>
        )}

        {request && quotes.length === 0 && !approved && (
          <div className="mt-3 space-y-3">
            {/* Two pictures, two words: the farmer should not have to read a paragraph. */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="overflow-hidden rounded-gov border border-line bg-white">
                <img
                  src="/images/work/operator.jpg"
                  alt=""
                  width={360}
                  height={240}
                  loading="lazy"
                  className="h-24 w-full object-cover"
                />
                <p className="py-1.5 text-center text-[13px] font-semibold text-navy">वेंडर देख रहे हैं</p>
              </div>
              <div className="overflow-hidden rounded-gov border border-line bg-white">
                <img
                  src="/images/work/transport.jpg"
                  alt=""
                  width={360}
                  height={240}
                  loading="lazy"
                  className="h-24 w-full object-cover"
                />
                <p className="py-1.5 text-center text-[13px] font-semibold text-navy">दाम आएगा</p>
              </div>
            </div>
            <p className="text-center text-[12.5px] text-slate">
              {request.village ? `${request.village}, ` : ''}
              {request.district} · {request.requiredDate}
            </p>
            <button
              type="button"
              disabled={refreshing}
              onClick={async () => {
                if (!requestId) return;
                setRefreshing(true);
                await refreshFarmerRequest(requestId);
                setRefreshing(false);
              }}
              className="btn btn-outline h-11 w-full justify-center"
            >
              <Clock size={16} /> {refreshing ? 'देख रहे हैं…' : 'दोबारा देखें'}
            </button>
            <p className="text-center text-[11px] text-slate">
              डेमो में वेंडर{' '}
              <Link to="/app/requests" className="underline">
                यहां
              </Link>{' '}
              से दाम भेज सकता है
            </p>
            <NearbyMachines
              district={request.district}
              workId={workForCategory(request.categoryId) ?? op?.id}
            />
          </div>
        )}

        <div className="mt-2.5 space-y-2.5">
          {quotes.map((q, i) => {
            const open = openId === q.id;
            const vendor = db.vendors.find((v) => v.chcId === q.chcId);
            const chc = db.centres.find((c) => c.id === q.chcId);
            const machine = db.machinery.find((m) => m.id === q.machineryId);
            const operator = db.operators.find((o) => o.id === q.operatorId);
            const rating = ratingSummary(db.reviews, q.chcId);
            const perAcre = q.acres > 0 ? Math.round(q.total / q.acres) : q.total;
            const lineOf = (kind: string) => q.lines.find((l) => l.kind === kind);
            const operatorIncluded = (lineOf('operator')?.amount ?? 1) === 0;
            const fuelIncluded = (lineOf('fuel')?.amount ?? 1) === 0;
            const transportIncluded = (lineOf('transport')?.amount ?? 1) === 0;

            return (
              <article
                key={q.id}
                style={{ animationDelay: `${i * 45}ms` }}
                className="animate-fade-up overflow-hidden rounded-gov border border-line bg-white"
              >
                <div className="flex items-start justify-between gap-2 border-b border-line bg-[#F7F9FC] px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14.5px] font-semibold text-navy">
                      {chc?.name ?? 'वेंडर'}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11.5px] text-slate">
                      <MapPin size={11} aria-hidden="true" /> {vendor?.village || vendor?.district || '—'}
                    </p>
                  </div>
                  {i === 0 && <span className="badge border-green bg-[#EAF4EC] text-green">सबसे कम</span>}
                </div>

                <div className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <Thumb src={machine?.photoUrl ?? op?.image} label="मशीन" included />
                    <Thumb
                      src="/images/work/operator.jpg"
                      label={operator ? `ऑपरेटर ${operator.name}` : 'ऑपरेटर'}
                      included={operatorIncluded}
                    />
                    <Thumb src="/images/work/transport.jpg" label="ढुलाई" included={transportIncluded} />
                    <div className="min-w-0 flex-1 text-right">
                      <p className="text-[25px] font-bold leading-none text-navy">{rupees(q.total)}</p>
                      <p className="mt-0.5 text-[11px] text-slate">{rupees(perAcre)} / एकड़</p>
                    </div>
                  </div>

                  <p className="mt-1.5 truncate text-[11.5px] text-slate">
                    {machine ? `${machine.brand} ${machine.model || machine.name}` : 'मशीन'}
                    {operator ? ` · ${operator.name}` : ''}
                  </p>

                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {fuelIncluded && (
                      <span className="badge border-line bg-white text-slate">
                        <Fuel size={11} /> डीज़ल
                      </span>
                    )}
                    <span className="badge border-line bg-white text-slate">
                      <Truck size={11} /> {rating.total > 0 ? `${rating.total} अनुभव` : 'नया वेंडर'}
                    </span>
                    {vendor?.verification !== 'verified' && (
                      <span className="badge border-[#F0D9AE] bg-[#FFF9EC] text-[#8a6a2a]">
                        सत्यापन बाकी
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : q.id)}
                    aria-expanded={open}
                    className="mt-2 flex w-full items-center justify-between border-t border-line pt-2 text-[12.5px] font-semibold text-navy"
                  >
                    पूरा हिसाब
                    <ChevronDown
                      size={16}
                      className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {open && (
                    <dl className="animate-fade-up mt-2 space-y-1.5">
                      {q.lines.map((line) => (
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
                      <div className="flex items-center justify-between border-t border-line pt-2 text-[13.5px] font-bold text-navy">
                        <span>कुल</span>
                        <span className="tabular-nums">{rupees(q.total)}</span>
                      </div>
                    </dl>
                  )}

                  <button
                    type="button"
                    onClick={() => navigate(`/kaam/book?quote=${q.id}`)}
                    className="btn btn-primary mt-2 h-11 w-full justify-center text-[14.5px]"
                  >
                    <Check size={16} /> यह दाम पक्का करें
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </FarmerShell>
  );
}
