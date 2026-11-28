import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  Gauge,
  Phone,
  ShieldCheck,
  Tractor,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Badge } from '../../components/ui';
import { Slideshow, type Slide } from '../../components/media/Slideshow';

const slides: Slide[] = [
  {
    src: '/images/hero-machinery.jpg',
    alt: 'A tractor pulling a Happy Seeder across a field of rice stubble in Punjab, India',
    caption: 'Machinery register, dispatch and maintenance in one operational view.',
  },
  {
    src: '/images/harvest.jpg',
    alt: 'A combine harvester and a tractor working a field in the evening',
    caption: 'Harvester bookings carry dispatch meter readings and return condition.',
  },
  {
    src: '/images/seeding.jpg',
    alt: 'A seed drill at the edge of a ploughed field with a tractor behind it',
    caption: 'Seasonal seeding work is scheduled against real machine availability.',
  },
  {
    src: '/images/machinery-yard.jpg',
    alt: 'Several tractors, a combine harvester and a forage harvester parked together',
    caption: 'Every asset is listed with its own number, category and service history.',
  },
  {
    src: '/images/operator.jpg',
    alt: 'A farmer driving a tractor-mounted planting implement',
    caption: 'Operators are rostered, assigned and checked for overlapping work.',
  },
];

const modules = [
  {
    icon: ClipboardList,
    title: 'Bookings',
    line: 'Phone, WhatsApp or walk-in — one register.',
    src: '/images/machinery-yard.jpg',
  },
  {
    icon: CalendarDays,
    title: 'Schedule',
    line: 'Conflicts caught before you confirm.',
    src: '/images/operator.jpg',
  },
  {
    icon: Truck,
    title: 'Dispatch',
    line: 'Meter, condition and returns on record.',
    src: '/images/harvest.jpg',
  },
  {
    icon: Wrench,
    title: 'Maintenance',
    line: 'An open repair takes a machine offline.',
    src: '/images/seeding.jpg',
  },
  {
    icon: Gauge,
    title: 'Reports',
    line: 'Utilisation and revenue from your records.',
    src: '/images/hero-machinery.jpg',
  },
  {
    icon: Users,
    title: 'Roles',
    line: 'Owner, manager and operator, one centre.',
    src: '/images/operator.jpg',
  },
];

const steps = [
  { n: 1, title: 'Receive request', line: 'Logged by an operator.', src: '/images/operator.jpg' },
  { n: 2, title: 'Create booking', line: 'Farmer, area, date, window.', src: '/images/seeding.jpg' },
  { n: 3, title: 'Check availability', line: 'Machine, repair, operator clashes.', src: '/images/machinery-yard.jpg' },
  { n: 4, title: 'Dispatch', line: 'Meter and condition recorded.', src: '/images/harvest.jpg' },
  { n: 5, title: 'Return & inspect', line: 'Damage decides availability.', src: '/images/hero-machinery.jpg' },
];

const media = [
  {
    src: '/images/machinery-yard.jpg',
    alt: 'Tractors and implements parked together in a machinery yard',
    title: 'Machinery yard',
  },
  {
    src: '/images/seeding.jpg',
    alt: 'A seed drill waiting at the edge of a ploughed field',
    title: 'Sowing season',
  },
  {
    src: '/images/harvest.jpg',
    alt: 'A combine harvester working in a field',
    title: 'Harvest window',
  },
  {
    src: '/images/operator.jpg',
    alt: 'A farmer on a tractor with a planting implement',
    title: 'Operators on site',
  },
];

export default function Landing() {
  const { user, t } = useApp();

  return (
    <div>
      <div className="bg-navy2 text-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-3 py-2 text-[13px]">
          <p className="flex flex-wrap items-center gap-2">
            <Badge className="border-saffron bg-saffron/15 text-saffron">SHRAMIK 1.0</Badge>
            <span className="text-white/85">Operations for Custom Hiring Centres</span>
          </p>
          <p className="flex items-center gap-3">
            <Link to="/help" className="text-white/85 underline hover:text-white">
              Help centre
            </Link>
            <Link to="/register" className="font-semibold text-saffron underline hover:text-white">
              Create a workspace
            </Link>
          </p>
        </div>
      </div>

      <div className="relative">
        <Slideshow slides={slides} heightClass="h-[400px] sm:h-[460px] lg:h-[520px]" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-navy2/90 via-navy2/55 to-transparent"
        />
        <div className="pointer-events-none absolute inset-0 flex items-start">
          <div className="mx-auto w-full max-w-[1280px] px-3 pt-7 sm:pt-10">
            <p className="mb-2 inline-flex items-center gap-1.5 border border-white/30 bg-white/10 px-2 py-1 text-[11.5px] font-semibold uppercase tracking-wide text-white">
              <ShieldCheck size={13} className="text-saffron" /> Built for CHC owners and staff
            </p>
            <h1 className="max-w-[15ch] text-[30px] leading-[1.15] text-white sm:text-[40px] lg:text-[48px]">
              Manage your machinery operations in one place.
            </h1>
            <p className="mt-2 max-w-[42ch] text-[15px] text-white/85">
              Bookings, dispatch and returns for one centre.
            </p>
            <div className="pointer-events-auto mt-4 flex flex-wrap gap-2">
              <Link to={user ? '/app' : '/login'} className="btn btn-primary no-underline">
                Open Dashboard <ArrowRight size={17} />
              </Link>
              <a href="#features" className="btn btn-outline border-white/60 bg-white/10 text-white no-underline">
                See the modules
              </a>
            </div>
          </div>
        </div>
      </div>

      <section id="features" className="mx-auto max-w-[1280px] scroll-mt-4 px-3 py-6">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-[22px]">Modules</h2>
          <p className="text-[13px] text-slate">Every screen follows the daily work of a centre.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((m) => {
            const Icon = m.icon;
            return (
              <article key={m.title} className="relative overflow-hidden border border-line bg-navy2">
                <img
                  src={m.src}
                  alt=""
                  width={1392}
                  height={752}
                  loading="lazy"
                  className="h-[210px] w-full object-cover sm:h-[240px]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-navy2 via-navy2/55 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 p-3">
                  <h3 className="flex items-center gap-1.5 text-[15.5px] text-white">
                    <Icon size={16} className="text-saffron" aria-hidden="true" /> {m.title}
                  </h3>
                  <p className="mt-0.5 text-[12.5px] leading-snug text-white/85">{m.line}</p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-4 border-y border-line bg-white">
        <div className="mx-auto max-w-[1280px] px-3 py-6">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-[22px]">How SHRAMIK works</h2>
            <p className="text-[13px] text-slate">From the first call to the machine coming back.</p>
          </div>
          <ol className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {steps.map((s) => (
              <li key={s.n} className="border border-line bg-white">
                <img
                  src={s.src}
                  alt=""
                  width={1392}
                  height={752}
                  loading="lazy"
                  className="h-[112px] w-full object-cover"
                />
                <div className="p-2.5">
                  <span className="mb-1 inline-flex h-6 w-6 items-center justify-center bg-navy text-[12px] font-bold text-white">
                    {s.n}
                  </span>
                  <h3 className="text-[13.5px]">{s.title}</h3>
                  <p className="mt-0.5 text-[12px] leading-snug text-slate">{s.line}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="media" className="mx-auto max-w-[1280px] scroll-mt-4 px-3 py-6">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-[22px]">Inside a working CHC</h2>
          <p className="text-[13px] text-slate">Machinery, fields and the people who move both.</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {media.map((item) => (
            <figure key={item.title} className="relative overflow-hidden border border-line">
              <img
                src={item.src}
                alt={item.alt}
                width={1392}
                height={752}
                loading="lazy"
                className="h-[210px] w-full object-cover lg:h-[250px]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-navy2/90 to-transparent"
              />
              <figcaption className="absolute inset-x-0 bottom-0 p-2.5 text-[13px] font-semibold text-white">
                {item.title}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section id="operators" className="scroll-mt-4 border-y border-line bg-white">
        <div className="mx-auto grid max-w-[1280px] gap-3 px-3 py-6 lg:grid-cols-[1.1fr_1fr]">
          <div className="panel p-4">
            <h2 className="text-[20px]">For operators and managers</h2>
            <p className="mt-1 text-[13.5px] text-slate">
              An operations workspace, not a marketplace — farmers keep requesting by phone.
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {[
                ['Role-based workspace', 'One centre.'],
                ['Centre-scoped data', 'Your records only.'],
                ['Operator roster', 'Hours checked.'],
                ['Offline drafts', 'No signal needed.'],
              ].map(([title, body]) => (
                <li key={title} className="flex items-start gap-2 border border-line bg-[#FAFBFD] p-2.5">
                  <Tractor size={15} className="mt-0.5 shrink-0 text-green" aria-hidden="true" />
                  <p className="text-[13px]">
                    <span className="font-semibold text-navy">{title}</span>
                    <span className="text-slate"> · {body}</span>
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div className="panel">
            <div className="panel-head">
              <h2 className="panel-title">
                <Users size={17} /> Who uses SHRAMIK
              </h2>
            </div>
            <div className="panel-body space-y-2 text-[13px]">
              {[
                ['CHC owner', 'Revenue, utilisation, cost.'],
                ['Booking operator', 'Records and confirms.'],
                ['Dispatch coordinator', 'Assigns and returns.'],
                ['Machinery operator', 'Checks the day’s work.'],
              ].map(([role, body]) => (
                <div key={role} className="flex gap-2 border-b border-[#EDF1F6] pb-2 last:border-0 last:pb-0">
                  <Tractor size={15} className="mt-0.5 shrink-0 text-green" aria-hidden="true" />
                  <p>
                    <span className="font-semibold text-ink">{role}</span>
                    <span className="text-slate"> — {body}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden">
        <img
          src="/images/hero-machinery.jpg"
          alt=""
          width={1392}
          height={752}
          loading="lazy"
          className="h-[240px] w-full object-cover sm:h-[260px]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-navy2/92 via-navy2/70 to-navy2/30"
        />
        <div className="absolute inset-0 flex items-center">
          <div className="mx-auto w-full max-w-[1280px] px-3">
            <h2 className="text-[24px] text-white sm:text-[28px]">Start with your own centre</h2>
            <p className="mt-1 max-w-[46ch] text-[13.5px] text-white/85">
              New workspaces start empty, so every record is your own.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link to="/register" className="btn btn-primary no-underline">
                Create workspace
              </Link>
              <Link to="/login" className="btn btn-outline border-white/60 bg-white/10 text-white no-underline">
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-[1280px] px-3 py-4 text-[11.5px] leading-relaxed text-slate">
        <p className="flex flex-wrap items-center gap-3">
          <Link to="/help" className="link-btn">
            <Phone size={13} /> Help centre
          </Link>
          <Link to="/contact" className="link-btn">
            Contact support
          </Link>
          <span>{t('app.tagline')}</span>
        </p>
        <p className="mt-2">
          SHRAMIK is an independent product. It is not affiliated with any government department or
          scheme, and it does not connect to government platforms.
        </p>
        <p className="mt-1">
          Photographs are illustrative and do not show any specific centre’s records. Photo credits:{' '}
          <a
            href="https://commons.wikimedia.org/wiki/File:Agriculture_in_India_tractor_farming_Punjab_preparing_field_for_a_wheat_crop_without_burning_previous_crop_stalk.jpg"
            className="underline"
          >
            CIAT
          </a>{' '}
          (CC BY-SA 2.0),{' '}
          <a
            href="https://commons.wikimedia.org/wiki/File:John_Deere_combine_and_tractor_at_work.jpg"
            className="underline"
          >
            Dan Davison
          </a>{' '}
          (CC BY 2.0),{' '}
          <a
            href="https://commons.wikimedia.org/wiki/File:Seed_drill_-_geograph.org.uk_-_1771557.jpg"
            className="underline"
          >
            Alan Murray-Rust
          </a>{' '}
          (CC BY-SA 2.0), and USDA/Bob Nichols and USDA/Scott Bauer (public domain), via Wikimedia
          Commons.
        </p>
      </footer>
    </div>
  );
}
