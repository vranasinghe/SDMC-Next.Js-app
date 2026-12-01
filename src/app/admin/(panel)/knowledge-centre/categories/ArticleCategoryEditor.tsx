'use client';

import { LoaderCircle, Save, TriangleAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useActionState, useMemo, useState, useTransition } from 'react';
import { NoticeBox } from '@/components/admin/editor/EditorShell';
import type { Notice } from '@/components/admin/editor/useDraftEditor';
import e from '@/components/admin/editor/editor.module.css';
import { Grid, Section, SlugField, TextField } from '@/components/admin/forms/fields';
import f from '@/components/admin/forms/form.module.css';
import { PageHeader } from '@/components/admin/ui/PageHeader';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import page from '@/components/admin/ui/page.module.css';
import s from '../../services/categories/category.module.css';
import { deleteArticleCategoryAction, saveArticleCategoryAction } from '../actions';
import type { DeleteState } from '../actions';

// Article categories are live records (no draft): a rename shows on the website at once.

interface Input { title: string; slug: string }
const LABELS = { title: 'Category title', slug: 'Identifier' };

export interface ArticleCategoryEditorProps {
  id: string | null;
  input: Input;
  articleCount: number;
  notice?: Notice | null;
}

export function ArticleCategoryEditor(props: ArticleCategoryEditorProps) {
  const router = useRouter();
  const [input, setInput] = useState<Input>(props.input);
  const [saved, setSaved] = useState(() => JSON.stringify(props.input));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice | null>(props.notice ?? null);
  const [pending, start] = useTransition();
  const dirty = useMemo(() => JSON.stringify(input) !== saved, [input, saved]);

  const save = () => start(async () => {
    const r = await saveArticleCategoryAction(props.id, input);
    if (!r.ok) {
      setErrors(r.errors ?? {});
      setNotice({ tone: 'error', title: 'Not saved', text: r.message, errors: Object.entries(r.errors ?? {}).map(([key, message]) => ({ key, message })) });
      requestAnimationFrame(() => document.getElementById('editor-notice')?.focus());
      return;
    }
    setErrors({});
    setSaved(JSON.stringify(input));
    if (!props.id) { router.replace(`/admin/knowledge-centre/categories/${r.id}?created=1`); return; }
    setNotice({ tone: 'success', title: 'Category saved', text: 'The change is live wherever the website shows this category.' });
    router.refresh();
  });

  return (
    <div className={page.page}>
      <PageHeader title={props.id ? input.title || 'Untitled category' : 'New category'} back={{ href: '/admin/knowledge-centre/categories', label: 'All categories' }}
        description="Categories group the articles in the Knowledge Centre. Changes apply immediately: categories have no draft." />
      {notice && <NoticeBox notice={notice} labels={LABELS} onClose={() => setNotice(null)} />}

      <form className={s.form} onSubmit={(ev) => { ev.preventDefault(); save(); }} noValidate aria-busy={pending}>
        <Section title="Category">
          <Grid>
            <TextField name="title" label="Category title" value={input.title} onChange={(v) => setInput((x) => ({ ...x, title: v }))} errors={errors} maxLength={80} full />
            <SlugField value={input.slug} onChange={(v) => setInput((x) => ({ ...x, slug: v }))} errors={errors} prefix="#" label="Identifier" purpose="Used for filtering on the Knowledge Centre page." source={input.title} locked={false} full />
          </Grid>
        </Section>
        <div className={s.bar}>
          <p className={e.dirty} data-dirty={dirty ? 'true' : 'false'} aria-live="polite">{dirty ? 'You have unsaved changes.' : props.id ? 'All changes saved.' : 'Not saved yet.'}</p>
          <button type="submit" className={cx(btn.button, btn.primary)} disabled={pending || (!dirty && Boolean(props.id))}>
            {pending ? <LoaderCircle aria-hidden="true" strokeWidth={2} className={e.spin} /> : <Save aria-hidden="true" strokeWidth={1.75} />}
            {props.id ? 'Save changes' : 'Create category'}
          </button>
        </div>
      </form>

      {props.id && <DeleteCategory id={props.id} articleCount={props.articleCount} />}
    </div>
  );
}

function DeleteCategory({ id, articleCount }: { id: string; articleCount: number }) {
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteArticleCategoryAction.bind(null, id), { message: null });
  const used = articleCount > 0;
  return (
    <section className={s.danger} aria-labelledby="delete-title">
      <h2 id="delete-title" className={s.dangerTitle}><TriangleAlert aria-hidden="true" strokeWidth={1.75} />Delete this category</h2>
      <form action={action} className={s.dangerForm}>
        {used
          ? <p>{articleCount === 1 ? '1 article uses' : `${articleCount} articles use`} this category (archived articles included). Move them to another category in their editors before deleting it.</p>
          : <p>No articles use this category. Deleting it cannot be undone.</p>}
        {!used && (
          <label className={f.check}>
            <input type="checkbox" name="confirm" required />
            <span>I understand that the category is deleted permanently.</span>
          </label>
        )}
        {state.message && <p className={f.error} role="alert">{state.message}</p>}
        <div>
          <button type="submit" className={cx(btn.button, e.danger)} disabled={pending || used}>Delete category</button>
        </div>
      </form>
    </section>
  );
}
