'use client';

import { KeyRound, LoaderCircle, LogOut, Save } from 'lucide-react';
import { useActionState, useRef } from 'react';
import { useEffect } from 'react';
import f from '@/components/admin/forms/form.module.css';
import btn from '@/components/admin/ui/button.module.css';
import { cx } from '@/components/admin/ui/cx';
import { changePasswordAction, revokeOtherSessionsAction, updateProfileAction } from './actions';
import type { FormState } from './actions';
import s from './account.module.css';

function Message({ state, id }: { state: FormState; id: string }) {
  if (!state.message) return null;
  return <p id={id} className={state.ok ? s.success : f.error} role={state.ok ? 'status' : 'alert'}>{state.message}</p>;
}

function Field({ name, label, type = 'text', state, hint, autoComplete, defaultValue, maxLength }: {
  name: string; label: string; type?: string; state: FormState; hint?: string; autoComplete: string; defaultValue?: string; maxLength: number;
}) {
  const id = `account-${name}`;
  const error = state.errors?.[name];
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={f.field}>
      <label htmlFor={id} className={f.label}>{label}</label>
      <input id={id} name={name} type={type} className={f.control} autoComplete={autoComplete} defaultValue={defaultValue} maxLength={maxLength} required
        aria-invalid={error ? true : undefined} aria-describedby={described} />
      {hint && <p id={`${id}-hint`} className={f.hint}>{hint}</p>}
      {error && <p id={`${id}-error`} className={f.error}>{error}</p>}
    </div>
  );
}

export function ProfileForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfileAction, {});
  return (
    <form action={action} className={s.form} aria-busy={pending}>
      <Field name="name" label="Display name" state={state} autoComplete="name" defaultValue={name} maxLength={80} hint="Shown in the header and in the Activity Log." />
      <div className={s.actions}>
        <button type="submit" className={cx(btn.button, btn.primary)} disabled={pending}>
          {pending ? <LoaderCircle aria-hidden="true" strokeWidth={2} /> : <Save aria-hidden="true" strokeWidth={1.75} />}Save name
        </button>
      </div>
      <Message state={state} id="profile-message" />
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePasswordAction, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) form.current?.reset(); }, [state]);
  return (
    <form ref={form} action={action} className={s.form} aria-busy={pending}>
      {/* Lets password managers attach the new password to the right account. */}
      <Field name="currentPassword" label="Current password" type="password" state={state} autoComplete="current-password" maxLength={128} />
      <Field name="newPassword" label="New password" type="password" state={state} autoComplete="new-password" maxLength={128} hint="At least 12 characters. A short sentence is easier to remember than symbols." />
      <Field name="confirmPassword" label="Repeat the new password" type="password" state={state} autoComplete="new-password" maxLength={128} />
      <div className={s.actions}>
        <button type="submit" className={cx(btn.button, btn.primary)} disabled={pending}>
          {pending ? <LoaderCircle aria-hidden="true" strokeWidth={2} /> : <KeyRound aria-hidden="true" strokeWidth={1.75} />}Change password
        </button>
      </div>
      <Message state={state} id="password-message" />
    </form>
  );
}

export function RevokeSessionsForm({ others }: { others: number }) {
  const [state, action, pending] = useActionState<FormState>(revokeOtherSessionsAction, {});
  return (
    <form action={action} className={s.inlineForm}>
      <button type="submit" className={cx(btn.button, btn.secondary)} disabled={pending || others === 0}>
        <LogOut aria-hidden="true" strokeWidth={1.75} />Sign out other sessions
      </button>
      <Message state={state} id="sessions-message" />
    </form>
  );
}
