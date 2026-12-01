'use client';

import { CircleExclamationPoint, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { useActionState, useState } from 'react';
import { signInAction } from './actions';
import type { SignInState } from './actions';
import s from './login.module.css';

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(signInAction, {});
  const [reveal, setReveal] = useState(false);
  const hasError = Boolean(state.error);

  return (
    <form action={action} className={s.form}>
      {next && <input type="hidden" name="next" value={next} />}

      {hasError && (
        <div className={s.error} role="alert" id="signin-error">
          <CircleExclamationPoint aria-hidden="true" strokeWidth={1.75} />
          <span>{state.error}</span>
        </div>
      )}

      <div className={s.field}>
        <label htmlFor="email" className={s.label}>E-mail address</label>
        <input
          id="email"
          name="email"
          type="email"
          className={s.input}
          autoComplete="username"
          inputMode="email"
          spellCheck={false}
          required
          maxLength={254}
          defaultValue={state.email ?? ''}
          aria-invalid={hasError || undefined}
          aria-describedby={hasError ? 'signin-error' : undefined}
          autoFocus
        />
      </div>

      <div className={s.field}>
        <label htmlFor="password" className={s.label}>Password</label>
        <div className={s.passwordWrap}>
          <input
            id="password"
            name="password"
            type={reveal ? 'text' : 'password'}
            className={s.input}
            autoComplete="current-password"
            required
            maxLength={256}
            aria-invalid={hasError || undefined}
            aria-describedby={hasError ? 'signin-error' : undefined}
          />
          <button
            type="button"
            className={s.reveal}
            onClick={() => setReveal((v) => !v)}
            aria-label={reveal ? 'Hide password' : 'Show password'}
            aria-controls="password"
          >
            {reveal ? <EyeOff aria-hidden="true" strokeWidth={1.75} /> : <Eye aria-hidden="true" strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      <button type="submit" className={s.submit} disabled={pending} aria-busy={pending || undefined}>
        {pending && <LoaderCircle className={s.spinner} aria-hidden="true" strokeWidth={2} />}
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
