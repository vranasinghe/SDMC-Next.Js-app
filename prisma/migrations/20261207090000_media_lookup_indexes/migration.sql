-- Media lookup indexes (docs/admin/14_ENGINEERING_AUDIT.md, finding D-1 and B-1).
--
-- 1. media_asset.sha256 becomes unique. uploadMedia() checked for an identical image and then
--    inserted; concurrent identical uploads all passed the check and stored separate records.
--    The unique index makes the database the arbiter, and turns the duplicate check from a
--    sequential scan into an index lookup. Production had no duplicate hashes when this was written;
--    if this statement fails, list them with:
--      SELECT sha256, count(*) FROM media_asset GROUP BY sha256 HAVING count(*) > 1;
CREATE UNIQUE INDEX "media_asset_sha256_key" ON "media_asset"("sha256");

-- 2. GIN index for "mediaIds" @> ARRAY[id], run on every public image request (isPublicMedia)
--    and by the Media Library usage panel. Without it each request scans every revision.
CREATE INDEX "content_revision_mediaIds_idx" ON "content_revision" USING GIN ("mediaIds");
