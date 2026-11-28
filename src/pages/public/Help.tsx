import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Accessibility,
  BookOpen,
  CalendarDays,
  CloudOff,
  FileText,
  HelpCircle,
  Search,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { aiConfigured } from '../../services/ai';
import { Badge, Panel } from '../../components/ui';

interface HelpSection {
  id: string;
  titleKey: string;
  icon: typeof BookOpen;
  paragraphKeys: string[];
  bulletKeys?: string[];
}

/** Body copy lives in `src/locales` so Hindi mode covers the topics, not just the headings. */
const sections: HelpSection[] = [
  {
    id: 'getting-started',
    titleKey: 'help.getting-started.title',
    icon: BookOpen,
    paragraphKeys: ['help.getting-started.p1', 'help.getting-started.p2'],
    bulletKeys: ['help.getting-started.b1', 'help.getting-started.b2', 'help.getting-started.b3'],
  },
  {
    id: 'bookings',
    titleKey: 'help.bookings.title',
    icon: FileText,
    paragraphKeys: ['help.bookings.p1', 'help.bookings.p2'],
    bulletKeys: [
      'help.bookings.b1',
      'help.bookings.b2',
      'help.bookings.b3',
      'help.bookings.b4',
    ],
  },
  {
    id: 'scheduling',
    titleKey: 'help.scheduling.title',
    icon: CalendarDays,
    paragraphKeys: ['help.scheduling.p1'],
    bulletKeys: [
      'help.scheduling.b1',
      'help.scheduling.b2',
      'help.scheduling.b3',
      'help.scheduling.b4',
    ],
  },
  {
    id: 'offline',
    titleKey: 'help.offline.title',
    icon: WifiOff,
    paragraphKeys: ['help.offline.p1', 'help.offline.p2'],
    bulletKeys: ['help.offline.b1', 'help.offline.b2', 'help.offline.b3'],
  },
  {
    id: 'ai',
    titleKey: 'help.ai.title',
    icon: Sparkles,
    paragraphKeys: ['help.ai.p1', 'help.ai.p2'],
    bulletKeys: ['help.ai.b1', 'help.ai.b2', 'help.ai.b3'],
  },
  {
    id: 'accessibility',
    titleKey: 'help.accessibility.title',
    icon: Accessibility,
    paragraphKeys: ['help.accessibility.p1'],
    bulletKeys: [
      'help.accessibility.b1',
      'help.accessibility.b2',
      'help.accessibility.b3',
      'help.accessibility.b4',
    ],
  },
];

const faqs: { qKey: string; aKey: string }[] = [
  { qKey: 'help.faq.1.q', aKey: 'help.faq.1.a' },
  { qKey: 'help.faq.2.q', aKey: 'help.faq.2.a' },
  { qKey: 'help.faq.3.q', aKey: 'help.faq.3.a' },
  { qKey: 'help.faq.4.q', aKey: 'help.faq.4.a' },
  { qKey: 'help.faq.5.q', aKey: 'help.faq.5.a' },
  { qKey: 'help.faq.6.q', aKey: 'help.faq.6.a' },
  { qKey: 'help.faq.7.q', aKey: 'help.faq.7.a' },
  { qKey: 'help.faq.8.q', aKey: 'help.faq.8.a' },
];

export default function Help() {
  const [params] = useSearchParams();
  const { t } = useApp();
  const query = (params.get('q') ?? '').trim();
  const lower = query.toLowerCase();

  const filteredSections = useMemo(() => {
    if (!lower) return sections;
    return sections.filter(
      (s) =>
        t(s.titleKey).toLowerCase().includes(lower) ||
        s.paragraphKeys.some((k) => t(k).toLowerCase().includes(lower)) ||
        s.bulletKeys?.some((k) => t(k).toLowerCase().includes(lower)),
    );
  }, [lower, t]);

  const filteredFaqs = useMemo(() => {
    if (!lower) return faqs;
    return faqs.filter(
      (f) => t(f.qKey).toLowerCase().includes(lower) || t(f.aKey).toLowerCase().includes(lower),
    );
  }, [lower, t]);

  const results = filteredSections.length + filteredFaqs.length;

  return (
    <div className="mx-auto max-w-[1100px] px-3 py-6">
      <div className="mb-4 border-b border-line pb-2">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-slate">Support</p>
        <h1 className="text-[26px]">Help centre</h1>
        <p className="mt-1 text-[14px] text-slate">
          Practical guidance for CHC owners, booking operators and dispatch coordinators.
        </p>
      </div>

      <form action="/help" method="get" className="mb-4 flex max-w-xl" role="search">
        <label htmlFor="help-search" className="sr-only">Search help</label>
        <input
          id="help-search"
          name="q"
          defaultValue={query}
          className="input rounded-r-none"
          placeholder="Search help topics…"
        />
        <button type="submit" className="btn btn-navy rounded-l-none px-3" aria-label="Search help">
          <Search size={17} />
        </button>
      </form>

      {query && (
        <p className="mb-3 text-[13.5px] text-slate">
          {results} result{results === 1 ? '' : 's'} for <strong className="text-ink">“{query}”</strong>
          {' · '}
          <Link to="/help" className="underline">Clear search</Link>
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          {filteredSections.map((section) => {
            const Icon = section.icon;
            return (
              <section key={section.id} id={section.id} className="panel scroll-mt-4">
                <div className="panel-head">
                  <h2 className="panel-title">
                    <Icon size={17} /> {t(section.titleKey)}
                  </h2>
                </div>
                <div className="panel-body space-y-2 text-[14px] leading-relaxed text-ink">
                  {section.paragraphKeys.map((key) => (
                    <p key={key}>{t(key)}</p>
                  ))}
                  {section.bulletKeys && (
                    <ul className="ml-4 list-disc space-y-1 text-[13.5px] text-slate">
                      {section.bulletKeys.map((key) => (
                        <li key={key}>{t(key)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            );
          })}

          {filteredSections.length === 0 && filteredFaqs.length === 0 && (
            <div className="panel p-6 text-center">
              <HelpCircle className="mx-auto mb-2 text-slate" size={26} />
              <p className="font-semibold text-navy">No help topics matched “{query}”.</p>
              <p className="mt-1 text-[13.5px] text-slate">
                Try “dispatch”, “offline”, “conflict” or{' '}
                <Link to="/contact" className="underline">contact support</Link>.
              </p>
            </div>
          )}
        </div>

        <aside className="space-y-3">
          <Panel title={t('help.faq.title')} icon={<HelpCircle size={17} />}>
            <div className="divide-y divide-[#EDF1F6]">
              {filteredFaqs.map((f) => (
                <details key={f.qKey} className="group py-2">
                  <summary className="cursor-pointer list-none text-[13.5px] font-semibold text-navy">
                    <span className="mr-1 inline-block group-open:hidden">+</span>
                    <span className="mr-1 hidden group-open:inline-block">−</span>
                    {t(f.qKey)}
                  </summary>
                  <p className="mt-1 text-[13px] leading-relaxed text-slate">{t(f.aKey)}</p>
                </details>
              ))}
              {filteredFaqs.length === 0 && (
                <p className="py-2 text-[13px] text-slate">No FAQ entries match the search.</p>
              )}
            </div>
          </Panel>

          <Panel title="Feature status" icon={<ShieldCheck size={17} />}>
            <ul className="space-y-2 text-[13px]">
              <li className="flex items-start justify-between gap-2">
                <span>Booking & scheduling engine</span>
                <Badge className="border-[#B3D3BD] bg-[#E8F2EA] text-green">Available</Badge>
              </li>
              <li className="flex items-start justify-between gap-2">
                <span>Offline drafts & verification queue</span>
                <Badge className="border-[#B3D3BD] bg-[#E8F2EA] text-green">Available</Badge>
              </li>
              <li className="flex items-start justify-between gap-2">
                <span>AI extractor</span>
                <Badge
                  className={
                    aiConfigured()
                      ? 'border-[#B3D3BD] bg-[#E8F2EA] text-green'
                      : 'border-[#F0CE93] bg-[#FFF4E0] text-[#8a5400]'
                  }
                >
                  {aiConfigured() ? 'Provider proxy configured' : 'Local parser only'}
                </Badge>
              </li>
              <li className="flex items-start justify-between gap-2">
                <span>WhatsApp / SMS integration</span>
                <Badge className="border-[#CBD5E0] bg-[#EDF1F5] text-slate">Not configured</Badge>
              </li>
              <li className="flex items-start justify-between gap-2">
                <span>Remote multi-device server</span>
                <Badge className="border-[#CBD5E0] bg-[#EDF1F5] text-slate">Not configured</Badge>
              </li>
            </ul>
            <p className="mt-2 border-t border-line pt-2 text-[11.5px] text-slate">
              {t('app.name')} does not claim availability for features that are not built or
              configured.
            </p>
          </Panel>

          <Panel title="Still need help?" icon={<CloudOff size={17} />}>
            <p className="text-[13px] text-slate">
              The contact page lists support channels for this deployment.
            </p>
            <Link to="/contact" className="btn btn-outline btn-sm mt-2 no-underline">
              Contact support
            </Link>
          </Panel>
        </aside>
      </div>
    </div>
  );
}
