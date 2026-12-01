import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteShell } from '@/components/layout/SiteShell';
import { getAllServices, getContact, getFAQs, getPage, getServiceCategories, getSlotPhoto } from '@/config';
import { getContent } from '@/server/publishing/content';
import { pageMetadata } from '@/lib/seo/pageMetadata';
import { ConsultationFormFor, ConsultationPage } from '@/modules/consultation';

const KEY = 'consultation.html';

export async function generateMetadata(): Promise<Metadata> {
  const c = await getContent();
  const page = getPage(c, KEY);
  return page ? pageMetadata(page, c) : {};
}

export default async function Consultation() {
  const c = await getContent();
  const page = getPage(c, KEY);
  if (!page) notFound();
  const contact = getContact(c);
  return (
    <SiteShell page={page} content={c}>
      <ConsultationPage
        home={c.config.home}
        contact={contact}
        faqs={getFAQs(c)}
        processPhoto={getSlotPhoto(c, 'process')}
        form={<ConsultationFormFor forms={c.config.forms.consultation} contact={contact} categories={getServiceCategories(c)} services={getAllServices(c)} />}
      />
    </SiteShell>
  );
}
