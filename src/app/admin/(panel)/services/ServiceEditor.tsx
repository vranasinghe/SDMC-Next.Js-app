'use client';

import { ChevronDown, ChevronUp, Plus, Trash } from 'lucide-react';
import { Checklist } from '@/components/admin/editor/Checklist';
import { EditorShell } from '@/components/admin/editor/EditorShell';
import { useDraftEditor } from '@/components/admin/editor/useDraftEditor';
import type { Notice } from '@/components/admin/editor/useDraftEditor';
import { CheckListField, FieldError, Grid, IconField, ListField, Section, SelectField, SlugField, TextField, fieldId } from '@/components/admin/forms/fields';
import type { Errors } from '@/components/admin/forms/fields';
import f from '@/components/admin/forms/form.module.css';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import type { ContentStatus } from '@/generated/prisma/enums';
import type { ServiceDraft } from '@/server/content/schemas';
import type { ImagePreview } from '@/server/admin/preview';
import { MediaImageField } from '../media/MediaImageField';
import { lifecycleAction, restoreAction, revisionsAction } from '../lifecycle-actions';
import { saveServiceAction } from './actions';

type Scope = ServiceDraft['scope'];

const LABELS = {
  title: 'Service title', slug: 'Web address', categoryId: 'Category', number: 'Number', summary: 'Short description', icon: 'Icon',
  introduction: 'Introduction', scope: 'Scope', scopeNote: 'Scope note', audience: 'Who it is for', benefits: 'Benefits',
  relatedServiceIds: 'Related services', imageMediaId: 'Image', imageAlt: 'Alternative text', seoTitle: 'SEO page title',
  seoDescription: 'Meta description', approvalStatus: 'Sign-off', approvalNote: 'Sign-off note',
};

export interface ServiceEditorProps {
  id: string | null;
  version: number;
  status: ContentStatus;
  hasUnpublishedChanges: boolean;
  publishedAt: string | null;
  slugLocked: boolean;
  draft: ServiceDraft;
  categories: Array<{ value: string; label: string }>;
  services: Array<{ value: string; label: string; hint?: string }>;
  image: ImagePreview | null;
  notice?: Notice | null;
}

export function ServiceEditor(props: ServiceEditorProps) {
  const editor = useDraftEditor<ServiceDraft>({
    type: 'SERVICE', noun: 'service', basePath: '/admin/services',
    id: props.id, version: props.version, status: props.status, hasUnpublishedChanges: props.hasUnpublishedChanges, publishedAt: props.publishedAt,
    initialDraft: props.draft, initialNotice: props.notice, save: saveServiceAction, lifecycle: lifecycleAction, revisions: revisionsAction, restore: restoreAction,
  });
  const { draft: d, set, errors } = editor;
  const image = d.imageMediaId ? props.image : props.image?.placeholder ? props.image : null;

  const checklist = [
    { label: 'Title and short description', done: Boolean(d.title.trim() && d.summary.trim()) },
    { label: 'At least one introduction paragraph', done: d.introduction.some((p) => p.trim()) },
    { label: 'Exactly 4 complete scope items', done: d.scope.length === 4 && d.scope.every((x) => x.title.trim() && x.text.trim()) },
    { label: 'Who it is for, and benefits', done: d.audience.some((x) => x.trim()) && d.benefits.some((x) => x.trim()) },
    { label: 'Alternative text for the image', done: !d.imageMediaId || Boolean(d.imageAlt.trim()) },
    { label: 'SEO title and a 50+ character meta description', done: Boolean(d.seoTitle.trim()) && d.seoDescription.trim().length >= 50 },
  ];

  return (
    <EditorShell
      editor={editor}
      noun="service"
      title={props.id ? d.title || 'Untitled service' : 'New service'}
      back={{ href: '/admin/services', label: 'All services' }}
      publicHref={`/services/${props.draft.slug}`}
      labels={LABELS}
      aside={<Checklist items={checklist} />}
    >
      <Section title="Basics" description="How the service is named and where it appears.">
        <Grid>
          <TextField name="title" label="Service title" value={d.title} onChange={(v) => set('title', v)} errors={errors} maxLength={120} full />
          <SlugField value={d.slug} onChange={(v) => set('slug', v)} errors={errors} prefix="/services/" source={d.title} locked={props.slugLocked || Boolean(editor.publishedAt)} full />
          <SelectField name="categoryId" label="Category" value={d.categoryId} onChange={(v) => set('categoryId', v)} errors={errors} options={props.categories} />
          <TextField name="number" label="Number" value={d.number} onChange={(v) => set('number', v.replace(/\D/g, '').slice(0, 2))} errors={errors} inputMode="numeric" hint="Two digits, shown on the service card (e.g. 07)." />
          <TextField name="summary" label="Short description" value={d.summary} onChange={(v) => set('summary', v)} errors={errors} maxLength={300} counter multiline rows={3} full hint="One or two sentences for the service card and the top of the page." />
          <IconField name="icon" label="Icon" value={d.icon} onChange={(v) => set('icon', v as ServiceDraft['icon'])} errors={errors} allowNone />
        </Grid>
      </Section>

      <Section title="Introduction" description="The opening paragraphs of the service page.">
        <ListField name="introduction" label="Paragraphs" items={d.introduction} onChange={(v) => set('introduction', v)} errors={errors} itemLabel="Paragraph" addLabel="Add paragraph" max={10} multiline maxLength={2000} />
      </Section>

      <Section title="Scope of service" description="The website shows exactly four scope items in a 2 × 2 grid. You can save a draft with fewer or more while you work.">
        <ScopeField items={d.scope} onChange={(v) => set('scope', v)} errors={errors} />
        <TextField name="scopeNote" label="Note under the scope" value={d.scopeNote ?? ''} onChange={(v) => set('scopeNote', v || null)} errors={errors} maxLength={500} multiline rows={2} optional />
      </Section>

      <Section title="Who it is for and benefits">
        <ListField name="audience" label="Who it is for" items={d.audience} onChange={(v) => set('audience', v)} errors={errors} itemLabel="Audience" addLabel="Add audience" max={12} maxLength={200} />
        <ListField name="benefits" label="Benefits" items={d.benefits} onChange={(v) => set('benefits', v)} errors={errors} itemLabel="Benefit" addLabel="Add benefit" max={12} maxLength={200} />
      </Section>

      <Section title="Related services" description="Shown at the end of the page. The order you tick them in is the order on the website.">
        <CheckListField name="relatedServiceIds" label="Related services" value={d.relatedServiceIds} onChange={(v) => set('relatedServiceIds', v)} errors={errors} options={props.services} max={3} />
      </Section>

      <Section title="Image">
        <MediaImageField mediaId={d.imageMediaId} onPick={(m) => editor.setDraft((x) => ({ ...x, imageMediaId: m.id, imageAlt: x.imageAlt || m.altText }))}
          
          label="Service image" name="imageMediaId" altName="imageAlt" preview={image} alt={d.imageAlt} errors={errors}
          onAltChange={(v) => set('imageAlt', v)}
          onRemove={() => editor.setDraft((x) => ({ ...x, imageMediaId: null, imageAlt: '' }))}
        />
      </Section>

      <Section title="Search engines" description="How the page appears in Google and when shared.">
        <Grid>
          <TextField name="seoTitle" label="SEO page title" value={d.seoTitle} onChange={(v) => set('seoTitle', v)} errors={errors} maxLength={70} counter full />
          <TextField name="seoDescription" label="Meta description" value={d.seoDescription} onChange={(v) => set('seoDescription', v)} errors={errors} maxLength={200} counter multiline rows={3} full hint="Aim for 70–160 characters. At least 50 are required to publish." />
        </Grid>
      </Section>

      <Section title="Professional sign-off" description="Record whether the content has been checked by the responsible professional. It is not shown on the website.">
        <Grid>
          <SelectField name="approvalStatus" label="Sign-off" value={d.approvalStatus} onChange={(v) => set('approvalStatus', v === 'approved' ? 'approved' : 'draft')} errors={errors}
            options={[{ value: 'draft', label: 'Awaiting sign-off' }, { value: 'approved', label: 'Signed off' }]} />
          <TextField name="approvalNote" label="Sign-off note" value={d.approvalNote ?? ''} onChange={(v) => set('approvalNote', v || null)} errors={errors} maxLength={500} multiline rows={2} optional full hint="Who checked it and when, or what still needs checking." />
        </Grid>
      </Section>
    </EditorShell>
  );
}

const NEW_ITEM: Scope[number] = { icon: 'bi-check2-circle', title: '', text: '' };

function ScopeField({ items, onChange, errors }: { items: Scope; onChange: (v: Scope) => void; errors: Errors }) {
  const update = (i: number, patch: Partial<Scope[number]>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, dir: -1 | 1) => { const next = [...items]; [next[i], next[i + dir]] = [next[i + dir]!, next[i]!]; onChange(next); };
  return (
    <div className={cx(f.field, f.full)} id={fieldId('scope')}>
      <div className={f.labelRow}>
        <span className={f.label}>Scope items</span>
        <span className={f.counter} data-over={items.length !== 4 ? 'true' : 'false'}>{items.length} of 4</span>
      </div>
      {errors.scope && <FieldError>{errors.scope}</FieldError>}
      <ol className={f.list}>
        {items.map((item, i) => (
          <li key={i} className={f.item}>
            <span className={f.itemNumber} aria-hidden="true">{i + 1}</span>
            <div className={f.card}>
              <div className={f.cardGrid}>
                <IconField name={`scope.${i}.icon`} label={`Item ${i + 1} icon`} value={item.icon} onChange={(v) => update(i, { icon: (v ?? NEW_ITEM.icon) as Scope[number]['icon'] })} errors={errors} />
                <TextField name={`scope.${i}.title`} label={`Item ${i + 1} title`} value={item.title} onChange={(v) => update(i, { title: v })} errors={errors} maxLength={80} />
              </div>
              <TextField name={`scope.${i}.text`} label={`Item ${i + 1} text`} value={item.text} onChange={(v) => update(i, { text: v })} errors={errors} maxLength={300} counter multiline rows={2} />
            </div>
            <div className={f.itemTools}>
              <button type="button" className={f.tool} onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move scope item ${i + 1} up`}><ChevronUp aria-hidden="true" strokeWidth={2} /></button>
              <button type="button" className={f.tool} onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move scope item ${i + 1} down`}><ChevronDown aria-hidden="true" strokeWidth={2} /></button>
              <button type="button" className={f.tool} data-danger="true" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remove scope item ${i + 1}`}><Trash aria-hidden="true" strokeWidth={1.75} /></button>
            </div>
          </li>
        ))}
      </ol>
      <div>
        <button type="button" className={cx(btn.button, btn.secondary)} onClick={() => onChange([...items, { ...NEW_ITEM }])} disabled={items.length >= 8}>
          <Plus aria-hidden="true" strokeWidth={2} />
          Add scope item
        </button>
      </div>
    </div>
  );
}
