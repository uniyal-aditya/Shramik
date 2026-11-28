import { Link } from 'react-router-dom';
import { DocList, DocSection, DocTable, LEGAL_CONTACT, LegalShell } from './LegalShell';

const sections = [
  { id: 'who-we-are', title: 'Who we are' },
  { id: 'scope', title: 'What this policy covers' },
  { id: 'data-we-hold', title: 'The information we hold' },
  { id: 'farmer-requests', title: 'Requests without an account' },
  { id: 'why', title: 'Why we use it' },
  { id: 'who-sees', title: 'Who can see your records' },
  { id: 'where', title: 'Where the data is stored' },
  { id: 'retention', title: 'How long we keep it' },
  { id: 'security', title: 'How it is protected' },
  { id: 'rights', title: 'Your rights' },
  { id: 'sharing', title: 'Sharing and third parties' },
  { id: 'children', title: 'Children' },
  { id: 'changes', title: 'Changes to this policy' },
  { id: 'grievance', title: 'Grievance officer and contact' },
];

export default function Privacy() {
  return (
    <LegalShell
      eyebrow="Privacy"
      title="Privacy Policy"
      intro="What information SHRAMIK stores, why it is needed, who is allowed to see it, and how you can get it corrected or deleted."
      sections={sections}
      current="/privacy"
    >
      <DocSection id="who-we-are" title="Who we are">
        <p>
          SHRAMIK is an operations and dispatch system used by Custom Hiring Centres (CHCs) that rent
          agricultural machinery to farmers. This website and the workspace application are operated
          by the organisation named in the footer of your deployment. In this build that name is a
          placeholder that the operator must fill in before going live.
        </p>
        <p>
          For the purposes of India’s Digital Personal Data Protection Act, 2023, the CHC that runs a
          workspace is the data fiduciary for the records it creates about its own customers,
          machines and bookings. SHRAMIK acts as the operator that stores and processes those records
          on the CHC’s instructions.
        </p>
      </DocSection>

      <DocSection id="scope" title="What this policy covers">
        <p>
          This policy covers this website, the workspace application at <code>/app</code>, and the
          account-free farmer pages under <code>/kaam</code>. It does not cover other websites you
          reach by following a link, or any record a CHC keeps outside SHRAMIK.
        </p>
      </DocSection>

      <DocSection id="data-we-hold" title="The information we hold">
        <DocTable
          head={['Category', 'What it contains', 'Where it comes from']}
          rows={[
            [
              'Account',
              'Email address, display name, and the centre you belong to with your role (owner, manager or operator).',
              'You, when you register or accept a workspace invite.',
            ],
            [
              'Authentication',
              'A password hash held by the authentication service. SHRAMIK never sees or stores your password itself.',
              'You, at sign-up or password reset.',
            ],
            [
              'Workspace records',
              'Customers, machinery, operators, bookings, dispatch trips, return checks, maintenance entries, activity log, notifications, quotes and reviews — including names, mobile numbers, villages and dates.',
              'Your centre’s staff, as part of normal operations.',
            ],
            [
              'Service requests',
              'An account-free farmer’s name, 10-digit mobile number, village, district, field size, required date and chosen work category.',
              'The farmer, on the /kaam pages.',
            ],
            [
              'Device storage',
              'A cached copy of the workspace records, your language choice, a session identifier, and the access token for any request you submitted as a farmer.',
              'Your browser, while you use the app.',
            ],
          ]}
        />
        <p className="text-[13px] text-slate">
          This build contains no advertising, analytics, profiling or crash-reporting SDKs. Nothing is
          collected about you for marketing, and no data is sold.
        </p>
      </DocSection>

      <DocSection id="farmer-requests" title="Requests without an account">
        <p>
          A farmer is not asked to create an account. When a requirement is submitted, the database
          returns a one-time access token, which the browser keeps in local storage under a key of
          the form <code>shramik.request.&lt;request id&gt;</code>. That token is the only
          credential for the request: anyone holding it can read the quotes for that request and
          approve one.
        </p>
        <DocList
          items={[
            'The token is never shown to vendors: it sits in a column that the application and the vendor role have no permission to read.',
            'Clearing your browser storage, or using a different device, removes your access to that request. Keep the request id and token if you need to return to it.',
            'A farmer’s mobile number is shared with vendors who quote for the request, because the centre needs it to call before the machine is sent.',
          ]}
        />
      </DocSection>

      <DocSection id="why" title="Why we use it">
        <DocList
          items={[
            'To sign you in and keep your workspace separate from every other centre.',
            'To record bookings, dispatch, returns and maintenance, and to warn about scheduling conflicts.',
            'To send a farmer requirement to the vendors who can serve it, and to carry a quote the farmer approves into a booking.',
            'To keep an audit trail — who changed what, and when — so a dispute can be settled from facts.',
            'To keep the app usable on a weak connection, by caching records on the device.',
          ]}
        />
      </DocSection>

      <DocSection id="who-sees" title="Who can see your records">
        <p>
          Access is scoped in the database, not just in the interface. A signed-in account can read
          and change a workspace’s records only if it is a member of that centre; every table is
          filtered by that membership rule on the server.
        </p>
        <DocList
          items={[
            'Other centres cannot read your customers, machinery, bookings, quotes or reviews.',
            'A vendor with a provider profile can read farmer requests — the requirement, district, date and contact number — but cannot edit or delete them, and cannot read any request’s access token.',
            'A farmer holding a request’s access token can read that request and the quotes made for it, and nothing else.',
            'Anyone who can see a booking sees the farmer’s name and mobile number, because the machine cannot be delivered without them.',
          ]}
        />
      </DocSection>

      <DocSection id="where" title="Where the data is stored">
        <p>
          When the deployment is configured with a backend, accounts and workspace records are stored
          in a PostgreSQL database hosted by Supabase, in the region chosen when that project was
          created (this deployment uses <code>ap-northeast-1</code>, Tokyo). Sign-in is handled by
          Supabase Authentication.
        </p>
        <p>
          Your browser also keeps a working copy in IndexedDB (falling back to local storage), so the
          screens open instantly and keep working offline. That copy stays on your device and is
          cleared when you clear site data.
        </p>
        <p>
          Where no backend is configured, the application runs entirely on the device and nothing
          leaves it. The sign-in screen states which mode is in use.
        </p>
      </DocSection>

      <DocSection id="retention" title="How long we keep it">
        <DocList
          items={[
            'Workspace records are kept until the centre deletes them, or until the workspace itself is deleted.',
            'A service request is kept while it is open and afterwards as part of the booking history it produced. A request that never becomes a booking can be removed by the centre.',
            'Account records are kept while the account exists. Deleting an account removes its membership; records the centre created remain part of that centre’s operational history.',
            'Cached copies on a device persist until that browser’s site data is cleared.',
          ]}
        />
      </DocSection>

      <DocSection id="security" title="How it is protected">
        <DocList
          items={[
            'Row Level Security is enabled on every table, so a query from another account returns nothing even if it is crafted by hand.',
            'The farmer access token lives in a column that signed-in users have no privilege to read, and it is only ever compared inside a server-side function.',
            'A quote approved by a farmer is re-checked on the server before a booking is created, so a tampered browser cannot lock a price the vendor never offered.',
            'Traffic is encrypted in transit (HTTPS). API keys that grant full database access are never placed in the browser.',
          ]}
        />
        <p>
          No system is perfectly secure. If you believe an account or a request token has been
          compromised, contact us immediately using the details below.
        </p>
      </DocSection>

      <DocSection id="rights" title="Your rights">
        <p>
          Subject to applicable law, you may ask to see the personal data held about you, have it
          corrected, have it erased, withdraw consent, or nominate someone to act for you. Ask your
          centre first for records it created — it controls those. For account-level requests, or
          anything you cannot resolve with the centre, use the contact details below.
        </p>
        <p className="text-[13px] text-slate">
          We aim to respond within 30 days. You may also complain to the Data Protection Board of
          India once it is constituted under the DPDP Act, 2023.
        </p>
      </DocSection>

      <DocSection id="sharing" title="Sharing and third parties">
        <p>
          We do not sell personal data and do not share it for advertising. Data is shared only with:
        </p>
        <DocList
          items={[
            'The centre whose workspace a record belongs to, and its invited members.',
            'Vendors who may quote for a farmer request — limited to the request details needed to price and plan the work.',
            'Our hosting and database provider, which stores data on our instructions.',
            'Authorities, where the law requires disclosure, or to establish or defend a legal claim.',
          ]}
        />
      </DocSection>

      <DocSection id="children" title="Children">
        <p>
          SHRAMIK is a tool for adults running or using a machinery rental business. It is not
          directed at children, and accounts must not be created by anyone under 18.
        </p>
      </DocSection>

      <DocSection id="changes" title="Changes to this policy">
        <p>
          When the way the software handles data changes — for example if payments or a new AI
          provider are added — this page is updated and the version and date at the top change.
          Continued use after an update means you accept the revised policy.
        </p>
      </DocSection>

      <DocSection id="grievance" title="Grievance officer and contact">
        <p>
          Questions, requests and complaints about personal data:{' '}
          <a href={`mailto:${LEGAL_CONTACT}`} className="text-navy underline">
            {LEGAL_CONTACT}
          </a>
          . In this build that address is a placeholder and must be replaced with a monitored
          mailbox before launch; a named grievance officer and postal address must be published with
          it, as required by the IT Rules, 2021.
        </p>
        <p>
          For operational problems — a booking that will not save, a machine that did not arrive —
          start with the{' '}
          <Link to="/help" className="text-navy underline">
            help centre
          </Link>{' '}
          and the{' '}
          <Link to="/contact" className="text-navy underline">
            contact page
          </Link>
          .
        </p>
      </DocSection>
    </LegalShell>
  );
}
