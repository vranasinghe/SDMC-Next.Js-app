import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { SiteShell } from '@/components/layout/SiteShell';
import { CtaBand } from '@/components/sections/CtaBand';
import {
  getAllServices, getArticleBySlug, getConsultants, getContact, getIndustries, getNavigation, getPage, getRelatedServices, getServiceBySlug,
  getServiceCategories, getSiteConfig, getSlotPhoto, resolveArticlePage, resolveServicePage,
} from '@/config';
import type { Content } from '@/config';
import { errorLabel } from '@/components/admin/editor/keys';
import { AboutPage } from '@/modules/about';
import { HomePage } from '@/modules/home';
import { IndustriesPage } from '@/modules/industries';
import { ArticleDetail } from '@/modules/knowledge-centre';
import { ServiceDetail } from '@/modules/services';
import { getAdmin } from '@/server/auth/session';
import { db } from '@/server/db/client';
import { buildPreview } from '@/server/publishing/preview';
import { loadPublishedContent } from '@/server/publishing/public-content';
import type { PublishableType } from '@/server/publishing/adapters';
import s from './preview.module.css';

// Admin-only draft preview: the saved draft rendered by the same components as the public page,
// with every other item as published. Visitors get a 404 (src/proxy.ts also sends them to sign-in,
// and marks the response noindex / no-store).

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Draft preview', robots: { index: false, follow: false } };

const TYPES: Record<string, { type: PublishableType; edit: string }> = {
  service: { type: 'SERVICE', edit: '/admin/services/' },
  industry: { type: 'INDUSTRY', edit: '/admin/industries/' },
  consultant: { type: 'CONSULTANT', edit: '/admin/consultants/' },
  article: { type: 'ARTICLE', edit: '/admin/knowledge-centre/' },
  faq: { type: 'FAQ', edit: '/admin/faqs/' },
};

type Params = { params: Promise<{ type: string; id: string }> };

export default async function PreviewPage({ params }: Params) {
  if (!(await getAdmin())) notFound();
  const { type: slugType, id } = await params;
  const t = TYPES[slugType];
  if (!t || !/^[a-z0-9]{8,40}$/.test(id)) notFound();
  const editHref = `${t.edit}${id}`;
  const result = await buildPreview(db(), t.type, id);
  if (!result) notFound();

  if (!result.ok) {
    return (
      <main className={s.problems}>
        <h1>This draft cannot be previewed yet</h1>
        <p>The preview shows the {result.noun} exactly as publishing would, so the saved draft needs the same fields:</p>
        <ul>{Object.entries(result.errors).map(([k, m]) => <li key={k}>{errorLabel(k)}: {m}</li>)}</ul>
        <p><a href={editHref}>Back to the editor</a></p>
      </main>
    );
  }

  const c = await loadPublishedContent(db(), undefined, result.override);
  const snap = result.override.snapshot as { slug?: string; serviceId?: string | null };
  const body = await render(t.type, c, snap);
  return (
    <>
      <p className={s.banner} role="status">
        Preview of the saved draft. Visitors do not see this page.
        <a href={editHref}>Back to the editor</a>
      </p>
      {body ?? (
        <main className={s.problems}>
          <h1>Nothing to show yet</h1>
          <p>This FAQ belongs to a service that is not published, so it does not appear on the website. Publish the service first.</p>
          <p><a href={editHref}>Back to the editor</a></p>
        </main>
      )}
    </>
  );
}

async function render(type: PublishableType, c: Content, snap: { slug?: string; serviceId?: string | null }): Promise<ReactNode | null> {
  const contact = getContact(c);
  const cta = getNavigation(c).cta;
  const band = <CtaBand siteName={getSiteConfig(c).name} ctaHref={cta.href} telephone={contact.telephone} photo={getSlotPhoto(c, 'cta')} />;

  const servicePage = (slug: string) => {
    const service = getServiceBySlug(c, slug);
    const category = service && getServiceCategories(c).find((x) => x.id === service.categoryId);
    if (!service || !category) return null;
    return (
      <SiteShell page={resolveServicePage(c, service)} content={c}>
        <ServiceDetail service={service} category={category} categories={getServiceCategories(c)} services={getAllServices(c)} related={getRelatedServices(c, service.slug)}
          process={c.config.home.process} contact={contact} cta={{ label: cta.label, href: cta.href }} />
        {band}
      </SiteShell>
    );
  };
  const staticPage = (key: string, children: ReactNode) => {
    const page = getPage(c, key);
    return page ? <SiteShell page={page} content={c}>{children}</SiteShell> : null;
  };

  switch (type) {
    case 'SERVICE':
      return servicePage(snap.slug ?? '');
    case 'ARTICLE': {
      const article = getArticleBySlug(c, snap.slug ?? '');
      if (!article) return null;
      return (
        <SiteShell page={resolveArticlePage(c, article)} content={c}>
          <ArticleDetail article={article} contact={contact} cta={{ label: cta.label, href: cta.href }} />
          {band}
        </SiteShell>
      );
    }
    case 'INDUSTRY':
      return staticPage('industries.html', <><IndustriesPage intro={c.config.home.industries} industries={getIndustries(c)} photo={getSlotPhoto(c, 'industries')} />{band}</>);
    case 'CONSULTANT':
      return staticPage('about.html', <><AboutPage about={c.config.about} home={c.config.home} categories={getServiceCategories(c)} consultants={getConsultants(c)} photo={getSlotPhoto(c, 'about')} />{band}</>);
    case 'FAQ': {
      if (!snap.serviceId) return staticPage('index.html', <HomePage content={c} />);
      const service = await db().service.findUnique({ where: { id: snap.serviceId }, select: { slug: true } });
      return service ? servicePage(service.slug) : null;
    }
  }
}
