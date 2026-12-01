'use client';

import { History as HistoryIcon, LoaderCircle, RotateCcw } from 'lucide-react';
import { useState, useTransition } from 'react';
import { formatDateTime } from '@/lib/admin/time';
import btn from '../ui/button.module.css';
import { cx } from '../ui/cx';
import s from './editor.module.css';
import type { RevisionItem } from './useDraftEditor';

// Publication history, loaded when opened. Restoring publishes the chosen revision again as a new
// revision (history is never rewritten) and replaces the draft with it.

export function History({ load, onRestore, disabled, dirty, unpublished }: {
  noun?: string; load: () => Promise<RevisionItem[]>; onRestore: (id: string) => void; disabled: boolean; dirty: boolean; unpublished: boolean;
}) {
  const [items, setItems] = useState<RevisionItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
  const [loading, start] = useTransition();

  const open = (isOpen: boolean) => {
    if (!isOpen || items) return;
    start(async () => { try { setItems(await load()); } catch { setFailed(true); } });
  };

  return (
    <details className={s.panel} onToggle={(e) => open(e.currentTarget.open)}>
      <summary className={s.historySummary}><HistoryIcon aria-hidden="true" strokeWidth={1.75} />Revision history</summary>
      <div className={s.history} aria-busy={loading}>
        {loading && <p className={s.panelText}><LoaderCircle aria-hidden="true" strokeWidth={2} className={s.spin} /> Loading…</p>}
        {failed && <p className={s.panelText} role="alert">The history could not be loaded. Reload the page and try again.</p>}
        {items && items.length === 0 && <p className={s.panelText}>Not published yet. Each publication is kept here as a revision.</p>}
        {items && items.length > 0 && (
          <ol className={s.revisions}>
            {items.map((r) => (
              <li key={r.id} className={s.revision}>
                <div className={s.revisionHead}>
                  <strong>Revision {r.number}</strong>
                  {r.current && <span className={s.current}>On the website</span>}
                </div>
                <p className={s.panelText}>{r.note || 'Published'} · {formatDateTime(new Date(r.createdAt))} · {r.by}</p>
                {!r.current && (asking === r.id ? (
                  <div className={s.confirm} role="group" aria-label={`Confirm restoring revision ${r.number}`}>
                    <p>
                      Publish revision {r.number} again? The website shows it at once{unpublished || dirty ? ', and your current draft changes are replaced' : ''}.
                    </p>
                    <div className={s.confirmButtons}>
                      <button type="button" className={cx(btn.button, btn.secondary)} onClick={() => setAsking(null)}>Cancel</button>
                      <button type="button" className={cx(btn.button, btn.primary)} autoFocus disabled={disabled} onClick={() => { setAsking(null); onRestore(r.id); }}>Restore</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className={cx(btn.button, btn.ghost, s.wide)} disabled={disabled || dirty} onClick={() => setAsking(r.id)}>
                    <RotateCcw aria-hidden="true" strokeWidth={1.75} />Restore this version…
                  </button>
                ))}
              </li>
            ))}
          </ol>
        )}
        {dirty && items && items.length > 1 && <p className={s.panelHint}>Save your changes before restoring an older version.</p>}
      </div>
    </details>
  );
}
