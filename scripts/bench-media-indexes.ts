// Benchmark for the media lookup indexes (migration 20261207090000_media_lookup_indexes).
//
//   node --env-file=.env scripts/bench-media-indexes.ts [revisions] [assets]
//
// Runs ONLY against TEST_DATABASE_URL (a database whose name ends in `_test`). Everything happens
// inside one transaction that is rolled back: synthetic rows are inserted, the two hot queries are
// measured with EXPLAIN ANALYZE without and with the indexes, and nothing is kept.
//
//   1. isPublicMedia():   content_revision WHERE "mediaIds" @> ARRAY[id]   (every public image request)
//   2. uploadMedia():     media_asset WHERE sha256 = $1                     (every upload, duplicate check)
import pg from 'pg';

const url = process.env.TEST_DATABASE_URL;
if (!url || !/_test(\?|$)/.test(new URL(url).pathname + (new URL(url).search ? '?' : ''))) {
  throw new Error('TEST_DATABASE_URL must point at a database whose name ends in _test.');
}
const revisions = Number(process.argv[2] ?? 50_000);
const assets = Number(process.argv[3] ?? 20_000);
const RUNS = 7;

const client = new pg.Client({ connectionString: url });
await client.connect();

async function measure(sql: string, params: unknown[]): Promise<{ ms: number; plan: string }> {
  const times: number[] = [];
  let plan = '';
  for (let i = 0; i < RUNS; i++) {
    const r = await client.query(`EXPLAIN (ANALYZE, FORMAT JSON) ${sql}`, params);
    const top = r.rows[0]['QUERY PLAN'][0];
    times.push(top['Execution Time']);
    plan = describe(top.Plan);
  }
  times.sort((a, b) => a - b);
  return { ms: times[Math.floor(RUNS / 2)]!, plan };
}
function describe(node: { 'Node Type': string; 'Index Name'?: string; Plans?: unknown[] }): string {
  const self = node['Index Name'] ? `${node['Node Type']} (${node['Index Name']})` : node['Node Type'];
  const child = (node.Plans as typeof node[] | undefined)?.[0];
  return child ? `${self} → ${describe(child)}` : self;
}

try {
  await client.query('BEGIN');
  await client.query(`DROP INDEX IF EXISTS "content_revision_mediaIds_idx", "media_asset_sha256_key"`);
  await client.query(`
    INSERT INTO media_asset (id, "storageKey", "originalFilename", "mimeType", "byteSize", width, height, sha256)
    SELECT 'bench' || g, 'bench/' || g, 'b.jpg', 'image/jpeg', 1, 1, 1, md5(g::text) || md5((g * 7)::text)
    FROM generate_series(1, $1::int) g`, [assets]);
  await client.query(`
    INSERT INTO content_revision (id, "entityType", "entityId", "revisionNumber", snapshot, "mediaIds")
    SELECT 'benchrev' || g, 'ARTICLE', 'benchent' || (g / 10), g, '{}'::jsonb,
           ARRAY['bench' || (g % $2::int), 'bench' || ((g * 13) % $2::int)]
    FROM generate_series(1, $1::int) g`, [revisions, assets]);
  await client.query('ANALYZE media_asset; ANALYZE content_revision');

  const target = `bench${Math.floor(assets / 2)}`;
  const sha = (await client.query(`SELECT sha256 FROM media_asset WHERE id = $1`, [target])).rows[0].sha256;
  const q1 = `SELECT count(*) FROM content_revision WHERE "mediaIds" @> ARRAY[$1]::text[]`;
  const q2 = `SELECT id FROM media_asset WHERE sha256 = $1 LIMIT 1`;

  const before = { q1: await measure(q1, [target]), q2: await measure(q2, [sha]) };
  await client.query(`CREATE INDEX "content_revision_mediaIds_idx" ON content_revision USING GIN ("mediaIds")`);
  await client.query(`CREATE UNIQUE INDEX "media_asset_sha256_key" ON media_asset (sha256)`);
  await client.query('ANALYZE media_asset; ANALYZE content_revision');
  const after = { q1: await measure(q1, [target]), q2: await measure(q2, [sha]) };

  const row = (name: string, b: { ms: number; plan: string }, a: { ms: number; plan: string }) =>
    `| ${name} | ${b.ms.toFixed(3)} ms | ${b.plan} | ${a.ms.toFixed(3)} ms | ${a.plan} | ${(b.ms / a.ms).toFixed(1)}× |`;
  console.log(`Synthetic data: ${revisions} revisions, ${assets} media assets; median of ${RUNS} EXPLAIN ANALYZE runs\n`);
  console.log('| Query | Before | Plan | After | Plan | Speed-up |\n|---|---|---|---|---|---|');
  console.log(row('isPublicMedia (mediaIds @> id)', before.q1, after.q1));
  console.log(row('upload duplicate check (sha256 =)', before.q2, after.q2));
} finally {
  await client.query('ROLLBACK');
  await client.end();
}
