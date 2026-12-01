'use client';

import { LoaderCircle, Save, TriangleAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useActionState, useState, useTransition } from 'react';
import e from '@/components/admin/editor/editor.module.css';
import f from '@/components/admin/forms/form.module.css';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import c from '../services/categories/category.module.css';
import { deleteMediaAction, saveAltAction } from './actions';
import type { DeleteState } from './actions';

export function AltEditor({ id, initial }: { id: string; initial: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const save = () => start(async () => {
    const r = await saveAltAction(id, value);
    setMessage(r.ok ? { ok: true, text: 'Saved.' } : { ok: false, text: r.errors?.altText ? `Alternative text ${r.errors.altText}` : r.message });
    if (r.ok) { setSaved(value.trim()); router.refresh(); }
  });
  return (
    <form className={f.field} onSubmit={(ev) => { ev.preventDefault(); save(); }} aria-busy={pending}>
      <label htmlFor="media-alt" className={f.label}>Default alternative text</label>
      <textarea id="media-alt" className={f.control} rows={3} maxLength={200} value={value} onChange={(ev) => setValue(ev.target.value)} aria-describedby="media-alt-hint" />
      <p id="media-alt-hint" className={f.hint}>Suggested when the image is chosen for a page. Changing it here does not change pages that already use the image.</p>
      <div className={f.inline}>
        <button type="submit" className={cx(btn.button, btn.secondary)} disabled={pending || value.trim() === saved}>
          {pending ? <LoaderCircle aria-hidden="true" strokeWidth={2} className={e.spin} /> : <Save aria-hidden="true" strokeWidth={1.75} />}
          Save text
        </button>
        {message && <span role={message.ok ? 'status' : 'alert'} className={message.ok ? f.hint : f.error}>{message.text}</span>}
      </div>
    </form>
  );
}

export function DeleteImage({ id, used }: { id: string; used: boolean }) {
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteMediaAction.bind(null, id), { message: null });
  return (
    <section className={c.danger} aria-labelledby="delete-title">
      <h2 id="delete-title" className={c.dangerTitle}><TriangleAlert aria-hidden="true" strokeWidth={1.75} />Delete this image</h2>
      <form action={action} className={c.dangerForm}>
        {used
          ? <p>The image is used (see above), so it cannot be deleted. Images in published history are kept so older versions can be restored.</p>
          : <p>Nothing uses this image. Deleting it removes the file permanently and cannot be undone.</p>}
        {!used && (
          <label className={f.check}>
            <input type="checkbox" name="confirm" required />
            <span>I understand that the image is deleted permanently.</span>
          </label>
        )}
        {state.message && <p className={f.error} role="alert">{state.message}</p>}
        <div>
          <button type="submit" className={cx(btn.button, e.danger)} disabled={pending || used}>Delete image</button>
        </div>
      </form>
    </section>
  );
}
