import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Info, LogIn, ShieldCheck } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Button, Field, Panel } from '../../components/ui';
import { supabaseConfigured } from '../../services/supabase';

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.4a5.5 5.5 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.6-5.2 3.6-8.8Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2-3.1 0-5.7-2.1-6.6-4.9H1.4v3.1A12 12 0 0 0 12 24Z"
      />
      <path fill="#FBBC05" d="M5.4 14.4a7.2 7.2 0 0 1 0-4.6V6.7H1.4a12 12 0 0 0 0 10.7l4-3Z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.5 1.8l3.4-3.4A12 12 0 0 0 1.4 6.7l4 3.1C6.3 6.9 8.9 4.8 12 4.8Z"
      />
    </svg>
  );
}

export default function Login() {
  const { login, signInWithGoogle, user, pushToast, backend } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/app';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  useEffect(() => {
    if (user) navigate(from, { replace: true });
  }, [user, from, navigate]);

  useEffect(() => {
    // Supabase reports a cancelled or failed Google sign-in back on this URL.
    const description = new URLSearchParams(window.location.search).get('error_description');
    if (description) setError(description.replace(/\+/g, ' '));
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter both your email address and password.');
      return;
    }
    setBusy(true);
    const result = await login(email, password);
    setBusy(false);
    if (!result.ok) {
      setError(result.error ?? 'Unable to sign in.');
      return;
    }
    pushToast('Signed in successfully.', 'success');
    navigate(from, { replace: true });
  };

  const onGoogle = async () => {
    setError(null);
    setGoogleBusy(true);
    const result = await signInWithGoogle();
    if (!result.ok) {
      setGoogleBusy(false);
      setError(result.error ?? 'Unable to start Google sign-in.');
    }
  };

  return (
    <div className="mx-auto max-w-[1100px] px-3 py-6">
      <div className="mb-4 border-b border-line pb-2">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-slate">
          SHRAMIK workspace
        </p>
        <h1 className="text-[26px]">Workspace Login</h1>
        <p className="mt-1 text-[14px] text-slate">
          Sign in to record booking requests, allocate machinery and manage dispatch.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-[1.15fr_1fr]">
        <Panel title="Sign in to your centre" icon={<LogIn size={17} />}>
          <div className="space-y-3">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 border border-[#EBC1C1] bg-[#FDF3F3] px-3 py-2 text-[13.5px] text-[#8f2626]"
              >
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <button
              type="button"
              className="btn btn-outline w-full"
              onClick={onGoogle}
              disabled={!supabaseConfigured || googleBusy}
            >
              <GoogleMark />
              {googleBusy ? 'Redirecting to Google…' : 'Continue with Google'}
            </button>
            {!supabaseConfigured && (
              <p className="text-[12px] text-slate">
                Google sign-in needs <code>VITE_SUPABASE_URL</code> and{' '}
                <code>VITE_SUPABASE_ANON_KEY</code> in this deployment.
              </p>
            )}

            <p className="flex items-center gap-2 text-[11.5px] uppercase tracking-wide text-slate">
              <span className="h-px flex-1 bg-line" aria-hidden="true" />
              or use a centre email
              <span className="h-px flex-1 bg-line" aria-hidden="true" />
            </p>

            <form onSubmit={onSubmit} noValidate className="space-y-3">
              <Field label="Email address" htmlFor="login-email" required>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.org"
                />
              </Field>
              <Field label="Password" htmlFor="login-password" required>
                <div className="flex">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="input rounded-r-none"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline rounded-l-none min-h-[44px] px-3"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </Field>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  to="/forgot-password"
                  className="text-[13.5px] font-semibold text-navy underline"
                >
                  Forgot password?
                </Link>
                <Button type="submit" loading={busy} icon={<LogIn size={16} />}>
                  Sign in
                </Button>
              </div>
            </form>

            <p className="border-t border-line pt-2 text-[13px] text-slate">
              New centre?{' '}
              <Link to="/register" className="font-semibold text-navy underline">
                Create a CHC workspace
              </Link>
            </p>
          </div>
        </Panel>

        <div className="space-y-3">
          <Panel title="How sign-in works" icon={<ShieldCheck size={17} />}>
            <ul className="space-y-2 text-[13px] text-slate">
              {backend === 'supabase' ? (
                <>
                  <li>
                    <strong className="text-ink">Accounts</strong> are handled by Supabase Auth —
                    email with a password, and Google when that provider is enabled.
                  </li>
                  <li>
                    <strong className="text-ink">Records</strong> live in your Supabase workspace and
                    are enforced by row-level security, so one centre can never read another's data.
                  </li>
                  <li>
                    <strong className="text-ink">This device</strong> keeps a copy for offline use;
                    the server copy is authoritative.
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <strong className="text-ink">No backend is configured here.</strong> Accounts and
                    records stay in this browser on this device.
                  </li>
                  <li>
                    <strong className="text-ink">Centre email accounts</strong> are hashed in the
                    browser and are separate from Google identities.
                  </li>
                  <li>
                    <strong className="text-ink">Records</strong> are stored in IndexedDB on this
                    device, including when you sign in with Google.
                  </li>
                </>
              )}
            </ul>
          </Panel>

          <div className="notice-box">
            <Info size={17} className="mt-0.5 shrink-0 text-[#8a5400]" />
            <p className="text-[13px] text-[#6b4700]">
              {backend === 'supabase'
                ? "Password reset sends Supabase's own email link. Google accounts change their password at Google."
                : 'No email delivery service is configured. Password reset works only for centre email accounts already created on this device.'}
            </p>
          </div>

          <p className="flex items-start gap-1.5 text-[11.5px] text-slate">
            <ShieldCheck size={14} className="mt-0.5 shrink-0" />
            Data from one CHC workspace is never shown inside another. SHRAMIK is not a government
            portal.
          </p>
        </div>
      </div>
    </div>
  );
}
