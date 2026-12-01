import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/lib/env.ts';

describe('SDMC environment', () => {
  it('defaults to staging without fixtures (safe default)', () => {
    expect(parseEnv({})).toEqual({ env: 'staging', isProduction: false, fixtures: false });
    expect(parseEnv({ SDMC_ENV: '', SDMC_FIXTURES: ' ' })).toEqual({ env: 'staging', isProduction: false, fixtures: false });
  });

  it('accepts production', () => {
    expect(parseEnv({ SDMC_ENV: 'production' })).toEqual({ env: 'production', isProduction: true, fixtures: false });
  });

  it('allows fixtures in staging only', () => {
    expect(parseEnv({ SDMC_FIXTURES: '1' }).fixtures).toBe(true);
    expect(() => parseEnv({ SDMC_ENV: 'production', SDMC_FIXTURES: '1' })).toThrow(/not allowed when SDMC_ENV=production/);
  });

  it('rejects unknown values with a readable message', () => {
    expect(() => parseEnv({ SDMC_ENV: 'prod' })).toThrow(/Invalid SDMC environment configuration[\s\S]*SDMC_ENV/);
    expect(() => parseEnv({ SDMC_FIXTURES: 'yes' })).toThrow(/SDMC_FIXTURES/);
  });
});
