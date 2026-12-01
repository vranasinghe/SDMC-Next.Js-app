import { beforeEach, describe, expect, it } from 'vitest';
import { describeDevice, listSessions, revokeOtherSessions, updateProfileName } from '../../src/server/account/account.ts';
import { createAuth } from '../../src/server/auth/auth.ts';
import { createOwner } from '../../src/server/auth/owner.ts';
import { resetDb, testDb } from './helpers.ts';

// Throwaway values generated for these tests only.
const EMAIL = 'owner@example.test';
const PASSWORD = 'quiet-harbour-lantern-73';
process.env.BETTER_AUTH_SECRET ??= 'test-only-secret-'.padEnd(48, 'x');
const auth = () => createAuth(testDb);

async function signIn(password = PASSWORD) {
  const { headers, response } = await auth().api.signInEmail({ body: { email: EMAIL, password }, returnHeaders: true });
  const cookie = (headers.get('set-cookie') ?? '').split(';')[0]!;
  const session = await testDb.adminSession.findFirstOrThrow({ where: { userId: response.user.id }, orderBy: { createdAt: 'desc' } });
  return { cookie, user: response.user, sessionId: session.id };
}

beforeEach(async () => {
  await resetDb();
  await createOwner(testDb, { name: 'Test Owner', email: EMAIL, password: PASSWORD });
});

describe('My Account', () => {
  it('changes the display name, validates it and logs the change once', async () => {
    const u = await testDb.adminUser.findUniqueOrThrow({ where: { email: EMAIL } });
    expect(await updateProfileName(testDb, { id: u.id, name: u.name }, '  Nimal   Perera ')).toEqual({ ok: true, name: 'Nimal Perera' });
    expect((await testDb.adminUser.findUniqueOrThrow({ where: { id: u.id } })).name).toBe('Nimal Perera');
    expect(await updateProfileName(testDb, { id: u.id, name: 'Nimal Perera' }, 'Nimal Perera')).toMatchObject({ ok: true });
    expect(await testDb.activityLog.count({ where: { action: 'PROFILE_UPDATE' } })).toBe(1);
    expect(await updateProfileName(testDb, { id: u.id, name: 'x' }, '')).toMatchObject({ ok: false });
    expect(await updateProfileName(testDb, { id: u.id, name: 'x' }, '<script>')).toMatchObject({ ok: false });
    expect(await updateProfileName(testDb, { id: u.id, name: 'x' }, 'a'.repeat(81))).toMatchObject({ ok: false });
  });

  it('lists only live sessions, current first, and signs out the others', async () => {
    const a = await signIn();
    const b = await signIn();
    const sessions = await listSessions(testDb, a.user.id, a.sessionId);
    expect(sessions).toHaveLength(2);
    expect(sessions[0]).toMatchObject({ id: a.sessionId, current: true });
    expect(JSON.stringify(sessions)).not.toMatch(/token/i);

    expect(await revokeOtherSessions(testDb, { id: a.user.id, name: a.user.name }, a.sessionId)).toBe(1);
    expect(await testDb.adminSession.findUnique({ where: { id: b.sessionId } })).toBeNull();
    expect(await testDb.adminSession.findUnique({ where: { id: a.sessionId } })).not.toBeNull();
    expect(await testDb.activityLog.count({ where: { action: 'LOGOUT', summary: 'Signed out 1 other session' } })).toBe(1);
  });

  it('a password change needs the current password and ends the other sessions', async () => {
    const a = await signIn();
    const other = await signIn();
    const headers = new Headers({ cookie: a.cookie });
    await expect(auth().api.changePassword({ body: { currentPassword: 'wrong-password-123', newPassword: 'copper-meadow-signal-58', revokeOtherSessions: true }, headers })).rejects.toThrow();
    await auth().api.changePassword({ body: { currentPassword: PASSWORD, newPassword: 'copper-meadow-signal-58', revokeOtherSessions: true }, headers });
    expect(await testDb.adminSession.findUnique({ where: { id: other.sessionId } })).toBeNull();
    await expect(auth().api.signInEmail({ body: { email: EMAIL, password: PASSWORD } })).rejects.toThrow();
    await expect(auth().api.signInEmail({ body: { email: EMAIL, password: 'copper-meadow-signal-58' } })).resolves.toBeTruthy();
  });

  it('describes devices without storing anything new', () => {
    expect(describeDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0')).toBe('Edge on Windows');
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')).toBe('Safari on iOS');
    expect(describeDevice(null)).toBe('Unknown device');
  });
});
