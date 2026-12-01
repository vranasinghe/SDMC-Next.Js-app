'use client';

import { ChevronDown, ChevronUp, CircleExclamationPoint, ImageOff, Lock, Plus, Trash, Wand } from 'lucide-react';
import { useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { APPROVED_ICONS, iconLabel } from '@/lib/content/icons';
import { slugify } from '@/lib/content/slug';
import btn from '../ui/button.module.css';
import { cx } from '../ui/cx';
import s from './form.module.css';

// Controlled form fields for the admin editors. Server-side validation is authoritative (zod in
// src/server/content/schemas.ts); errors come back keyed by field path ("scope.2.title").

export type Errors = Readonly<Record<string, string>>;

/** DOM id of a field, also the target of the error summary links. */
export const fieldId = (key: string) => `f-${key.replace(/[^a-zA-Z0-9]+/g, '-')}`;

export function Section({ id, title, description, children }: { id?: string; title: string; description?: ReactNode; children: ReactNode }) {
  const headingId = useId();
  return (
    <section className={s.section} id={id} aria-labelledby={headingId}>
      <div className={s.sectionHead}>
        <h2 id={headingId} className={s.sectionTitle}>{title}</h2>
        {description && <p className={s.sectionText}>{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function Grid({ children }: { children: ReactNode }) {
  return <div className={s.grid}>{children}</div>;
}

interface ShellProps {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  count?: { value: number; max: number };
  full?: boolean;
  children: ReactNode;
}

export function FieldShell({ id, label, hint, error, optional, count, full, children }: ShellProps) {
  return (
    <div className={cx(s.field, full && s.full)}>
      <div className={s.labelRow}>
        <label htmlFor={id} className={s.label}>
          {label}
          {optional && <span className={s.optional}>(optional)</span>}
        </label>
        {count && (
          <span className={s.counter} data-over={count.value > count.max ? 'true' : 'false'} aria-hidden="true">
            {count.value} / {count.max}
          </span>
        )}
      </div>
      {children}
      {hint && <p className={s.hint} id={`${id}-hint`}>{hint}</p>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p className={s.error} id={id}>
      <CircleExclamationPoint aria-hidden="true" strokeWidth={2} />
      <span>{children}</span>
    </p>
  );
}

const describedBy = (id: string, hint: unknown, error: unknown) => [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;

interface TextProps {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  errors: Errors;
  hint?: ReactNode;
  maxLength?: number;
  optional?: boolean;
  multiline?: boolean;
  rows?: number;
  full?: boolean;
  placeholder?: string;
  inputMode?: 'text' | 'numeric';
  readOnly?: boolean;
  counter?: boolean;
}

export function TextField({ name, label, value, onChange, errors, hint, maxLength, optional, multiline, rows = 4, full, placeholder, inputMode, readOnly, counter }: TextProps) {
  const id = fieldId(name);
  const error = errors[name];
  const common = {
    id,
    className: s.control,
    value,
    placeholder,
    readOnly,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy(id, hint, error),
  } as const;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional} full={full} count={counter && maxLength ? { value: value.length, max: maxLength } : undefined}>
      {multiline
        ? <textarea {...common} rows={rows} onChange={(e) => onChange(e.target.value)} />
        : <input {...common} type="text" inputMode={inputMode} onChange={(e) => onChange(e.target.value)} />}
    </FieldShell>
  );
}

export function SelectField({ name, label, value, onChange, errors, options, hint, full, optional }: { name: string; label: string; value: string; onChange: (v: string) => void; errors: Errors; options: ReadonlyArray<{ value: string; label: string }>; hint?: ReactNode; full?: boolean; optional?: boolean }) {
  const id = fieldId(name);
  const error = errors[name];
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} full={full} optional={optional}>
      <select id={id} className={s.control} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </FieldShell>
  );
}

/** URL slug with the public prefix, generation from the title, and a lock after publication. */
export function SlugField({ value, onChange, errors, prefix, source, locked, full, label = 'Web address', purpose = 'It becomes part of the page address.' }: { value: string; onChange: (v: string) => void; errors: Errors; prefix: string; source: string; locked: boolean; full?: boolean; label?: string; purpose?: string }) {
  const id = fieldId('slug');
  const error = errors.slug;
  const hint = locked
    ? 'Locked: this address was published, and changing it would break existing links and search results.'
    : `Lowercase letters, numbers and hyphens. ${purpose}`;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} full={full}>
      <div className={s.inline}>
        <div className={s.prefixed}>
          <span className={s.prefix} aria-hidden="true">{prefix}</span>
          <input
            id={id}
            className={s.control}
            value={value}
            readOnly={locked}
            spellCheck={false}
            autoCapitalize="off"
            maxLength={80}
            onChange={(e) => onChange(e.target.value.toLowerCase())}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy(id, hint, error)}
          />
        </div>
        {locked ? (
          <span className={s.locked}><Lock aria-hidden="true" strokeWidth={2} />Locked</span>
        ) : (
          <button type="button" className={cx(btn.button, btn.ghost)} onClick={() => onChange(slugify(source))} disabled={!source.trim()}>
            <Wand aria-hidden="true" strokeWidth={1.75} />
            From title
          </button>
        )}
      </div>
    </FieldShell>
  );
}

/** Approved Bootstrap icon (the website only ships this subset). */
export function IconField({ name, label, value, onChange, errors, allowNone, hint }: { name: string; label: string; value: string | null; onChange: (v: string | null) => void; errors: Errors; allowNone?: boolean; hint?: ReactNode }) {
  const id = fieldId(name);
  const error = errors[name];
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={allowNone}>
      <div className={s.iconPicker}>
        <span className={s.iconPreview} aria-hidden="true">{value ? <i className={`bi ${value}`} /> : null}</span>
        <select id={id} className={s.control} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, hint, error)}>
          {(allowNone || !value) && <option value="">{allowNone ? 'No icon' : 'Choose an icon'}</option>}
          {APPROVED_ICONS.map((icon) => <option key={icon} value={icon}>{iconLabel(icon)}</option>)}
        </select>
      </div>
    </FieldShell>
  );
}

/** A list of short texts or paragraphs: add, remove, reorder. */
export function ListField({ name, label, items, onChange, errors, hint, itemLabel, addLabel, max, multiline, maxLength, optional }: {
  name: string; label: string; items: string[]; onChange: (items: string[]) => void; errors: Errors; hint?: ReactNode;
  itemLabel: string; addLabel: string; max: number; multiline?: boolean; maxLength?: number; optional?: boolean;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const error = errors[name];
  const headingId = useId();
  const move = (i: number, d: -1 | 1) => { const next = [...items]; [next[i], next[i + d]] = [next[i + d]!, next[i]!]; onChange(next); };
  const add = () => {
    onChange([...items, '']);
    requestAnimationFrame(() => listRef.current?.querySelector<HTMLElement>('li:last-child textarea, li:last-child input')?.focus());
  };
  return (
    <div className={cx(s.field, s.full)} role="group" aria-labelledby={headingId}>
      <div className={s.labelRow}>
        <span className={s.label} id={headingId}>{label}{optional && <span className={s.optional}>(optional)</span>}</span>
        <span className={s.counter}>{items.length} / {max}</span>
      </div>
      {hint && <p className={s.hint}>{hint}</p>}
      {error && <FieldError id={fieldId(name)}>{error}</FieldError>}
      {items.length > 0 && (
        <ol className={s.list} ref={listRef}>
          {items.map((value, i) => {
            const key = `${name}.${i}`;
            const id = fieldId(key);
            const itemError = errors[key];
            const props = {
              id, className: s.control, value, maxLength,
              'aria-label': `${itemLabel} ${i + 1}`, 'aria-invalid': itemError ? true : undefined, 'aria-describedby': itemError ? `${id}-error` : undefined,
              onChange: (e: { target: { value: string } }) => onChange(items.map((v, j) => (j === i ? e.target.value : v))),
            };
            return (
              <li key={i} className={s.item}>
                <span className={s.itemNumber} aria-hidden="true">{i + 1}</span>
                <div className={s.itemBody}>
                  {multiline ? <textarea {...props} rows={3} /> : <input {...props} type="text" />}
                  {itemError && <FieldError id={`${id}-error`}>{itemError}</FieldError>}
                </div>
                <div className={s.itemTools}>
                  <button type="button" className={s.tool} onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${itemLabel.toLowerCase()} ${i + 1} up`}><ChevronUp aria-hidden="true" strokeWidth={2} /></button>
                  <button type="button" className={s.tool} onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move ${itemLabel.toLowerCase()} ${i + 1} down`}><ChevronDown aria-hidden="true" strokeWidth={2} /></button>
                  <button type="button" className={s.tool} data-danger="true" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remove ${itemLabel.toLowerCase()} ${i + 1}`}><Trash aria-hidden="true" strokeWidth={1.75} /></button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <div>
        <button type="button" className={cx(btn.button, btn.secondary)} onClick={add} disabled={items.length >= max}>
          <Plus aria-hidden="true" strokeWidth={2} />
          {addLabel}
        </button>
      </div>
    </div>
  );
}

/** Ordered multi-select of records (selection order = display order). */
export function CheckListField({ name, label, value, onChange, errors, options, max, hint }: { name: string; label: string; value: string[]; onChange: (v: string[]) => void; errors: Errors; options: ReadonlyArray<{ value: string; label: string; hint?: string }>; max: number; hint?: ReactNode }) {
  const headingId = useId();
  const error = errors[name];
  const toggle = (v: string, on: boolean) => onChange(on ? [...value, v] : value.filter((x) => x !== v));
  return (
    <div className={cx(s.field, s.full)} role="group" aria-labelledby={headingId} id={fieldId(name)}>
      <div className={s.labelRow}>
        <span className={s.label} id={headingId}>{label}</span>
        <span className={s.counter}>{value.length} of {max} chosen</span>
      </div>
      {hint && <p className={s.hint}>{hint}</p>}
      {error && <FieldError>{error}</FieldError>}
      {options.length === 0 ? (
        <p className={s.hint}>Nothing to choose from yet.</p>
      ) : (
        <ul className={s.checklist}>
          {options.map((o) => {
            const position = value.indexOf(o.value);
            const checked = position >= 0;
            return (
              <li key={o.value}>
                <label className={s.check}>
                  <input type="checkbox" checked={checked} disabled={!checked && value.length >= max} onChange={(e) => toggle(o.value, e.target.checked)} />
                  <span>
                    {o.label}
                    {o.hint && <span className={s.checkHint}>{o.hint}</span>}
                  </span>
                  {checked && <span className={s.order} aria-label={`position ${position + 1}`}>{position + 1}</span>}
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Current image and its alternative text. Choosing from the Media Library is added by `picker`. */
export function ImageField({ label, preview, name, alt, onAltChange, onRemove, errors, altName, hint, picker }: {
  label: string; preview: { src: string; caption: string; placeholder?: boolean } | null; name: string; alt: string; onAltChange: (v: string) => void;
  onRemove?: () => void; errors: Errors; altName: string; hint?: ReactNode; picker?: ReactNode;
}) {
  const headingId = useId();
  const hasMedia = Boolean(preview && !preview.placeholder);
  return (
    <div className={cx(s.field, s.full)} role="group" aria-labelledby={headingId} id={fieldId(name)}>
      <span className={s.label} id={headingId}>{label}</span>
      {errors[name] && <FieldError>{errors[name]}</FieldError>}
      <div className={s.image}>
        <div className={s.imageFrame}>
          {/* Built-in template images (placeholders) are not served by this app: show the icon. */}
          {hasMedia ? <img src={preview!.src} alt="" /> : <ImageOff aria-hidden="true" strokeWidth={1.5} />}
        </div>
        <div className={s.imageBody}>
          <p className={s.imageName}>{preview ? preview.caption : 'No image selected.'}</p>
          {hint && <p className={s.hint}>{hint}</p>}
          <div className={s.inline}>
            {picker}
            {hasMedia && onRemove && (
              <button type="button" className={cx(btn.button, btn.ghost)} onClick={onRemove}>Remove image</button>
            )}
          </div>
          {hasMedia && (
            <TextField name={altName} label="Alternative text" value={alt} onChange={onAltChange} errors={errors} maxLength={200} counter
              hint="Describe the image for people who cannot see it. Required for publication." />
          )}
        </div>
      </div>
    </div>
  );
}
