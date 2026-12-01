import { ChevronDown, ChevronUp } from 'lucide-react';
import Link from 'next/link';
import btn from './button.module.css';
import { cx } from './cx';
import t from './table.module.css';

// Server-rendered list controls: a GET filter form (works without JavaScript) and move buttons
// that submit bound Server Actions.

export const STATUS_FILTERS = [
  { value: '', label: 'Drafts and live' },
  { value: 'PUBLISHED', label: 'Live' },
  { value: 'DRAFT', label: 'Drafts' },
  { value: 'ARCHIVED', label: 'Archived' },
  { value: 'ALL', label: 'Everything' },
] as const;

export type StatusFilter = '' | 'PUBLISHED' | 'DRAFT' | 'ARCHIVED' | 'ALL';

export function parseStatus(v: unknown): StatusFilter {
  return STATUS_FILTERS.some((f) => f.value === v) ? (v as StatusFilter) : '';
}

export function parseQuery(v: unknown): string {
  return typeof v === 'string' ? v.trim().slice(0, 100) : '';
}

interface SelectFilter {
  name: string;
  label: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
}

export function ListFilters({ action, q, status, searchLabel, selects = [] }: { action: string; q: string; status: StatusFilter; searchLabel: string; selects?: SelectFilter[] }) {
  const filtered = Boolean(q || status || selects.some((f) => f.value));
  return (
    <form className={t.toolbar} action={action} method="get" role="search">
      <div className={cx(t.filter, t.search)}>
        <label htmlFor="filter-q">{searchLabel}</label>
        <input id="filter-q" name="q" type="search" className={t.input} defaultValue={q} maxLength={100} />
      </div>
      {selects.map((f) => (
        <div className={t.filter} key={f.name}>
          <label htmlFor={`filter-${f.name}`}>{f.label}</label>
          <select id={`filter-${f.name}`} name={f.name} className={t.select} defaultValue={f.value}>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      ))}
      <div className={t.filter}>
        <label htmlFor="filter-status">Status</label>
        <select id="filter-status" name="status" className={t.select} defaultValue={status}>
          {STATUS_FILTERS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
      <div className={t.toolbarActions}>
        <button type="submit" className={cx(btn.button, btn.secondary)}>Apply</button>
        {filtered && <Link href={action} className={cx(btn.button, btn.ghost)}>Clear</Link>}
      </div>
    </form>
  );
}

/** Up / down buttons. Each is a form posting a bound Server Action, so it works without JS. */
export function MoveButtons({ label, up, down }: { label: string; up?: () => Promise<void>; down?: () => Promise<void> }) {
  return (
    <span className={t.move}>
      <form action={up}>
        <button type="submit" className={t.moveButton} disabled={!up} aria-label={`Move ${label} up`} title="Move up">
          <ChevronUp aria-hidden="true" strokeWidth={2} />
        </button>
      </form>
      <form action={down}>
        <button type="submit" className={t.moveButton} disabled={!down} aria-label={`Move ${label} down`} title="Move down">
          <ChevronDown aria-hidden="true" strokeWidth={2} />
        </button>
      </form>
    </span>
  );
}
