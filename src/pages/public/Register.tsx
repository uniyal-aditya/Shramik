import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Building2, CheckCircle2, UserPlus } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Button, Field, Panel } from '../../components/ui';
import { passwordIssues } from '../../services/auth';

const states = [
  'Uttarakhand', 'Uttar Pradesh', 'Punjab', 'Haryana', 'Madhya Pradesh', 'Rajasthan',
  'Bihar', 'Gujarat', 'Maharashtra', 'Karnataka', 'Tamil Nadu', 'Other',
];

export default function Register() {
  const { register, user, pushToast } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirm: '',
    chcName: '',
    district: '',
    state: 'Uttarakhand',
    phone: '',
    address: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) navigate('/app', { replace: true });
  }, [user, navigate]);

  const set =
    (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setForm((prev) => ({ ...prev, [key]: e.target.value }));
    };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Enter a valid email address.';
    const pwd = passwordIssues(form.password);
    if (pwd) next.password = pwd;
    if (form.password !== form.confirm) next.confirm = 'Passwords do not match.';
    if (!form.chcName.trim()) next.chcName = 'Enter the name of your Custom Hiring Centre.';
    if (!form.district.trim()) next.district = 'Enter the district.';
    if (form.phone && !/^\d{10,12}$/.test(form.phone.replace(/\D/g, ''))) {
      next.phone = 'Enter a valid phone number.';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    setFormError(null);
    const result = await register({
      name: form.name,
      email: form.email,
      password: form.password,
      chcName: form.chcName,
      district: form.district,
      state: form.state,
      phone: form.phone,
      address: form.address,
    });
    setBusy(false);
    if (!result.ok) {
      setFormError(result.error ?? 'Unable to create the workspace.');
      return;
    }
    pushToast('Workspace created. Add your first machine to begin.', 'success');
    navigate('/app', { replace: true });
  };

  return (
    <div className="mx-auto max-w-[1000px] px-3 py-6">
      <div className="mb-4 border-b border-line pb-2">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-slate">Registration</p>
        <h1 className="text-[26px]">Create a CHC workspace</h1>
        <p className="mt-1 text-[14px] text-slate">
          This creates one Custom Hiring Centre workspace with you as its owner. The structure allows
          additional centres and staff members to be added later.
        </p>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 border border-[#EBC1C1] bg-[#FDF3F3] px-3 py-2 text-[13.5px] text-[#8f2626]"
          >
            <AlertCircle size={17} className="mt-0.5 shrink-0" />
            <p>{formError}</p>
          </div>
        )}

        <Panel title="Your details" icon={<UserPlus size={17} />}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name" htmlFor="reg-name" error={errors.name} required>
              <input id="reg-name" className="input" value={form.name} onChange={set('name')} autoComplete="name" />
            </Field>
            <Field label="Email address" htmlFor="reg-email" error={errors.email} required>
              <input id="reg-email" type="email" className="input" value={form.email} onChange={set('email')} autoComplete="email" />
            </Field>
            <Field label="Password" htmlFor="reg-password" error={errors.password} hint="At least 8 characters, including a letter and a number." required>
              <input id="reg-password" type="password" className="input" value={form.password} onChange={set('password')} autoComplete="new-password" />
            </Field>
            <Field label="Confirm password" htmlFor="reg-confirm" error={errors.confirm} required>
              <input id="reg-confirm" type="password" className="input" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
            </Field>
          </div>
        </Panel>

        <Panel title="Centre details" icon={<Building2 size={17} />}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Custom Hiring Centre name" htmlFor="reg-chc" error={errors.chcName} className="sm:col-span-2" required>
              <input id="reg-chc" className="input" value={form.chcName} onChange={set('chcName')} placeholder="e.g. Doon Valley Farm Machinery Centre" />
            </Field>
            <Field label="District" htmlFor="reg-district" error={errors.district} required>
              <input id="reg-district" className="input" value={form.district} onChange={set('district')} />
            </Field>
            <Field label="State" htmlFor="reg-state" required>
              <select id="reg-state" className="input" value={form.state} onChange={set('state')}>
                {states.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Centre phone" htmlFor="reg-phone" error={errors.phone} hint="Optional. Digits only.">
              <input id="reg-phone" className="input" value={form.phone} onChange={set('phone')} inputMode="tel" />
            </Field>
            <Field label="Address" htmlFor="reg-address" className="sm:col-span-2">
              <textarea id="reg-address" className="input min-h-[70px]" value={form.address} onChange={set('address')} />
            </Field>
          </div>
          <p className="mt-3 border border-line bg-[#F7F9FC] p-2.5 text-[12.5px] text-slate">
            The workspace starts empty — no sample machinery, bookings or farmers are created. Add
            your own machinery and operators after signing in.
          </p>
        </Panel>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] text-slate">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-navy underline">Sign in</Link>
            <span className="text-slate"> · Google sign-in is available on that page.</span>
          </p>
          <Button type="submit" loading={busy} icon={<CheckCircle2 size={16} />}>
            Create workspace
          </Button>
        </div>
      </form>
    </div>
  );
}
