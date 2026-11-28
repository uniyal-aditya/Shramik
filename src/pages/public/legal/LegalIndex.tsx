import { Link } from 'react-router-dom';
import { ArrowRight, FileText } from 'lucide-react';
import { LEGAL_DOCS, LEGAL_UPDATED, LEGAL_VERSION, LegalNotice } from './LegalShell';

export default function LegalIndex() {
  return (
    <div className="mx-auto max-w-[1000px] px-3 py-6">
      <div className="mb-4 border-b border-line pb-2">
        <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-slate">
          <FileText size={14} /> Legal
        </p>
        <h1 className="text-[26px]">Legal and policy documents</h1>
        <p className="mt-1 max-w-[76ch] text-[14px] text-slate">
          Everything that governs the use of this website and the SHRAMIK workspace application, in
          one place. Each document is written to match what the software actually does.
        </p>
        <p className="mt-2 text-[12.5px] text-slate">
          Last updated {LEGAL_UPDATED} · Version {LEGAL_VERSION}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {LEGAL_DOCS.map((doc) => (
          <Link
            key={doc.to}
            to={doc.to}
            className="panel group no-underline transition-shadow hover:shadow-md"
          >
            <div className="panel-body">
              <h2 className="flex items-center justify-between gap-2 text-[16px] font-semibold text-ink">
                {doc.label}
                <ArrowRight
                  size={16}
                  className="shrink-0 text-slate transition-transform group-hover:translate-x-0.5"
                />
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-slate">{doc.blurb}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="panel mt-3">
        <div className="panel-head">
          <h2 className="panel-title">Also worth reading</h2>
        </div>
        <div className="panel-body">
          <ul className="ml-4 list-disc space-y-1.5 text-[13.5px] text-slate">
            <li>
              <Link to="/about" className="text-navy underline">
                About SHRAMIK
              </Link>{' '}
              — what the product is, and what it is not.
            </li>
            <li>
              <Link to="/help" className="text-navy underline">
                Help centre
              </Link>{' '}
              — how bookings, dispatch and offline records work.
            </li>
            <li>
              <Link to="/contact" className="text-navy underline">
                Contact
              </Link>{' '}
              — support channels and the notice about government affiliation.
            </li>
          </ul>
        </div>
      </div>

      <LegalNotice />
    </div>
  );
}
