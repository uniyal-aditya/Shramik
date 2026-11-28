import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Info, KeyRound } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Button, Field, Panel } from '../../components/ui';

export default function ForgotPassword() {
  const { resetPassword, pushToast, backend } = useApp();
  const viaEmail = backend === 'supabase';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!viaEmail && password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    const result = await resetPassword(email, viaEmail ? '' : password);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Unable to reset the password.');
      return;
    }
    setDone(true);
    pushToast(
      viaEmail ? 'Reset link sent. Check your email.' : 'Password updated. You can now sign in.',
      'success',
    );
  };

  return (
    <div className="mx-auto max-w-[720px] px-3 py-6">
      <div className="mb-4 border-b border-line pb-2">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-slate">Account recovery</p>
        <h1 className="text-[26px]">Reset your password</h1>
      </div>

      {done ? (
        <Panel
          title={viaEmail ? 'Reset link sent' : 'Password updated'}
          icon={<CheckCircle2 size={17} />}
        >
          {viaEmail ? (
            <p className="text-[14px]">
              We sent a password reset link to <strong>{email}</strong>. Open it, set a new password,
              then sign in.
            </p>
          ) : (
            <p className="text-[14px]">
              The password for <strong>{email}</strong> has been changed. Sign in with the new
              password.
            </p>
          )}
          <Link to="/login" className="btn btn-primary mt-3 no-underline">Go to login</Link>
        </Panel>
      ) : (
        <Panel title="Set a new password" icon={<KeyRound size={17} />}>
          <form onSubmit={onSubmit} noValidate className="space-y-3">
            <div className="notice-box">
              <Info size={17} className="mt-0.5 shrink-0 text-[#8a5400]" />
              <p className="text-[13px] text-[#6b4700]">
                {viaEmail
                  ? 'Enter the email address of your account. Supabase emails you a secure link that sets a new password — this app never sees or stores it.'
                  : 'No email service is configured for this build, so no reset link is sent. Accounts are stored on this device: confirm the email address of the account on this device and choose a new password.'}
              </p>
            </div>
            {error && (
              <div role="alert" className="flex items-start gap-2 border border-[#EBC1C1] bg-[#FDF3F3] px-3 py-2 text-[13.5px] text-[#8f2626]">
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                <p>{error}</p>
              </div>
            )}
            <Field label="Account email" htmlFor="fp-email" required>
              <input id="fp-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
            </Field>
            {!viaEmail && (
              <>
                <Field label="New password" htmlFor="fp-password" hint="At least 8 characters, including a letter and a number." required>
                  <input id="fp-password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
                </Field>
                <Field label="Confirm new password" htmlFor="fp-confirm" required>
                  <input id="fp-confirm" type="password" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
                </Field>
              </>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link to="/login" className="text-[13.5px] font-semibold text-navy underline">Back to login</Link>
              <Button type="submit" loading={busy} icon={<KeyRound size={16} />}>
                {viaEmail ? 'Send reset link' : 'Update password'}
              </Button>
            </div>
          </form>
        </Panel>
      )}
    </div>
  );
}
