// node-postgres pool settings, kept separate from client.ts so they can be unit-tested.
//
//   max                      DATABASE_POOL_MAX, a whole number from 1 to 100 (default 10). An invalid
//                            value stops the server with a clear message instead of silently becoming
//                            0 or NaN (Number('') is 0).
//   connectionTimeoutMillis  10 s. node-postgres waits forever by default, so when the database or its
//                            pooler refuses connections (Supabase: EMAXCONNSESSION) requests would hang
//                            until the platform killed them. Now they fail and log within 10 s.
//   idleTimeoutMillis        10 s (the node-postgres default, made explicit): idle connections are
//                            released so a quiet instance does not hold pooler slots.

export const DEFAULT_POOL_MAX = 10;
export const CONNECT_TIMEOUT_MS = 10_000;
export const IDLE_TIMEOUT_MS = 10_000;

export interface PoolOptions {
  max: number;
  connectionTimeoutMillis: number;
  idleTimeoutMillis: number;
}

export function poolOptions(source: Record<string, string | undefined> = process.env): PoolOptions {
  const raw = source.DATABASE_POOL_MAX?.trim();
  let max = DEFAULT_POOL_MAX;
  if (raw) {
    if (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > 100) {
      throw new Error(`DATABASE_POOL_MAX must be a whole number from 1 to 100 (got "${raw}").`);
    }
    max = Number(raw);
  }
  return { max, connectionTimeoutMillis: CONNECT_TIMEOUT_MS, idleTimeoutMillis: IDLE_TIMEOUT_MS };
}
