import { useEffect, useState } from 'react';

interface Credit {
  file: string;
  title: string;
  source: string;
  author: string;
  licence: string;
}

/**
 * CC BY / CC BY-SA require attribution wherever the photographs are shown.
 * Collapsed by default so it does not spend a farmer screen's text budget.
 */
export function PhotoCredit() {
  const [credits, setCredits] = useState<Credit[]>([]);

  useEffect(() => {
    let alive = true;
    fetch('/images/work/credits.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (alive && Array.isArray(data)) setCredits(data);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (credits.length === 0) return null;

  return (
    <details className="px-3 py-4 text-[10.5px] leading-snug text-slate">
      <summary className="cursor-pointer">फोटो स्रोत · Wikimedia Commons</summary>
      <ul className="mt-1.5 space-y-1">
        {credits.map((credit) => (
          <li key={credit.file}>
            <a
              href={credit.source}
              target="_blank"
              rel="noreferrer noopener"
              className="text-slate underline"
            >
              {credit.title}
            </a>{' '}
            — {credit.author}, {credit.licence}
          </li>
        ))}
      </ul>
    </details>
  );
}
