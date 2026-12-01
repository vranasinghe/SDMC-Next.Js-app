# Image inventory

Audit before implementation: 31 configured static photographs; all source masters absent. Static rendering and synchronization deliberately disabled. CMS uploads render independently and take priority in repositories.ts; published snapshots are read by public-content.ts. No content mutation required.

- **hero-business-consultation**: 1664 × 936; 4 responsive sources; mobile composition configured; informative; currently excluded.
- **industries-businesses**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **faq-consultant**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **consultation-process**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **consultation-cta-background**: 1599 × 533; 3 responsive sources; no mobile composition; decorative; currently excluded.
- **why-choose-sdmc**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **category-corporate-payroll**: 1448 × 1086; 3 responsive sources; no mobile composition; informative; currently excluded.
- **about-consulting**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **category-tax-compliance**: 1448 × 1086; 3 responsive sources; no mobile composition; informative; currently excluded.
- **category-business-financial**: 1448 × 1086; 3 responsive sources; no mobile composition; informative; currently excluded.
- **category-accounting-auditing**: 1448 × 1086; 3 responsive sources; no mobile composition; informative; currently excluded.
- **category-erp-project**: 1448 × 1086; 3 responsive sources; no mobile composition; informative; currently excluded.
- **service-auditing**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **service-bookkeeping-accounting**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **category-training-development**: 1448 × 1086; 3 responsive sources; no mobile composition; informative; currently excluded.
- **service-company-secretarial**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **service-tax-advisory**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **service-business-consulting**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **service-payroll-epf-etf**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **service-financial-restructuring**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **service-investment-analysis**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **banner-about**: 1671 × 557; 4 responsive sources; no mobile composition; decorative; currently excluded.
- **service-erp-consulting**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **banner-contact**: 1671 × 557; 4 responsive sources; no mobile composition; decorative; currently excluded.
- **banner-services**: 1671 × 557; 4 responsive sources; no mobile composition; decorative; currently excluded.
- **service-project-management**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **banner-knowledge-centre**: 1671 × 557; 4 responsive sources; no mobile composition; decorative; currently excluded.
- **service-employee-training**: 1448 × 1086; 4 responsive sources; no mobile composition; informative; currently excluded.
- **expertise-tax-compliance**: 1120 × 1400; 3 responsive sources; no mobile composition; decorative; currently excluded.
- **expertise-accounting-finance**: 1120 × 1400; 3 responsive sources; no mobile composition; decorative; currently excluded.
- **expertise-business-corporate**: 1120 × 1400; 3 responsive sources; no mobile composition; decorative; currently excluded.

## Slot and CMS relationships

- Hero: static homepage slot, 16:9 desktop and separate 4:3 mobile; only eager/high-priority photograph.
- About, Why Choose, industries overview, process and FAQ: static homepage/editorial slots, 4:3; lazy. About and industries overview also appear on their dedicated pages.
- CTA: decorative 3:1 panoramic static background with a CSS navy overlay.
- Expertise: three decorative 4:5 photos; existing hover/focus card state plus a visible touch-device state.
- Categories: six 4:3 images; authorized category Media Library selection overrides the configured static fallback.
- Services: eleven unique 4:3 images; authorized image in the published revision (or draft preview) overrides the configured fallback. Unknown new services retain the safe icon state when no photo is configured.
- Banners: four decorative 3:1 static backgrounds, reused by the existing page/banner assignments with navy overlays. No additional route is introduced.
- Consultant portraits: authentic CMS-selected portraits or existing accessible initials; never generated. No portrait files overwritten.
- Article images: existing selected CMS images remain authoritative; zero published articles in the current seed. No article content or imagery was fabricated.
- Additional six industry-card assets: optional and deferred. Existing industry content and upload records are unchanged.
- DecorImage: remains intentionally disabled to avoid restoring unapproved legacy decorations.

Source master dimensions in this pre-implementation inventory are the former expected metadata, not claims about missing files. Actual generated dimensions and sizes are recorded in image-manifest.json and photography.json. Core code audit covered assets, repositories, rules, Photograph, DecorImage, PageBanner, service/industry cards, home/service/about/industry/Knowledge Centre modules, public-content publishing, sync/validation/standalone scripts, photography CSS, proxy focal hashes, schemas and existing asset tests. Brand, home, services and industry configurations were inspected without changing factual content.
