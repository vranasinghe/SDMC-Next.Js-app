'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { useHydrated } from '@/hooks/useHydrated';
import { checkField, FIELDS, NOT_SENT_STATUS, todayIso } from './validation';
import type { FieldSpec } from './validation';

export interface ServiceGroup {
  id: string;
  title: string;
  services: ReadonlyArray<{ slug: string; title: string }>;
}

interface Props {
  form: { notAppointmentNote: string; privacyLabel: string; previewNotice: string; modes: readonly string[] };
  contact: { telephone: { href: string; display: string }; mobile: { href: string; display: string }; email: { href: string; display: string } };
  groups: readonly ServiceGroup[];
}

/**
 * partials/consultation-form.html + sdmc.js consultationForms(), as a client island.
 *
 * PRIVACY (COMPONENT_MAPPING §5, brief §16): this form never transmits anything. There is no
 * `action`, no Server Action, no fetch/XHR, no storage and no analytics. The submit button is
 * disabled in the HTML (no-JS users cannot post) and enabled after hydration. A valid submission
 * only shows "Your request has not been sent…" and highlights and focuses the preview notice.
 * sdmc.js sendToEndpoint() is deliberately NOT ported; content validation rejects any configured
 * endpoint (src/config/rules.ts) until a backend milestone is approved.
 *
 * Validation messages and rules: ./validation.ts (verbatim from sdmc.js). Before the first submit
 * no field carries aria-invalid (as in the static HTML); after it every field does. While typing
 * after a failed submit, errors are only cleared; new errors appear on the next submit.
 */
export function ConsultationForm({ form, contact, groups }: Props) {
  const hydrated = useHydrated();
  const formRef = useRef<HTMLFormElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const attempted = useRef(false);
  const [validity, setValidity] = useState<Readonly<Record<string, string>>>({});
  const [problems, setProblems] = useState<ReadonlyArray<{ id: string; msg: string }>>([]);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [highlighted, setHighlighted] = useState(false);
  const [focusTarget, setFocusTarget] = useState<{ el: 'summary' | 'preview'; n: number } | null>(null);

  // sdmc.js: date.min = today (local), set once JavaScript runs.
  useEffect(() => { if (dateRef.current) dateRef.current.min = todayIso(); }, []);

  // Focus after the DOM shows the summary / highlighted preview (sdmc.js focused synchronously).
  useEffect(() => {
    if (focusTarget?.el === 'summary') summaryRef.current?.focus();
    if (focusTarget?.el === 'preview') previewRef.current?.focus();
  }, [focusTarget]);

  const element = (id: string) => formRef.current?.querySelector<HTMLInputElement>(`#${id}`) ?? null;
  const check = (f: FieldSpec) => {
    const el = element(f.id);
    return checkField(f, el?.value ?? '', el?.checked ?? false, f.type === 'date' ? (el?.min ?? '') : '');
  };

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    attempted.current = true;
    const found: Array<{ id: string; msg: string }> = [];
    const next: Record<string, string> = {};
    for (const f of FIELDS) {
      const msg = check(f);
      next[f.id] = msg;
      if (msg) found.push({ id: f.id, msg });
    }
    setValidity(next);
    setStatus('');
    if (found.length) {
      setProblems(found);
      setSummaryOpen(true);
      setFocusTarget((t) => ({ el: 'summary', n: (t?.n ?? 0) + 1 }));
      return;
    }
    setSummaryOpen(false);
    // No approved backend (forms.json endpoint is null): do not send, do not pretend.
    setStatus(NOT_SENT_STATUS);
    setHighlighted(true);
    setFocusTarget((t) => ({ el: 'preview', n: (t?.n ?? 0) + 1 }));
  }

  function onEdit(f: FieldSpec) {
    if (!attempted.current) return;
    const msg = check(f);
    if (!msg || validity[f.id]) setValidity((v) => ({ ...v, [f.id]: msg }));
  }

  // Per-field attributes shared by every control.
  const a11y = (id: string) => ({ 'aria-invalid': id in validity ? (validity[id] ? 'true' : 'false') : undefined } as const);
  const field = (id: string) => `sdmc-field${validity[id] ? ' sdmc-field--invalid' : ''}`;
  const spec = (id: string) => FIELDS.find((f) => f.id === id)!;
  const errorText = (id: string): ReactNode => (validity[id] ? <><i className="bi bi-exclamation-circle" aria-hidden="true"></i>{` ${validity[id]}`}</> : null);
  // One handler for every control: the field is identified by the event target's id.
  const handleEdit = (e: { currentTarget: { id: string } }) => onEdit(spec(e.currentTarget.id));

  return (
    <form ref={formRef} className="sdmc-form sdmc-consultation-form" id="consultation-form" noValidate data-sdmc-form="consultation" data-endpoint="" aria-describedby="cf-intro-note" onSubmit={onSubmit}>
      <p className="sdmc-form__note" id="cf-intro-note">{'Fields marked '}<span aria-hidden="true">*</span><span className="sdmc-visually-hidden">with an asterisk</span>{` are required. ${form.notAppointmentNote}`}</p>

      <div ref={summaryRef} className="sdmc-form__summary" id="cf-error-summary" role="alert" tabIndex={-1} hidden={!summaryOpen}>
        <p><strong>Please correct the highlighted fields:</strong></p>
        <ul>
          {problems.map((p) => (
            <li key={p.id}><a href={`#${p.id}`} onClick={(e) => { e.preventDefault(); element(p.id)?.focus(); }}>{p.msg}</a></li>
          ))}
        </ul>
      </div>

      <div className="sdmc-form__row sdmc-form__row--2">
        <div className={field('cf-name')}>
          <label htmlFor="cf-name">{'Full name '}<span className="sdmc-required" aria-hidden="true">*</span></label>
          <input className="sdmc-input" id="cf-name" name="fullName" type="text" autoComplete="name" required maxLength={120} aria-describedby="cf-name-error" {...a11y('cf-name')} onInput={handleEdit} />
          <p className="sdmc-field__error" id="cf-name-error">{errorText('cf-name')}</p>
        </div>
        <div className={field('cf-email')}>
          <label htmlFor="cf-email">{'Email address '}<span className="sdmc-required" aria-hidden="true">*</span></label>
          <input className="sdmc-input" id="cf-email" name="email" type="email" autoComplete="email" required maxLength={160} aria-describedby="cf-email-error" {...a11y('cf-email')} onInput={handleEdit} />
          <p className="sdmc-field__error" id="cf-email-error">{errorText('cf-email')}</p>
        </div>
      </div>
      <div className="sdmc-form__row sdmc-form__row--2">
        <div className={field('cf-phone')}>
          <label htmlFor="cf-phone">{'Telephone number '}<span className="sdmc-required" aria-hidden="true">*</span></label>
          <input className="sdmc-input" id="cf-phone" name="phone" type="tel" autoComplete="tel" required maxLength={20} inputMode="tel" aria-describedby="cf-phone-hint cf-phone-error" {...a11y('cf-phone')} onInput={handleEdit} />
          <p className="sdmc-field__hint" id="cf-phone-hint">For example 077 123 4567 or +94 11 234 5678</p>
          <p className="sdmc-field__error" id="cf-phone-error">{errorText('cf-phone')}</p>
        </div>
        <div className={field('cf-company')}>
          <label htmlFor="cf-company">{'Company name '}<span className="sdmc-optional">(optional)</span></label>
          <input className="sdmc-input" id="cf-company" name="company" type="text" autoComplete="organization" maxLength={120} {...a11y('cf-company')} onInput={handleEdit} />
        </div>
      </div>
      <div className={field('cf-service')}>
        <label htmlFor="cf-service">{'Service required '}<span className="sdmc-required" aria-hidden="true">*</span></label>
        <select className="sdmc-select" id="cf-service" name="service" required aria-describedby="cf-service-error" {...a11y('cf-service')} onChange={handleEdit}>
          <option value="">Select a service</option>
          {groups.map((g) => (
            <optgroup label={g.title} key={g.id}>
              {g.services.map((s) => <option value={s.slug} key={s.slug}>{s.title}</option>)}
            </optgroup>
          ))}
          <option value="not-sure">Not sure yet — general enquiry</option>
        </select>
        <p className="sdmc-field__error" id="cf-service-error">{errorText('cf-service')}</p>
      </div>
      <div className="sdmc-form__row sdmc-form__row--3">
        <div className={field('cf-date')}>
          <label htmlFor="cf-date">{'Preferred date '}<span className="sdmc-optional">(optional)</span></label>
          <input ref={dateRef} className="sdmc-input" id="cf-date" name="preferredDate" type="date" aria-describedby="cf-date-error" {...a11y('cf-date')} onChange={handleEdit} />
          <p className="sdmc-field__error" id="cf-date-error">{errorText('cf-date')}</p>
        </div>
        <div className={field('cf-time')}>
          <label htmlFor="cf-time">{'Preferred time '}<span className="sdmc-optional">(optional)</span></label>
          <select className="sdmc-select" id="cf-time" name="preferredTime" {...a11y('cf-time')} onChange={handleEdit}>
            <option value="">No preference</option>
            <option value="morning">Morning</option>
            <option value="afternoon">Afternoon</option>
          </select>
        </div>
        <div className={field('cf-mode')}>
          <label htmlFor="cf-mode">{'Consultation mode '}<span className="sdmc-optional">(optional)</span></label>
          <select className="sdmc-select" id="cf-mode" name="mode" aria-describedby="cf-mode-hint" {...a11y('cf-mode')} onChange={handleEdit}>
            <option value="">No preference</option>
            {form.modes.map((m) => <option key={m}>{m}</option>)}
          </select>
          <p className="sdmc-field__hint" id="cf-mode-hint">Subject to availability</p>
        </div>
      </div>
      <div className={field('cf-message')}>
        <label htmlFor="cf-message">{'Additional message '}<span className="sdmc-optional">(optional)</span></label>
        <textarea className="sdmc-textarea" id="cf-message" name="message" maxLength={2000} aria-describedby="cf-message-hint" {...a11y('cf-message')} onInput={handleEdit}></textarea>
        <p className="sdmc-field__hint" id="cf-message-hint">Briefly describe what you need help with. Please do not include tax file numbers, NIC numbers, bank details, passwords or financial documents.</p>
      </div>
      <div className={field('cf-privacy')}>
        <div className="sdmc-check">
          <input type="checkbox" id="cf-privacy" name="privacyAcknowledged" required aria-describedby="cf-privacy-error" {...a11y('cf-privacy')} onChange={handleEdit} />
          <label htmlFor="cf-privacy">{`${form.privacyLabel} `}<span className="sdmc-required" aria-hidden="true">*</span></label>
        </div>
        <p className="sdmc-field__error" id="cf-privacy-error">{errorText('cf-privacy')}</p>
      </div>

      <div ref={previewRef} className={`sdmc-notice sdmc-notice--warning sdmc-form__preview${highlighted ? ' is-highlighted' : ''}`} id="cf-preview-notice" tabIndex={-1}>
        <i className="bi bi-info-circle" aria-hidden="true"></i>
        <p>
          <strong>Preview:</strong>{` ${form.previewNotice} Call `}<a href={contact.telephone.href}>{contact.telephone.display}</a>{' or '}
          <a href={contact.mobile.href}>{contact.mobile.display}</a>{', or e-mail '}<a href={contact.email.href}>{contact.email.display}</a>.
        </p>
      </div>
      <div className="sdmc-form__status" id="cf-status" role="status" aria-live="polite">{status}</div>

      <div>
        <button type="submit" className="sdmc-btn" disabled={!hydrated} data-sdmc-submit=""><i className="bi bi-send" aria-hidden="true"></i> Request a Consultation</button>
      </div>
    </form>
  );
}
