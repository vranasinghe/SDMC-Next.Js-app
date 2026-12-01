import type { z } from 'zod';
import { ContentStatus, ContentType } from '../../generated/prisma/enums.ts';
import type { Tx } from '../db/client.ts';
import {
  articleSnapshotSchema, consultantSnapshotSchema, faqSnapshotSchema, industrySnapshotSchema, serviceSnapshotSchema,
} from '../content/schemas.ts';
import type { ArticleSnapshot, ConsultantSnapshot, FaqSnapshot, IndustrySnapshot, ServiceSnapshot } from '../content/schemas.ts';

// One adapter per publishable content type: how to turn the draft row into a snapshot, which
// cross-record rules publication needs, and how a snapshot is written back for a restore.

export type PublishableType = 'SERVICE' | 'INDUSTRY' | 'CONSULTANT' | 'ARTICLE' | 'FAQ';
export const PUBLISHABLE_TYPES: readonly PublishableType[] = ['SERVICE', 'INDUSTRY', 'CONSULTANT', 'ARTICLE', 'FAQ'];

export interface RowState {
  id: string;
  status: ContentStatus;
  version: number;
  publishedRevisionId: string | null;
}

export interface StateUpdate {
  status: ContentStatus;
  publishedRevisionId: string | null;
  publishedAt?: Date | null;
  hasUnpublishedChanges: boolean;
}

export interface Adapter<S> {
  readonly type: PublishableType;
  readonly noun: string;
  readonly schema: z.ZodType<S>;
  find(tx: Tx, id: string): Promise<RowState | null>;
  setState(tx: Tx, id: string, data: StateUpdate): Promise<void>;
  buildSnapshot(tx: Tx, id: string): Promise<unknown>;
  check(tx: Tx, s: S, id: string): Promise<Record<string, string>>;
  mediaIds(s: S): string[];
  applySnapshot(tx: Tx, id: string, s: S): Promise<void>;
  label(s: S): string;
}

const STATE = { id: true, status: true, version: true, publishedRevisionId: true } as const;
const bump = { version: { increment: 1 } } as const;
const asStrings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

async function activeServices(tx: Tx, ids: readonly string[], field: string, selfId?: string): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  if (selfId && ids.includes(selfId)) return { [field]: 'A service cannot be related to itself' };
  const found = await tx.service.findMany({ where: { id: { in: [...ids] } }, select: { id: true, title: true, status: true } });
  if (found.length !== new Set(ids).size) return { [field]: 'One of the selected services no longer exists' };
  const archived = found.filter((s) => s.status === ContentStatus.ARCHIVED).map((s) => s.title);
  return archived.length ? { [field]: `Archived services cannot be linked: ${archived.join(', ')}` } : {};
}

// ------------------------------------------------------------------ services

export const serviceAdapter: Adapter<ServiceSnapshot> = {
  type: 'SERVICE',
  noun: 'service',
  schema: serviceSnapshotSchema,
  find: (tx, id) => tx.service.findUnique({ where: { id }, select: STATE }),
  async setState(tx, id, data) { await tx.service.update({ where: { id }, data: { ...data, ...bump } }); },
  async buildSnapshot(tx, id) {
    const s = await tx.service.findUniqueOrThrow({ where: { id }, include: { relatedTo: { orderBy: { position: 'asc' } } } });
    return {
      slug: s.slug, categoryId: s.categoryId, number: s.number, title: s.title, summary: s.summary,
      introduction: s.introduction, scope: s.scope, scopeNote: s.scopeNote, audience: s.audience, benefits: s.benefits,
      relatedServiceIds: s.relatedTo.map((r) => r.relatedId), icon: s.icon,
      image: s.imageMediaId ? { mediaId: s.imageMediaId, alt: s.imageAlt } : null,
      seoTitle: s.seoTitle, seoDescription: s.seoDescription, approvalStatus: s.approvalStatus, approvalNote: s.approvalNote,
    };
  },
  async check(tx, s, id) {
    const errors: Record<string, string> = {};
    if (!(await tx.serviceCategory.count({ where: { id: s.categoryId } }))) errors.categoryId = 'The selected category no longer exists';
    Object.assign(errors, await activeServices(tx, s.relatedServiceIds, 'relatedServiceIds', id));
    return errors;
  },
  mediaIds: (s) => (s.image ? [s.image.mediaId] : []),
  async applySnapshot(tx, id, s) {
    await tx.service.update({
      where: { id },
      data: {
        categoryId: s.categoryId, number: s.number, title: s.title, summary: s.summary, introduction: s.introduction, scope: s.scope,
        scopeNote: s.scopeNote, audience: s.audience, benefits: s.benefits, icon: s.icon, imageMediaId: s.image?.mediaId ?? null,
        imageAlt: s.image?.alt ?? '', seoTitle: s.seoTitle, seoDescription: s.seoDescription, approvalStatus: s.approvalStatus, approvalNote: s.approvalNote,
      },
    });
    await tx.serviceRelation.deleteMany({ where: { serviceId: id } });
    if (s.relatedServiceIds.length) await tx.serviceRelation.createMany({ data: s.relatedServiceIds.map((relatedId, position) => ({ serviceId: id, relatedId, position })) });
  },
  label: (s) => s.title,
};

// ------------------------------------------------------------------ industries

export const industryAdapter: Adapter<IndustrySnapshot> = {
  type: 'INDUSTRY',
  noun: 'industry',
  schema: industrySnapshotSchema,
  find: (tx, id) => tx.industry.findUnique({ where: { id }, select: STATE }),
  async setState(tx, id, data) { await tx.industry.update({ where: { id }, data: { ...data, ...bump } }); },
  async buildSnapshot(tx, id) {
    const i = await tx.industry.findUniqueOrThrow({ where: { id }, include: { services: { orderBy: { position: 'asc' } } } });
    return {
      slug: i.slug, title: i.title, summary: i.summary, description: i.description, icon: i.icon,
      imagePath: i.imagePath, imageIsPlaceholder: i.imageMediaId ? false : i.imageIsPlaceholder,
      image: i.imageMediaId ? { mediaId: i.imageMediaId, alt: i.imageAlt } : null,
      serviceIds: i.services.map((x) => x.serviceId), approvalStatus: i.approvalStatus,
    };
  },
  check: (tx, s) => activeServices(tx, s.serviceIds, 'serviceIds'),
  mediaIds: (s) => (s.image ? [s.image.mediaId] : []),
  async applySnapshot(tx, id, s) {
    await tx.industry.update({
      where: { id },
      data: {
        title: s.title, summary: s.summary, description: s.description, icon: s.icon, imagePath: s.imagePath, imageIsPlaceholder: s.imageIsPlaceholder,
        imageMediaId: s.image?.mediaId ?? null, imageAlt: s.image?.alt ?? '', approvalStatus: s.approvalStatus,
      },
    });
    await tx.industryService.deleteMany({ where: { industryId: id } });
    await tx.industryService.createMany({ data: s.serviceIds.map((serviceId, position) => ({ industryId: id, serviceId, position })) });
  },
  label: (s) => s.title,
};

// ------------------------------------------------------------------ consultants

export const consultantAdapter: Adapter<ConsultantSnapshot> = {
  type: 'CONSULTANT',
  noun: 'consultant',
  schema: consultantSnapshotSchema,
  find: (tx, id) => tx.consultant.findUnique({ where: { id }, select: STATE }),
  async setState(tx, id, data) { await tx.consultant.update({ where: { id }, data: { ...data, ...bump } }); },
  async buildSnapshot(tx, id) {
    const c = await tx.consultant.findUniqueOrThrow({ where: { id } });
    return {
      slug: c.slug, name: c.name, designation: c.designation, biography: c.biography, qualifications: asStrings(c.qualifications),
      memberships: asStrings(c.memberships), initials: c.initials.toUpperCase(),
      portrait: c.portraitMediaId ? { mediaId: c.portraitMediaId, alt: c.portraitAlt } : null, placeholderPath: c.placeholderPath,
    };
  },
  check: async () => ({}),
  mediaIds: (s) => (s.portrait ? [s.portrait.mediaId] : []),
  async applySnapshot(tx, id, s) {
    await tx.consultant.update({
      where: { id },
      data: {
        name: s.name, designation: s.designation, biography: s.biography, qualifications: s.qualifications, memberships: s.memberships,
        initials: s.initials, portraitMediaId: s.portrait?.mediaId ?? null, portraitAlt: s.portrait?.alt ?? '', placeholderPath: s.placeholderPath,
      },
    });
  },
  label: (s) => s.name,
};

// ------------------------------------------------------------------ articles

export const articleAdapter: Adapter<ArticleSnapshot> = {
  type: 'ARTICLE',
  noun: 'article',
  schema: articleSnapshotSchema,
  find: (tx, id) => tx.article.findUnique({ where: { id }, select: STATE }),
  async setState(tx, id, data) { await tx.article.update({ where: { id }, data: { ...data, ...bump } }); },
  async buildSnapshot(tx, id) {
    const a = await tx.article.findUniqueOrThrow({ where: { id } });
    return {
      slug: a.slug, title: a.title, excerpt: a.excerpt, body: a.body, categoryId: a.categoryId,
      featuredImage: a.featuredImageMediaId ? { mediaId: a.featuredImageMediaId, alt: a.featuredImageAlt } : null,
      author: a.author, reviewer: a.reviewer ?? '', references: a.references, publishedDate: a.publishedDate ?? '', reviewedDate: a.reviewedDate ?? '',
      taxYear: a.taxYear, seoTitle: a.seoTitle, seoDescription: a.seoDescription, approved: a.approved,
    };
  },
  async check(tx, s): Promise<Record<string, string>> {
    return (await tx.articleCategory.count({ where: { id: s.categoryId } })) ? {} : { categoryId: 'The selected category no longer exists' };
  },
  mediaIds: (s) => (s.featuredImage ? [s.featuredImage.mediaId] : []),
  async applySnapshot(tx, id, s) {
    await tx.article.update({
      where: { id },
      data: {
        title: s.title, excerpt: s.excerpt, body: s.body, categoryId: s.categoryId, featuredImageMediaId: s.featuredImage?.mediaId ?? null,
        featuredImageAlt: s.featuredImage?.alt ?? '', author: s.author, reviewer: s.reviewer, references: s.references, publishedDate: s.publishedDate,
        reviewedDate: s.reviewedDate, taxYear: s.taxYear, seoTitle: s.seoTitle, seoDescription: s.seoDescription, approved: s.approved,
      },
    });
  },
  label: (s) => s.title,
};

// ------------------------------------------------------------------ FAQs

export const faqAdapter: Adapter<FaqSnapshot> = {
  type: 'FAQ',
  noun: 'FAQ',
  schema: faqSnapshotSchema,
  find: (tx, id) => tx.faq.findUnique({ where: { id }, select: STATE }),
  async setState(tx, id, data) { await tx.faq.update({ where: { id }, data: { ...data, ...bump } }); },
  async buildSnapshot(tx, id) {
    const f = await tx.faq.findUniqueOrThrow({ where: { id } });
    return { key: f.key, question: f.question, answer: f.answer, serviceId: f.serviceId };
  },
  check: (tx, s) => (s.serviceId ? activeServices(tx, [s.serviceId], 'serviceId') : Promise.resolve({})),
  mediaIds: () => [],
  async applySnapshot(tx, id, s) {
    await tx.faq.update({ where: { id }, data: { question: s.question, answer: s.answer, serviceId: s.serviceId } });
  },
  label: (s) => s.question,
};

const ADAPTERS = {
  SERVICE: serviceAdapter,
  INDUSTRY: industryAdapter,
  CONSULTANT: consultantAdapter,
  ARTICLE: articleAdapter,
  FAQ: faqAdapter,
} as const;

// The registry erases the snapshot type; each adapter only ever receives its own validated snapshot.
export function adapterFor(type: PublishableType): Adapter<unknown> {
  return ADAPTERS[type] as unknown as Adapter<unknown>;
}

export const contentTypeOf = (type: PublishableType): ContentType => ContentType[type];
