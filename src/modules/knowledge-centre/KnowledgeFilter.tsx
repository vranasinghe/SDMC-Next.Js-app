'use client';

import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { RevealBeforePaint } from '@/components/layout/RevealBeforePaint';
import { useHydrated } from '@/hooks/useHydrated';

// sdmc.js knowledgeCentre(): search (150 ms debounce over data-text) + category buttons.
//   • Tools are `hidden` in the HTML and revealed after hydration (no-JS: every article listed).
//   • Non-matching items get `hidden`; the "No matching articles" block shows when none match.
//   • The status "N articles shown." is written on every update (not on load), as before.

export interface KcEntry {
  slug: string;
  category: string;
  text: string;
}

interface KcState {
  hydrated: boolean;
  category: string;
  setCategory: (c: string) => void;
  onQuery: (q: string) => void;
  visible: ReadonlySet<string>;
  status: string;
}

const Ctx = createContext<KcState | null>(null);
const useKc = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('Knowledge filter components must be inside <KnowledgeFilterProvider>');
  return v;
};

export function KnowledgeFilterProvider({ entries, children }: { entries: readonly KcEntry[]; children: ReactNode }) {
  const hydrated = useHydrated();
  const [category, setCat] = useState('all');
  const [query, setQuery] = useState('');
  const [updates, setUpdates] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return new Set(entries.filter((e) => (category === 'all' || e.category === category) && (!q || e.text.toLowerCase().includes(q))).map((e) => e.slug));
  }, [entries, category, query]);

  const value = useMemo<KcState>(() => ({
    hydrated,
    category,
    setCategory: (c) => { setCat(c); setUpdates((n) => n + 1); },
    onQuery: (q) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => { setQuery(q); setUpdates((n) => n + 1); }, 150);
    },
    visible,
    status: updates === 0 ? '' : `${visible.size}${visible.size === 1 ? ' article' : ' articles'} shown.`,
  }), [hydrated, category, visible, updates]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function KnowledgeTools({ categories }: { categories: readonly string[] }) {
  const { hydrated, category, setCategory, onQuery, status } = useKc();
  return (
    <>
    <div className="sdmc-kc-tools" data-sdmc-kc="" hidden={!hydrated}>
      <div className="sdmc-field sdmc-kc-search">
        <label htmlFor="kc-search">Search articles</label>
        <input className="sdmc-input" id="kc-search" type="search" placeholder="Search by keyword" autoComplete="off" aria-describedby="kc-status" onInput={(e) => onQuery(e.currentTarget.value)} />
      </div>
      <div className="sdmc-filter" role="group" aria-label="Filter articles by category">
        <button type="button" className="sdmc-filter__btn" aria-pressed={category === 'all' ? 'true' : 'false'} data-kc-cat="all" onClick={() => setCategory('all')}>All</button>
        {categories.map((cat) => (
          <button type="button" className="sdmc-filter__btn" aria-pressed={category === cat ? 'true' : 'false'} data-kc-cat={cat} key={cat} onClick={() => setCategory(cat)}>{cat}</button>
        ))}
      </div>
      <p className="sdmc-kc-status" id="kc-status" role="status" aria-live="polite">{status}</p>
    </div>
    <RevealBeforePaint />
    </>
  );
}

/** One article column; hidden when it does not match. The card inside stays server-rendered. */
export function KnowledgeItem({ entry, children }: { entry: KcEntry; children: ReactNode }) {
  const { visible } = useKc();
  return (
    <div className="col-lg-4 col-md-6" data-kc-item="" data-category={entry.category} data-text={entry.text} hidden={!visible.has(entry.slug)}>
      {children}
    </div>
  );
}

export function KnowledgeEmpty({ children }: { children: ReactNode }) {
  const { hydrated, visible } = useKc();
  return <div className="sdmc-empty-state" data-kc-empty="" hidden={!hydrated || visible.size !== 0}>{children}</div>;
}
