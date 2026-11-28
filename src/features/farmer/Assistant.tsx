import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bot, ArrowRight, Loader2, Send, Volume2, X } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import {
  askAssistant,
  assistantOnline,
  type AssistantReply,
  type AssistantTurn,
} from '../../services/assistant';
import { MicButton, useVoiceInput, type VoiceLang } from './VoiceInput';
import { speakHindi, stopSpeaking, useHindiVoice } from './Speak';

interface Bubble extends AssistantTurn {
  id: number;
  link?: string;
  basic?: boolean;
}

const GREETING = 'नमस्ते! मैं श्रमिक सहायक हूँ। बताइए, कौन सा काम करवाना है?';

const SUGGESTIONS = [
  'मुझे 2 एकड़ की जुताई करवानी है',
  'मेरे इलाके में कौन सी मशीन मिलेगी?',
  'मेरी बुकिंग का क्या हुआ?',
  'खेत के लिए मशीन बताओ',
];

/**
 * Floating farmer assistant (bottom-right on every farmer screen).
 *
 * Facts it may use come only from this device's own request and the quotes
 * vendors sent for it (the same data the Quotes screen shows). Everything else
 * is answered with a pointer to the booking steps, and the server rejects any
 * reply that states a price that is not in that data.
 */
export function Assistant() {
  const { db } = useApp();
  const [params] = useSearchParams();
  const requestId = params.get('req');

  const [open, setOpen] = useState(false);
  const [bubbles, setBubbles] = useState<Bubble[]>([{ id: 0, role: 'assistant', content: GREETING }]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState<VoiceLang>('hi-IN');
  const [muted, setMuted] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);
  const hindi = useHindiVoice();

  const voice = useVoiceInput(lang, (text) => setDraft((d) => (d ? `${d} ${text}` : text)));

  // Facts for the model: only this farmer's own request and the quotes sent for it.
  const context = useMemo(() => {
    if (!requestId) return '';
    const request = db.requests.find((r) => r.id === requestId);
    if (!request) return '';
    const lines = [
      `Request: category ${request.categoryId}, ${request.acres} acres, date ${request.requiredDate}, status ${request.status}`,
    ];
    for (const quote of db.quotes.filter((q) => q.requestId === requestId)) {
      const machine = db.machinery.find((m) => m.id === quote.machineryId)?.name ?? 'machine';
      const parts = quote.lines.map((l) => `${l.kind} ${l.amount}`).join(', ');
      lines.push(`Quote (${machine}): total ${quote.total}; ${parts}; status ${quote.status}`);
    }
    if (lines.length === 1) lines.push('No quotes have been received yet.');
    return lines.join('\n');
  }, [db.requests, db.quotes, db.machinery, requestId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [bubbles, busy, open]);

  useEffect(() => {
    if (!open) {
      stopSpeaking();
      voice.stop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const push = (b: Omit<Bubble, 'id'>) =>
    setBubbles((prev) => [...prev, { ...b, id: nextId.current++ }]);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    stopSpeaking();
    setNote(null);
    setDraft('');
    const history: AssistantTurn[] = [
      ...bubbles.map(({ role, content }) => ({ role, content })),
      { role: 'user', content: message },
    ];
    push({ role: 'user', content: message });
    setBusy(true);
    let answer: AssistantReply;
    try {
      answer = await askAssistant(history, context);
    } catch {
      setBusy(false);
      push({
        role: 'assistant',
        content: 'अभी जवाब नहीं मिल पाया। आप सीधे "काम चुनें" से बुकिंग शुरू कर सकते हैं।',
        link: '/kaam',
      });
      return;
    }
    setBusy(false);
    push({
      role: 'assistant',
      content: answer.reply,
      basic: answer.source === 'basic',
      link: answer.operation ? `/kaam/khet?op=${answer.operation}` : undefined,
    });
    if (!muted) {
      if (!speakHindi(answer.reply)) {
        if (hindi === false) setNote('इस फोन में हिंदी आवाज़ नहीं है, इसलिए जवाब सिर्फ लिखा दिख रहा है।');
      }
    }
  };

  const speakBubble = (text: string) => {
    if (!speakHindi(text)) {
      setNote('इस फोन में हिंदी आवाज़ नहीं है, इसलिए जवाब सिर्फ लिखा दिख रहा है।');
    }
  };

  const showSuggestions = bubbles.length === 1;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="श्रमिक सहायक खोलें"
          className="fixed bottom-[104px] right-3 z-40 flex h-14 w-14 items-center justify-center rounded-full border-2 border-white bg-green text-white shadow-lg hover:bg-[#145a31]"
        >
          <Bot size={26} aria-hidden="true" />
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="श्रमिक सहायक"
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex h-[78vh] w-full max-w-[520px] flex-col border border-line bg-white shadow-2xl sm:bottom-4 sm:right-4 sm:left-auto sm:mx-0 sm:w-[400px]"
        >
          <header className="flex items-center gap-2 bg-navy2 px-3 py-2.5 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-green">
              <Bot size={20} aria-hidden="true" />
            </span>
            <div className="flex-1 leading-tight">
              <p className="text-[14px] font-semibold">श्रमिक सहायक</p>
              <p className="text-[11px] text-white/70">
                {assistantOnline() ? 'AI सहायक' : 'सरल मोड (AI बंद)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMuted((m) => !m);
                stopSpeaking();
              }}
              aria-pressed={muted}
              aria-label={muted ? 'आवाज़ चालू करें' : 'आवाज़ बंद करें'}
              className={`flex h-9 w-9 items-center justify-center rounded-full ${
                muted ? 'bg-white/10 text-white/50' : 'bg-white/15 text-white'
              }`}
            >
              <Volume2 size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="बंद करें"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 space-y-2.5 overflow-y-auto bg-surface px-3 py-3" aria-live="polite">
            {bubbles.map((b) => (
              <div key={b.id} className={`flex ${b.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] px-3 py-2 text-[14px] leading-snug ${
                    b.role === 'user'
                      ? 'rounded-[10px] rounded-br-[2px] bg-navy text-white'
                      : 'rounded-[10px] rounded-bl-[2px] border border-line bg-white text-ink'
                  }`}
                >
                  <p>{b.content}</p>
                  {b.role === 'assistant' && b.id !== 0 && (
                    <div className="mt-1.5 flex items-center gap-2">
                      {hindi === true && (
                        <button
                          type="button"
                          onClick={() => speakBubble(b.content)}
                          aria-label="यह जवाब सुनें"
                          className="inline-flex h-7 items-center gap-1 rounded-full border border-line px-2 text-[11.5px] text-navy"
                        >
                          <Volume2 size={13} aria-hidden="true" /> सुनें
                        </button>
                      )}
                      {b.basic && <span className="text-[10.5px] text-slate">सरल जवाब</span>}
                    </div>
                  )}
                  {b.link && (
                    <Link
                      to={b.link}
                      onClick={() => setOpen(false)}
                      className="btn btn-primary mt-2 h-10 w-full justify-center text-[14px] no-underline"
                    >
                      आगे बढ़ें <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-[10px] border border-line bg-white px-3 py-2 text-[13px] text-slate">
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" /> सोच रहा हूँ…
                </div>
              </div>
            )}

            {showSuggestions && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="rounded-full border border-green/40 bg-white px-3 py-1.5 text-[12.5px] text-green"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-line bg-white px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2">
            {(note || voice.error) && (
              <p className="mb-1.5 text-[12px] text-[#B3261E]" role="status">
                {voice.error ?? note}
              </p>
            )}
            {voice.listening && (
              <p className="mb-1.5 text-[13px] font-semibold text-[#B3261E]" role="status">
                ● सुन रहा हूँ… {voice.interim && <span className="font-normal text-ink">{voice.interim}</span>}
              </p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(draft);
              }}
              className="flex items-center gap-2"
            >
              {voice.supported && (
                <>
                  <MicButton listening={voice.listening} onStart={voice.start} onStop={voice.stop} />
                  <button
                    type="button"
                    onClick={() => setLang((l) => (l === 'hi-IN' ? 'en-IN' : 'hi-IN'))}
                    aria-label="बोलने की भाषा बदलें"
                    className="h-9 shrink-0 rounded-full border border-line px-2 text-[12px] font-semibold text-navy"
                  >
                    {lang === 'hi-IN' ? 'हिं' : 'EN'}
                  </button>
                </>
              )}
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={voice.supported ? 'बोलें या यहाँ लिखें' : 'यहाँ लिखें'}
                aria-label="अपना संदेश लिखें"
                className="h-11 min-w-0 flex-1 rounded-gov border border-line px-3 text-[15px]"
              />
              <button
                type="submit"
                disabled={!draft.trim() || busy}
                aria-label="भेजें"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy text-white disabled:opacity-40"
              >
                <Send size={18} aria-hidden="true" />
              </button>
            </form>
            {!voice.supported && (
              <p className="mt-1.5 text-[11.5px] text-slate">इस ब्राउज़र में बोलकर लिखना नहीं है। कृपया लिखें।</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
