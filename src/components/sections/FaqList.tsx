'use client';

import { useState } from 'react';
import type { FaqItem } from '@/config';
import { useHydrated } from '@/hooks/useHydrated';

/**
 * partials/faq-list.html + sdmc.js accordions().
 *
 * Server HTML (and no-JS): every answer readable, the first expanded, the others carrying
 * data-collapsed — exactly as the static site renders it. After hydration the closed panels get
 * `hidden` and one panel is open at a time; clicking the open question closes it. data-collapsed
 * is never changed afterwards (sdmc.js only toggles `hidden` and aria-expanded).
 */
export function FaqList({ items }: { items: readonly FaqItem[] }) {
  const hydrated = useHydrated();
  const [open, setOpen] = useState<number | null>(0);

  return (
    <ul className="accordion sdmc-accordion" data-sdmc-accordion="">
      {items.map((f, i) => (
        <li key={f.id}>
          <h3 className="sdmc-accordion__heading">
            <button
              type="button"
              className="sdmc-acc-btn"
              id={`faq-btn-${f.id}`}
              aria-expanded={open === i ? 'true' : 'false'}
              aria-controls={`faq-panel-${f.id}`}
              onClick={() => setOpen((o) => (o === i ? null : i))}
            >
              <span>{f.question}</span>
            </button>
          </h3>
          <div
            className="sdmc-acc-panel"
            id={`faq-panel-${f.id}`}
            role="region"
            aria-labelledby={`faq-btn-${f.id}`}
            data-collapsed={i === 0 ? undefined : ''}
            hidden={hydrated && open !== i}
          >
            <p>{f.answer}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
