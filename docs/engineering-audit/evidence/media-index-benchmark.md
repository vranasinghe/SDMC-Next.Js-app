Synthetic data: 50000 revisions, 20000 media assets; median of 7 EXPLAIN ANALYZE runs

| Query | Before | Plan | After | Plan | Speed-up |
|---|---|---|---|---|---|
| isPublicMedia (mediaIds @> id) | 5.822 ms | Aggregate → Seq Scan | 0.017 ms | Aggregate → Bitmap Heap Scan → Bitmap Index Scan (content_revision_mediaIds_idx) | 342.5× |
| upload duplicate check (sha256 =) | 0.589 ms | Limit → Seq Scan | 0.005 ms | Limit → Index Scan (media_asset_sha256_key) | 117.8× |

Synthetic data: 500 revisions, 200 media assets; median of 7 EXPLAIN ANALYZE runs

| Query | Before | Plan | After | Plan | Speed-up |
|---|---|---|---|---|---|
| isPublicMedia (mediaIds @> id) | 0.374 ms | Aggregate → Seq Scan | 0.013 ms | Aggregate → Bitmap Heap Scan → Bitmap Index Scan (content_revision_mediaIds_idx) | 28.8× |
| upload duplicate check (sha256 =) | 0.113 ms | Limit → Seq Scan | 0.010 ms | Limit → Index Scan (media_asset_sha256_key) | 11.3× |
