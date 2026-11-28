import { useCallback, useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';

export interface Slide {
  src: string;
  alt: string;
  caption: string;
}

/**
 * Full-width photograph banner. It plays by itself; the only controls are the
 * slide dots and a pause button at the bottom centre. Autoplay pauses on hover,
 * on keyboard focus and when the visitor prefers reduced motion.
 */
export function Slideshow({
  slides,
  interval = 5000,
  label = 'Photographs of agricultural machinery operations',
  heightClass = 'h-[220px] sm:h-[300px] lg:h-[360px]',
}: {
  slides: Slide[];
  interval?: number;
  label?: string;
  heightClass?: string;
}) {
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  const go = useCallback(
    (next: number) => setIndex(((next % count) + count) % count),
    [count],
  );

  useEffect(() => {
    if (paused || count < 2) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % count), interval);
    return () => window.clearInterval(id);
  }, [paused, count, interval]);

  if (count === 0) return null;
  const active = slides[index];

  return (
    <section
      className="relative w-full overflow-hidden bg-navy2"
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') go(index - 1);
        if (event.key === 'ArrowRight') go(index + 1);
      }}
    >
      <div className={`relative w-full ${heightClass}`}>
        {slides.map((slide, i) => (
          <img
            key={slide.src}
            src={slide.src}
            alt={slide.alt}
            width={1920}
            height={1080}
            loading={i === 0 ? 'eager' : 'lazy'}
            aria-hidden={i !== index}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
              i === index ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
        <p className="sr-only" aria-live="polite">
          {active.caption}
        </p>
      </div>

      <div className="absolute inset-x-0 bottom-3 flex justify-center">
        <div className="flex items-center gap-1 border border-white/40 bg-white/90 px-1.5 py-1 shadow-sm">
          {slides.map((slide, i) => (
            <button
              key={slide.src}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show photograph: ${slide.caption}`}
              aria-current={i === index ? 'true' : undefined}
              className="group inline-flex h-8 w-8 items-center justify-center"
            >
              <span
                aria-hidden="true"
                className={`block h-2.5 w-2.5 rounded-full border transition-colors ${
                  i === index
                    ? 'border-navy bg-navy'
                    : 'border-slate/60 bg-transparent group-hover:border-navy'
                }`}
              />
            </button>
          ))}
          {count > 1 && (
            <button
              type="button"
              onClick={() => setPaused((value) => !value)}
              aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
              className="ml-0.5 inline-flex h-8 w-8 items-center justify-center border-l border-line text-navy hover:bg-[#F4F7FB]"
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
