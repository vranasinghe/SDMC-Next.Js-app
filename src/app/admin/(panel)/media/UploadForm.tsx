'use client';

import { LoaderCircle, Upload } from 'lucide-react';
import { useActionState } from 'react';
import f from '@/components/admin/forms/form.module.css';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import { uploadMediaAction } from './actions';
import type { UploadState } from './actions';
import s from './media.module.css';

export function UploadForm() {
  const [state, action, pending] = useActionState<UploadState, FormData>(uploadMediaAction, { message: null });
  return (
    <form action={action} className={s.upload} aria-busy={pending} aria-describedby={state.message ? 'upload-error' : undefined}>
      <div className={f.field}>
        <label htmlFor="upload-file" className={f.label}>Image file</label>
        <input id="upload-file" name="file" type="file" accept="image/jpeg,image/png,image/webp" required className={cx(f.control, s.file)} aria-invalid={state.errors?.file ? true : undefined} />
        <p className={f.hint}>JPEG, PNG or WebP, up to 10 MB. Location and camera details are removed.</p>
      </div>
      <div className={f.field}>
        <label htmlFor="upload-alt" className={f.label}>Alternative text<span className={f.optional}>(optional)</span></label>
        <input id="upload-alt" name="altText" type="text" maxLength={200} className={f.control} />
        <p className={f.hint}>Suggested when the image is chosen; each page can adjust it.</p>
      </div>
      <div className={s.submit}>
        <button type="submit" className={cx(btn.button, btn.primary)} disabled={pending}>
          {pending ? <LoaderCircle aria-hidden="true" strokeWidth={2} /> : <Upload aria-hidden="true" strokeWidth={1.75} />}
          {pending ? 'Uploading…' : 'Upload'}
        </button>
      </div>
      {state.message && <p id="upload-error" className={f.error} role="alert">{state.message}</p>}
    </form>
  );
}
