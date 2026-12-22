'use client';

import { DECADES } from '../lib/years';
import type { YearRange } from '../lib/years';

interface EraBarProps {
  /** Null means all years. */
  value: YearRange | null;
  timeline: YearRange;
  onChange: (value: YearRange | null) => void;
  /** Said below the slider. */
  note?: string | null;
}

/** Decades to tap, and a slider with two handles for any other span of years. */
export default function EraBar({ value, timeline, onChange, note }: EraBarProps) {
  const [first, last] = timeline;
  const from = Math.min(Math.max(value?.[0] ?? first, first), last);
  const to = Math.max(Math.min(value?.[1] ?? last, last), from);
  const share = (year: number) => (year - first) / (last - first);

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Years the songs came out</legend>
      <div className="shelf auto-cols-max gap-2 lg:mx-0 lg:flex lg:flex-wrap lg:px-0">
        {[{ slug: '', label: 'All eras', range: null }, ...DECADES].map(({ slug, label, range }) => {
          const isOn = range ? value !== null && from === range[0] && to === Math.min(range[1], last) : value === null;
          return (
            <button
              key={slug}
              type="button"
              aria-pressed={isOn}
              onClick={() => onChange(range)}
              className={`min-h-11 rounded-full px-4 whitespace-nowrap tabular-nums ${isOn ? 'bg-plaque font-semibold text-white' : 'border border-line font-medium hover:bg-mist'}`}
            >
              {label}
            </button>
          );
        })}
      </div>
      <div className="mt-1 flex items-center gap-3">
        <output className="w-28 flex-none text-[15px] whitespace-nowrap leading-5 font-semibold tabular-nums">
          {from === to ? from : `${from} to ${to}`}
        </output>
        <div className="year-range" style={{ '--from': share(from), '--to': share(to) } as React.CSSProperties}>
          <input
            type="range"
            aria-label="From year"
            min={first}
            max={last}
            value={from}
            onChange={(event) => onChange([Math.min(Number(event.target.value), to), to])}
          />
          <input
            type="range"
            aria-label="To year"
            min={first}
            max={last}
            value={to}
            onChange={(event) => onChange([from, Math.max(Number(event.target.value), from)])}
          />
        </div>
      </div>
      {note && <p className="text-[14px] leading-5 text-muted">{note}</p>}
    </fieldset>
  );
}
