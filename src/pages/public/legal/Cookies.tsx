import { Link } from 'react-router-dom';
import { DocList, DocSection, DocTable, LEGAL_CONTACT, LegalShell } from './LegalShell';

const sections = [
  { id: 'summary', title: 'In short' },
  { id: 'cookies', title: 'Cookies we set' },
  { id: 'local-storage', title: 'Local storage keys' },
  { id: 'indexeddb', title: 'IndexedDB: the offline cache' },
  { id: 'service-worker', title: 'Offline app shell' },
  { id: 'third-party', title: 'Third-party cookies' },
  { id: 'control', title: 'Clearing and blocking' },
  { id: 'changes', title: 'Changes' },
];

export default function Cookies() {
  return (
    <LegalShell
      eyebrow="Legal"
      title="Cookies & Local Storage"
      intro="SHRAMIK sets no advertising or analytics cookies. It does keep a few items in your browser so you stay signed in and the app works offline — here is exactly what."
      sections={sections}
      current="/cookies"
    >
      <DocSection id="summary" title="In short">
        <DocList
          items={[
            'No advertising, tracking or analytics cookies are used in this build.',
            'No consent banner is shown, because nothing non-essential is stored.',
            'What is stored is functional: your session, your language, and the access token for a farmer request you submitted.',
            'Clearing site data signs you out and forgets any farmer request on that device.',
          ]}
        />
      </DocSection>

      <DocSection id="cookies" title="Cookies we set">
        <p>
          The application itself sets no cookies of its own. When a backend is configured, the
          authentication service (Supabase) may set cookies on its own domain while it handles sign-in
          and token refresh; those are strictly necessary for signing in and are not used to track you
          across other sites.
        </p>
        <p className="text-[13px] text-slate">
          A deployment that adds analytics, a chat widget or an embedded video would need this page and
          a consent mechanism updated before release.
        </p>
      </DocSection>

      <DocSection id="local-storage" title="Local storage keys">
        <DocTable
          head={['Key', 'What it holds', 'Why']}
          rows={[
            [
              <code key="k1">session identifier</code>,
              'Which local account is signed in on this device',
              'Keeps you signed in between visits when no backend is configured',
            ],
            [
              <code key="k2">language</code>,
              'Your choice of English or Hindi',
              'So the interface opens in the language you picked',
            ],
            [
              <code key="k3">shramik.request.&lt;request id&gt;</code>,
              'The one-time access token for a farmer request submitted from this browser',
              'The only way to return to that request and read or approve its quotes',
            ],
            [
              <code key="k4">sb-&lt;project&gt;-auth-token</code>,
              'The signed-in session issued by Supabase Auth',
              'Set by the authentication library so you are not asked to sign in on every page',
            ],
            [
              <code key="k5">indexeddb fallback key</code>,
              'A copy of workspace records, only when IndexedDB is unavailable',
              'So the app still saves work in browsers that block IndexedDB',
            ],
          ]}
        />
      </DocSection>

      <DocSection id="indexeddb" title="IndexedDB: the offline cache">
        <p>
          The main store of records on a device is IndexedDB. It holds the same workspaces, machines,
          bookings, quotes and reviews you have loaded in the app, so screens open instantly and keep
          working when the connection drops. When a backend is configured, changes made here are
          pushed to the server and the cache is refreshed from it.
        </p>
        <p>
          This cache is scoped to the browser profile and to this site’s origin. Another website
          cannot read it, and another person using the same computer with a different browser profile
          cannot see it.
        </p>
      </DocSection>

      <DocSection id="service-worker" title="Offline app shell">
        <p>
          In a production build the app registers a service worker. It caches the interface files —
          HTML, JavaScript, CSS and images — so the app can start without a network. It does not cache
          your database responses beyond the local store described above, and it is removed when you
          clear site data for this origin.
        </p>
      </DocSection>

      <DocSection id="third-party" title="Third-party cookies">
        <p>
          This build embeds no third-party trackers, advertising networks or social plugins, so there
          are no third-party cookies to list. If you sign in with Google, Google’s own sign-in flow may
          use its cookies on Google’s domain under Google’s policy; SHRAMIK receives only the email
          address and name needed to create your account.
        </p>
      </DocSection>

      <DocSection id="control" title="Clearing and blocking">
        <p>
          You can clear or block this storage at any time in your browser settings — usually under
          “Cookies and site data” or “Clear browsing data” for this site.
        </p>
        <DocList
          items={[
            'Clearing site data signs you out and deletes the offline copy on that device. Records already synced to a backend are unaffected.',
            'Clearing it forgets the access token for any farmer request submitted from that browser. Without the token the request cannot be reopened from that device.',
            'Blocking all storage stops the workspace from keeping records on the device, so offline use will not work.',
          ]}
        />
      </DocSection>

      <DocSection id="changes" title="Changes">
        <p>
          If storage changes — a new preference, an analytics tool, a payment provider — this page is
          updated and the version at the top of the page changes. Related documents:{' '}
          <Link to="/privacy" className="text-navy underline">
            Privacy Policy
          </Link>{' '}
          and{' '}
          <Link to="/terms" className="text-navy underline">
            Terms of Service
          </Link>
          . Questions:{' '}
          <a href={`mailto:${LEGAL_CONTACT}`} className="text-navy underline">
            {LEGAL_CONTACT}
          </a>
          .
        </p>
      </DocSection>
    </LegalShell>
  );
}
