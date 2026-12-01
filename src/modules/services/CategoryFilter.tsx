'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { RevealBeforePaint } from '@/components/layout/RevealBeforePaint';
import { useHydrated } from '@/hooks/useHydrated';

// sdmc.js categoryFilters(), as one small client island around server-rendered sections.
//   • The button group is `hidden` in the HTML (no-JS: every category visible, #anchors work)
//     and revealed before the first paint by <RevealBeforePaint> (M8-D1), then kept by React.
//   • Buttons carry aria-pressed; non-matching sections get `hidden`.
//   • A visually hidden live region announces "Showing N services." on user actions.
//   • A matching #hash pre-selects its category on load WITHOUT announcing, and on later
//     `hashchange` WITH announcing (same page dropdown/footer links are native <a>, see SiteLink).

interface FilterState {
  hydrated: boolean;
  selected: string;
  select: (value: string, announce: boolean) => void;
  status: string;
}

const Ctx = createContext<FilterState | null>(null);
const useFilter = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('CategoryFilter components must be inside <CategoryFilterProvider>');
  return v;
};

export function CategoryFilterProvider({ counts, children }: { counts: Readonly<Record<string, number>>; children: ReactNode }) {
  const hydrated = useHydrated();
  const [selected, setSelected] = useState('all');
  const [status, setStatus] = useState('');
  const ids = useMemo(() => Object.keys(counts), [counts]);

  const select = useCallback((value: string, announce: boolean) => {
    setSelected(value);
    if (announce) {
      const shown = value === 'all' ? Object.values(counts).reduce((a, b) => a + b, 0) : (counts[value] ?? 0);
      setStatus(`Showing ${shown}${shown === 1 ? ' service' : ' services'}.`);
    }
  }, [counts]);

  // Load with #category: sdmc.js filtered on DOMContentLoaded, BEFORE the browser's fragment
  // scroll, so the browser landed on the section at its filtered position. Hydration runs after
  // that scroll, so the jump is repeated once the other sections are hidden (measured in M7:
  // without it, /services#erp landed ~800–2300 px below the section). Same algorithm as fragment
  // navigation (instant, honours scroll-padding for the sticky header). Not done on hashchange:
  // there sdmc.js also filtered after the browser's scroll, and that behaviour is kept as is.
  const scrollTarget = useRef<string | null>(null);
  useEffect(() => {
    if (!scrollTarget.current || selected !== scrollTarget.current) return;
    document.getElementById(scrollTarget.current)?.scrollIntoView({ behavior: 'instant', block: 'start' });
    scrollTarget.current = null;
  }, [selected]);

  useEffect(() => {
    const fromHash = (announce: boolean) => {
      const hash = window.location.hash.replace('#', '');
      if (!hash || !ids.includes(hash)) return;
      if (!announce) scrollTarget.current = hash;
      select(hash, announce);
    };
    fromHash(false);
    const onHash = () => fromHash(true);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [ids, select]);

  const value = useMemo(() => ({ hydrated, selected, select, status }), [hydrated, selected, select, status]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function CategoryFilterButtons({ categories }: { categories: ReadonlyArray<{ id: string; short: string }> }) {
  const { hydrated, selected, select } = useFilter();
  return (
    <>
    <div className="sdmc-filter" role="group" aria-label="Filter services by category" data-sdmc-filter="" hidden={!hydrated}>
      <button type="button" className="sdmc-filter__btn" aria-pressed={selected === 'all' ? 'true' : 'false'} data-filter="all" onClick={() => select('all', true)}>All services</button>
      {categories.map((c) => (
        <button type="button" className="sdmc-filter__btn" aria-pressed={selected === c.id ? 'true' : 'false'} data-filter={c.id} key={c.id} onClick={() => select(c.id, true)}>{c.short}</button>
      ))}
    </div>
    <RevealBeforePaint />
    </>
  );
}

export function CategoryFilterStatus() {
  const { status } = useFilter();
  return <p className="sdmc-visually-hidden" role="status" aria-live="polite" data-sdmc-filter-status="">{status}</p>;
}

/** A category <section>; hidden when another category is selected. Children stay server-rendered. */
export function FilterableCategory({ id, first, children }: { id: string; first: boolean; children: ReactNode }) {
  const { selected } = useFilter();
  return (
    <section className={`sdmc-service-category${first ? ' is-first' : ''}`} id={id} data-category={id} aria-labelledby={`cat-${id}-title`} hidden={selected !== 'all' && selected !== id}>
      {children}
    </section>
  );
}
