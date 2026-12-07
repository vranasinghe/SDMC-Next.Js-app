import { describe, expect, it } from 'vitest';
import { CONNECT_TIMEOUT_MS, DEFAULT_POOL_MAX, poolOptions } from '../../src/server/db/pool.ts';

describe('database pool options', () => {
  it('defaults to 10 connections, with a connection timeout so requests never hang', () => {
    expect(poolOptions({})).toEqual({ max: DEFAULT_POOL_MAX, connectionTimeoutMillis: CONNECT_TIMEOUT_MS, idleTimeoutMillis: 10_000 });
    expect(poolOptions({ DATABASE_POOL_MAX: '' }).max).toBe(DEFAULT_POOL_MAX);
    expect(poolOptions({}).connectionTimeoutMillis).toBeGreaterThan(0);
  });

  it('accepts a whole number from 1 to 100', () => {
    expect(poolOptions({ DATABASE_POOL_MAX: '3' }).max).toBe(3);
    expect(poolOptions({ DATABASE_POOL_MAX: ' 100 ' }).max).toBe(100);
  });

  // Regression: Number(process.env.DATABASE_POOL_MAX) turned "abc" into NaN and "0" into a pool
  // that can never connect, failing only at the first request.
  it.each(['0', '-1', '2.5', 'abc', '101', '5 connections'])('refuses %j at startup', (value) => {
    expect(() => poolOptions({ DATABASE_POOL_MAX: value })).toThrow(/DATABASE_POOL_MAX/);
  });
});
