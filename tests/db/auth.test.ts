import { beforeEach, describe, expect, it } from 'vitest';
import { createAuth } from '../../src/server/auth/auth.ts';
import { OwnerError, createOwner, resetOwnerPassword } from '../../src/server/auth/owner.ts';
import { MAX_FAILURES_PER_ACCOUNT, MAX_FAILURES_PER_CLIENT, WINDOW_MS, recordSignInAttempt, signInBlockedMinutes } from '../../src/server/auth/rate-limit.ts';
import { resetDb, testDb } from './helpers.ts';

// Throwaway values generated for these tests only.
const EMAIL = 'owner@example.test';
const PASSWORD = 'quiet-harbour-lantern-73';
process.env.BETTER_AUTH_SECRET ??= 'test-only-secret-'.padEnd(48, 'x');
const auth = () => createAuth(testDb);

beforeEach(resetDb);

describe('owner provisioning', () => {
  it('creates exactly one Owner whose password Better Auth accepts', async () => {
    await createOwner(testDb, { name: 'Test Owner', email: ' Owner@Example.TEST ', password: PASSWORD });
    const user = await testDb.adminUser.findUniqueOrThrow({ where: { email: EMAIL } });
    expect(user.active).toBe(true);
    const account = await testDb.adminAccount.findFirstOrThrow({ where: { userId: user.id } });
    expect(account.password).not.toContain(PASSWORD);

    const signedIn = await auth().api.signInEmail({ body: { email: EMAIL, password: PASSWORD } });
    expect(signedIn.user.email).toBe(EMAIL);
    expect(await testDb.adminSession.count({ where: { userId: user.id } })).toBe(1);
    await expect(auth().api.signInEmail({ body: { email: EMAIL, password: 'wrong-password-123' } })).rejects.toThrow();

    const log = await testDb.activityLog.findFirstOrThrow({ where: { entityId: user.id } });
    expect(log.action).toBe('CREATE');
    expect(JSON.stringify(log)).not.toContain(PASSWORD);
  });

  it('refuses a second Owner and weak passwords', async () => {
    await expect(createOwner(testDb, { name: 'A', email: EMAIL, password: 'short' })).rejects.toBeInstanceOf(OwnerError);
    await createOwner(testDb, { name: 'A', email: EMAIL, password: PASSWORD });
    await expect(createOwner(testDb, { name: 'B', email: 'other@example.test', password: PASSWORD })).rejects.toThrow(/already exists/);
    expect(await testDb.adminUser.count()).toBe(1);
  });

  it('has no public sign-up', async () => {
    await expect(auth().api.signUpEmail({ body: { name: 'X', email: 'x@example.test', password: PASSWORD } })).rejects.toThrow();
    expect(await testDb.adminUser.count()).toBe(0);
  });

  it('resets the password, revokes every session and clears the lock', async () => {
    await createOwner(testDb, { name: 'A', email: EMAIL, password: PASSWORD });
    await auth().api.signInEmail({ body: { email: EMAIL, password: PASSWORD } });
    for (let i = 0; i < MAX_FAILURES_PER_ACCOUNT; i++) await recordSignInAttempt(testDb, EMAIL, null, false);
    expect(await signInBlockedMinutes(testDb, EMAIL, null)).toBeGreaterThan(0);

    const next = 'copper-meadow-signal-58';
    await resetOwnerPassword(testDb, { email: EMAIL, password: next });
    expect(await testDb.adminSession.count()).toBe(0);
    expect(await signInBlockedMinutes(testDb, EMAIL, null)).toBe(0);
    await expect(auth().api.signInEmail({ body: { email: EMAIL, password: PASSWORD } })).rejects.toThrow();
    await expect(auth().api.signInEmail({ body: { email: EMAIL, password: next } })).resolves.toBeTruthy();
    await expect(resetOwnerPassword(testDb, { email: 'nobody@example.test', password: next })).rejects.toThrow(/No Owner/);
  });
});

describe('sign-in rate limiting', () => {
  it('locks an account after repeated failures, from any address', async () => {
    for (let i = 0; i < MAX_FAILURES_PER_ACCOUNT - 1; i++) await recordSignInAttempt(testDb, EMAIL, `198.51.100.${i}`, false);
    expect(await signInBlockedMinutes(testDb, EMAIL, '203.0.113.1')).toBe(0);
    await recordSignInAttempt(testDb, EMAIL, '198.51.100.99', false);
    const minutes = await signInBlockedMinutes(testDb, EMAIL, '203.0.113.1');
    expect(minutes).toBeGreaterThan(0);
    expect(minutes).toBeLessThanOrEqual(WINDOW_MS / 60_000);
    // The lock ends with the window.
    expect(await signInBlockedMinutes(testDb, EMAIL, null, Date.now() + WINDOW_MS + 1000)).toBe(0);
  });

  it('limits one client address spraying many accounts', async () => {
    for (let i = 0; i < MAX_FAILURES_PER_CLIENT; i++) await recordSignInAttempt(testDb, `user${i}@example.test`, '203.0.113.7', false);
    expect(await signInBlockedMinutes(testDb, 'fresh@example.test', '203.0.113.7')).toBeGreaterThan(0);
    expect(await signInBlockedMinutes(testDb, 'fresh@example.test', '203.0.113.8')).toBe(0);
  });

  it('a success clears the account failures, and nothing is stored in clear', async () => {
    for (let i = 0; i < 3; i++) await recordSignInAttempt(testDb, EMAIL, '203.0.113.7', false);
    await recordSignInAttempt(testDb, EMAIL, '203.0.113.7', true);
    for (let i = 0; i < MAX_FAILURES_PER_ACCOUNT - 1; i++) await recordSignInAttempt(testDb, EMAIL, '203.0.113.7', false);
    expect(await signInBlockedMinutes(testDb, EMAIL, '203.0.113.7')).toBe(0);
    const rows = JSON.stringify(await testDb.loginAttempt.findMany());
    expect(rows).not.toContain(EMAIL);
    expect(rows).not.toContain('203.0.113.7');
  });
});
