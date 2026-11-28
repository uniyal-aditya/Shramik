import { useEffect, useRef, useState } from 'react';
import { Volume2, Square } from 'lucide-react';

/**
 * Text-to-speech through the device's own speech engine: no API key, no cost.
 *
 * We only claim speech when the device actually has a Hindi voice. If it does
 * not, SpeakButton renders nothing (the text stays on screen) and callers that
 * need to tell the farmer can read `useHindiVoice()`.
 */

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
}

function findHindi(): SpeechSynthesisVoice | undefined {
  return synth()
    ?.getVoices()
    .find((v) => v.lang?.toLowerCase().replace('_', '-').startsWith('hi'));
}

/** true = a Hindi voice exists, false = speech works but no Hindi voice, null = unsupported/not loaded yet. */
export function useHindiVoice(): boolean | null {
  const [state, setState] = useState<boolean | null>(() => {
    const s = synth();
    if (!s) return null;
    return s.getVoices().length ? Boolean(findHindi()) : null;
  });

  useEffect(() => {
    const s = synth();
    if (!s) return;
    const update = () => {
      if (s.getVoices().length) setState(Boolean(findHindi()));
    };
    update();
    s.addEventListener?.('voiceschanged', update);
    return () => s.removeEventListener?.('voiceschanged', update);
  }, []);

  return state;
}

/** Speaks `text` in Hindi. Returns false (and says nothing) if no Hindi voice is available. */
export function speakHindi(
  text: string,
  handlers: { onStart?: () => void; onEnd?: () => void } = {},
): boolean {
  const s = synth();
  const voice = findHindi();
  if (!s || !voice) return false;
  s.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'hi-IN';
  utterance.voice = voice;
  utterance.rate = 0.9;
  utterance.onstart = () => handlers.onStart?.();
  utterance.onend = () => handlers.onEnd?.();
  utterance.onerror = () => handlers.onEnd?.();
  s.speak(utterance);
  return true;
}

export function stopSpeaking() {
  synth()?.cancel();
}

export function SpeakButton({
  text,
  label,
  tone = 'dark',
}: {
  text: string;
  label?: string;
  /** 'dark' sits on the navy farmer header; 'light' sits on white. */
  tone?: 'dark' | 'light';
}) {
  const [speaking, setSpeaking] = useState(false);
  const hindi = useHindiVoice();
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopSpeaking();
    };
  }, []);

  // No Hindi voice (or unsupported): do not show a speaker that cannot speak.
  if (hindi !== true) return null;

  const toggle = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    speakHindi(text, {
      onStart: () => mounted.current && setSpeaking(true),
      onEnd: () => mounted.current && setSpeaking(false),
    });
  };

  const idle =
    tone === 'dark'
      ? 'border-white/30 bg-white/10 text-white hover:bg-white/20'
      : 'border-line bg-white text-navy hover:bg-surface';

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        toggle();
      }}
      aria-label={speaking ? 'पढ़ना रोकें' : (label ?? 'सुनें')}
      aria-pressed={speaking}
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${
        speaking ? 'animate-pop border-saffron bg-saffron text-navy2' : idle
      }`}
    >
      {speaking ? <Square size={16} aria-hidden="true" /> : <Volume2 size={19} aria-hidden="true" />}
    </button>
  );
}
