import { useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  ClipboardList,
  CloudOff,
  Cpu,
  Gauge,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Settings,
  Tractor,
  Truck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { Wordmark, Logo } from '../components/brand/Logo';
import { useApp } from '../state/AppContext';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import { LANGUAGES } from '../i18n';
import { fmtDateTime } from '../utils/dates';
import { ToastStack } from '../components/ui';

const appNav = [
  { to: '/app', labelKey: 'app.dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/requests', labelKey: 'app.requests', icon: Inbox },
  { to: '/app/bookings', labelKey: 'app.bookings', icon: ClipboardList },
  { to: '/app/schedule', labelKey: 'app.schedule', icon: CalendarDays },
  { to: '/app/dispatch', labelKey: 'app.dispatch', icon: Truck },
  { to: '/app/machinery', labelKey: 'app.machinery', icon: Tractor },
  { to: '/app/operators', labelKey: 'app.operators', icon: Users },
  { to: '/app/maintenance', labelKey: 'app.maintenance', icon: Wrench },
  { to: '/app/reports', labelKey: 'app.reports', icon: Gauge },
  { to: '/app/settings', labelKey: 'app.settings', icon: Settings },
];

export function AppLayout() {
  const { chc, user, role, online, lang, setLang, logout, db, t, toasts, dismissToast, flushSync } =
    useApp();
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { canInstall, install } = useInstallPrompt();

  const notifications = useMemo(
    () =>
      db.notifications
        .filter((n) => n.chcId === chc?.id)
        .sort((a, b) => b.at.localeCompare(a.at)),
    [db.notifications, chc?.id],
  );
  const unread = notifications.filter((n) => !n.read).length;
  const pendingSync = db.syncQueue.filter(
    (o) => o.chcId === chc?.id && o.status === 'pending',
  ).length;

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main-content" className="skip-link">
        Skip to Main Content
      </a>

      <div className="bg-navy2 text-white">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-3 py-1.5 text-[12.5px]">
          <p className="flex flex-wrap items-center gap-x-3">
            <span className="font-semibold text-white">{chc?.name ?? 'CHC Workspace'}</span>
            <span className="text-white/40" aria-hidden="true">|</span>
            <span className="text-white/80">
              {chc?.district}, {chc?.state}
            </span>
            <span className="hidden text-white/40 sm:inline" aria-hidden="true">|</span>
            <span className="hidden text-white/70 sm:inline">{today}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="inline-flex items-center gap-1 rounded-[2px] border border-white/25 px-1.5 py-0.5"
              title={online ? 'Connected to the network' : 'Offline — changes are saved on this device'}
            >
              <span
                className={`h-2 w-2 rounded-full ${online ? 'bg-[#63d089]' : 'bg-[#e9a23b]'}`}
                aria-hidden="true"
              />
              {online ? t('common.online') : t('common.offline')}
            </span>
            {pendingSync > 0 && (
              <button
                type="button"
                onClick={flushSync}
                className="inline-flex items-center gap-1 rounded-[2px] border border-saffron bg-[#3b2a0e] px-1.5 py-0.5 font-semibold text-saffron"
                title="Verify locally saved bookings"
              >
                <RefreshCw size={12} /> {pendingSync} {t('common.pendingSync')}
              </button>
            )}
            <label htmlFor="app-language" className="sr-only">
              Select language
            </label>
            <select
              id="app-language"
              value={lang}
              onChange={(e) => setLang(e.target.value as 'en' | 'hi')}
              className="rounded-[2px] border border-white/25 bg-navy2 px-1.5 py-0.5 text-[12.5px] text-white"
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value} className="text-ink">
                  {l.native}
                </option>
              ))}
            </select>
            <span className="text-white/30" aria-hidden="true">|</span>
            <span className="text-white/85">
              {user?.name} <span className="text-white/55">({role ?? 'member'})</span>
            </span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1 font-semibold text-white hover:underline"
            >
              <LogOut size={13} /> {t('common.logout')}
            </button>
          </div>
        </div>
      </div>

      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-3 py-2.5">
          <Link to="/app" className="flex items-center gap-2.5 no-underline">
            <Logo size={42} />
            <div>
              <Wordmark compact />
              <p className="text-[11px] text-slate">Operations workspace</p>
            </div>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            {canInstall && (
              <button type="button" onClick={install} className="btn btn-outline btn-sm">
                <Cpu size={15} /> Install app
              </button>
            )}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifications((v) => !v)}
                className="btn btn-outline btn-sm relative"
                aria-expanded={showNotifications}
                aria-haspopup="true"
              >
                <Bell size={16} />
                {t('common.notifications')}
                {unread > 0 && (
                  <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </button>
              {showNotifications && (
                <>
                  <button
                    type="button"
                    aria-label="Close notifications"
                    className="fixed inset-0 z-30 cursor-default"
                    onClick={() => setShowNotifications(false)}
                  />
                  <div className="absolute right-0 z-40 mt-1 w-[min(92vw,380px)] border border-line bg-white shadow-lg rounded-gov">
                    <div className="panel-head">
                      <h2 className="panel-title">
                        <Bell size={16} /> Notifications
                      </h2>
                      <NotificationsReadAll />
                    </div>
                    <ul className="max-h-[320px] divide-y divide-[#E8EDF3] overflow-y-auto">
                      {notifications.length === 0 && (
                        <li className="px-3 py-4 text-[13.5px] text-slate">No notifications yet.</li>
                      )}
                      {notifications.slice(0, 20).map((n) => (
                        <li key={n.id} className={n.read ? 'px-3 py-2.5' : 'bg-[#F7FAFD] px-3 py-2.5'}>
                          <p className="flex items-start gap-1.5 text-[13.5px] font-semibold text-ink">
                            <span
                              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                n.kind === 'danger'
                                  ? 'bg-danger'
                                  : n.kind === 'warning'
                                    ? 'bg-warn'
                                    : n.kind === 'success'
                                      ? 'bg-success'
                                      : 'bg-navy'
                              }`}
                              aria-hidden="true"
                            />
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-[12.5px] leading-snug text-slate">{n.body}</p>
                          <p className="mt-1 text-[11.5px] text-slate/80">{fmtDateTime(n.at)}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => navigate('/app/bookings/new')}
            >
              <Plus size={16} /> {t('bookings.new')}
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm lg:hidden"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-expanded={mobileNavOpen}
              aria-controls="app-nav"
            >
              {mobileNavOpen ? <X size={16} /> : <Menu size={16} />}
              Menu
            </button>
          </div>
        </div>
      </header>

      <nav className="bg-navy text-white" aria-label="Workspace navigation" id="app-nav">
        <div className="mx-auto max-w-[1360px]">
          <ul
            className={`${
              mobileNavOpen ? 'grid grid-cols-2 gap-px p-2' : 'hidden'
            } lg:flex lg:flex-wrap lg:gap-0 lg:p-0`}
          >
            {appNav.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2 border-b-2 px-3 py-2.5 text-[13.5px] font-medium no-underline transition-colors lg:px-3.5 ${
                        isActive
                          ? 'border-saffron bg-navy2 text-white'
                          : 'border-transparent text-white/85 hover:bg-navy2 hover:text-white'
                      }`
                    }
                  >
                    <Icon size={16} />
                    {t(item.labelKey)}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {!online && (
        <div className="border-b border-[#B5D2E2] bg-[#EDF5FA]">
          <div className="mx-auto flex max-w-[1360px] items-center gap-2 px-3 py-1.5 text-[12.5px] text-[#14536E]">
            <CloudOff size={15} />
            You are offline. New bookings are saved on this device and marked{' '}
            <strong>provisional</strong> until they can be verified.
          </div>
        </div>
      )}

      <main id="main-content" className="mx-auto w-full max-w-[1360px] flex-1 px-3 py-4">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-2 px-3 py-3 text-[12px] text-slate">
          <p>SHRAMIK — independent operations system for Custom Hiring Centres. Not a government portal.</p>
          <p>
            Local first · Data stored on this device
            {pendingSync > 0 ? ` · ${pendingSync} change(s) awaiting verification` : ''}
          </p>
        </div>
      </footer>
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

function NotificationsReadAll() {
  const { markAllNotificationsRead } = useApp();
  return (
    <button
      type="button"
      className="btn btn-outline btn-xs"
      onClick={markAllNotificationsRead}
    >
      Mark all read
    </button>
  );
}
