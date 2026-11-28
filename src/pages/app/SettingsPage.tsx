import { useState } from 'react';
import {
  Building2,
  CloudOff,
  Download,
  Globe2,
  KeyRound,
  RefreshCw,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Badge, Button, Field, PageHeader, Panel } from '../../components/ui';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { LANGUAGES } from '../../i18n';
import { aiConfigured } from '../../services/ai';
import { fmtDateTime } from '../../utils/dates';

export default function SettingsPage() {
  const {
    db, chc, user, role, lang, setLang, t, updateCentre, updateProfileName, changePassword,
    clearOperationalData, flushSync, retrySyncOp, pushToast, online,
  } = useApp();
  const { canInstall, installed, install, busy } = useInstallPrompt();

  const [centre, setCentre] = useState({
    name: chc?.name ?? '',
    district: chc?.district ?? '',
    state: chc?.state ?? '',
    phone: chc?.phone ?? '',
    address: chc?.address ?? '',
  });
  const [profileName, setProfileName] = useState(user?.name ?? '');
  const [pwd, setPwd] = useState({ current: '', next: '', confirm: '' });
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdDone, setPwdDone] = useState(false);

  if (!chc || !user) return null;

  const queue = db.syncQueue
    .filter((o) => o.chcId === chc.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const savePassword = async () => {
    setPwdError(null);
    setPwdDone(false);
    if (pwd.next !== pwd.confirm) {
      setPwdError('New passwords do not match.');
      return;
    }
    const result = await changePassword(pwd.current, pwd.next);
    if (!result.ok) {
      setPwdError(result.error ?? 'Unable to change the password.');
      return;
    }
    setPwd({ current: '', next: '', confirm: '' });
    setPwdDone(true);
    pushToast('Password updated.', 'success');
  };

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={chc.name}
        title={t('settings.title')}
        description="Centre profile, account, language, offline data and application installation."
      />

      <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
        <Panel title="Centre profile" icon={<Building2 size={17} />}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Centre name" htmlFor="set-name" className="sm:col-span-2">
              <input id="set-name" className="input" value={centre.name} onChange={(e) => setCentre({ ...centre, name: e.target.value })} />
            </Field>
            <Field label="District" htmlFor="set-district">
              <input id="set-district" className="input" value={centre.district} onChange={(e) => setCentre({ ...centre, district: e.target.value })} />
            </Field>
            <Field label="State" htmlFor="set-state">
              <input id="set-state" className="input" value={centre.state} onChange={(e) => setCentre({ ...centre, state: e.target.value })} />
            </Field>
            <Field label="Phone" htmlFor="set-phone">
              <input id="set-phone" className="input" value={centre.phone} onChange={(e) => setCentre({ ...centre, phone: e.target.value })} />
            </Field>
            <Field label="Address" htmlFor="set-address" className="sm:col-span-2">
              <textarea id="set-address" className="input min-h-[70px]" value={centre.address} onChange={(e) => setCentre({ ...centre, address: e.target.value })} />
            </Field>
          </div>
          <Button
            className="mt-2"
            onClick={() => {
              if (!centre.name.trim()) {
                pushToast('Centre name cannot be empty.', 'error');
                return;
              }
              updateCentre(centre);
              pushToast('Centre profile saved.', 'success');
            }}
          >
            Save centre profile
          </Button>
          <p className="mt-2 text-[11.5px] text-slate">
            Data isolation is scoped to this centre. Every booking, machine and operator record stores
            the centre identifier.
          </p>
        </Panel>

        <div className="space-y-3">
          <Panel title="Account" icon={<User size={17} />}>
            <div className="space-y-2">
              <Field label="Your name" htmlFor="set-user">
                <div className="flex gap-2">
                  <input id="set-user" className="input" value={profileName} onChange={(e) => setProfileName(e.target.value)} />
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (!profileName.trim()) return;
                      updateProfileName(profileName.trim());
                      pushToast('Name updated.', 'success');
                    }}
                  >
                    Save
                  </Button>
                </div>
              </Field>
              <p className="text-[13px] text-slate">
                Email <strong className="text-ink">{user.email}</strong> · Role{' '}
                <Badge className="border-line bg-[#F7F9FC] text-navy">{role ?? 'member'}</Badge>
                {user.authProvider === 'google' && (
                  <>
                    {' '}· Sign-in{' '}
                    <Badge className="border-[#B5D2E2] bg-[#EDF5FA] text-[#14536E]"
                    >Google</Badge>
                  </>
                )}
              </p>
            </div>
          </Panel>

          <Panel title="Change password" icon={<KeyRound size={17} />}>
            {!user.passwordHash ? (
              <p className="text-[13px] text-slate">
                This account signs in with Google. Its password is managed by your Google account, so
                there is nothing to change here.
              </p>
            ) : (
              <>
                <div className="grid gap-2 sm:grid-cols-3">
                  <Field label="Current" htmlFor="pwd-current">
                    <input id="pwd-current" type="password" className="input" value={pwd.current} onChange={(e) => setPwd({ ...pwd, current: e.target.value })} autoComplete="current-password" />
                  </Field>
                  <Field label="New" htmlFor="pwd-next">
                    <input id="pwd-next" type="password" className="input" value={pwd.next} onChange={(e) => setPwd({ ...pwd, next: e.target.value })} autoComplete="new-password" />
                  </Field>
                  <Field label="Confirm new" htmlFor="pwd-confirm">
                    <input id="pwd-confirm" type="password" className="input" value={pwd.confirm} onChange={(e) => setPwd({ ...pwd, confirm: e.target.value })} autoComplete="new-password" />
                  </Field>
                </div>
                {pwdError && <p className="field-error" role="alert">{pwdError}</p>}
                {pwdDone && <p className="text-[12.5px] text-green">Password changed.</p>}
                <Button className="mt-2" variant="outline" onClick={savePassword}>
                  Update password
                </Button>
              </>
            )}
          </Panel>

          <Panel title="Language" icon={<Globe2 size={17} />}>
            <Field label="Interface language" htmlFor="set-lang" hint="English and Hindi are available. Regional languages can be added through the translation files.">
              <select id="set-lang" className="input" value={lang} onChange={(e) => setLang(e.target.value as typeof lang)}>
                {LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>{l.label} — {l.native}</option>
                ))}
              </select>
            </Field>
          </Panel>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
        <Panel
          id="offline"
          title="Offline changes"
          icon={<CloudOff size={17} />}
          actions={
            <Button size="xs" variant="outline" icon={<RefreshCw size={13} />} onClick={flushSync} disabled={!online}>
              Verify now
            </Button>
          }
        >
          <div className="mb-2 flex flex-wrap items-center gap-2 text-[12.5px]">
            <Badge className={online ? 'border-[#B3D3BD] bg-[#E8F2EA] text-green' : 'border-[#F0CE93] bg-[#FFF4E0] text-[#8a5400]'}>
              {online ? 'Online' : 'Offline'}
            </Badge>
            <span className="text-slate">
              {queue.filter((o) => o.status === 'pending').length} pending ·{' '}
              {queue.filter((o) => o.status === 'conflict').length} conflict(s) ·{' '}
              {queue.filter((o) => o.status === 'synced').length} verified
            </span>
          </div>
          {queue.length === 0 ? (
            <p className="text-[13px] text-slate">
              No offline changes recorded. Bookings created without a connection are listed here with
              their verification result.
            </p>
          ) : (
            <ul className="divide-y divide-[#EDF1F6]">
              {queue.map((op) => {
                const payload = op.payload as { bookingId?: string };
                return (
                  <li key={op.id} className="py-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[13px]">
                        <strong className="text-navy">{payload.bookingId}</strong>
                        <span className="text-slate"> · saved {fmtDateTime(op.createdAt)}</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Badge
                          className={
                            op.status === 'synced'
                              ? 'border-[#B3D3BD] bg-[#E8F2EA] text-success'
                              : op.status === 'conflict'
                                ? 'border-[#EBC1C1] bg-[#FBEAEA] text-danger'
                                : op.status === 'failed'
                                  ? 'border-[#CBD5E0] bg-[#EDF1F5] text-slate'
                                  : 'border-[#F0CE93] bg-[#FFF4E0] text-[#8a5400]'
                          }
                        >
                          {op.status}
                        </Badge>
                        {op.status !== 'synced' && (
                          <Button size="xs" variant="outline" onClick={() => retrySyncOp(op.id)}>
                            Retry
                          </Button>
                        )}
                      </div>
                    </div>
                    {op.message && <p className="mt-0.5 text-[12px] text-[#8f2626]">{op.message}</p>}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-2 border-t border-line pt-2 text-[11.5px] text-slate">
            No remote server is configured in this build, so verification compares the offline booking
            with the centre register held on this device. A provisional booking is never presented as a
            confirmed allocation.
          </p>
        </Panel>

        <div className="space-y-3">
          <Panel title="Install application" icon={<Download size={17} />}>
            {installed ? (
              <p className="text-[13.5px] text-slate">
                SHRAMIK is running as an installed application.
              </p>
            ) : (
              <>
                <p className="text-[13.5px] text-slate">
                  Install SHRAMIK on this device for a full-screen app window and offline access to the
                  application shell and cached records.
                </p>
                <Button
                  className="mt-2"
                  variant="navy"
                  icon={<Download size={16} />}
                  onClick={install}
                  disabled={!canInstall}
                  loading={busy}
                >
                  {canInstall ? 'Install SHRAMIK' : 'Installation not offered by this browser'}
                </Button>
                <p className="mt-2 text-[11.5px] text-slate">
                  {canInstall
                    ? 'Your browser will ask for confirmation.'
                    : 'Installation is offered by supported browsers (Chrome, Edge, Android Chrome) after the app is served over HTTPS or localhost. Use the browser menu → “Install app” if available.'}
                </p>
              </>
            )}
          </Panel>

          <Panel title="AI extraction" icon={<Sparkles size={17} />}>
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                className={
                  aiConfigured()
                    ? 'border-[#B3D3BD] bg-[#E8F2EA] text-green'
                    : 'border-[#F0CE93] bg-[#FFF4E0] text-[#8a5400]'
                }
              >
                {aiConfigured() ? 'Provider proxy configured' : 'No AI provider configured'}
              </Badge>
            </div>
            <p className="mt-2 text-[13px] text-slate">
              {aiConfigured()
                ? 'Booking messages are sent to the server-side proxy named by VITE_AI_PROXY_URL. API keys stay on the server.'
                : 'The booking extractor uses a deterministic local parser. Set VITE_AI_PROXY_URL to a server-side proxy to use an AI provider; keys must never be placed in frontend code.'}
            </p>
            <p className="mt-1.5 text-[11.5px] text-slate">
              Extraction only fills a draft form. It cannot confirm bookings or override scheduling
              conflicts.
            </p>
          </Panel>

          <Panel id="data" title="Data management" icon={<Trash2 size={17} />}>
            <p className="text-[13px] text-slate">
              You can clear this workspace’s operational records. Account and centre details are
              kept.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                variant="danger"
                onClick={() => {
                  if (
                    !window.confirm(
                      'Delete all machinery, operators, bookings, maintenance and customer records for this centre? This cannot be undone.',
                    )
                  )
                    return;
                  clearOperationalData();
                }}
              >
                Clear operational records
              </Button>
            </div>
            <p className="mt-2 text-[11.5px] text-slate">
              Records are stored in IndexedDB on this device. Clearing browser storage also removes them.
            </p>
          </Panel>
        </div>
      </div>

      <Panel title="Data model and privacy" icon={<Building2 size={17} />}>
        <div className="grid gap-3 text-[13px] text-slate sm:grid-cols-2">
          <div>
            <p className="font-semibold text-ink">What is stored</p>
            <ul className="ml-4 list-disc">
              <li>Centre, users and membership records</li>
              <li>Customers, machinery, operators and categories</li>
              <li>Bookings, allocations, dispatch and return records</li>
              <li>Maintenance records, activity log and notifications</li>
              <li>Offline sync queue and AI extraction log</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-ink">What is not stored or claimed</p>
            <ul className="ml-4 list-disc">
              <li>No government identifiers or scheme data</li>
              <li>No live GPS or vehicle tracking</li>
              <li>No WhatsApp / SMS integration</li>
              <li>No production credentials in the browser</li>
            </ul>
          </div>
        </div>
      </Panel>
    </div>
  );
}
