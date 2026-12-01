# Asset integration report

31 existing IDs are retained. Approved-directory WebP masters and responsive variants live in site/src/assets/images/sdmc. Original generation outputs remain in the workspace work/photo-masters or the generator output folder; serving relies only on repository WebP files. image-manifest.json records actual dimensions, bytes, crop, prompts, provenance and approval state.

Photograph renders either CMS media or paths belonging to the matching configured asset. The existing plain picture/img architecture remains server-rendered, with intrinsic dimensions, sizes, WebP srcset and a mobile source. Only the homepage hero requests eager/high priority; other photos remain lazy. Existing CSP focal hashes are unchanged.

Synchronization explicitly includes configured photography paths and the existing client logo; unrelated template images and decorative shapes stay excluded. CSS image-url removal remains in place for obsolete template backgrounds. DecorImage remains a safe no-image component. The validator now checks photography file existence, exact dimensions, format and bytes, alongside the existing byte-identical public mirror checks. Standalone preparation copies public assets unchanged.

Hero, About and Why Choose homepage slots were restored. Service detail pages now render their configured fallback when no CMS image exists. Other photo slots already used Photograph. Existing service/category repository selection gives authorized uploaded media priority. Publishing, revision snapshots, preview authorization, media endpoints, consultant portraits, article selection, brand configuration and form transmission were not modified. No development or production content was reseeded for this upgrade; test suites reset only the isolated sdmc_test database.

To replace a generated asset: review a separate master, produce WebP variants with sharp at the configured aspect ratio without metadata, update photography.json using actual metadata, then run sync:assets and validate:assets. Do not write permanent images only to public/assets. Restart the development server after photography.json changes because static configuration is cached. Rebuild and repeat browser QA before publication.

All assets require client publication approval. Optional industry-card additions and editorial article images are explicitly deferred.
