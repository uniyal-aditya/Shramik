import { Link } from 'react-router-dom';
import { DocList, DocSection, DocTable, LEGAL_CONTACT, LegalShell } from './LegalShell';

const sections = [
  { id: 'scope', title: 'What this policy covers' },
  { id: 'no-payments', title: 'No online payments in this build' },
  { id: 'before-approval', title: 'Before you approve a quote' },
  { id: 'after-approval', title: 'After a booking is confirmed' },
  { id: 'breakdown', title: 'Breakdown, delay or no-show' },
  { id: 'damage', title: 'Damage, fuel and deposits' },
  { id: 'disputes', title: 'If you cannot agree' },
  { id: 'future', title: 'If online payments are added' },
  { id: 'contact', title: 'Contact' },
];

export default function Refunds() {
  return (
    <LegalShell
      eyebrow="Legal"
      title="Cancellation & Refund Policy"
      intro="How to cancel a machinery requirement or a confirmed booking, what a centre owes you if the work does not happen, and how money is actually settled."
      sections={sections}
      current="/refunds"
    >
      <DocSection id="scope" title="What this policy covers">
        <p>
          This policy covers requirements submitted through the farmer pages, quotes made by hiring
          centres, and bookings created when a quote is approved. It applies alongside the{' '}
          <Link to="/terms" className="text-navy underline">
            Terms of Service
          </Link>
          .
        </p>
      </DocSection>

      <DocSection id="no-payments" title="No online payments in this build">
        <p>
          SHRAMIK does not take payments. There is no payment gateway, no card or UPI details are
          collected, and no money passes through the platform. Every amount shown on a quote or a
          booking is a record of what was agreed between the farmer and the centre.
        </p>
        <p>
          That means SHRAMIK has nothing to refund. What follows describes what the centre is expected
          to do, and how a dispute is handled. Any refund of money already paid to a centre is made by
          that centre, directly to the farmer.
        </p>
      </DocSection>

      <DocSection id="before-approval" title="Before you approve a quote">
        <DocList
          items={[
            'Submitting a requirement costs nothing and does not commit you to anything.',
            'You may receive quotes from more than one centre. They are listed lowest total first.',
            'Simply not approving a quote cancels nothing on the farmer’s side: the request ends when you approve one quote, or when the centre closes it.',
            'Approve carefully. Approval is the point at which a booking is created and the centre starts planning the machine and operator.',
          ]}
        />
      </DocSection>

      <DocSection id="after-approval" title="After a booking is confirmed">
        <DocTable
          head={['When you cancel', 'What to expect']}
          rows={[
            [
              'More than 24 hours before the scheduled date',
              'Call the centre and ask them to cancel the booking. No charge should apply; the centre marks the booking cancelled in its workspace.',
            ],
            [
              'Within 24 hours of the scheduled date',
              'Tell the centre as early as you can. A centre may charge for a machine and operator it had already committed and turned away other work for — ask before you cancel.',
            ],
            [
              'After the machine has reached the field',
              'The visit is normally chargeable. Agree the amount with the centre at the time, rather than afterwards.',
            ],
            [
              'The centre cancels on you',
              'The centre should tell you directly and, if it cannot supply a substitute, charge nothing for the cancelled work.',
            ],
          ]}
        />
        <p className="text-[13px] text-slate">
          Cancellation is handled between you and the centre, by phone. A booking that is cancelled is
          recorded as cancelled in the centre’s workspace; this page is not a cancellation button.
        </p>
      </DocSection>

      <DocSection id="breakdown" title="Breakdown, delay or no-show">
        <DocList
          items={[
            'Work not done because a machine broke down, or because no operator was available, should not be charged for.',
            'If part of the field was completed, the usual practice is to charge pro rata for the area actually worked — the booking records the acreage so this can be worked out.',
            'If a centre does not arrive at all, tell it the same day and cancel the booking; nothing should be payable.',
            'A delay caused by weather, or by the farmer’s field being unfit to work, is not a failure by either side — agree a new date.',
          ]}
        />
      </DocSection>

      <DocSection id="damage" title="Damage, fuel and deposits">
        <p>
          Responsibility for damage to a machine during work, for fuel, and for any security deposit is
          agreed between the farmer and the centre. This build does not record deposits or process
          damage claims, and SHRAMIK does not arbitrate them. Put any such agreement in writing with
          the centre before the machine is sent.
        </p>
      </DocSection>

      <DocSection id="disputes" title="If you cannot agree">
        <DocList
          items={[
            'Start with the centre: it holds the booking record, the quote and the acreage, which is usually enough to settle the question.',
            'If that fails, contact us with the request id or booking id and what was agreed. We can confirm what the records show — but we cannot order a refund, because no money is held here.',
            'A dispute about a refund of money already paid to a centre is a matter between you and that centre, and may be taken to a consumer forum.',
          ]}
        />
      </DocSection>

      <DocSection id="future" title="If online payments are added">
        <p>
          If a future version of this deployment accepts online payments, this page must be rewritten
          before that feature goes live, to state who holds the money, when it is captured, the
          cancellation windows, how long a refund takes, and which payment provider processes it.
          Until then, treat the statement above as the whole policy: SHRAMIK holds no funds.
        </p>
      </DocSection>

      <DocSection id="contact" title="Contact">
        <p>
          Booking or cancellation questions:{' '}
          <a href={`mailto:${LEGAL_CONTACT}`} className="text-navy underline">
            {LEGAL_CONTACT}
          </a>{' '}
          (placeholder address in this build). Operational help is in the{' '}
          <Link to="/help" className="text-navy underline">
            help centre
          </Link>
          .
        </p>
      </DocSection>
    </LegalShell>
  );
}
