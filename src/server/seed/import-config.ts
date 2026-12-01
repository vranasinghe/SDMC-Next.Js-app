import { fromLegacyBody } from '../../lib/content/article-body.ts';
import { slugify } from '../../lib/content/slug.ts';
import { ActivityAction, ContentStatus } from '../../generated/prisma/enums.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { SdmcConfig } from '../../config/schemas/index.ts';
import { SYSTEM_ACTOR, logActivity } from '../audit/activity.ts';
import type { Db, Tx } from '../db/client.ts';
import { publishInTransaction } from '../publishing/engine.ts';
import type { PublishableType } from '../publishing/adapters.ts';

// Imports the validated sdmc/src/config content into the database (docs/admin/02_DATABASE_DESIGN.md §6).
//
// Idempotent and non-destructive: every created record is registered in import_record under a
// stable key ("service:tax-advisory"). A key that exists is skipped, even if the owner has since
// edited, archived or deleted that record, so re-running never overwrites or resurrects anything.
// Content that is public on today's website is imported as PUBLISHED (revision 1); the formal
// professional approval flags ("draft") and placeholder flags are preserved separately.

export interface ImportReport {
  created: Record<string, number>;
  skipped: Record<string, number>;
  publishFailures: string[];
}

export async function importConfig(database: Db, config: SdmcConfig): Promise<ImportReport> {
  const report: ImportReport = { created: {}, skipped: {}, publishFailures: [] };
  const count = (bucket: 'created' | 'skipped', kind: string) => { report[bucket][kind] = (report[bucket][kind] ?? 0) + 1; };

  await database.$transaction(async (tx) => {
    const once = async (kind: string, key: string, create: () => Promise<string>): Promise<string | null> => {
      const existing = await tx.importRecord.findUnique({ where: { key: `${kind}:${key}` } });
      if (existing) { count('skipped', kind); return null; }
      const entityId = await create();
      await tx.importRecord.create({ data: { key: `${kind}:${key}`, entityId } });
      count('created', kind);
      return entityId;
    };
    const publish = async (type: PublishableType, id: string, label: string) => {
      const r = await publishInTransaction(tx, SYSTEM_ACTOR, type, id, 'Imported from the website configuration');
      if (!r.ok) report.publishFailures.push(`${type} ${label}: ${r.message} ${JSON.stringify(r.errors ?? {})}`);
    };
    const idFor = async (kind: string, key: string) => (await tx.importRecord.findUnique({ where: { key: `${kind}:${key}` } }))?.entityId;

    // Service categories (live records), original ids kept as slugs so /services#tax still works.
    for (const c of config.services.categories) {
      await once('service-category', c.id, async () => (await tx.serviceCategory.create({
        data: { slug: c.id, title: c.title, shortTitle: c.short, description: c.summary, icon: c.icon, imagePath: c.image, imageIsPlaceholder: c.imageIsPlaceholder, displayOrder: c.order },
      })).id);
    }

    // Services (+ details), in services.json order.
    for (const [i, s] of config.services.services.entries()) {
      const d = config['service-details'].details[s.slug];
      const categoryId = await idFor('service-category', s.categoryId);
      if (!d || !categoryId) continue; // unreachable for validated config
      const id = await once('service', s.slug, async () => (await tx.service.create({
        data: {
          slug: s.slug, categoryId, number: s.number, title: s.title, summary: s.summary, introduction: d.intro, scope: d.scope, scopeNote: d.scopeNote ?? null,
          audience: d.audience, benefits: d.benefits, seoTitle: d.seoTitle, seoDescription: d.seoDescription, displayOrder: i + 1,
          approvalStatus: s.approval === 'approved' ? 'approved' : 'draft', approvalNote: s.approvalNote ?? null, status: ContentStatus.DRAFT,
        },
      })).id);
      if (id) await publish('SERVICE', id, s.slug);
    }

    // Service FAQs (service-details.json → faqs), keys as the static site's DOM ids.
    for (const s of config.services.services) {
      const serviceId = await idFor('service', s.slug);
      const faqs = config['service-details'].details[s.slug]?.faqs ?? [];
      if (!serviceId) continue;
      for (const [i, f] of faqs.entries()) {
        const key = `${s.slug}-${i + 1}`;
        const id = await once('faq', key, async () => (await tx.faq.create({ data: { key, question: f.q, answer: f.a, serviceId, displayOrder: i + 1 } })).id);
        if (id) await publish('FAQ', id, key);
      }
    }

    // General FAQs (faqs.json), placeholders kept verbatim.
    for (const [i, f] of config.faqs.faqs.entries()) {
      const id = await once('faq', f.id, async () => (await tx.faq.create({ data: { key: f.id, question: f.question, answer: f.answer, serviceId: null, displayOrder: i + 1 } })).id);
      if (id) await publish('FAQ', id, f.id);
    }

    // Industries.
    for (const [i, ind] of config.industries.industries.entries()) {
      const id = await once('industry', ind.id, async () => {
        const created = await tx.industry.create({
          data: {
            slug: ind.id, title: ind.title, summary: ind.summary, description: ind.text, icon: ind.icon, imagePath: ind.image, imageIsPlaceholder: ind.imageIsPlaceholder,
            displayOrder: i + 1, approvalStatus: config.industries.approval === 'approved' ? 'approved' : 'draft',
          },
        });
        const serviceIds = (await Promise.all(ind.serviceSlugs.map((slug) => idFor('service', slug)))).filter((x): x is string => !!x);
        await tx.industryService.createMany({ data: serviceIds.map((serviceId, position) => ({ industryId: created.id, serviceId, position })) });
        return created.id;
      });
      if (id) await publish('INDUSTRY', id, ind.id);
    }

    // Consultants: no photo, biography or qualifications are invented; the placeholder stays.
    for (const [i, c] of config.consultants.consultants.entries()) {
      const id = await once('consultant', c.id, async () => (await tx.consultant.create({
        data: {
          slug: c.id, name: c.name, designation: c.designation, biography: c.bio, qualifications: c.qualifications, memberships: c.memberships, initials: c.initials,
          placeholderPath: c.placeholder, portraitAlt: '', internalNote: c.note, displayOrder: i + 1,
        },
      })).id);
      if (id) await publish('CONSULTANT', id, c.id);
    }

    // Article categories (7 today) and approved articles (none today; nothing is invented).
    for (const [i, title] of config.articles.categories.entries()) {
      await once('article-category', title, async () => (await tx.articleCategory.create({ data: { slug: slugify(title), title, displayOrder: i + 1 } })).id);
    }
    for (const a of config.articles.articles) {
      if (!a.slug || a.approved !== true) continue;
      const categoryId = await idFor('article-category', a.category ?? '');
      if (!categoryId) continue;
      const id = await once('article', a.slug, async () => (await tx.article.create({
        data: {
          slug: a.slug ?? '', title: a.title ?? '', excerpt: a.excerpt ?? '', body: fromLegacyBody(a.body ?? []) as Prisma.InputJsonValue, categoryId,
          reviewer: a.reviewer ?? null, references: (a.references ?? []) as Prisma.InputJsonValue, publishedDate: a.date || null, reviewedDate: a.reviewedDate || null,
          taxYear: a.taxYear ?? null, approved: true, approvedAt: new Date(),
        },
      })).id);
      if (id) await publish('ARTICLE', id, a.slug ?? '');
    }

    const total = Object.values(report.created).reduce((a, b) => a + b, 0);
    if (total > 0) {
      const parts = Object.entries(report.created).map(([k, n]) => `${n} ${k}`);
      await logActivity(tx, SYSTEM_ACTOR, { action: ActivityAction.IMPORT, summary: `Imported from the website configuration: ${parts.join(', ')}` });
    }
  }, { timeout: 60_000 });

  return report;
}

export type { Tx };
