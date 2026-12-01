'use client';

import { Checklist } from '@/components/admin/editor/Checklist';
import { EditorShell } from '@/components/admin/editor/EditorShell';
import { useDraftEditor } from '@/components/admin/editor/useDraftEditor';
import type { Notice } from '@/components/admin/editor/useDraftEditor';
import { CheckListField, Grid, IconField, Section, SelectField, SlugField, TextField } from '@/components/admin/forms/fields';
import type { ContentStatus } from '@/generated/prisma/enums';
import type { ImagePreview } from '@/server/admin/preview';
import type { IndustryDraft } from '@/server/content/schemas';
import { MediaImageField } from '../media/MediaImageField';
import { lifecycleAction, restoreAction, revisionsAction } from '../lifecycle-actions';
import { saveIndustryAction } from './actions';

const LABELS = {
  title: 'Industry name', slug: 'Identifier', summary: 'Short description', description: 'Detailed description', icon: 'Icon',
  imageMediaId: 'Image', imageAlt: 'Alternative text', serviceIds: 'Related services', approvalStatus: 'Sign-off',
};

export interface IndustryEditorProps {
  id: string | null;
  version: number;
  status: ContentStatus;
  hasUnpublishedChanges: boolean;
  publishedAt: string | null;
  slugLocked: boolean;
  draft: IndustryDraft;
  services: Array<{ value: string; label: string; hint?: string }>;
  image: ImagePreview | null;
  notice?: Notice | null;
}

export function IndustryEditor(props: IndustryEditorProps) {
  const editor = useDraftEditor<IndustryDraft>({
    type: 'INDUSTRY', noun: 'industry', basePath: '/admin/industries',
    id: props.id, version: props.version, status: props.status, hasUnpublishedChanges: props.hasUnpublishedChanges, publishedAt: props.publishedAt,
    initialDraft: props.draft, initialNotice: props.notice, save: saveIndustryAction, lifecycle: lifecycleAction, revisions: revisionsAction, restore: restoreAction,
  });
  const { draft: d, set, errors } = editor;
  const image = d.imageMediaId ? props.image : props.image?.placeholder ? props.image : null;

  const checklist = [
    { label: 'Name and short description', done: Boolean(d.title.trim() && d.summary.trim()) },
    { label: 'Detailed description', done: Boolean(d.description.trim()) },
    { label: 'At least one related service', done: d.serviceIds.length > 0 },
    { label: 'Alternative text for the image', done: !d.imageMediaId || Boolean(d.imageAlt.trim()) },
  ];

  return (
    <EditorShell
      editor={editor}
      noun="industry"
      title={props.id ? d.title || 'Untitled industry' : 'New industry'}
      back={{ href: '/admin/industries', label: 'All industries' }}
      publicHref="/industries"
      labels={LABELS}
      aside={<Checklist items={checklist} />}
    >
      <Section title="Basics">
        <Grid>
          <TextField name="title" label="Industry name" value={d.title} onChange={(v) => set('title', v)} errors={errors} maxLength={120} full />
          <SlugField value={d.slug} onChange={(v) => set('slug', v)} errors={errors} prefix="#" label="Identifier" purpose="A stable internal name; it is not shown to visitors." source={d.title} locked={props.slugLocked || Boolean(editor.publishedAt)} full />
          <TextField name="summary" label="Short description" value={d.summary} onChange={(v) => set('summary', v)} errors={errors} maxLength={300} counter multiline rows={3} full hint="Shown on the industry card." />
          <TextField name="description" label="Detailed description" value={d.description} onChange={(v) => set('description', v)} errors={errors} maxLength={2000} counter multiline rows={6} full />
          <IconField name="icon" label="Icon" value={d.icon} onChange={(v) => v && set('icon', v as IndustryDraft['icon'])} errors={errors} />
        </Grid>
      </Section>

      <Section title="Related services" description="The services linked from this industry, in the order you tick them. Up to 8.">
        <CheckListField name="serviceIds" label="Related services" value={d.serviceIds} onChange={(v) => set('serviceIds', v)} errors={errors} options={props.services} max={8} />
      </Section>

      <Section title="Image">
        <MediaImageField mediaId={d.imageMediaId} onPick={(m) => editor.setDraft((x) => ({ ...x, imageMediaId: m.id, imageAlt: x.imageAlt || m.altText }))}
          
          label="Industry image" name="imageMediaId" altName="imageAlt" preview={image} alt={d.imageAlt} errors={errors}
          onAltChange={(v) => set('imageAlt', v)}
          onRemove={() => editor.setDraft((x) => ({ ...x, imageMediaId: null, imageAlt: '' }))}
        />
      </Section>

      <Section title="Professional sign-off" description="Record whether the content has been checked. It is not shown on the website.">
        <SelectField name="approvalStatus" label="Sign-off" value={d.approvalStatus} onChange={(v) => set('approvalStatus', v === 'approved' ? 'approved' : 'draft')} errors={errors}
          options={[{ value: 'draft', label: 'Awaiting sign-off' }, { value: 'approved', label: 'Signed off' }]} />
      </Section>
    </EditorShell>
  );
}
