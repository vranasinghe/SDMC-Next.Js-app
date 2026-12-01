import type { ContentStatus } from '@/generated/prisma/enums';
import s from './badge.module.css';

// One status vocabulary everywhere: what the visitor of the website sees right now.

export type Tone = 'success' | 'warning' | 'neutral' | 'muted' | 'info' | 'danger';

export function describeStatus(status: ContentStatus, hasUnpublishedChanges: boolean): { label: string; tone: Tone; help: string } {
  if (status === 'ARCHIVED') return { label: 'Archived', tone: 'muted', help: 'Not on the website and hidden from the default lists. It can be restored as a draft.' };
  if (status === 'DRAFT') return { label: 'Draft', tone: 'neutral', help: 'Not on the website. Publish it to make it visible.' };
  return hasUnpublishedChanges
    ? { label: 'Live · edits not published', tone: 'warning', help: 'The website shows the last published version. Your saved edits are not visible until you publish again.' }
    : { label: 'Live', tone: 'success', help: 'The website shows exactly this version.' };
}

export function StatusBadge({ status, hasUnpublishedChanges }: { status: ContentStatus; hasUnpublishedChanges: boolean }) {
  const d = describeStatus(status, hasUnpublishedChanges);
  return <Badge tone={d.tone}>{d.label}</Badge>;
}

export function Badge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={s.badge} data-tone={tone}>
      <span className={s.dot} aria-hidden="true" />
      {children}
    </span>
  );
}
