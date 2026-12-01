import { describe, expect, it } from 'vitest';
import { checkField, EMAIL_RE, FIELDS, labelText, PHONE_RE, todayIso } from '../../src/modules/consultation/validation.ts';
import { rawConfig, validate } from '../helpers/config.ts';

const f = (id: string) => FIELDS.find((x) => x.id === id)!;

describe('consultation form validation (verbatim port of sdmc.js check())', () => {
  it('fields in DOM order, same ids and names as the static form', () => {
    expect(FIELDS.map((x) => x.id)).toEqual(['cf-name', 'cf-email', 'cf-phone', 'cf-company', 'cf-service', 'cf-date', 'cf-time', 'cf-mode', 'cf-message', 'cf-privacy']);
    expect(labelText('Full name *')).toBe('Full name');
    expect(labelText('Preferred date (optional)')).toBe('Preferred date');
  });

  it.each([
    ['cf-name', '', 'Please enter your full name.'],
    ['cf-name', ' A ', 'Please enter your full name.'],
    ['cf-name', 'Ann', ''],
    ['cf-email', '', 'Please enter your email address.'],
    ['cf-email', 'name@company', 'Enter a valid email address, for example name@company.lk.'],
    ['cf-email', 'name@company.lk', ''],
    ['cf-phone', '', 'Please enter your telephone number.'],
    ['cf-phone', '12345', 'Enter a valid telephone number, for example 077 123 4567.'],
    ['cf-phone', '((((((((()', 'Enter a valid telephone number, for example 077 123 4567.'],
    ['cf-phone', '077 123 4567', ''],
    ['cf-phone', '+94 11 234 5678', ''],
    ['cf-service', '', 'Please select service required.'],
    ['cf-service', 'tax-advisory', ''],
    ['cf-company', '', ''],
    ['cf-message', '', ''],
    ['cf-time', '', ''],
  ])('%s = %j → %j', (id, value, msg) => {
    expect(checkField(f(id), value, false)).toBe(msg);
  });

  it('privacy checkbox must be ticked', () => {
    expect(checkField(f('cf-privacy'), 'on', false)).toBe('Please confirm you agree before sending your request.');
    expect(checkField(f('cf-privacy'), 'on', true)).toBe('');
  });

  it('preferred date: optional, but not before today (min)', () => {
    const today = todayIso(new Date(2026, 11, 2));
    expect(today).toBe('2026-12-02');
    expect(checkField(f('cf-date'), '', false, today)).toBe('');
    expect(checkField(f('cf-date'), '2026-12-01', false, today)).toBe('Please choose today or a future date.');
    expect(checkField(f('cf-date'), '2026-12-02', false, today)).toBe('');
  });

  it('regular expressions are the originals', () => {
    expect(EMAIL_RE.source).toBe('^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$');
    expect(PHONE_RE.source).toBe('^\\+?[0-9 ()-]{9,20}$');
  });
});

describe('privacy rule: no submission path', () => {
  it('a configured endpoint (even an approved /api/ path) is rejected by content validation', () => {
    const raw = rawConfig();
    raw.forms.consultation.endpoint = '/api/consultation';
    expect(validate(raw).errors.join('\n')).toContain('the Next.js app has no submission path');
  });
});
