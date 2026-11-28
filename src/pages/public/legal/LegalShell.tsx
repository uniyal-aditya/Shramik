import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, FileText, ShieldCheck } from 'lucide-react';

/** The placeholder to replace before this build is used by real farmers. */
export const LEGAL_CONTACT = 'legal@shramik.example';
export const LEGAL_UPDATED = '28 November 2026';
export const LEGAL_VERSION = '1.0';

export const LEGAL_DOCS = [
  {
    to: '/privacy',
    label: 'Privacy Policy',
    blurb: 'What data SHRAMIK stores, who can see it, and how to have it removed.',
  },
  {
    to: '/terms',
    label: 'Terms of Service',
    blurb: 'The agreement between you, your centre, and the people who use this portal.',
  },
  {
    to: '/refunds',
    label: 'Cancellation & Refunds',
    blurb: 'How to cancel a request or a booking, and how money is settled.',
  },
  {
    to: '/cookies',
    label: 'Cookies & Local Storage',
    blurb: 'The small files this site keeps in your browser, and how to clear them.',
  },
] as const;

export function LegalNotice() {
  return (
    <div className="mt-3 flex gap-2 rounded-gov border border-line bg-[#FFF7E8] p-3 text-[13px] leading-relaxed text-[#6b4700]">
      <AlertCircle size={16} className="mt-0.5 shrink-0" />
      <p>
        <span className="font-semibold">Template wording for this build.</span> These documents
        describe what the software actually does, but the named organisation, contact addresses and
        grievance officer are placeholders. Have a qualified adviser review and complete them —
        including your registered entity name and address — before you publish this site or onboard
        real farmers.
      </p>
    </div>
  );
}

function DocNav({ current }: { current?: string }) {
  const others = LEGAL_DOCS.filter((doc) => doc.to !== current);
  return (
    <ul className="space-y-1.5 text-[13px]">
      {others.map((doc) => (
        <li key={doc.to}>
          <Link to={doc.to} className="text-navy no-underline hover:underline">
            {doc.label}
          </Link>
        </li>
      ))}
      <li>
        <Link to="/legal" className="text-navy no-underline hover:underline">
          All legal documents
        </Link>
      </li>
    </ul>
  );
}

/** Shared page frame for every legal document: title, contents rail, sections. */
export function LegalShell({
  eyebrow,
  title,
  intro,
  sections,
  current,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  sections: { id: string; title: string }[];
  current: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[1100px] px-3 py-6">
      <nav aria-label="Breadcrumb" className="mb-3 text-[12.5px] text-slate">
        <Link to="/" className="text-navy no-underline hover:underline">
          Home
        </Link>
        <span aria-hidden="true"> / </span>
        <Link to="/legal" className="text-navy no-underline hover:underline">
          Legal
        </Link>
        <span aria-hidden="true"> / </span>
        <span>{title}</span>
      </nav>

      <header className="mb-4 border-b border-line pb-3">
        <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-slate">
          <FileText size={14} /> {eyebrow}
        </p>
        <h1 className="mt-1 text-[26px] leading-tight">{title}</h1>
        <p className="mt-1 max-w-[78ch] text-[14px] leading-relaxed text-slate">{intro}</p>
        <p className="mt-2 text-[12.5px] text-slate">
          Last updated {LEGAL_UPDATED} · Version {LEGAL_VERSION} · Applies to this website and the
          SHRAMIK workspace application.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[230px_1fr]">
        <aside className="h-max lg:sticky lg:top-3">
          <div className="panel">
            <div className="panel-head">
              <h2 className="panel-title">On this page</h2>
            </div>
            <div className="panel-body">
              <ol className="space-y-1.5 text-[13px]">
                {sections.map((section, i) => (
                  <li key={section.id}>
                    <a href={`#${section.id}`} className="text-navy no-underline hover:underline">
                      {i + 1}. {section.title}
                    </a>
                  </li>
                ))}
              </ol>
              <hr className="my-3 border-line" />
              <DocNav current={current} />
            </div>
          </div>
          <div className="mt-3 flex gap-2 rounded-gov border border-line bg-white p-3 text-[12.5px] leading-relaxed text-slate">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-green" />
            Workspace records are readable only by members of that centre. A farmer’s request is
            readable by the vendors who may quote for it, never by other farmers.
          </div>
        </aside>

        <div className="space-y-3">{children}</div>
      </div>

      <LegalNotice />
    </div>
  );
}

export function DocSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="panel scroll-mt-3">
      <div className="panel-head">
        <h2 className="panel-title">{title}</h2>
      </div>
      <div className="panel-body space-y-2 text-[14px] leading-relaxed text-ink">{children}</div>
    </section>
  );
}

export function DocList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="ml-4 list-disc space-y-1.5 text-[13.5px] text-slate">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export function DocTable({
  head,
  rows,
}: {
  head: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="bg-[#F7F9FC] text-left">
            {head.map((cell) => (
              <th key={cell} className="border border-line px-2.5 py-1.5 font-semibold text-ink">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j} className="border border-line px-2.5 py-1.5 align-top text-slate">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
