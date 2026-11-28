import { useEffect, useRef, useState } from 'react';
import { Volume2, Square } from 'lucide-react';

/**
 * Reads one line aloud. AGENTS.md: "Speak everything important. One speaker
 * icon per screen reads the question and the total."
 *
 * Uses the device's own speech engine — no API key, no cost, works offline.
 * Hindi voice availability varies by device, so we ask for hi-IN and let the
 * engine fall back rather than shipping a dead button.
 */
export function SpeakButton({ text, label }: { text: string; label?: string }) {
  const [speaking, setSpeaking] = useState(false);
  const supported = useRef(
    typeof window !== 'undefined' && 'speechSynthesis' in window,
  ).current;

  useEffect(() => {
    if (!supported) return;
    return () => window.speechSynthesis.cancel();
  }, [supported]);

  // A device that cannot speak should not show a speaker it cannot honour.
  if (!supported) return null;

  const toggle = () => {
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'hi-IN';
    utterance.rate = 0.9;
    const hindi = synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith('hi'));
    if (hindi) utterance.voice = hindi;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(utterance);
  };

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
        speaking
          ? 'animate-pop border-saffron bg-saffron text-navy2'
          : 'border-white/30 bg-white/10 text-white hover:bg-white/20'
      }`}
    >
      {speaking ? <Square size={16} aria-hidden="true" /> : <Volume2 size={19} aria-hidden="true" />}
    </button>
  );
}
