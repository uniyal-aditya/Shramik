import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Sprout } from 'lucide-react';
import { useApp } from '../../state/AppContext';

function randomHex(bytes: number): string {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Demo entry. No stored credentials and no seeded records:
 *  - Vendor: creates a brand-new account (random email + password, generated in
 *    the browser at click time) through the normal register() path, so it is a
 *    real account with an empty workspace. Every click makes a fresh one.
 *  - Farmer: farmers never log in; the farmer flow opens directly.
 * In local mode both sides share this browser's database, so a request made as
 * a farmer shows up in the vendor's Requests screen.
 */
export default function Demo() {
  const { register, backend } = useApp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [district, setDistrict] = useState('Dehradun');

  const vendorDemo = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const id = randomHex(4);
    const result = await register({
      name: 'Demo Vendor',
      email: `demo-vendor-${id}@example.com`,
      password: `Demo-${randomHex(6)}-9a`,
      chcName: `Demo Custom Hiring Centre ${id.slice(0, 4)}`,
      district: district.trim(),
      state: '',
      phone: '',
      address: '',
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Demo account could not be created.');
      return;
    }
    navigate('/app', { replace: true });
  };

  return (
    <div className="mx-auto max-w-[760px] px-3 py-8">
      <h1 className="text-[26px] text-navy">Try SHRAMIK</h1>
      <p className="mt-1 text-[14px] text-slate">
        Demo accounts start empty. Nothing is pre-filled.
      </p>

      {error && (
        <p role="alert" className="mt-3 border border-[#EBC1C1] bg-[#FDF3F3] px-3 py-2 text-[13.5px] text-[#8f2626]">
          {error}
        </p>
      )}

      <label className="mt-4 block text-[13px] font-semibold text-navy" htmlFor="demo-district">
        Demo district
        <input
          id="demo-district"
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
          className="input mt-1 max-w-[260px]"
        />
        <span className="mt-1 block text-[12px] font-normal text-slate">
          The vendor demo serves this district. Type the same district as the farmer.
        </span>
      </label>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Link
          to="/kaam"
          className="flex flex-col items-center gap-2 border-2 border-green bg-white p-6 text-center no-underline hover:bg-surface"
        >
          <Sprout size={40} className="text-green" aria-hidden="true" />
          <span className="text-[20px] font-semibold text-navy">किसान</span>
          <span className="text-[13px] text-slate">Farmer — no login needed</span>
        </Link>

        <button
          type="button"
          onClick={vendorDemo}
          disabled={busy}
          className="flex flex-col items-center gap-2 border-2 border-navy bg-white p-6 text-center hover:bg-surface disabled:opacity-60"
        >
          <Building2 size={40} className="text-navy" aria-hidden="true" />
          <span className="text-[20px] font-semibold text-navy">
            {busy ? 'Creating account…' : 'Vendor / CHC'}
          </span>
          <span className="text-[13px] text-slate">Creates a fresh demo account</span>
        </button>
      </div>

      <p className="mt-6 text-[12.5px] text-slate">
        {backend === 'supabase'
          ? 'Vendor demo needs "Confirm email" switched off in Supabase Auth, otherwise sign-up waits for an email.'
          : 'Local mode: farmer and vendor share this browser, so open the farmer flow first, then the vendor demo in the same browser to see the request.'}
      </p>
    </div>
  );
}
