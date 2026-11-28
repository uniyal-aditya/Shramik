import { useEffect, useMemo, useState } from 'react';
import { Check, ImageOff, MapPin, X } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { loadPublicListings, type PublicListing } from '../../services/farmers';
import { categoriesForWork, localListings } from '../../services/marketplace';
import { findOperation, rupees } from './demo';

function Tick({ on, label }: { on: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11.5px] ${on ? 'text-green' : 'text-slate'}`}
    >
      {on ? <Check size={12} aria-hidden="true" /> : <X size={12} aria-hidden="true" />}
      {label}
    </span>
  );
}

function Photo({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? (
    <img
      src={src}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-24 w-full object-cover"
    />
  ) : (
    <span className="flex h-24 w-full items-center justify-center bg-[#F1F4F9]">
      <ImageOff size={22} className="text-slate" aria-hidden="true" />
    </span>
  );
}

/**
 * Machines vendors have listed that cover this farmer's district.
 *
 * Real listings only: from the server in Supabase mode, from this browser's
 * vendor inventory in local mode. If there are none, ONE clearly labelled sample
 * card is shown (no price, not bookable) so the screen is never an empty box.
 * The rate shown is the vendor's rate card, not a locked quote.
 */
export function NearbyMachines({ district, workId }: { district: string; workId?: string }) {
  const { db, backend } = useApp();
  const categories = useMemo(() => categoriesForWork(workId), [workId]);
  const [remote, setRemote] = useState<PublicListing[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (backend !== 'supabase') return;
    let live = true;
    setRemote(null);
    void loadPublicListings(district, categories).then((r) => {
      if (!live) return;
      setRemote(r.listings);
      setError(r.error ?? null);
    });
    return () => {
      live = false;
    };
  }, [backend, district, categories]);

  const local = useMemo(
    () => (backend === 'supabase' ? [] : localListings(db, district, categories)),
    [backend, db, district, categories],
  );
  const listings: PublicListing[] = backend === 'supabase' ? (remote ?? []) : local;
  const loading = backend === 'supabase' && remote === null;
  const op = findOperation(workId);

  return (
    <section className="mt-4" aria-label="आपके इलाके की मशीनें">
      <h2 className="text-[15px] font-semibold text-navy">आपके इलाके की मशीनें</h2>

      {loading && <p className="mt-2 text-[13px] text-slate">देख रहे हैं…</p>}

      {error && (
        <p className="mt-2 border border-[#EBC1C1] bg-[#FDF3F3] px-2 py-1 text-[12px] text-[#8f2626]" role="alert">
          मशीनों की सूची अभी नहीं आ पाई।
        </p>
      )}

      <div className="mt-2 space-y-2.5">
        {listings.map((m) => (
          <article key={m.id} className="overflow-hidden rounded-gov border border-line bg-white">
            <Photo src={m.photoUrl} />
            <div className="px-3 py-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-semibold text-navy">{m.name}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-[11.5px] text-slate">
                    <MapPin size={11} aria-hidden="true" /> {m.centreName}
                    {m.village || m.district ? ` · ${m.village || m.district}` : ''}
                  </p>
                </div>
                <p className="shrink-0 text-right">
                  <span className="block text-[17px] font-bold tabular-nums text-navy">
                    {rupees(m.ratePerAcre)}
                  </span>
                  <span className="block text-[10.5px] text-slate">प्रति एकड़</span>
                </p>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5">
                <Tick on={m.operatorIncluded} label="चालक" />
                <Tick on={m.fuelIncluded} label="डीज़ल" />
                <Tick on={m.transportAvailable} label="ढुलाई" />
              </div>
            </div>
          </article>
        ))}

        {!loading && listings.length === 0 && (
          <article className="overflow-hidden rounded-gov border border-dashed border-saffron bg-white">
            {op ? (
              <img src={op.image} alt="" loading="lazy" className="h-24 w-full object-cover opacity-80" />
            ) : (
              <Photo />
            )}
            <div className="px-3 py-2">
              <span className="badge border-saffron bg-[#FFF4DD] text-[#7a4e00]">नमूना · डेमो</span>
              <p className="mt-1 text-[13px] text-ink">
                अभी इस इलाके में कोई वेंडर मशीन नहीं है। वेंडर के लिस्ट करते ही यहां दिखेगी।
              </p>
            </div>
          </article>
        )}
      </div>

      {listings.length > 0 && (
        <p className="mt-2 text-[11.5px] text-slate">यह रेट कार्ड है। पक्का दाम वेंडर भेजेगा।</p>
      )}
    </section>
  );
}
