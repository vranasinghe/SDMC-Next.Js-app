'use client';

import { Checklist } from '@/components/admin/editor/Checklist';
import { EditorShell } from '@/components/admin/editor/EditorShell';
import { useDraftEditor } from '@/components/admin/editor/useDraftEditor';
import type { Notice } from '@/components/admin/editor/useDraftEditor';
import { Grid, Section, SelectField, TextField } from '@/components/admin/forms/fields';
import type { ContentStatus } from '@/generated/prisma/enums';
import type { FaqDraft } from '@/server/content/schemas';
import { lifecycleAction, restoreAction, revisionsAction } from '../lifecycle-actions';
import { saveFaqAction } from './actions';

const GENERAL = 'general';
const LABELS = { question: 'Question', answer: 'Answer', serviceId: 'Shown on' };

export interface FaqEditorProps {
  id: string | null;
  version: number;
  status: ContentStatus;
  hasUnpublishedChanges: boolean;
  publishedAt: string | null;
  draft: FaqDraft;
  placements: Array<{ value: string; label: string; href: string }>;
  notice?: Notice | null;
}

export function FaqEditor(props: FaqEditorProps) {
  const editor = useDraftEditor<FaqDraft>({
    type: 'FAQ', noun: 'FAQ', basePath: '/admin/faqs',
    id: props.id, version: props.version, status: props.status, hasUnpublishedChanges: props.hasUnpublishedChanges, publishedAt: props.publishedAt,
    initialDraft: props.draft, initialNotice: props.notice, save: saveFaqAction, lifecycle: lifecycleAction, revisions: revisionsAction, restore: restoreAction,
  });
  const { draft: d, set, errors } = editor;
  const placement = d.serviceId ?? GENERAL;
  const href = props.placements.find((p) => p.value === placement)?.href ?? '/';

  return (
    <EditorShell
      editor={editor}
      noun="FAQ"
      title={props.id ? d.question || 'Untitled FAQ' : 'New FAQ'}
      back={{ href: '/admin/faqs', label: 'All FAQs' }}
      publicHref={href}
      labels={LABELS}
      aside={<Checklist items={[
        { label: 'Question', done: Boolean(d.question.trim()) },
        { label: 'Answer', done: Boolean(d.answer.trim()) },
      ]} />}
    >
      <Section title="Question and answer">
        <Grid>
          <TextField name="question" label="Question" value={d.question} onChange={(v) => set('question', v)} errors={errors} maxLength={300} counter full />
          <TextField name="answer" label="Answer" value={d.answer} onChange={(v) => set('answer', v)} errors={errors} maxLength={2000} counter multiline rows={6} full
            hint={<>Plain text. To insert contact details that stay up to date, use <code>{'{{ contact.telephone.display }}'}</code>, <code>{'{{ contact.email.display }}'}</code> or <code>{'{{ site.name }}'}</code>.</>} />
        </Grid>
      </Section>
      <Section title="Placement" description="General FAQs appear on the homepage. A service FAQ appears only on that service page.">
        <SelectField name="serviceId" label="Shown on" value={placement} onChange={(v) => set('serviceId', v === GENERAL ? null : v)} errors={errors} options={props.placements} />
      </Section>
    </EditorShell>
  );
}
