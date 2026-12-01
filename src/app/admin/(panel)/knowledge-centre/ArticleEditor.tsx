'use client';

import { ChevronDown, ChevronUp, Plus, Trash } from 'lucide-react';
import { Checklist } from '@/components/admin/editor/Checklist';
import { EditorShell } from '@/components/admin/editor/EditorShell';
import { useDraftEditor } from '@/components/admin/editor/useDraftEditor';
import type { Notice } from '@/components/admin/editor/useDraftEditor';
import { FieldError, FieldShell, Grid, Section, SelectField, SlugField, TextField, fieldId } from '@/components/admin/forms/fields';
import type { Errors } from '@/components/admin/forms/fields';
import f from '@/components/admin/forms/form.module.css';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import type { ContentStatus } from '@/generated/prisma/enums';
import type { ImagePreview } from '@/server/admin/preview';
import type { ArticleDraft } from '@/server/content/schemas';
import { MediaImageField } from '../media/MediaImageField';
import { lifecycleAction, restoreAction, revisionsAction } from '../lifecycle-actions';
import { saveArticleAction } from './actions';
import { BodyField } from './BodyField';
import s from './article.module.css';

type References = ArticleDraft['references'];

const LABELS = {
  title: 'Title', slug: 'Web address', excerpt: 'Excerpt', body: 'Article body', categoryId: 'Category',
  featuredImageMediaId: 'Featured image', featuredImageAlt: 'Alternative text', author: 'Author', reviewer: 'Professional reviewer',
  references: 'References', publishedDate: 'Published date', reviewedDate: 'Reviewed date', taxYear: 'Tax year',
  seoTitle: 'SEO page title', seoDescription: 'Meta description', approved: 'Professional approval',
};

export interface ArticleEditorProps {
  id: string | null;
  version: number;
  status: ContentStatus;
  hasUnpublishedChanges: boolean;
  publishedAt: string | null;
  slugLocked: boolean;
  draft: ArticleDraft;
  categories: Array<{ value: string; label: string }>;
  image: ImagePreview | null;
  notice?: Notice | null;
}

export function ArticleEditor(props: ArticleEditorProps) {
  const editor = useDraftEditor<ArticleDraft>({
    type: 'ARTICLE', noun: 'article', basePath: '/admin/knowledge-centre',
    id: props.id, version: props.version, status: props.status, hasUnpublishedChanges: props.hasUnpublishedChanges, publishedAt: props.publishedAt,
    initialDraft: props.draft, initialNotice: props.notice, save: saveArticleAction, lifecycle: lifecycleAction, revisions: revisionsAction, restore: restoreAction,
  });
  const { draft: d, set, errors } = editor;
  const hasText = (v: string | null) => Boolean(v?.trim());

  const checklist = [
    { label: 'Title and excerpt', done: hasText(d.title) && hasText(d.excerpt) },
    { label: 'Article body', done: d.body.length > 0 },
    { label: 'Professional reviewer named', done: hasText(d.reviewer) },
    { label: 'Published and reviewed dates', done: Boolean(d.publishedDate && d.reviewedDate) },
    { label: 'Alternative text for the image', done: !d.featuredImageMediaId || hasText(d.featuredImageAlt) },
    { label: 'Professional approval confirmed', done: d.approved },
  ];

  return (
    <EditorShell
      editor={editor}
      noun="article"
      title={props.id ? d.title || 'Untitled article' : 'New article'}
      back={{ href: '/admin/knowledge-centre', label: 'All articles' }}
      publicHref={`/articles/${d.slug}`}
      labels={LABELS}
      aside={<Checklist items={checklist} />}
    >
      <Section title="Basics">
        <Grid>
          <TextField name="title" label="Title" value={d.title} onChange={(v) => set('title', v)} errors={errors} maxLength={200} full />
          <SlugField value={d.slug} onChange={(v) => set('slug', v)} errors={errors} prefix="/articles/" source={d.title} locked={props.slugLocked || Boolean(editor.publishedAt)} full />
          <SelectField name="categoryId" label="Category" value={d.categoryId} onChange={(v) => set('categoryId', v)} errors={errors}
            options={[...(d.categoryId ? [] : [{ value: '', label: 'Choose a category' }]), ...props.categories]} />
          <TextField name="taxYear" label="Tax year" value={d.taxYear ?? ''} onChange={(v) => set('taxYear', v)} errors={errors} maxLength={40} optional hint="For example 2025/26, when the article depends on it." />
          <TextField name="excerpt" label="Excerpt" value={d.excerpt} onChange={(v) => set('excerpt', v)} errors={errors} maxLength={400} counter multiline rows={3} full hint="Shown on the Knowledge Centre card and as the page summary." />
        </Grid>
      </Section>

      <Section title="Content">
        <BodyField blocks={d.body} onChange={(b) => set('body', b)} errors={errors} />
      </Section>

      <Section title="Featured image">
        <MediaImageField mediaId={d.featuredImageMediaId} onPick={(m) => editor.setDraft((x) => ({ ...x, featuredImageMediaId: m.id, featuredImageAlt: x.featuredImageAlt || m.altText }))}
          
          label="Featured image" name="featuredImageMediaId" altName="featuredImageAlt" preview={d.featuredImageMediaId ? props.image : null} alt={d.featuredImageAlt} errors={errors}
          onAltChange={(v) => set('featuredImageAlt', v)}
          onRemove={() => editor.setDraft((x) => ({ ...x, featuredImageMediaId: null, featuredImageAlt: '' }))}
        />
      </Section>

      <Section title="Authorship and review" description="Readers see who wrote and who reviewed the article, and when.">
        <Grid>
          <TextField name="author" label="Author" value={d.author ?? ''} onChange={(v) => set('author', v)} errors={errors} maxLength={120} optional />
          <TextField name="reviewer" label="Professional reviewer" value={d.reviewer ?? ''} onChange={(v) => set('reviewer', v)} errors={errors} maxLength={160} hint="Required before publishing. Name and role, for example “Reviewed by a Chartered Accountant”." />
          <DateField name="publishedDate" label="Published date" value={d.publishedDate} onChange={(v) => set('publishedDate', v)} errors={errors} />
          <DateField name="reviewedDate" label="Reviewed date" value={d.reviewedDate} onChange={(v) => set('reviewedDate', v)} errors={errors} />
        </Grid>
        <ReferencesField items={d.references} onChange={(v) => set('references', v)} errors={errors} />
      </Section>

      <Section title="Search engines">
        <Grid>
          <TextField name="seoTitle" label="SEO page title" value={d.seoTitle ?? ''} onChange={(v) => set('seoTitle', v)} errors={errors} maxLength={70} counter optional full hint="Leave empty to use the title." />
          <TextField name="seoDescription" label="Meta description" value={d.seoDescription ?? ''} onChange={(v) => set('seoDescription', v)} errors={errors} maxLength={200} counter multiline rows={2} optional full hint="Leave empty to use the excerpt." />
        </Grid>
      </Section>

      <Section title="Professional approval" description="Articles give tax and financial information, so a qualified professional must approve them before they are published.">
        <div className={s.approval} id={fieldId('approved')}>
          <label className={f.check}>
            <input type="checkbox" checked={d.approved} onChange={(e) => set('approved', e.target.checked)} aria-invalid={errors.approved ? true : undefined} />
            <span>A qualified professional has reviewed this article and approved it for publication.</span>
          </label>
          {errors.approved && <FieldError>{errors.approved}</FieldError>}
        </div>
      </Section>
    </EditorShell>
  );
}

function DateField({ name, label, value, onChange, errors }: { name: string; label: string; value: string | null; onChange: (v: string | null) => void; errors: Errors }) {
  const id = fieldId(name);
  const error = errors[name];
  return (
    <FieldShell id={id} label={label} error={error} hint="Required before publishing.">
      <input id={id} type="date" className={f.control} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}
        aria-invalid={error ? true : undefined} aria-describedby={cx(`${id}-hint`, error && `${id}-error`)} />
    </FieldShell>
  );
}

function ReferencesField({ items, onChange, errors }: { items: References; onChange: (v: References) => void; errors: Errors }) {
  const update = (i: number, patch: Partial<References[number]>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: -1 | 1) => { const next = [...items]; [next[i], next[i + d]] = [next[i + d]!, next[i]!]; onChange(next); };
  return (
    <div className={cx(f.field, f.full)} id={fieldId('references')}>
      <div className={f.labelRow}>
        <span className={f.label}>References<span className={f.optional}>(optional)</span></span>
        <span className={f.counter}>{items.length} / 20</span>
      </div>
      <p className={f.hint}>Official sources the article relies on, such as Inland Revenue guidance. Full https:// addresses only.</p>
      {errors.references && <FieldError>{errors.references}</FieldError>}
      {items.length > 0 && (
        <ol className={f.list}>
          {items.map((r, i) => (
            <li key={i} className={f.item}>
              <span className={f.itemNumber} aria-hidden="true">{i + 1}</span>
              <div className={f.cardGrid}>
                <TextField name={`references.${i}.label`} label={`Reference ${i + 1} label`} value={r.label} onChange={(v) => update(i, { label: v })} errors={errors} maxLength={200} />
                <TextField name={`references.${i}.url`} label={`Reference ${i + 1} address`} value={r.url} onChange={(v) => update(i, { url: v })} errors={errors} maxLength={500} placeholder="https://" />
              </div>
              <div className={f.itemTools}>
                <button type="button" className={f.tool} onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move reference ${i + 1} up`}><ChevronUp aria-hidden="true" strokeWidth={2} /></button>
                <button type="button" className={f.tool} onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move reference ${i + 1} down`}><ChevronDown aria-hidden="true" strokeWidth={2} /></button>
                <button type="button" className={f.tool} data-danger="true" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remove reference ${i + 1}`}><Trash aria-hidden="true" strokeWidth={1.75} /></button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <div>
        <button type="button" className={cx(btn.button, btn.secondary)} onClick={() => onChange([...items, { label: '', url: '' }])} disabled={items.length >= 20}>
          <Plus aria-hidden="true" strokeWidth={2} />
          Add reference
        </button>
      </div>
    </div>
  );
}
