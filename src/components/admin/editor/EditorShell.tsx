'use client';

import { Archive, ArchiveArrowUp, CircleCheck, CircleExclamationPoint, Eye, ExternalLink, EyeOff, Info, LoaderCircle, RotateCw, Save, Send, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { formatDateTime } from '@/lib/admin/time';
import { fieldId } from '../forms/fields';
import btn from '../ui/button.module.css';
import { cx } from '../ui/cx';
import { PageHeader } from '../ui/PageHeader';
import { StatusBadge, describeStatus } from '../ui/StatusBadge';
import page from '../ui/page.module.css';
import s from './editor.module.css';
import { History } from './History';
import { errorLabel } from './keys';
import type { DraftEditor, Notice } from './useDraftEditor';

// Frame of every content editor: header, the form sections, and a sticky publication panel that
// always says what the website shows right now.

interface Props<D> {
  editor: DraftEditor<D>;
  noun: string;
  title: string;
  back: { href: string; label: string };
  /** Public address of the item, shown as a link while it is live. */
  publicHref?: string | null;
  /** Extra panel content (e.g. a checklist of what publication needs). */
  aside?: ReactNode;
  /** Field names for the error summary. */
  labels?: Readonly<Record<string, string>>;
  children: ReactNode;
}

export function EditorShell<D>({ editor, noun, title, back, publicHref, aside, labels, children }: Props<D>) {
  const { status, unpublished, pending, dirty, id, version, publishedAt } = editor;
  const state = describeStatus(status, unpublished);
  const live = status === 'PUBLISHED';
  const archived = status === 'ARCHIVED';

  return (
    <div className={page.page}>
      <PageHeader title={title} back={back} actions={id || (live && publicHref) ? (
        <>
          {id && !archived && (
            <a href={`/preview/${editor.type.toLowerCase()}/${id}`} className={cx(btn.button, btn.secondary)} target="_blank" rel="noopener"
              title={dirty ? 'The preview shows the last saved draft. Save to include your latest changes.' : undefined}>
              <Eye aria-hidden="true" strokeWidth={1.75} />
              Preview draft<span className="a-sr-only"> (opens in a new tab{dirty ? '; shows the last saved draft' : ''})</span>
            </a>
          )}
          {live && publicHref && (
            <a href={publicHref} className={cx(btn.button, btn.secondary)} target="_blank" rel="noopener">
              <ExternalLink aria-hidden="true" strokeWidth={1.75} />
              View on website
            </a>
          )}
        </>
      ) : undefined} />

      {editor.notice && <NoticeBox notice={editor.notice} labels={labels} onClose={() => editor.setNotice(null)} />}

      <form className={s.layout} onSubmit={(e) => { e.preventDefault(); editor.saveDraft(); }} noValidate aria-busy={pending}>
        <div className={s.main}>
          <fieldset className={s.fieldset} disabled={archived}>
            <legend className="a-sr-only">{title}</legend>
            {archived && (
              <p className={s.archivedNote}>
                <Archive aria-hidden="true" strokeWidth={1.75} />
                This {noun} is archived. Restore it as a draft to edit it.
              </p>
            )}
            {children}
          </fieldset>
        </div>

        <aside className={s.aside} aria-label="Publication">
          <div className={s.panel}>
            <div className={s.panelHead}>
              <h2 className={s.panelTitle}>Publication</h2>
              <StatusBadge status={status} hasUnpublishedChanges={unpublished} />
            </div>
            <p className={s.panelText}>{state.help}</p>

            <dl className={s.meta}>
              {publishedAt && (
                <div><dt>Last published</dt><dd>{formatDateTime(new Date(publishedAt))}</dd></div>
              )}
              {id && <div><dt>Saved version</dt><dd>{version}</dd></div>}
            </dl>

            <p className={s.dirty} data-dirty={dirty ? 'true' : 'false'} aria-live="polite">
              {dirty ? 'You have unsaved changes.' : id ? 'All changes saved.' : 'Not saved yet.'}
            </p>

            {!archived && (
              <div className={s.buttons}>
                <button type="submit" className={cx(btn.button, btn.secondary)} disabled={pending || (!dirty && Boolean(id))}>
                  {pending ? <LoaderCircle aria-hidden="true" strokeWidth={2} className={s.spin} /> : <Save aria-hidden="true" strokeWidth={1.75} />}
                  Save draft
                </button>
                <button type="button" className={cx(btn.button, btn.primary)} disabled={pending || !id || (live && !unpublished && !dirty)} title={id ? undefined : 'Save the draft first'} onClick={() => editor.run('publish')}>
                  <Send aria-hidden="true" strokeWidth={1.75} />
                  {live ? 'Publish changes' : 'Publish'}
                </button>
              </div>
            )}

            {id && (
              <div className={s.secondaryActions}>
                {live && <Confirm label="Unpublish" icon={<EyeOff aria-hidden="true" strokeWidth={1.75} />} question={`Remove this ${noun} from the website? It stays here as a draft.`} disabled={pending || dirty} onConfirm={() => editor.run('unpublish')} />}
                {!archived && <Confirm label="Archive" icon={<Archive aria-hidden="true" strokeWidth={1.75} />} question={`Archive this ${noun}? It is removed from the website and hidden from the default list.`} disabled={pending || dirty} onConfirm={() => editor.run('archive')} />}
                {archived && (
                  <button type="button" className={cx(btn.button, btn.secondary)} disabled={pending} onClick={() => editor.run('unarchive')}>
                    <ArchiveArrowUp aria-hidden="true" strokeWidth={1.75} />
                    Restore as draft
                  </button>
                )}
                {dirty && (live || !archived) && <p className={s.panelHint}>Save or publish your changes before unpublishing or archiving.</p>}
              </div>
            )}
          </div>
          {id && <History noun={noun} load={editor.loadRevisions} onRestore={editor.restoreRevision} disabled={pending || archived} dirty={dirty} unpublished={unpublished} />}
          {aside}
        </aside>
      </form>
    </div>
  );
}

/** Two-step inline confirmation: no modal, the question appears in place. */
function Confirm({ label, icon, question, disabled, onConfirm }: { label: string; icon: ReactNode; question: string; disabled: boolean; onConfirm: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className={cx(btn.button, btn.ghost, s.wide)} disabled={disabled} onClick={() => setAsking(true)}>
        {icon}
        {label}…
      </button>
    );
  }
  return (
    <div className={s.confirm} role="group" aria-label={`Confirm ${label.toLowerCase()}`}>
      <p>{question}</p>
      <div className={s.confirmButtons}>
        <button type="button" className={cx(btn.button, btn.secondary)} onClick={() => setAsking(false)}>Cancel</button>
        <button type="button" className={cx(btn.button, s.danger)} autoFocus disabled={disabled} onClick={() => { setAsking(false); onConfirm(); }}>{label}</button>
      </div>
    </div>
  );
}

const NOTICE_ICON = { success: CircleCheck, error: CircleExclamationPoint, info: Info } as const;

export function NoticeBox({ notice, labels, onClose }: { notice: Notice; labels?: Readonly<Record<string, string>>; onClose: () => void }) {
  const Icon = NOTICE_ICON[notice.tone];
  const fieldErrors = (notice.errors ?? []).filter((e) => e.key !== '_form');
  return (
    <div id="editor-notice" className={s.notice} data-tone={notice.tone} role={notice.tone === 'error' ? 'alert' : 'status'} tabIndex={-1}>
      <Icon aria-hidden="true" strokeWidth={1.75} className={s.noticeIcon} />
      <div className={s.noticeBody}>
        <p className={s.noticeTitle}>{notice.title}</p>
        {notice.text && <p>{notice.text}</p>}
        {fieldErrors.length > 0 && (
          <ul className={s.noticeList}>
            {fieldErrors.map((e) => (
              <li key={e.key}><Link href={`#${fieldId(e.key)}`}>{errorLabel(e.key, labels)}: {e.message}</Link></li>
            ))}
          </ul>
        )}
        {notice.conflict && (
          <button type="button" className={cx(btn.button, btn.secondary)} onClick={() => window.location.reload()}>
            <RotateCw aria-hidden="true" strokeWidth={1.75} />
            Reload the latest version
          </button>
        )}
      </div>
      <button type="button" className={s.noticeClose} onClick={onClose} aria-label="Dismiss message"><X aria-hidden="true" strokeWidth={1.75} /></button>
    </div>
  );
}
