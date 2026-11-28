import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Droplets, Footprints, Mountain, Square, Sun, Truck } from 'lucide-react';
import { FarmerShell, BarButton } from '../../../features/farmer/FarmerShell';
import { findOperation } from '../../../features/farmer/demo';
import { categoriesForWork } from '../../../services/marketplace';
import { useApp } from '../../../state/AppContext';
import { addDays, todayISO } from '../../../utils/dates';

type Choice = { id: string; hi: string; en: string; Icon: typeof Square };

const TERRAIN: Choice[] = [
  { id: 'flat', hi: 'समतल खेत', en: 'Flat', Icon: Square },
  { id: 'terraced', hi: 'सीढ़ीदार', en: 'Terraced', Icon: Mountain },
];
const ACCESS: Choice[] = [
  { id: 'wide', hi: 'चौड़ा रास्ता', en: 'Wide path', Icon: Truck },
  { id: 'narrow', hi: 'पतला रास्ता', en: 'Narrow', Icon: Footprints },
];
const WATER: Choice[] = [
  { id: 'irrigated', hi: 'सिंचाई है', en: 'Irrigated', Icon: Droplets },
  { id: 'rainfed', hi: 'बारिश पर', en: 'Rain-fed', Icon: Sun },
];

function Question({
  question,
  options,
  value,
  onChange,
}: {
  question: string;
  options: Choice[];
  value: string | null;
  onChange: (id: string) => void;
}) {
  return (
    <fieldset className="mt-5">
      <legend className="mb-2 text-[15px] font-semibold text-navy">{question}</legend>
      <div className="grid grid-cols-2 gap-2.5">
        {options.map((option) => {
          const active = value === option.id;
          const Icon = option.Icon;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.id)}
              className={`tile-lift overflow-hidden rounded-gov border-2 bg-white text-left ${
                active ? 'border-green shadow-[0_0_0_3px_rgba(23,107,58,0.15)]' : 'border-line'
              }`}
            >
              <span className="flex aspect-[5/3] items-center justify-center bg-gradient-to-br from-[#EAF1F8] to-[#DCE6F1]">
                <Icon size={38} className={active ? 'text-green' : 'text-navy/55'} aria-hidden="true" />
              </span>
              <span className="block px-2 py-1.5 text-center">
                <span className="block text-[13.5px] font-semibold leading-tight text-navy">
                  {option.hi}
                </span>
                <span className="block text-[10px] uppercase tracking-wide text-slate">
                  {option.en}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const DAYS = [
  { id: 'today', hi: 'आज', offset: 0 },
  { id: 'tomorrow', hi: 'कल', offset: 1 },
  { id: 'dayafter', hi: 'परसों', offset: 2 },
];

export default function FieldDetails() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { createServiceRequest } = useApp();
  const op = findOperation(params.get('op'));

  const [blocks, setBlocks] = useState(2); // one block = 0.5 acre
  const [terrain, setTerrain] = useState<string | null>(null);
  const [access, setAccess] = useState<string | null>(null);
  const [water, setWater] = useState<string | null>(null);
  const [day, setDay] = useState('tomorrow');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [place, setPlace] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const acres = blocks * 0.5;
  const mobileOk = /^[6-9]\d{9}$/.test(mobile);
  const ready =
    Boolean(terrain && access && water) && name.trim().length > 1 && mobileOk && place.trim().length > 1;

  const submit = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    const categoryId = categoriesForWork(op?.id)[0] ?? 'other';
    const offset = DAYS.find((d) => d.id === day)?.offset ?? 1;
    // "रायपुर, देहरादून" — the district is what decides whether a vendor may
    // legally be offered to this farmer.
    const parts = place.split(',').map((p) => p.trim()).filter(Boolean);
    const district = (parts.length > 1 ? parts[parts.length - 1] : parts[0]) ?? '';
    const village = parts.length > 1 ? parts[0] : '';
    const result = await createServiceRequest({
      categoryId,
      acres,
      district,
      village,
      farmerName: name,
      mobile,
      requiredDate: addDays(todayISO(), offset),
    });
    setBusy(false);
    if (!result.ok || !result.id) {
      setError(result.error ?? 'कुछ गड़बड़ हुई। फिर कोशिश करें।');
      return;
    }
    navigate(`/kaam/quotes?req=${result.id}`);
  };

  return (
    <FarmerShell
      step={2}
      title="खेत की जानकारी"
      backTo="/kaam"
      speak={`कितना खेत है? अभी ${acres} एकड़`}
      bar={
        <BarButton
          label="दाम मंगाएं"
          hint={
            busy
              ? 'भेज रहे हैं…'
              : ready
                ? `${op?.hi ?? 'काम'} · ${acres} एकड़`
                : 'नीचे जानकारी पूरी करें'
          }
          disabled={!ready || busy}
          onClick={submit}
        />
      }
    >
      <div className="px-3 pt-4">
        <h1 className="text-[20px] leading-tight text-navy">कितना खेत है?</h1>

        <div className="mt-3 rounded-gov border border-line bg-white p-3">
          <div className="flex items-end gap-2">
            <p className="text-[34px] font-bold leading-none text-navy">{acres}</p>
            <p className="pb-1 text-[15px] font-semibold text-slate">एकड़</p>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="खेत का नाप">
            {Array.from({ length: 12 }).map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`${(i + 1) * 0.5} एकड़`}
                onClick={() => setBlocks(i + 1)}
                className={`h-9 w-9 rounded-[2px] border-2 transition-colors duration-150 ${
                  i < blocks ? 'border-green bg-green/85' : 'border-line bg-[#F1F4F9]'
                }`}
              />
            ))}
          </div>
          <p className="mt-2 text-[11.5px] text-slate">एक खाना = आधा एकड़</p>
        </div>

        <Question question="खेत कैसा है?" options={TERRAIN} value={terrain} onChange={setTerrain} />
        <Question
          question="ट्रैक्टर कहां तक आ सकता है?"
          options={ACCESS}
          value={access}
          onChange={setAccess}
        />
        <Question question="पानी कहां से?" options={WATER} value={water} onChange={setWater} />

        <fieldset className="mt-5">
          <legend className="mb-2 text-[15px] font-semibold text-navy">कब करना है?</legend>
          <div className="flex gap-2">
            {DAYS.map((d) => (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={day === d.id}
                onClick={() => setDay(d.id)}
                className={`tile-lift h-12 flex-1 rounded-gov border-2 text-[15px] font-semibold ${
                  day === d.id ? 'border-green bg-green text-white' : 'border-line bg-white text-navy'
                }`}
              >
                {d.hi}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="mt-5 rounded-gov border border-line bg-white p-3">
          <legend className="px-1 text-[15px] font-semibold text-navy">आपकी जानकारी</legend>
          <label htmlFor="req-place" className="label">
            गांव, जिला
          </label>
          <input
            id="req-place"
            className="input"
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="रायपुर, देहरादून"
            autoComplete="address-level2"
          />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="req-name" className="label">
                नाम
              </label>
              <input
                id="req-name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                placeholder="राम सिंह"
              />
            </div>
            <div>
              <label htmlFor="req-mobile" className="label">
                मोबाइल
              </label>
              <input
                id="req-mobile"
                className="input"
                inputMode="numeric"
                maxLength={10}
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                autoComplete="tel"
                placeholder="10 अंक"
              />
            </div>
          </div>
          {mobile.length === 10 && !mobileOk && (
            <p className="field-error">नंबर 6, 7, 8 या 9 से शुरू होना चाहिए।</p>
          )}
          {error && <p className="field-error">{error}</p>}
        </fieldset>
      </div>
    </FarmerShell>
  );
}
