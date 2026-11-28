import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ClipboardPaste, Sparkles, Wand2 } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Badge, Button, PageHeader, Panel } from '../../components/ui';
import { BookingForm, bookingToInput } from '../../features/bookings/BookingForm';
import {
  aiConfigured,
  extractBookingRequest,
  type ExtractedDraft,
  type ExtractionResult,
} from '../../services/ai';
import type { BookingInput } from '../../types';

const SAMPLE =
  'Ramesh from Rampur needs a Super Seeder for three acres tomorrow morning. Tractor and driver required.';

export default function BookingNew() {
  const { id } = useParams();
  const { db, chc, pushToast, logAiExtraction } = useApp();
  const navigate = useNavigate();
  const booking = id ? db.bookings.find((b) => b.id === id && b.chcId === chc?.id) : undefined;

  const [text, setText] = useState('');
  const [result, setResult] = useState<ExtractionResult | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extraction, setExtraction] = useState<{ fields: Partial<BookingInput>; key: number } | undefined>();
  const [error, setError] = useState<string | null>(null);

  if (!chc) return null;

  if (id && !booking) {
    return (
      <div className="space-y-3">
        <PageHeader title="Booking not found" description="This booking does not exist in your centre." />
        <Link to="/app/bookings" className="btn btn-outline no-underline">
          <ArrowLeft size={16} /> Back to bookings
        </Link>
      </div>
    );
  }

  const mapFields = (fields: ExtractedDraft): Partial<BookingInput> => {
    const mapped: Partial<BookingInput> = {};
    if (fields.farmerName) mapped.farmerName = fields.farmerName;
    if (fields.mobile) mapped.mobile = fields.mobile;
    if (fields.village) mapped.village = fields.village;
    if (fields.categoryHint) mapped.categoryId = fields.categoryHint;
    if (fields.landArea) mapped.landArea = fields.landArea;
    if (fields.requiredDate) mapped.requiredDate = fields.requiredDate;
    if (fields.startTime) mapped.startTime = fields.startTime;
    if (fields.durationHours) mapped.durationHours = fields.durationHours;
    if (typeof fields.needsTractor === 'boolean') mapped.needsTractor = fields.needsTractor;
    if (typeof fields.needsOperator === 'boolean') mapped.needsOperator = fields.needsOperator;
    if (fields.source) mapped.source = fields.source;
    if (fields.notes) mapped.notes = fields.notes;
    return mapped;
  };

  const runExtraction = async () => {
    if (!text.trim()) {
      setError('Paste the request message first.');
      return;
    }
    setError(null);
    setExtracting(true);
    const res = await extractBookingRequest(text);
    setExtracting(false);
    setResult(res);
  };

  const applyExtraction = () => {
    if (!result) return;
    const mapped = mapFields(result.fields);
    setExtraction({ fields: mapped, key: Date.now() });
    logAiExtraction({
      provider: result.provider,
      input: text,
      output: JSON.stringify(mapped),
    });
    pushToast('Extracted fields copied into the draft form. Verify each field before saving.', 'info');
  };

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={chc.name}
        title={booking ? `Edit ${booking.id}` : 'Record a booking request'}
        description={
          booking
            ? 'Update the request details. Changes re-run the availability check before saving.'
            : 'Enter a request received by phone, WhatsApp, walk-in or referral. A farmer account is not required.'
        }
        actions={
          <Link to={booking ? `/app/bookings/${booking.id}` : '/app/bookings'} className="btn btn-outline btn-sm no-underline">
            <ArrowLeft size={15} /> {booking ? 'Back to booking' : 'All bookings'}
          </Link>
        }
      />

      {!booking && (
        <Panel
          title="AI booking request extractor"
          icon={<Sparkles size={17} />}
          actions={
            <Badge
              className={
                aiConfigured()
                  ? 'border-[#B3D3BD] bg-[#E8F2EA] text-green'
                  : 'border-[#F0CE93] bg-[#FFF4E0] text-[#8a5400]'
              }
            >
              {aiConfigured() ? 'Provider proxy configured' : 'Local rule-based parser'}
            </Badge>
          }
        >
          <div className="grid gap-3 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <label htmlFor="ai-text" className="label">
                Paste the message received by the centre
              </label>
              <textarea
                id="ai-text"
                className="input min-h-[110px]"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={SAMPLE}
              />
              {error && <p className="field-error" role="alert">{error}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button onClick={runExtraction} loading={extracting} icon={<Wand2 size={16} />}>
                  Extract details
                </Button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setText(SAMPLE);
                    setResult(null);
                    setError(null);
                  }}
                >
                  <ClipboardPaste size={15} /> Use sample message
                </button>
              </div>
              <p className="mt-2 text-[11.5px] text-slate">
                {aiConfigured()
                  ? 'The message is sent to your configured AI proxy. No booking is created automatically.'
                  : 'No AI provider is configured for this deployment. A deterministic local parser extracts the fields; nothing is invented and every field must be verified.'}
              </p>
            </div>

            <div className="border border-line bg-[#FAFBFD] p-2.5">
              <p className="mb-1 text-[13px] font-semibold text-navy">Extracted draft</p>
              {!result ? (
                <p className="text-[12.5px] text-slate">
                  Extracted fields appear here. The operator reviews them and applies them to the form,
                  then saves.
                </p>
              ) : (
                <div className="space-y-2">
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[12.5px]">
                    {[
                      ['Farmer', result.fields.farmerName],
                      ['Mobile', result.fields.mobile],
                      ['Village', result.fields.village],
                      [
                        'Machinery',
                        result.fields.categoryHint
                          ? db.categories.find((c) => c.id === result.fields.categoryHint)?.name
                          : undefined,
                      ],
                      ['Area (acres)', result.fields.landArea],
                      ['Date', result.fields.requiredDate],
                      ['Time', result.fields.startTime],
                      ['Duration (h)', result.fields.durationHours],
                      ['Tractor', result.fields.needsTractor ? 'Yes' : 'No'],
                      ['Driver', result.fields.needsOperator ? 'Yes' : 'No'],
                    ].map(([label, value]) => (
                      <div key={String(label)}>
                        <dt className="text-[11px] uppercase tracking-wide text-slate">{label}</dt>
                        <dd className="font-medium text-ink">{value === undefined || value === '' ? '—' : String(value)}</dd>
                      </div>
                    ))}
                  </dl>
                  {result.warnings.length > 0 && (
                    <ul className="space-y-1">
                      {result.warnings.map((w) => (
                        <li key={w} className="flex items-start gap-1 text-[11.5px] text-[#8a5400]">
                          <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {w}
                        </li>
                      ))}
                    </ul>
                  )}
                  <Button size="sm" variant="navy" onClick={applyExtraction}>
                    Apply to draft form
                  </Button>
                </div>
              )}
            </div>
          </div>
        </Panel>
      )}

      <BookingForm
        booking={booking}
        extraction={extraction}
        onSaved={(savedId) => navigate(`/app/bookings/${savedId}`)}
      />

      {booking && (
        <p className="text-[11.5px] text-slate">
          Original request: {booking.source.replace(/_/g, ' ')} · created {new Date(booking.createdAt).toLocaleString('en-IN')} ·{' '}
          {JSON.stringify(bookingToInput(booking)).length > 0 ? 'all changes are logged in the booking timeline.' : ''}
        </p>
      )}
    </div>
  );
}
