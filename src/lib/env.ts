import { z } from 'zod';

// Two variables only, mirroring sdmc/build/build.mjs:
//   SDMC_ENV      staging (default, safe: noindex + robots Disallow) | production
//   SDMC_FIXTURES "1" loads test fixture articles; refused in production
// No secrets exist or are read here. NODE_ENV (Next.js dev/prod mode) is independent of SDMC_ENV.
const EnvSchema = z
  .object({
    SDMC_ENV: z.enum(['staging', 'production']).default('staging'),
    SDMC_FIXTURES: z.enum(['0', '1']).default('0'),
  })
  .refine((e) => !(e.SDMC_ENV === 'production' && e.SDMC_FIXTURES === '1'), {
    message: 'SDMC_FIXTURES=1 is not allowed when SDMC_ENV=production (test fixtures must never be published).',
    path: ['SDMC_FIXTURES'],
  });

export type SdmcEnvironment = 'staging' | 'production';

export interface Env {
  readonly env: SdmcEnvironment;
  readonly isProduction: boolean;
  readonly fixtures: boolean;
}

export function parseEnv(source: Record<string, string | undefined>): Env {
  const raw = { SDMC_ENV: emptyToUndefined(source.SDMC_ENV), SDMC_FIXTURES: emptyToUndefined(source.SDMC_FIXTURES) };
  const result = EnvSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues.map((i) => `  • ${i.path.join('.') || 'env'}: ${i.message}`).join('\n');
    throw new Error(`Invalid SDMC environment configuration:\n${details}`);
  }
  const { SDMC_ENV, SDMC_FIXTURES } = result.data;
  return { env: SDMC_ENV, isProduction: SDMC_ENV === 'production', fixtures: SDMC_FIXTURES === '1' };
}

function emptyToUndefined(v: string | undefined): string | undefined {
  return v === undefined || v.trim() === '' ? undefined : v.trim();
}

let cached: Env | undefined;

/** Validated environment for the current process (server/build side only). */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
