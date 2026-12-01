'use client';

import { Check, Images, LoaderCircle, Upload, X } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from 'react';
import { createPortal } from 'react-dom';
import f from '@/components/admin/forms/form.module.css';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import { pickerListAction, pickerUploadAction } from './actions';
import type { PickerItem } from './actions';
import s from './picker.module.css';

// "Choose from Media Library": a modal dialog to search, page through and upload images. It is
// rendered on document.body: the editors are forms, and the dialog's own forms cannot be nested.

const noop = () => () => {};

export function MediaPicker({ selectedId, onSelect, label = 'Choose from Media Library' }: { selectedId: string | null; onSelect: (item: PickerItem) => void; label?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [q, setQ] = useState('');
  const [data, setData] = useState<{ items: PickerItem[]; page: number; pages: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [uploading, startUpload] = useTransition();
  // true on the client, false during server rendering (document.body exists only on the client)
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  const load = useCallback((query: string, page: number) => start(async () => {
    try { setData(await pickerListAction(query, page)); setError(null); } catch { setError('The images could not be loaded. Try again.'); }
  }), []);

  const open = () => { dialog.current?.showModal(); if (!data) load('', 1); };
  const close = () => dialog.current?.close();
  const choose = (item: PickerItem) => { onSelect(item); close(); };

  const upload = (form: HTMLFormElement) => startUpload(async () => {
    const r = await pickerUploadAction(new FormData(form));
    if (!r.ok) { setError(r.message); return; }
    form.reset();
    choose(r.item);
    load(q, 1);
  });

  useEffect(() => {
    const d = dialog.current;
    const onClick = (ev: MouseEvent) => { if (ev.target === d) d?.close(); }; // backdrop click
    d?.addEventListener('click', onClick);
    return () => d?.removeEventListener('click', onClick);
  }, [mounted]);

  return (
    <>
      <button type="button" className={cx(btn.button, btn.secondary)} onClick={open}>
        <Images aria-hidden="true" strokeWidth={1.75} />{label}
      </button>
      {mounted && createPortal(<dialog ref={dialog} className={s.dialog} aria-labelledby={titleId}>
        <div className={s.head}>
          <h2 id={titleId} className={s.title}>Choose an image</h2>
          <button type="button" className={f.tool} onClick={close} aria-label="Close"><X aria-hidden="true" strokeWidth={2} /></button>
        </div>

        <div className={s.tools}>
          <form role="search" className={s.search} onSubmit={(ev) => { ev.preventDefault(); load(q, 1); }}>
            <label htmlFor={`${titleId}-q`} className="a-sr-only">Search images</label>
            <input id={`${titleId}-q`} type="search" className={f.control} placeholder="Search file name or text" value={q} maxLength={100} onChange={(ev) => setQ(ev.target.value)} />
            <button type="submit" className={cx(btn.button, btn.secondary)}>Search</button>
          </form>
          <form className={s.search} onSubmit={(ev) => { ev.preventDefault(); upload(ev.currentTarget); }} aria-busy={uploading}>
            <label htmlFor={`${titleId}-file`} className="a-sr-only">Upload a new image</label>
            <input id={`${titleId}-file`} name="file" type="file" accept="image/jpeg,image/png,image/webp" required className={cx(f.control, s.file)} />
            <button type="submit" className={cx(btn.button, btn.primary)} disabled={uploading}>
              {uploading ? <LoaderCircle aria-hidden="true" strokeWidth={2} /> : <Upload aria-hidden="true" strokeWidth={1.75} />}Upload and use
            </button>
          </form>
        </div>

        {error && <p className={f.error} role="alert">{error}</p>}
        <div className={s.body} aria-busy={pending} aria-live="polite">
          {!data ? <p className={s.muted}>Loading images…</p> : data.items.length === 0 ? (
            <p className={s.muted}>{q ? 'No images match this search.' : 'The Media Library is empty. Upload an image above.'}</p>
          ) : (
            <ul className={s.grid}>
              {data.items.map((m) => {
                const selected = m.id === selectedId;
                return (
                  <li key={m.id}>
                    <button type="button" className={s.item} aria-pressed={selected} onClick={() => choose(m)} aria-label={`${m.filename}, ${m.width}×${m.height}${selected ? ', current image' : ''}`}>
                      <span className={s.thumb}><img src={m.src} alt="" loading="lazy" width={m.width} height={m.height} /></span>
                      <span className={s.name}>{selected && <Check aria-hidden="true" strokeWidth={2} />}{m.filename}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {data && data.pages > 1 && (
          <div className={s.pager}>
            <button type="button" className={cx(btn.button, btn.secondary)} disabled={pending || data.page <= 1} onClick={() => load(q, data.page - 1)}>Previous</button>
            <span>Page {data.page} of {data.pages}</span>
            <button type="button" className={cx(btn.button, btn.secondary)} disabled={pending || data.page >= data.pages} onClick={() => load(q, data.page + 1)}>Next</button>
          </div>
        )}
      </dialog>, document.body)}
    </>
  );
}
