import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, ChevronLeft, ChevronRight, Tractor, User, Users } from 'lucide-react';
import { Field } from '../../../components/ui';

type ProviderType = 'individual' | 'chc' | 'business' | 'fpo';

const TYPES: { id: ProviderType; hi: string; en: string; Icon: typeof User }[] = [
  { id: 'individual', hi: 'अकेला मालिक', en: 'Individual owner', Icon: User },
  { id: 'chc', hi: 'कस्टम हायरिंग', en: 'Custom Hiring Centre', Icon: Tractor },
  { id: 'business', hi: 'मशीनरी दुकान', en: 'Machinery business', Icon: Building2 },
  { id: 'fpo', hi: 'एफपीओ / समिति', en: 'FPO / Cooperative', Icon: Users },
];

const CATEGORIES = [
  'ट्रैक्टर',
  'रोटावेटर',
  'सुपर सीडर',
  'हैप्पी सीडर',
  'कंबाइन हार्वेस्टर',
  'थ्रेशर',
  'स्प्रेयर',
  'बेलर',
];

const STEP_LABELS = ['आप कौन हैं', 'प्रोफ़ाइल', 'मशीन और दाम', 'जांच और पब्लिश'];

function Progress({ step }: { step: number }) {
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between text-[11.5px] font-semibold text-slate">
        <span>{STEP_LABELS[step - 1]}</span>
        <span>{step} / 4</span>
      </div>
      <div className="mt-1.5 h-1 w-full bg-[#E3E9F1]">
        <div
          className="h-1 bg-green transition-[width] duration-500 ease-out"
          style={{ width: `${(step / 4) * 100}%` }}
        />
      </div>
    </div>
  );
}

export default function VendorJoin() {
  const [step, setStep] = useState(1);
  const [type, setType] = useState<ProviderType | null>(null);
  const [profile, setProfile] = useState({
    name: '',
    mobile: '',
    business: '',
    village: '',
    district: '',
  });
  const [machine, setMachine] = useState({
    category: CATEGORIES[0],
    make: '',
    model: '',
    hp: '',
    perAcre: '',
    perHour: '',
    transport: '',
    operator: true,
    fuel: true,
  });
  const [done, setDone] = useState(false);

  const setP = (key: keyof typeof profile) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setProfile((p) => ({ ...p, [key]: e.target.value }));
  const setM =
    (key: keyof typeof machine) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setMachine((m) => ({ ...m, [key]: e.target.value }));

  const profileOk = profile.name.trim().length > 1 && /^[6-9]\d{9}$/.test(profile.mobile);
  const machineOk = machine.make.trim().length > 1 && Number(machine.perAcre) > 0;

  if (done) {
    return (
      <div className="mx-auto max-w-[760px] px-3 py-8">
        <div className="panel p-6 text-center">
          <div className="animate-pop mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green text-white">
            <CheckCircle2 size={30} aria-hidden="true" />
          </div>
          <h1 className="mt-3 text-[24px]">लिस्टिंग जमा हो गई</h1>
          <p className="mt-1 text-[14px] text-slate">
            एडमिन जांच के बाद {profile.business || profile.name || 'आपका'} का सामान किसानों को दिखेगा।
          </p>
          <div className="mx-auto mt-4 max-w-sm rounded-gov border border-line bg-[#F7F9FC] p-3 text-left text-[13px]">
            <p className="font-semibold text-navy">{machine.category}</p>
            <p className="text-slate">
              {machine.make} {machine.model} {machine.hp && `· ${machine.hp} HP`}
            </p>
            <p className="mt-1 text-navy">
              ₹{Number(machine.perAcre || 0).toLocaleString('en-IN')} / एकड़
              {machine.perHour && ` · ₹${Number(machine.perHour).toLocaleString('en-IN')} / घंटा`}
            </p>
            <p className="mt-1 text-[11.5px] text-slate">
              {machine.operator ? 'ऑपरेटर शामिल' : 'ऑपरेटर अलग'} ·{' '}
              {machine.fuel ? 'डीज़ल शामिल' : 'डीज़ल अलग'}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link to="/app" className="btn btn-primary no-underline">
              वेंडर पोर्टल खोलें
            </Link>
            <Link to="/" className="btn btn-outline no-underline">
              होम
            </Link>
          </div>
          <p className="mt-3 text-[11px] text-slate">
            डेमो: यह लिस्टिंग सर्वर पर नहीं भेजी गई। Supabase जुड़ने पर असली रिकॉर्ड बनेगा।
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[820px] px-3 py-5">
      <Progress step={step} />

      {step === 1 && (
        <section className="animate-fade-up">
          <h1 className="text-[24px]">आप काम कैसे करते हैं?</h1>
          <p className="mt-1 text-[13.5px] text-slate">एक चुनें — बाकी जानकारी अगले चरण में।</p>
          <div role="radiogroup" aria-label="प्रदाता का प्रकार" className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {TYPES.map((t) => {
              const active = type === t.id;
              const Icon = t.Icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setType(t.id)}
                  className={`tile-lift rounded-gov border-2 bg-white p-3 text-center ${
                    active ? 'border-green shadow-[0_0_0_3px_rgba(23,107,58,0.15)]' : 'border-line'
                  }`}
                >
                  <span className="mx-auto flex h-14 w-14 items-center justify-center bg-[#EAF1F8]">
                    <Icon size={26} className={active ? 'text-green' : 'text-navy/60'} aria-hidden="true" />
                  </span>
                  <span className="mt-2 block text-[14px] font-semibold text-navy">{t.hi}</span>
                  <span className="block text-[10.5px] uppercase tracking-wide text-slate">{t.en}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="animate-fade-up">
          <h1 className="text-[24px]">आपकी जानकारी</h1>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="आपका नाम" htmlFor="v-name" required>
              <input id="v-name" className="input" value={profile.name} onChange={setP('name')} />
            </Field>
            <Field label="मोबाइल" htmlFor="v-mobile" required hint="OTP इसी नंबर पर आएगा।">
              <input
                id="v-mobile"
                className="input"
                inputMode="numeric"
                maxLength={10}
                value={profile.mobile}
                onChange={(e) => setProfile((p) => ({ ...p, mobile: e.target.value.replace(/\D/g, '') }))}
              />
            </Field>
            {type !== 'individual' && (
              <Field label="व्यवसाय / CHC का नाम" htmlFor="v-business">
                <input id="v-business" className="input" value={profile.business} onChange={setP('business')} />
              </Field>
            )}
            <Field label="गाँव" htmlFor="v-village" required>
              <input id="v-village" className="input" value={profile.village} onChange={setP('village')} />
            </Field>
            <Field label="ज़िला" htmlFor="v-district" required>
              <input id="v-district" className="input" value={profile.district} onChange={setP('district')} />
            </Field>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="animate-fade-up">
          <h1 className="text-[24px]">पहली मशीन</h1>
          <p className="mt-1 text-[13.5px] text-slate">फोटो बाद में जोड़ सकते हैं, दाम ज़रूरी है।</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="मशीन का प्रकार" htmlFor="m-cat" required>
              <select id="m-cat" className="input" value={machine.category} onChange={setM('category')}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="ब्रांड" htmlFor="m-make" required>
              <input id="m-make" className="input" value={machine.make} onChange={setM('make')} placeholder="Mahindra" />
            </Field>
            <Field label="मॉडल" htmlFor="m-model">
              <input id="m-model" className="input" value={machine.model} onChange={setM('model')} />
            </Field>
            <Field label="हॉर्सपावर" htmlFor="m-hp">
              <input id="m-hp" className="input" inputMode="numeric" value={machine.hp} onChange={setM('hp')} />
            </Field>
            <Field label="दाम प्रति एकड़ (₹)" htmlFor="m-acre" required>
              <input
                id="m-acre"
                className="input"
                inputMode="numeric"
                value={machine.perAcre}
                onChange={setM('perAcre')}
              />
            </Field>
            <Field label="दाम प्रति घंटा (₹)" htmlFor="m-hour">
              <input
                id="m-hour"
                className="input"
                inputMode="numeric"
                value={machine.perHour}
                onChange={setM('perHour')}
              />
            </Field>
            <Field label="ढुलाई (₹)" htmlFor="m-transport" hint="गाँव तक लाने का खर्च।">
              <input
                id="m-transport"
                className="input"
                inputMode="numeric"
                value={machine.transport}
                onChange={setM('transport')}
              />
            </Field>
            <div className="flex flex-col justify-end gap-2">
              <label className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={machine.operator}
                  onChange={(e) => setMachine((m) => ({ ...m, operator: e.target.checked }))}
                />
                ऑपरेटर शामिल
              </label>
              <label className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={machine.fuel}
                  onChange={(e) => setMachine((m) => ({ ...m, fuel: e.target.checked }))}
                />
                डीज़ल शामिल
              </label>
            </div>
          </div>
        </section>
      )}

      {step === 4 && (
        <section className="animate-fade-up">
          <h1 className="text-[24px]">जांच करें</h1>
          <div className="panel mt-3 divide-y divide-[#EDF1F6]">
            {[
              ['प्रकार', TYPES.find((t) => t.id === type)?.hi ?? '—'],
              ['नाम', profile.name || '—'],
              ['मोबाइल', profile.mobile || '—'],
              ['गाँव / ज़िला', [profile.village, profile.district].filter(Boolean).join(', ') || '—'],
              ['मशीन', `${machine.category} · ${machine.make} ${machine.model}`.trim()],
              ['दाम', `₹${machine.perAcre || 0} / एकड़`],
            ].map(([k, v]) => (
              <div key={k} className="flex items-start justify-between gap-3 px-3 py-2 text-[13.5px]">
                <span className="text-slate">{k}</span>
                <span className="text-right font-semibold text-navy">{v}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11.5px] leading-snug text-slate">
            पब्लिश करने पर एडमिन जांच होगी। हम सरकारी सत्यापन का दावा नहीं करते।
          </p>
        </section>
      )}

      <div className="mt-5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          disabled={step === 1}
          className="btn btn-outline disabled:opacity-40"
        >
          <ChevronLeft size={17} /> पीछे
        </button>

        {step < 4 ? (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(4, s + 1))}
            disabled={(step === 1 && !type) || (step === 2 && !profileOk) || (step === 3 && !machineOk)}
            className="btn btn-primary disabled:opacity-50"
          >
            आगे <ChevronRight size={17} />
          </button>
        ) : (
          <button type="button" onClick={() => setDone(true)} className="btn btn-primary">
            पब्लिश करें <CheckCircle2 size={17} />
          </button>
        )}
      </div>
    </div>
  );
}
