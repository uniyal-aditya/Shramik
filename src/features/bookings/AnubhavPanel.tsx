import { useState } from 'react';
import { MessageSquareQuote, Minus, Star, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Badge, Button, Panel } from '../../components/ui';
import { ratingSummary } from '../../services/marketplace';
import { useApp } from '../../state/AppContext';
import { fmtDate } from '../../utils/dates';
import type { Booking, ReviewVerdict } from '../../types';

/**
 * SHRAMIK Anubhav — the farmer's three-word verdict on a finished job.
 *
 * One answer per completed booking, kept in `db.reviews` and written by
 * `submitReview()`. No new table: `reviews` already stores bookingId, chcId,
 * verdict and tags, and the same rows feed `ratingSummary()` on the farmer's
 * quote list. Staff record what the farmer said, because a farmer has no login.
 */

const VERDICTS: {
  value: ReviewVerdict;
  label: string;
  hint: string;
  icon: typeof ThumbsUp;
  active: string;
  dot: string;
}[] = [
  {
    value: 'good',
    label: 'बहुत अच्छा',
    hint: 'Would book again',
    icon: ThumbsUp,
    active: 'border-[#2C8552] bg-[#F2F8F4] text-[#1a5c33]',
    dot: 'bg-green',
  },
  {
    value: 'ok',
    label: 'ठीक',
    hint: 'Did the job',
    icon: Minus,
    active: 'border-[#B9C6D6] bg-[#F5F8FC] text-navy',
    dot: 'bg-saffron',
  },
  {
    value: 'bad',
    label: 'नहीं',
    hint: 'Not again',
    icon: ThumbsDown,
    active: 'border-[#E2B4B4] bg-[#FDF5F5] text-[#8f2626]',
    dot: 'bg-danger',
  },
];

const TAGS: Record<ReviewVerdict, string[]> = {
  good: ['समय पर पहुँचे', 'काम ठीक हुआ', 'ऑपरेटर अच्छा', 'कीमत वाजिब'],
  ok: ['थोड़ी देर हुई', 'काम ठीक हुआ', 'ऑपरेटर बदला'],
  bad: ['बहुत देर हुई', 'मशीन खराब थी', 'कीमत ज़्यादा', 'फिर नहीं बुलाऊँगा'],
};

const MAX_TAGS = 3;

export function AnubhavPanel({ booking }: { booking: Booking }) {
  const { db, chc, submitReview, pushToast } = useApp();
  const [verdict, setVerdict] = useState<ReviewVerdict | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const review = db.reviews.find((r) => r.bookingId === booking.id);
  const canRate = booking.status === 'completed' || booking.status === 'returned';
  if (!canRate && !review) return null;

  const rating = chc ? ratingSummary(db.reviews, chc.id) : null;

  const toggleTag = (tag: string) => {
    setTags((current) => {
      if (current.includes(tag)) return current.filter((t) => t !== tag);
      if (current.length >= MAX_TAGS) return current;
      return [...current, tag];
    });
  };

  const save = () => {
    if (!verdict) return;
    const result = submitReview({ bookingId: booking.id, verdict, tags });
    if (!result.ok) {
      setError(result.error ?? 'अनुभव दर्ज नहीं हो सका।');
      return;
    }
    setError(null);
    pushToast('किसान का अनुभव दर्ज हो गया।', 'success');
  };

  const chosen = VERDICTS.find((v) => v.value === verdict);

  return (
    <Panel title="Anubhav — किसान का अनुभव" icon={<Star size={17} />}>
      {review ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {(() => {
              const recorded = VERDICTS.find((v) => v.value === review.verdict) ?? VERDICTS[0];
              const Icon = recorded.icon;
              return (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-gov border px-2.5 py-1 text-[13.5px] font-semibold ${recorded.active}`}
                >
                  <Icon size={15} /> {recorded.label}
                </span>
              );
            })()}
            <Badge className="border-line bg-white text-slate">दर्ज {fmtDate(review.createdAt)}</Badge>
          </div>
          {review.tags.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {review.tags.map((tag) => (
                <li
                  key={tag}
                  className="rounded-gov border border-line bg-[#FAFBFD] px-2 py-0.5 text-[12.5px] text-slate"
                >
                  {tag}
                </li>
              ))}
            </ul>
          )}
          <p className="text-[12px] text-slate">
            एक बुकिंग पर एक अनुभव। यह वेंडर का सार्वजनिक स्कोर बनाता है और किसान को कोटेशन में दिखता
            है। इसे बदला या हटाया नहीं जा सकता।
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-[13px] text-slate">
            काम पूरा हो गया है। किसान ने जो कहा, वही दर्ज करें — तीन शब्द, पाँच सितारे नहीं।
          </p>

          <div role="group" aria-label="किसान का अनुभव" className="grid gap-2 sm:grid-cols-3">
            {VERDICTS.map((option) => {
              const Icon = option.icon;
              const selected = verdict === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setVerdict(option.value);
                    setTags([]);
                    setError(null);
                  }}
                  className={`flex min-h-[62px] flex-col items-center justify-center gap-0.5 rounded-gov border px-2 py-2 text-[13.5px] font-semibold transition-colors ${
                    selected ? option.active : 'border-line bg-white text-ink hover:bg-[#F7F9FC]'
                  }`}
                >
                  <Icon size={17} aria-hidden="true" />
                  {option.label}
                  <span className="text-[11px] font-normal text-slate">{option.hint}</span>
                </button>
              );
            })}
          </div>

          {verdict && (
            <div>
              <p className="label mb-1">
                कारण <span className="font-normal text-slate">(ज़्यादा से ज़्यादा {MAX_TAGS})</span>
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {TAGS[verdict].map((tag) => {
                  const selected = tags.includes(tag);
                  return (
                    <li key={tag}>
                      <button
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleTag(tag)}
                        className={`rounded-gov border px-2 py-1 text-[12.5px] ${
                          selected
                            ? 'border-navy bg-navy text-white'
                            : 'border-line bg-white text-slate hover:bg-[#F7F9FC]'
                        }`}
                      >
                        {tag}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}

          <Button onClick={save} disabled={!verdict} className="w-full">
            <MessageSquareQuote size={16} /> अनुभव दर्ज करें
          </Button>
          {!verdict && (
            <p className="text-[12px] text-slate">पहले एक शब्द चुनें — वही किसान का जवाब है।</p>
          )}
          {chosen && (
            <p className="text-[12px] text-slate">
              चुना गया: <span className="font-semibold text-ink">{chosen.label}</span>
            </p>
          )}
        </div>
      )}

      <div className="mt-3 border-t border-line pt-2">
        <p className="text-[12px] uppercase tracking-wide text-slate">इस केंद्र का स्कोर</p>
        {rating && rating.total > 0 ? (
          <>
            <p className="mt-0.5 text-[13.5px] text-ink">
              <span className="font-semibold">{rating.total}</span> अनुभव ·{' '}
              <span className="text-green">{rating.good} अच्छा</span> ·{' '}
              <span className="text-slate">{rating.ok} ठीक</span> ·{' '}
              <span className="text-danger">{rating.bad} नहीं</span>
            </p>
            {rating.total > 1 && (
              <div
                className="mt-1 flex h-2 overflow-hidden rounded-gov border border-line"
                role="img"
                aria-label={`${rating.good} अच्छा, ${rating.ok} ठीक, ${rating.bad} नहीं`}
              >
                <span className="bg-green" style={{ width: `${(rating.good / rating.total) * 100}%` }} />
                <span className="bg-saffron" style={{ width: `${(rating.ok / rating.total) * 100}%` }} />
                <span className="bg-danger" style={{ width: `${(rating.bad / rating.total) * 100}%` }} />
              </div>
            )}
            <p className="mt-1 text-[12px] text-slate">
              {rating.goodShare !== null
                ? `${rating.goodShare}% किसानों ने "बहुत अच्छा" कहा।`
                : 'एक अनुभव से प्रतिशत नहीं बनता — दूसरा अनुभव आने पर दिखेगा।'}
            </p>
          </>
        ) : (
          <p className="mt-0.5 text-[13px] text-slate">
            अभी कोई अनुभव दर्ज नहीं है, इसलिए किसान को कोटेशन में “नया वेंडर” दिखता है।
          </p>
        )}
      </div>
    </Panel>
  );
}
