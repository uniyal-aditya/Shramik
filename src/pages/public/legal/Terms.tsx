import { Link } from 'react-router-dom';
import { DocList, DocSection, LEGAL_CONTACT, LegalShell } from './LegalShell';

const sections = [
  { id: 'agreement', title: 'Accepting these terms' },
  { id: 'what-it-is', title: 'What SHRAMIK is — and is not' },
  { id: 'accounts', title: 'Accounts and eligibility' },
  { id: 'vendor-duties', title: 'Duties of a hiring centre' },
  { id: 'farmer-duties', title: 'Duties of a farmer' },
  { id: 'quotes', title: 'Quotes and prices' },
  { id: 'bookings', title: 'Bookings and cancellation' },
  { id: 'payment', title: 'Money between farmer and centre' },
  { id: 'use', title: 'Acceptable use' },
  { id: 'ip', title: 'Content and intellectual property' },
  { id: 'availability', title: 'Availability of the service' },
  { id: 'disclaimers', title: 'Disclaimers' },
  { id: 'liability', title: 'Limitation of liability' },
  { id: 'termination', title: 'Suspension and termination' },
  { id: 'law', title: 'Governing law and disputes' },
  { id: 'changes', title: 'Changes to these terms' },
  { id: 'contact', title: 'Contact' },
];

export default function Terms() {
  return (
    <LegalShell
      eyebrow="Terms"
      title="Terms of Service"
      intro="The agreement that applies when you use this website, rent machinery through it, or run a hiring centre with it."
      sections={sections}
      current="/terms"
    >
      <DocSection id="agreement" title="Accepting these terms">
        <p>
          By using this website, submitting a machinery requirement, or signing in to a workspace, you
          agree to these terms and to the{' '}
          <Link to="/privacy" className="text-navy underline">
            Privacy Policy
          </Link>
          . If you do not agree, please do not use the service.
        </p>
        <p>
          If you use SHRAMIK for a centre, you confirm you are authorised to accept these terms for
          that centre.
        </p>
      </DocSection>

      <DocSection id="what-it-is" title="What SHRAMIK is — and is not">
        <p>
          SHRAMIK is software: it records machinery, bookings, dispatch, returns and maintenance, and
          it carries a farmer’s requirement to hiring centres so they can quote for the work.
        </p>
        <DocList
          items={[
            'SHRAMIK is not a party to the rental. The hiring contract is between the farmer and the centre that owns the machine.',
            'SHRAMIK does not own, inspect, insure or operate any machinery, and does not employ the operators a centre supplies.',
            'SHRAMIK is an independently developed product. It is not a government website, is not affiliated with or endorsed by any department or scheme, and does not process subsidy claims.',
            'This build does not collect online payments. See the Cancellation & Refunds page.',
          ]}
        />
      </DocSection>

      <DocSection id="accounts" title="Accounts and eligibility">
        <DocList
          items={[
            'You must be at least 18 years old and able to enter a contract.',
            'Give accurate details — a real email address, and a real name for the workspace you create.',
            'Keep your password to yourself. You are responsible for activity under your account; tell us promptly if you think it has been used by someone else.',
            'Centre owners decide who joins a workspace and what role they hold. Removing a member ends that person’s access to the centre’s records.',
          ]}
        />
      </DocSection>

      <DocSection id="vendor-duties" title="Duties of a hiring centre">
        <p>
          Running a workspace means publishing information farmers will rely on. A centre must:
        </p>
        <DocList
          items={[
            'Keep its machinery list accurate — the machine, its condition, and whether an operator is included.',
            'Keep its rate card current. A quote is calculated arithmetically from the rates in the rate card, so a stale rate becomes a wrong price.',
            'Only quote for work it can actually do on the requested date, and assign an operator where the machine is supplied without one.',
            'Honour a confirmed booking, or cancel it in good time and tell the farmer directly.',
            'Handle the farmer’s name and mobile number lawfully, and use them only for this rental.',
          ]}
        />
      </DocSection>

      <DocSection id="farmer-duties" title="Duties of a farmer">
        <DocList
          items={[
            'Give an accurate field size, village, district and date. The price is per acre, so an under-stated field leads to a disputed bill.',
            'Use a mobile number you can be reached on — the centre calls before sending a machine.',
            'Approve at most one quote per requirement. Approving a quote creates a booking with that centre.',
            'Keep the request id and access token if you want to return to the request later; they are your only access.',
            'Pay the centre the agreed amount directly, and raise any dispute with the centre first.',
          ]}
        />
      </DocSection>

      <DocSection id="quotes" title="Quotes and prices">
        <p>
          Every price shown to a farmer is arithmetic over that centre’s own published rates — for
          example, rate per acre multiplied by the stated acreage, plus operator charges where they
          apply. Prices are never generated by a language model.
        </p>
        <p>
          A quote is an offer by the centre, not a guarantee of availability until it is approved. When
          a farmer approves a quote, the server re-checks the quote before creating a booking, and the
          amount is recorded on that booking. If the rate card was wrong, the centre must correct it
          with the farmer rather than change a locked booking silently.
        </p>
      </DocSection>

      <DocSection id="bookings" title="Bookings and cancellation">
        <p>
          Approving a quote creates a confirmed booking in the centre’s workspace, which appears in
          its schedule, dispatch board and reports. Cancellation, refunds and what happens if a machine
          breaks down are set out in{' '}
          <Link to="/refunds" className="text-navy underline">
            Cancellation & Refunds
          </Link>
          .
        </p>
      </DocSection>

      <DocSection id="payment" title="Money between farmer and centre">
        <p>
          This build has no payment gateway. Amounts on a booking are a record of what was agreed;
          money changes hands directly between the farmer and the centre, outside SHRAMIK. SHRAMIK
          does not hold funds, does not guarantee payment, and is not responsible for a centre’s
          charges, taxes or receipts.
        </p>
      </DocSection>

      <DocSection id="use" title="Acceptable use">
        <p>You must not:</p>
        <DocList
          items={[
            'Access a workspace or a request you have not been given access to, or try to bypass the access rules.',
            'Scrape, copy or resell the service or other people’s records.',
            'Upload unlawful content, or content that infringes someone else’s rights.',
            'Use the service to send unsolicited marketing, or to harass anyone whose number you obtained through it.',
            'Interfere with the service — for example by probing, overloading, or attempting to break authentication.',
          ]}
        />
      </DocSection>

      <DocSection id="ip" title="Content and intellectual property">
        <p>
          The software, its interface and its documentation belong to their authors. The records you
          create in a workspace — your customers, machines, bookings, photos — belong to your centre.
          You grant us only the permission needed to store and display them so the service can work.
        </p>
      </DocSection>

      <DocSection id="availability" title="Availability of the service">
        <p>
          The service is provided as-is and may change. Features can be added, altered or withdrawn.
          The application keeps working offline from a cached copy, but records written offline reach
          the server only when a connection returns, so two devices can disagree until they sync.
          Scheduled maintenance and hosting outages can make the service temporarily unavailable.
        </p>
      </DocSection>

      <DocSection id="disclaimers" title="Disclaimers">
        <p>
          To the extent permitted by law, the service is provided without warranties of any kind,
          including fitness for a particular purpose, accuracy of records entered by users, or
          uninterrupted availability. Any advice or generated text produced by a helper feature is
          assistance only: a person at the centre remains responsible for the booking, the machine
          and the price.
        </p>
      </DocSection>

      <DocSection id="liability" title="Limitation of liability">
        <p>
          To the extent permitted by law, we are not liable for indirect or consequential loss, loss
          of profit, loss of crop or yield, or for a dispute between a farmer and a centre about a
          machine, an operator, a price or a payment. Where liability cannot be excluded, it is limited
          to the amount the affected centre paid for the service in the twelve months before the claim
          — which, for this deployment, may be nothing.
        </p>
        <p className="text-[13px] text-slate">
          Nothing here limits liability that cannot lawfully be limited.
        </p>
      </DocSection>

      <DocSection id="termination" title="Suspension and termination">
        <p>
          We may suspend or close an account that breaches these terms, that we are required to act
          on by law, or that puts other users at risk. A centre owner may remove members, and may ask
          for the workspace to be closed. On closure, records may be deleted; export anything you need
          first.
        </p>
      </DocSection>

      <DocSection id="law" title="Governing law and disputes">
        <p>
          These terms are governed by the laws of India. Subject to any mandatory consumer protection
          forum, the courts at Dehradun, Uttarakhand have exclusive jurisdiction.
        </p>
        <p>
          Raise a problem with the centre first — most disputes are about a date, a field size or a
          machine that did not arrive, and are settled there. If it cannot be settled, contact us
          before starting proceedings.
        </p>
      </DocSection>

      <DocSection id="changes" title="Changes to these terms">
        <p>
          These terms may be updated as the product changes. The version and date at the top of the
          page change with each update, and material changes are announced in the app. Continuing to
          use the service after an update means you accept the new terms.
        </p>
      </DocSection>

      <DocSection id="contact" title="Contact">
        <p>
          Questions about these terms:{' '}
          <a href={`mailto:${LEGAL_CONTACT}`} className="text-navy underline">
            {LEGAL_CONTACT}
          </a>
          . This address is a placeholder in the current build and must be replaced with a monitored
          mailbox before launch. For support with the application itself, use the{' '}
          <Link to="/contact" className="text-navy underline">
            contact page
          </Link>
          .
        </p>
      </DocSection>
    </LegalShell>
  );
}
