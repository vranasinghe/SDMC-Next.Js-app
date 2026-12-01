import { describe, expect, it } from 'vitest';
import { initialsOf } from '../../src/components/admin/shell/AdminShell.tsx';
import { formatBytes } from '../../src/lib/admin/format.ts';
import { formatDateTime, formatLongDate, formatRelative, greeting } from '../../src/lib/admin/time.ts';

describe('admin times are Sri Lanka time (UTC+05:30), whatever the server zone', () => {
  const instant = new Date('2026-12-02T18:45:00Z'); // 00:15 on 3 December in Colombo
  it('formats date and time in Asia/Colombo', () => {
    expect(formatDateTime(instant)).toBe('3 Dec 2026, 00:15');
    expect(formatLongDate(instant)).toBe('Thursday, 3 December 2026');
  });
  it('greets by the Colombo hour', () => {
    expect(greeting(new Date('2026-12-02T03:00:00Z'))).toBe('Good morning'); // 08:30
    expect(greeting(new Date('2026-12-02T08:00:00Z'))).toBe('Good afternoon'); // 13:30
    expect(greeting(new Date('2026-12-02T13:00:00Z'))).toBe('Good evening'); // 18:30
  });
  it('describes recent times relatively, older ones by date', () => {
    const now = new Date('2026-12-02T12:00:00Z');
    expect(formatRelative(new Date('2026-12-02T11:59:40Z'), now)).toBe('Just now');
    expect(formatRelative(new Date('2026-12-02T11:59:00Z'), now)).toBe('1 minute ago');
    expect(formatRelative(new Date('2026-12-02T09:00:00Z'), now)).toBe('3 hours ago');
    expect(formatRelative(new Date('2026-11-30T09:00:00Z'), now)).toBe('30 Nov 2026, 14:30');
  });
});

describe('initialsOf', () => {
  it.each([['Nimal Perera', 'NP'], ['  Ama  K.  Silva ', 'AS'], ['Owner', 'OW'], ['', '?']])('%j → %s', (name, initials) => {
    expect(initialsOf(name)).toBe(initials);
  });
});

describe('formatBytes', () => {
  it.each([[512, '512 B'], [1536, '1.5 KB'], [2_400_000, '2.3 MB'], [50 * 1024 * 1024, '50 MB']])('%d → %s', (bytes, text) => {
    expect(formatBytes(bytes)).toBe(text);
  });
});
