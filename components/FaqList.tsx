import React, { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import ScrollReveal from './ui/ScrollReveal';

/* Questions that open and close, one look on every page that has them. The
   first is open, so a reader sees at once that there are answers inside. The
   closed ones stay in the page for Google, and print in full (index.css). */

const card: React.CSSProperties = {
  background: 'rgba(255,255,255,0.72)',
  backdropFilter: 'blur(16px)',
  WebkitBackdropFilter: 'blur(16px)',
  boxShadow: '7px 8px 20px rgba(163,177,198,0.45), -4px -4px 14px rgba(255,255,255,0.9)',
  border: '1.5px solid rgba(255,255,255,0.92)',
};

const FaqList: React.FC<{
  items: { q: string; a: string }[];
  /** The Journal sets its text a step larger than the other pages. */
  large?: boolean;
}> = ({ items, large = false }) => {
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set([0]));
  const base = useId();
  const toggle = (i: number) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(i)) next.add(i);
      return next;
    });

  return (
    <div className="flex flex-col gap-4">
      {items.map((f, i) => {
        const on = open.has(i);
        return (
          <ScrollReveal key={f.q} yFrom={14} delay={i * 60}>
            <div className="rounded-2xl break-inside-avoid" style={card}>
              <h3 className="mb-0!">
                <button
                  type="button"
                  id={`${base}-q${i}`}
                  aria-expanded={on}
                  aria-controls={`${base}-a${i}`}
                  onClick={() => toggle(i)}
                  className={`group flex w-full items-center justify-between gap-4 rounded-2xl px-6 py-5 text-left font-bold text-slate-900 hover:text-amber-600 transition-colors ${large ? 'text-lg' : 'text-base'}`}
                >
                  {f.q}
                  <ChevronDown
                    aria-hidden="true"
                    data-open={on}
                    className="collapsible-chevron h-5 w-5 flex-shrink-0 text-amber-600 print:hidden"
                  />
                </button>
              </h3>
              <div id={`${base}-a${i}`} role="region" aria-labelledby={`${base}-q${i}`} data-open={on} className="faq-answer">
                <div>
                  <p className={`px-6 pb-6 mb-0! leading-relaxed ${large ? 'text-lg text-slate-500' : 'text-sm text-slate-600'}`}>{f.a}</p>
                </div>
              </div>
            </div>
          </ScrollReveal>
        );
      })}
    </div>
  );
};

export default FaqList;
