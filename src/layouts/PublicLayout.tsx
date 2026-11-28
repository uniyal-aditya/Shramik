import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Accessibility,
  HelpCircle,
  LogIn,
  Menu,
  Phone,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Logo, Wordmark } from '../components/brand/Logo';
import { useApp } from '../state/AppContext';
import { LANGUAGES } from '../i18n';

const publicNav = [
  { to: '/', label: 'Home', end: true },
  { to: '/#features', label: 'Features' },
  { to: '/#how-it-works', label: 'How It Works' },
  { to: '/#media', label: 'Media' },
  { to: '/#operators', label: 'For CHC Operators' },
  { to: '/help', label: 'Help' },
  { to: '/contact', label: 'Contact' },
];

export function PublicLayout({ children }: { children: ReactNode }) {
  const { t, lang, setLang, user } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    navigate(`/help?q=${encodeURIComponent(query.trim())}`);
    setQuery('');
  };

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main-content" className="skip-link">
        Skip to Main Content
      </a>

      <div className="bg-navy2 text-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-1 text-[12.5px]">
          <div className="flex items-center gap-3">
            <a href="#main-content" className="hover:underline">
              Skip to Main Content
            </a>
            <span className="text-white/40" aria-hidden="true">|</span>
            <Link to="/help" className="hover:underline">Help</Link>
            <span className="text-white/40" aria-hidden="true">|</span>
            <Link to="/help#accessibility" className="inline-flex items-center gap-1 hover:underline">
              <Accessibility size={13} /> Accessibility
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="site-language" className="sr-only">
              Select language
            </label>
            <select
              id="site-language"
              value={lang}
              onChange={(e) => setLang(e.target.value as 'en' | 'hi')}
              className="rounded-[2px] border border-white/30 bg-navy2 px-2 py-1 text-[12.5px] text-white"
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value} className="text-ink">
                  {l.native}
                </option>
              ))}
            </select>
            <span className="text-white/40" aria-hidden="true">|</span>
            <Link to="/contact" className="inline-flex items-center gap-1 hover:underline">
              <Phone size={13} /> Contact
            </Link>
          </div>
        </div>
      </div>

      <header className="border-b-2 border-saffron bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-3 py-3">
          <Link to="/" className="flex items-center gap-3 no-underline">
            <Logo size={48} />
            <div>
              <Wordmark />
              <p className="mt-0.5 max-w-[420px] text-[11.5px] text-slate">
                An independent operations portal for Custom Hiring Centres
              </p>
            </div>
          </Link>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <form onSubmit={onSearch} className="flex min-w-[200px] flex-1 items-stretch sm:max-w-[320px]" role="search">
              <label htmlFor="site-search" className="sr-only">
                Search SHRAMIK help and features
              </label>
              <input
                id="site-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="input rounded-r-none min-h-[40px] text-[14px]"
                placeholder="Search help, features, machinery…"
              />
              <button
                type="submit"
                className="btn btn-navy rounded-l-none min-h-[40px] px-3"
                aria-label="Search"
              >
                <Search size={16} />
              </button>
            </form>
            <Link to={user ? '/app' : '/login'} className="btn btn-primary btn-sm no-underline">
              <LogIn size={16} />
              {user ? 'Open Dashboard' : 'Login / Dashboard'}
            </Link>
          </div>
        </div>
      </header>

      <div className="bg-saffron/15 border-b border-saffron/40">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-5 gap-y-1 px-3 py-2 text-[14px]">
          <Link to="/kaam" className="font-semibold text-green no-underline hover:underline">
            किसान? काम बुक करें →
          </Link>
          <Link to="/demo" className="font-semibold text-navy no-underline hover:underline">
            Demo login (Farmer / Vendor)
          </Link>
        </div>
      </div>

      <nav className="bg-navy text-white" aria-label="Main navigation">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-3">
          <ul className="hidden flex-wrap items-center md:flex">
            {publicNav.map((item) => (
              <li key={item.to}>
                {item.to.startsWith('/#') ? (
                  <a
                    href={item.to}
                    className="block px-3.5 py-3 text-[14px] font-medium text-white/90 hover:bg-navy2 hover:text-white"
                  >
                    {item.label}
                  </a>
                ) : (
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `block px-3.5 py-3 text-[14px] font-medium no-underline ${
                        isActive ? 'bg-navy2 text-white underline decoration-saffron decoration-2 underline-offset-4' : 'text-white/90 hover:bg-navy2 hover:text-white'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                )}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn btn-navy btn-sm my-1.5 md:hidden"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-controls="mobile-public-nav"
          >
            {menuOpen ? <X size={16} /> : <Menu size={16} />}
            Menu
          </button>
          <p className="hidden items-center gap-1.5 py-3 text-[12.5px] text-white/70 lg:flex">
            <ShieldCheck size={14} /> Centre-scoped data access
          </p>
        </div>
        {menuOpen && (
          <ul id="mobile-public-nav" className="border-t border-white/15 px-3 pb-3 md:hidden">
            {publicNav.map((item) => (
              <li key={item.to}>
                {item.to.startsWith('/#') ? (
                  <a
                    href={item.to}
                    onClick={() => setMenuOpen(false)}
                    className="block border-b border-white/10 py-2.5 text-[14px] text-white no-underline"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    to={item.to}
                    onClick={() => setMenuOpen(false)}
                    className="block border-b border-white/10 py-2.5 text-[14px] text-white no-underline"
                  >
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </nav>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="mt-8 border-t-4 border-saffron bg-navy2 text-white">
        <div className="mx-auto grid max-w-[1280px] gap-6 px-3 py-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2">
              <Logo size={38} />
              <div>
                <p className="text-[17px] font-bold">
                  SHR<span className="text-saffron">AMIK</span>
                </p>
                <p className="text-[11.5px] text-white/70">Operations & Dispatch</p>
              </div>
            </div>
            <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-white/75">
              An operations platform for Custom Hiring Centres that rent agricultural machinery to
              farmers.
            </p>
          </div>
          <div>
            <h2 className="mb-2 text-[14px] font-semibold text-white">Product</h2>
            <ul className="space-y-1.5 text-[13px] text-white/80">
              <li><a className="hover:underline" href="/#features">Features</a></li>
              <li><a className="hover:underline" href="/#how-it-works">How it works</a></li>
              <li><a className="hover:underline" href="/#media">Media gallery</a></li>
              <li><a className="hover:underline" href="/#operators">For CHC operators</a></li>
              <li><Link className="hover:underline" to="/register">Create a workspace</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="mb-2 text-[14px] font-semibold text-white">Support</h2>
            <ul className="space-y-1.5 text-[13px] text-white/80">
              <li><Link className="hover:underline" to="/help">Help centre</Link></li>
              <li><Link className="hover:underline" to="/help#accessibility">Accessibility</Link></li>
              <li><Link className="hover:underline" to="/help#offline">Offline use</Link></li>
              <li><Link className="hover:underline" to="/contact">Contact</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="mb-2 text-[14px] font-semibold text-white">Important</h2>
            <p className="flex gap-2 text-[12.5px] leading-relaxed text-white/75">
              <HelpCircle size={16} className="mt-0.5 shrink-0" />
              SHRAMIK is an independently developed product. It is not affiliated with, endorsed by,
              or connected to any government department or agency.
            </p>
            <p className="mt-2 text-[12px] text-white/55">
              Records are created by your staff and stored on this device.
            </p>
          </div>
        </div>
        <div className="border-t border-white/15">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-3 py-3 text-[12px] text-white/60">
            <p>© {new Date().getFullYear()} SHRAMIK. Built for Custom Hiring Centre operations.</p>
            <p>{t('app.tagline')}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
