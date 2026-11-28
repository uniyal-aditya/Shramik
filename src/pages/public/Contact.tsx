import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, MessageSquare, Phone, ShieldCheck } from 'lucide-react';
import { Panel } from '../../components/ui';

export default function Contact() {
  return (
    <div className="mx-auto max-w-[1000px] px-3 py-6">
      <div className="mb-4 border-b border-line pb-2">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-slate">Support</p>
        <h1 className="text-[26px]">Contact</h1>
        <p className="mt-1 text-[14px] text-slate">
          Contact channels for SHRAMIK deployments. Replace these placeholders with your
          organisation’s support details before going live.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <Panel title="Support channels" icon={<Phone size={17} />}>
          <dl className="divide-y divide-[#EDF1F6] text-[14px]">
            <div className="flex gap-3 py-2.5">
              <Mail size={18} className="mt-0.5 shrink-0 text-green" />
              <div>
                <dt className="font-semibold text-ink">Email</dt>
                <dd>
                  <a href="mailto:support@shramik.example" className="text-navy underline">
                    support@shramik.example
                  </a>
                  <p className="text-[12px] text-slate">
                    Placeholder address for this build — update it in the deployment.
                  </p>
                </dd>
              </div>
            </div>
            <div className="flex gap-3 py-2.5">
              <Phone size={18} className="mt-0.5 shrink-0 text-green" />
              <div>
                <dt className="font-semibold text-ink">Telephone</dt>
                <dd className="text-ink">
                  Not published in this build.
                  <p className="text-[12px] text-slate">
                    Add your centre’s support number before deploying to staff.
                  </p>
                </dd>
              </div>
            </div>
            <div className="flex gap-3 py-2.5">
              <Clock size={18} className="mt-0.5 shrink-0 text-green" />
              <div>
                <dt className="font-semibold text-ink">Support hours</dt>
                <dd className="text-ink">Monday to Saturday, 09:30–18:00 IST</dd>
              </div>
            </div>
            <div className="flex gap-3 py-2.5">
              <MapPin size={18} className="mt-0.5 shrink-0 text-green" />
              <div>
                <dt className="font-semibold text-ink">Office</dt>
                <dd className="text-ink">
                  SHRAMIK support desk
                  <p className="text-[12px] text-slate">
                    Your deployed centre address is shown on workspace records, not here.
                  </p>
                </dd>
              </div>
            </div>
          </dl>
        </Panel>

        <div className="space-y-3">
          <Panel title="Before you contact us" icon={<MessageSquare size={17} />}>
            <ul className="ml-4 list-disc space-y-1.5 text-[13.5px] text-slate">
              <li>
                <Link to="/help#scheduling" className="text-navy underline">
                  Why a machine could not be assigned
                </Link>{' '}
                — conflict rules are explained in the help centre.
              </li>
              <li>
                <Link to="/help#offline" className="text-navy underline">
                  Provisional offline bookings
                </Link>{' '}
                — how verification works when the connection returns.
              </li>
              <li>
                <Link to="/help#accessibility" className="text-navy underline">
                  Accessibility and keyboard use
                </Link>
                .
              </li>
            </ul>
          </Panel>

          <div className="border border-line bg-[#FFF7E8] p-3 text-[13px] text-[#6b4700] rounded-gov">
            <p className="mb-1 flex items-center gap-1.5 font-semibold">
              <ShieldCheck size={16} /> Important notice
            </p>
            SHRAMIK is an independently developed operations system for Custom Hiring Centres. It is
            not a government website, is not affiliated with any department or scheme, and does not
            process government subsidy claims.
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/login" className="btn btn-primary no-underline">Open workspace login</Link>
        <Link to="/help" className="btn btn-outline no-underline">Read help centre</Link>
      </div>
    </div>
  );
}
