import { readConfigDir, validateConfigObjects } from '../../src/config/load.ts';
import { ContentValidationError } from '../../src/config/load.ts';
import { parseEnv } from '../../src/lib/env.ts';

/** Fresh deep copy of the real configuration files (never the cached instance). */
export function rawConfig(): Record<string, any> { // eslint-disable-line @typescript-eslint/no-explicit-any -- test mutation helper
  return structuredClone(readConfigDir());
}

/** Validation outcome without throwing: errors (empty when valid) and warnings. */
export function validate(raw: Record<string, unknown>): { errors: readonly string[]; warnings: readonly string[] } {
  try {
    return { errors: [], warnings: validateConfigObjects(raw).warnings };
  } catch (e) {
    if (e instanceof ContentValidationError) return { errors: e.errors, warnings: [] };
    throw e;
  }
}

export const staging = parseEnv({});
export const production = parseEnv({ SDMC_ENV: 'production' });
export const stagingWithFixtures = parseEnv({ SDMC_FIXTURES: '1' });
