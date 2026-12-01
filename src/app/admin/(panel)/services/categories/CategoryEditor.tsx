'use client';

import { LoaderCircle, Save, TriangleAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useActionState, useMemo, useState, useTransition } from 'react';
import { NoticeBox } from '@/components/admin/editor/EditorShell';
import type { Notice } from '@/components/admin/editor/useDraftEditor';
import e from '@/components/admin/editor/editor.module.css';
import { Grid, IconField, Section, SlugField, TextField } from '@/components/admin/forms/fields';
import f from '@/components/admin/forms/form.module.css';
import { PageHeader } from '@/components/admin/ui/PageHeader';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import page from '@/components/admin/ui/page.module.css';
import type { ImagePreview } from '@/server/admin/preview';
import type { CategoryInput } from '@/server/content/schemas';
import { deleteCategoryAction, saveCategoryAction } from '../actions';
import type { DeleteState } from '../actions';
import { MediaImageField } from '../../media/MediaImageField';
import s from './category.module.css';

// Categories are live records (no draft): saving changes the website at once for published services.

const LABELS = { title: 'Category title', slug: 'Web address', shortTitle: 'Short title', description: 'Summary', icon: 'Icon', imageMediaId: 'Image', imageAlt: 'Alternative text' };

export interface CategoryEditorProps {
  id: string | null;
  input: CategoryInput;
  slugLocked: boolean;
  image: ImagePreview | null;
  serviceCount: number;
  others: Array<{ value: string; label: string }>;
  notice?: Notice | null;
}

export function CategoryEditor(props: CategoryEditorProps) {
  const router = useRouter();
  const [input, setInput] = useState<CategoryInput>(props.input);
  const [saved, setSaved] = useState(() => JSON.stringify(props.input));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice | null>(props.notice ?? null);
  const [pending, start] = useTransition();
  const dirty = useMemo(() => JSON.stringify(input) !== saved, [input, saved]);
  const set = <K extends keyof CategoryInput>(k: K, v: CategoryInput[K]) => setInput((x) => ({ ...x, [k]: v }));

  const save = () => start(async () => {
    const r = await saveCategoryAction(props.id, input);
    if (!r.ok) {
      setErrors(r.errors ?? {});
      setNotice({ tone: 'error', title: 'Not saved', text: r.message, errors: Object.entries(r.errors ?? {}).map(([key, message]) => ({ key, message })) });
      requestAnimationFrame(() => document.getElementById('editor-notice')?.focus());
      return;
    }
    setErrors({});
    setSaved(JSON.stringify(input));
    if (!props.id) { router.replace(`/admin/services/categories/${r.id}?created=1`); return; }
    setNotice({ tone: 'success', title: 'Category saved', text: 'The change is live wherever the website shows this category.' });
    router.refresh();
  });

  return (
    <div className={page.page}>
      <PageHeader title={props.id ? input.title || 'Untitled category' : 'New category'} back={{ href: '/admin/services/categories', label: 'All categories' }}
        description="Categories group services on the website. Changes apply immediately: categories have no draft." />
      {notice && <NoticeBox notice={notice} labels={LABELS} onClose={() => setNotice(null)} />}

      <form className={s.form} onSubmit={(ev) => { ev.preventDefault(); save(); }} noValidate aria-busy={pending}>
        <Section title="Category">
          <Grid>
            <TextField name="title" label="Category title" value={input.title} onChange={(v) => set('title', v)} errors={errors} maxLength={120} />
            <TextField name="shortTitle" label="Short title" value={input.shortTitle} onChange={(v) => set('shortTitle', v)} errors={errors} maxLength={60} hint="Used in menus and filters." />
            <SlugField value={input.slug} onChange={(v) => set('slug', v)} errors={errors} prefix="/services#" source={input.title} locked={props.slugLocked} full />
            <TextField name="description" label="Summary" value={input.description} onChange={(v) => set('description', v)} errors={errors} maxLength={400} counter multiline rows={3} full />
            <IconField name="icon" label="Icon" value={input.icon} onChange={(v) => v && set('icon', v as CategoryInput['icon'])} errors={errors} />
          </Grid>
        </Section>
        <Section title="Image">
          <MediaImageField mediaId={input.imageMediaId} onPick={(m) => setInput((x) => ({ ...x, imageMediaId: m.id, imageAlt: x.imageAlt || m.altText }))}
           label="Category image" name="imageMediaId" altName="imageAlt" preview={input.imageMediaId ? props.image : props.image?.placeholder ? props.image : null}
            alt={input.imageAlt} errors={errors} onAltChange={(v) => set('imageAlt', v)} onRemove={() => setInput((x) => ({ ...x, imageMediaId: null, imageAlt: '' }))} />
        </Section>
        <div className={s.bar}>
          <p className={e.dirty} data-dirty={dirty ? 'true' : 'false'} aria-live="polite">{dirty ? 'You have unsaved changes.' : props.id ? 'All changes saved.' : 'Not saved yet.'}</p>
          <button type="submit" className={cx(btn.button, btn.primary)} disabled={pending || (!dirty && Boolean(props.id))}>
            {pending ? <LoaderCircle aria-hidden="true" strokeWidth={2} className={e.spin} /> : <Save aria-hidden="true" strokeWidth={1.75} />}
            {props.id ? 'Save changes' : 'Create category'}
          </button>
        </div>
      </form>

      {props.id && <DeleteCategory id={props.id} serviceCount={props.serviceCount} others={props.others} />}
    </div>
  );
}

function DeleteCategory({ id, serviceCount, others }: { id: string; serviceCount: number; others: Array<{ value: string; label: string }> }) {
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteCategoryAction.bind(null, id), { message: null });
  const needsTarget = serviceCount > 0;
  return (
    <section className={s.danger} aria-labelledby="delete-title">
      <h2 id="delete-title" className={s.dangerTitle}><TriangleAlert aria-hidden="true" strokeWidth={1.75} />Delete this category</h2>
      <form action={action} className={s.dangerForm}>
        {needsTarget ? (
          <>
            <p>{serviceCount === 1 ? '1 service uses' : `${serviceCount} services use`} this category (archived services included). Choose where to move them. Published services move at once; other unpublished edits stay unpublished.</p>
            {others.length === 0 ? (
              <p className={f.hint}>Create another category first, so the services have somewhere to go.</p>
            ) : (
              <div className={f.field}>
                <label htmlFor="reassignTo" className={f.label}>Move services to</label>
                <select id="reassignTo" name="reassignTo" className={f.control} required defaultValue="">
                  <option value="" disabled>Choose a category</option>
                  {others.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            )}
          </>
        ) : (
          <p>No services use this category. Deleting it cannot be undone.</p>
        )}
        <label className={f.check}>
          <input type="checkbox" name="confirm" required />
          <span>I understand that the category is deleted permanently.</span>
        </label>
        {state.message && <p className={f.error} role="alert">{state.message}</p>}
        <div>
          <button type="submit" className={cx(btn.button, e.danger)} disabled={pending || (needsTarget && others.length === 0)}>Delete category</button>
        </div>
      </form>
    </section>
  );
}
