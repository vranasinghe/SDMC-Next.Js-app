'use client';

import { ShieldExclamationPoint } from 'lucide-react';
import { Checklist } from '@/components/admin/editor/Checklist';
import { EditorShell } from '@/components/admin/editor/EditorShell';
import { useDraftEditor } from '@/components/admin/editor/useDraftEditor';
import type { Notice } from '@/components/admin/editor/useDraftEditor';
import { Grid, ListField, Section, SlugField, TextField } from '@/components/admin/forms/fields';
import type { ContentStatus } from '@/generated/prisma/enums';
import type { ImagePreview } from '@/server/admin/preview';
import type { ConsultantDraft } from '@/server/content/schemas';
import { MediaImageField } from '../media/MediaImageField';
import { lifecycleAction, restoreAction, revisionsAction } from '../lifecycle-actions';
import { saveConsultantAction } from './actions';
import s from './consultant.module.css';

const LABELS = {
  name: 'Name', slug: 'Identifier', designation: 'Designation', biography: 'Biography', qualifications: 'Qualifications',
  memberships: 'Professional memberships', initials: 'Initials', portraitMediaId: 'Portrait', portraitAlt: 'Alternative text', internalNote: 'Internal note',
};

export interface ConsultantEditorProps {
  id: string | null;
  version: number;
  status: ContentStatus;
  hasUnpublishedChanges: boolean;
  publishedAt: string | null;
  slugLocked: boolean;
  draft: ConsultantDraft;
  portrait: ImagePreview | null;
  notice?: Notice | null;
}

export function ConsultantEditor(props: ConsultantEditorProps) {
  const editor = useDraftEditor<ConsultantDraft>({
    type: 'CONSULTANT', noun: 'consultant profile', basePath: '/admin/consultants',
    id: props.id, version: props.version, status: props.status, hasUnpublishedChanges: props.hasUnpublishedChanges, publishedAt: props.publishedAt,
    initialDraft: props.draft, initialNotice: props.notice, save: saveConsultantAction, lifecycle: lifecycleAction, revisions: revisionsAction, restore: restoreAction,
  });
  const { draft: d, set, errors } = editor;
  const portrait = d.portraitMediaId ? props.portrait : props.portrait?.placeholder ? props.portrait : null;

  const checklist = [
    { label: 'Name and designation', done: Boolean(d.name.trim() && d.designation.trim()) },
    { label: 'Initials for the placeholder portrait', done: Boolean(d.initials.trim() || d.name.trim()) },
    { label: 'Alternative text for the portrait', done: !d.portraitMediaId || Boolean(d.portraitAlt.trim()) },
  ];

  return (
    <EditorShell
      editor={editor}
      noun="consultant profile"
      title={props.id ? d.name || 'Unnamed consultant' : 'New consultant'}
      back={{ href: '/admin/consultants', label: 'All consultants' }}
      publicHref="/about"
      labels={LABELS}
      aside={<Checklist items={checklist} />}
    >
      <p className={s.warning}>
        <ShieldExclamationPoint aria-hidden="true" strokeWidth={1.75} />
        <span>List only qualifications, memberships and experience that have been verified with the consultant. Do not add claims that cannot be evidenced.</span>
      </p>

      <Section title="Profile">
        <Grid>
          <TextField name="name" label="Name" value={d.name} onChange={(v) => set('name', v)} errors={errors} maxLength={120} />
          <TextField name="designation" label="Designation" value={d.designation} onChange={(v) => set('designation', v)} errors={errors} maxLength={160} hint="Job title as shown under the name." />
          <SlugField value={d.slug} onChange={(v) => set('slug', v)} errors={errors} prefix="#" label="Identifier" purpose="A stable internal name; it is not shown to visitors." source={d.name} locked={props.slugLocked || Boolean(editor.publishedAt)} full />
          <TextField name="biography" label="Biography" value={d.biography ?? ''} onChange={(v) => set('biography', v || null)} errors={errors} maxLength={3000} counter multiline rows={6} optional full />
        </Grid>
      </Section>

      <Section title="Qualifications and memberships" description="Each entry appears as a line on the profile. Leave a list empty rather than guessing.">
        <ListField name="qualifications" label="Qualifications" items={d.qualifications} onChange={(v) => set('qualifications', v)} errors={errors} itemLabel="Qualification" addLabel="Add qualification" max={15} maxLength={200} optional />
        <ListField name="memberships" label="Professional memberships" items={d.memberships} onChange={(v) => set('memberships', v)} errors={errors} itemLabel="Membership" addLabel="Add membership" max={15} maxLength={200} optional />
      </Section>

      <Section title="Portrait" description="Without an approved photograph, the website shows a neutral placeholder with the initials.">
        <MediaImageField mediaId={d.portraitMediaId} onPick={(m) => editor.setDraft((x) => ({ ...x, portraitMediaId: m.id, portraitAlt: x.portraitAlt || m.altText }))}
          
          label="Portrait" name="portraitMediaId" altName="portraitAlt" preview={portrait} alt={d.portraitAlt} errors={errors}
          onAltChange={(v) => set('portraitAlt', v)}
          onRemove={() => editor.setDraft((x) => ({ ...x, portraitMediaId: null, portraitAlt: '' }))}
        />
        <Grid>
          <TextField name="initials" label="Initials" value={d.initials} onChange={(v) => set('initials', v.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase())} errors={errors} maxLength={4} optional hint="Taken from the name when left empty." />
        </Grid>
      </Section>

      <Section title="Internal note" description="Only visible in the admin panel. Never shown on the website.">
        <TextField name="internalNote" label="Internal note" value={d.internalNote} onChange={(v) => set('internalNote', v)} errors={errors} maxLength={1000} multiline rows={3} optional full hint="For example, who confirmed the qualifications and when." />
      </Section>
    </EditorShell>
  );
}
