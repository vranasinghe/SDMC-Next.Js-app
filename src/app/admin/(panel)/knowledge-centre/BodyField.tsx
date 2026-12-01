'use client';

import { ChevronDown, ChevronUp, Heading, List, Pilcrow, Trash } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { FieldError, fieldId } from '@/components/admin/forms/fields';
import type { Errors } from '@/components/admin/forms/fields';
import f from '@/components/admin/forms/form.module.css';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import type { ArticleBlock } from '@/lib/content/article-body';
import s from './article.module.css';

// The article body is a list of typed blocks (never HTML). Lists are edited one item per line.

const KIND: Record<ArticleBlock['type'], string> = { heading: 'Heading', paragraph: 'Paragraph', list: 'List' };

/** Errors for one block: "body.2", "body.2.text", "body.2.items.0" … */
function blockErrors(errors: Errors, i: number): string[] {
  const prefix = `body.${i}`;
  return Object.entries(errors).filter(([k]) => k === prefix || k.startsWith(`${prefix}.`)).map(([k, m]) => (k.includes('.items.') ? `Item ${Number(k.split('.').pop()) + 1}: ${m}` : m));
}

export function BodyField({ blocks, onChange, errors }: { blocks: ArticleBlock[]; onChange: (b: ArticleBlock[]) => void; errors: Errors }) {
  const update = (i: number, b: ArticleBlock) => onChange(blocks.map((x, j) => (j === i ? b : x)));
  const move = (i: number, d: -1 | 1) => { const next = [...blocks]; [next[i], next[i + d]] = [next[i + d]!, next[i]!]; onChange(next); };
  // Focus the new block once it has rendered (state updates may be deferred).
  const focusIndex = useRef<number | null>(null);
  useEffect(() => {
    if (focusIndex.current === null) return;
    document.getElementById(fieldId(`body.${focusIndex.current}.text`))?.focus();
    focusIndex.current = null;
  }, [blocks.length]);
  const add = (b: ArticleBlock) => {
    focusIndex.current = blocks.length;
    onChange([...blocks, b]);
  };

  return (
    <div className={cx(f.field, f.full)} id={fieldId('body')}>
      <div className={f.labelRow}>
        <span className={f.label}>Article body</span>
        <span className={f.counter}>{blocks.length === 1 ? '1 block' : `${blocks.length} blocks`}</span>
      </div>
      <p className={f.hint}>
        Formatting inside text: <code>**bold**</code>, <code>*italic*</code> and links as <code>[text](https://…)</code> or <code>[text](/services/…)</code>. Other markup is shown as plain text.
      </p>
      {errors.body && <FieldError>{errors.body}</FieldError>}
      {blocks.length > 0 && (
        <ol className={f.list}>
          {blocks.map((b, i) => {
            const textId = fieldId(`body.${i}.text`);
            const problems = blockErrors(errors, i);
            return (
              <li key={i} className={f.item} id={fieldId(`body.${i}`)}>
                <span className={f.itemNumber} aria-hidden="true">{i + 1}</span>
                <div className={f.card}>
                  <div className={s.blockHead}>
                    <span className={s.kind}>{KIND[b.type]}</span>
                    {b.type === 'heading' && (
                      <select className={cx(f.control, s.small)} aria-label={`Block ${i + 1} heading level`} value={b.level} onChange={(e) => update(i, { ...b, level: e.target.value === '3' ? 3 : 2 })}>
                        <option value="2">Section heading</option>
                        <option value="3">Sub-heading</option>
                      </select>
                    )}
                    {b.type === 'list' && (
                      <select className={cx(f.control, s.small)} aria-label={`Block ${i + 1} list style`} value={b.style} onChange={(e) => update(i, { ...b, style: e.target.value === 'number' ? 'number' : 'bullet' })}>
                        <option value="bullet">Bullets</option>
                        <option value="number">Numbered</option>
                      </select>
                    )}
                  </div>
                  {b.type === 'heading' && (
                    <input id={textId} type="text" className={f.control} maxLength={200} value={b.text} aria-label={`Block ${i + 1} heading text`} aria-invalid={problems.length > 0 || undefined}
                      onChange={(e) => update(i, { ...b, text: e.target.value })} />
                  )}
                  {b.type === 'paragraph' && (
                    <textarea id={textId} className={f.control} rows={4} maxLength={5000} value={b.text} aria-label={`Block ${i + 1} paragraph text`} aria-invalid={problems.length > 0 || undefined}
                      onChange={(e) => update(i, { ...b, text: e.target.value })} />
                  )}
                  {b.type === 'list' && (
                    <>
                      <textarea id={textId} className={f.control} rows={Math.min(10, Math.max(3, b.items.length + 1))} value={b.items.join('\n')} aria-label={`Block ${i + 1} list items, one per line`} aria-invalid={problems.length > 0 || undefined}
                        onChange={(e) => update(i, { ...b, items: e.target.value.split('\n') })}
                        onBlur={() => update(i, { ...b, items: b.items.map((x) => x.trim()).filter(Boolean) })} />
                      <p className={f.hint}>One item per line.</p>
                    </>
                  )}
                  {problems.map((p) => <FieldError key={p}>{p}</FieldError>)}
                </div>
                <div className={f.itemTools}>
                  <button type="button" className={f.tool} onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move block ${i + 1} up`}><ChevronUp aria-hidden="true" strokeWidth={2} /></button>
                  <button type="button" className={f.tool} onClick={() => move(i, 1)} disabled={i === blocks.length - 1} aria-label={`Move block ${i + 1} down`}><ChevronDown aria-hidden="true" strokeWidth={2} /></button>
                  <button type="button" className={f.tool} data-danger="true" onClick={() => onChange(blocks.filter((_, j) => j !== i))} aria-label={`Remove block ${i + 1}`}><Trash aria-hidden="true" strokeWidth={1.75} /></button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <div className={s.addRow} role="group" aria-label="Add a block">
        <button type="button" className={cx(btn.button, btn.secondary)} onClick={() => add({ type: 'heading', level: 2, text: '' })} disabled={blocks.length >= 200}>
          <Heading aria-hidden="true" strokeWidth={1.75} />Add heading
        </button>
        <button type="button" className={cx(btn.button, btn.secondary)} onClick={() => add({ type: 'paragraph', text: '' })} disabled={blocks.length >= 200}>
          <Pilcrow aria-hidden="true" strokeWidth={1.75} />Add paragraph
        </button>
        <button type="button" className={cx(btn.button, btn.secondary)} onClick={() => add({ type: 'list', style: 'bullet', items: [] })} disabled={blocks.length >= 200}>
          <List aria-hidden="true" strokeWidth={1.75} />Add list
        </button>
      </div>
    </div>
  );
}
