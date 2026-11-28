import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';

/**
 * Speech-to-text with the browser's Web Speech API (free, no key).
 *
 * - Recording only starts from an explicit tap and stops on tap, on silence, or
 *   when the component unmounts. Nothing records in the background.
 * - Interim text is returned so the caller can show a live preview; the final
 *   text is handed back editable, never auto-submitted.
 * - Where the API does not exist (Firefox, some in-app browsers) `supported` is
 *   false and the caller shows its normal text box instead.
 * - Chrome/Edge send the audio to the browser vendor's speech service to
 *   transcribe it. That is a property of the Web Speech API, so we say so in the UI
 *   via the `title` text of the button.
 */

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
};

function getCtor(): (new () => Recognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type VoiceLang = 'hi-IN' | 'en-IN';

export function useVoiceInput(lang: VoiceLang, onFinal: (text: string) => void) {
  const supported = getCtor() !== null;
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;

  const stop = useCallback(() => {
    rec.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Ctor = getCtor();
    if (!Ctor || rec.current) return;
    setError(null);
    setInterim('');
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;

    let finalText = '';
    r.onresult = (event: any) => {
      let live = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0]?.transcript ?? '';
        if (event.results[i].isFinal) finalText += piece;
        else live += piece;
      }
      setInterim(live);
    };
    r.onerror = (event: any) => {
      const code = String(event?.error ?? 'error');
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setError('माइक की अनुमति नहीं मिली। नीचे लिखकर बताएं।');
      } else if (code === 'no-speech') {
        setError('आवाज़ सुनाई नहीं दी। फिर से दबाएं।');
      } else if (code !== 'aborted') {
        setError('बोलकर लिखना अभी नहीं चला। नीचे लिखकर बताएं।');
      }
    };
    r.onend = () => {
      rec.current = null;
      setListening(false);
      setInterim('');
      const text = finalText.trim();
      if (text) onFinalRef.current(text);
    };

    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      rec.current = null;
      setError('बोलकर लिखना अभी नहीं चला। नीचे लिखकर बताएं।');
    }
  }, [lang]);

  useEffect(() => () => rec.current?.abort(), []);

  return { supported, listening, interim, error, start, stop };
}

export function MicButton({
  listening,
  onStart,
  onStop,
  size = 44,
}: {
  listening: boolean;
  onStart: () => void;
  onStop: () => void;
  size?: number;
}) {
  return (
    <button
      type="button"
      onClick={listening ? onStop : onStart}
      aria-pressed={listening}
      aria-label={listening ? 'सुनना बंद करें' : 'बोलकर बताएं'}
      title="बोलने पर आपकी आवाज़ आपके ब्राउज़र की स्पीच सेवा से लिखी जाती है"
      style={{ width: size, height: size }}
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
        listening
          ? 'border-[#B3261E] bg-[#B3261E] text-white'
          : 'border-green bg-green text-white hover:bg-[#145a31]'
      }`}
    >
      {listening && (
        <span
          className="absolute inset-0 animate-ping rounded-full bg-[#B3261E]/40 motion-reduce:hidden"
          aria-hidden="true"
        />
      )}
      {listening ? <Square size={size * 0.38} aria-hidden="true" /> : <Mic size={size * 0.5} aria-hidden="true" />}
    </button>
  );
}
