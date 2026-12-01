import { afterEach, describe, expect, it } from 'vitest';
import { clientIp } from '../../src/server/auth/client-ip.ts';
import { PASSWORD_MAX, PASSWORD_MIN, passwordProblem } from '../../src/server/auth/password-policy.ts';
import { safeAdminPath } from '../../src/server/auth/paths.ts';
import { attemptKey } from '../../src/server/auth/rate-limit.ts';

describe('passwordProblem', () => {
  it('accepts a long passphrase', () => {
    expect(passwordProblem('river lantern 47 orchard', { email: 'owner@example.test' })).toBeNull();
  });
  it.each([
    ['x'.repeat(PASSWORD_MIN - 1), /at least/],
    ['ab'.repeat(PASSWORD_MAX), /at most/],
    [' leading space pass', /start or end/],
    ['trailing space pass ', /start or end/],
    ['abababababababab', /too few different/],
    ['Password-for-sdmc-2026', /commonly guessed/],
    ['sdmc-river-lantern', /commonly guessed/],
  ])('rejects %j', (password, message) => {
    expect(passwordProblem(password)).toMatch(message);
  });
  it('rejects a password containing the e-mail address or its local part', () => {
    expect(passwordProblem('my-owner@example.test-key', { email: 'Owner@Example.test' })).toMatch(/e-mail/);
    expect(passwordProblem('ilovesamanthaxyz', { email: 'samantha@example.test' })).toMatch(/e-mail/);
  });
});

describe('safeAdminPath', () => {
  it.each(['/admin', '/admin/services', '/admin/services/abc?tab=revisions', '/admin#x'])('keeps %s', (p) => {
    expect(safeAdminPath(p)).toBe(p);
  });
  it.each([
    undefined, 42, '', 'https://evil.example/admin', '//evil.example/admin', '/administrator', '/admin\\..\\x',
    '/services', '/admin/login', '/admin/login?next=/admin', 'javascript:alert(1)',
  ])('replaces %j with /admin', (p) => {
    expect(safeAdminPath(p)).toBe('/admin');
  });
});

describe('clientIp', () => {
  afterEach(() => { delete process.env.SDMC_CLIENT_IP_HEADER; });
  it('uses the last X-Forwarded-For entry (appended by the trusted proxy)', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': '6.6.6.6, 10.0.0.1, 203.0.113.9' }))).toBe('203.0.113.9');
  });
  it('returns null without forwarding headers', () => {
    expect(clientIp(new Headers())).toBeNull();
  });
  it('uses only the configured platform header when set', () => {
    process.env.SDMC_CLIENT_IP_HEADER = 'CF-Connecting-IP';
    expect(clientIp(new Headers({ 'cf-connecting-ip': '198.51.100.4', 'x-forwarded-for': '1.1.1.1' }))).toBe('198.51.100.4');
    expect(clientIp(new Headers({ 'x-forwarded-for': '1.1.1.1' }))).toBeNull();
  });
});

describe('attemptKey', () => {
  it('hashes and normalises, never storing the address', () => {
    const key = attemptKey('email', ' Owner@Example.test ');
    expect(key).toBe(attemptKey('email', 'owner@example.test'));
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toBe(attemptKey('ip', 'owner@example.test'));
  });
});
