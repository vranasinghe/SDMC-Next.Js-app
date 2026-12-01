import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/layout/SiteShell';
import { CtaBand } from '@/components/sections/CtaBand';
import { getAllServices, getConsultants, getContact, getNavigation, getPage, getServiceCategories, getSiteConfig, getSlotPhoto } from '@/config';
import { getContent } from '@/server/publishing/content';
import { pageMetadata } from '@/lib/seo/pageMetadata';
import { ConsultationFormFor } from '@/modules/consultation';
import { ContactPage } from '@/modules/contact';

const KEY = 'contact.html';

export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent();
  const page = getPage(c, KEY);
  return page ? pageMetadata(page, c) : {};
}

export default async function Contact() {
  const c = await getContent();
  const page = getPage(c, KEY);
  if (!page) notFound();
  const contact = getContact(c);
  return (
    <SiteShell page={page} content={c}>
      <ContactPage
        contact={contact}
        formIntro={c.config.home.form}
        consultants={getConsultants(c)}
        form={<ConsultationFormFor forms={c.config.forms.consultation} contact={contact} categories={getServiceCategories(c)} services={getAllServices(c)} />}
      />
      <CtaBand siteName={getSiteConfig(c).name} ctaHref={getNavigation(c).cta.href} telephone={contact.telephone} photo={getSlotPhoto(c, 'cta')} />
    </SiteShell>
  );
}
