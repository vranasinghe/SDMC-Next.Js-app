import type { ActivityAction, ContentStatus, ContentType } from '../../generated/prisma/enums.ts';
import type { Db } from '../db/client.ts';

// Dashboard figures, read straight from the content tables (no cached counters).

export interface StatusCounts { published: number; draft: number; archived: number; pendingChanges: number }
export interface ModuleOverview { key: 'services' | 'industries' | 'consultants' | 'articles' | 'faqs'; counts: StatusCounts; extra?: { label: 'categories'; value: number } }
export interface AttentionItem { kind: 'unpublished' | 'approval'; label: string; count: number; href: string }
export interface RecentActivity { id: string; action: ActivityAction; entityType: ContentType | null; entityLabel: string | null; summary: string; actorName: string; createdAt: Date }
export interface DashboardData { modules: ModuleOverview[]; media: { count: number; bytes: number }; attention: AttentionItem[]; activity: RecentActivity[] }

type Grouped = Array<{ status: ContentStatus; _count: { _all: number } }>;

function counts(groups: Grouped, pendingChanges: number): StatusCounts {
  const n = (s: ContentStatus) => groups.find((g) => g.status === s)?._count._all ?? 0;
  return { published: n('PUBLISHED'), draft: n('DRAFT'), archived: n('ARCHIVED'), pendingChanges };
}

// Published items whose draft differs from the live revision.
const pending = { status: 'PUBLISHED' as const, hasUnpublishedChanges: true };

export async function getDashboardData(database: Db, activityLimit = 8): Promise<DashboardData> {
  const by = { by: ['status' as const], _count: { _all: true as const } };
  const [services, industries, consultants, articles, faqs, pServices, pIndustries, pConsultants, pArticles, pFaqs, serviceCategories, articleCategories, media, awaitingApproval, activity] = await Promise.all([
    database.service.groupBy(by),
    database.industry.groupBy(by),
    database.consultant.groupBy(by),
    database.article.groupBy(by),
    database.faq.groupBy(by),
    database.service.count({ where: pending }),
    database.industry.count({ where: pending }),
    database.consultant.count({ where: pending }),
    database.article.count({ where: pending }),
    database.faq.count({ where: pending }),
    database.serviceCategory.count(),
    database.articleCategory.count(),
    database.mediaAsset.aggregate({ _count: { _all: true }, _sum: { byteSize: true } }),
    database.article.count({ where: { approved: false, status: { not: 'ARCHIVED' } } }),
    database.activityLog.findMany({ orderBy: { createdAt: 'desc' }, take: activityLimit, select: { id: true, action: true, entityType: true, entityLabel: true, summary: true, actorName: true, createdAt: true } }),
  ]);

  const modules: ModuleOverview[] = [
    { key: 'services', counts: counts(services as Grouped, pServices), extra: { label: 'categories', value: serviceCategories } },
    { key: 'industries', counts: counts(industries as Grouped, pIndustries) },
    { key: 'consultants', counts: counts(consultants as Grouped, pConsultants) },
    { key: 'articles', counts: counts(articles as Grouped, pArticles), extra: { label: 'categories', value: articleCategories } },
    { key: 'faqs', counts: counts(faqs as Grouped, pFaqs) },
  ];

  const attention: AttentionItem[] = [];
  const unpublishedTotal = pServices + pIndustries + pConsultants + pArticles + pFaqs;
  if (unpublishedTotal > 0) attention.push({ kind: 'unpublished', label: 'live item', count: unpublishedTotal, href: '#overview' });
  if (awaitingApproval > 0) attention.push({ kind: 'approval', label: 'article', count: awaitingApproval, href: '/admin/knowledge-centre?approval=pending' });

  return { modules, media: { count: media._count._all, bytes: media._sum.byteSize ?? 0 }, attention, activity };
}
