import { CtaBand } from '@/components/sections/CtaBand';
import {
  EXPERTISE_PHOTO_SIZES, getAllServices, getConsultants, getContact, getFAQs, getIndustries, getNavigation,
  getPhoto, getPublishedArticles, getServiceCategories, getSiteConfig, getSlotPhoto,
} from '@/config';
import type { Content } from '@/config';
import { ConsultationFormFor } from '@/modules/consultation';
import { AboutSection } from './sections/AboutSection';
import { ConsultantsSection } from './sections/ConsultantsSection';
import { ConsultationProcessSection } from './sections/ConsultationProcessSection';
import { ExpertiseSection } from './sections/ExpertiseSection';
import { ConsultationFormSection, FAQSection, FaqConsultationSection } from './sections/FaqConsultationSection';
import { HeroSection } from './sections/HeroSection';
import { IndustriesSection } from './sections/IndustriesSection';
import { KnowledgeCentreSection } from './sections/KnowledgeCentreSection';
import { ServicePrinciplesSection } from './sections/ServicePrinciplesSection';
import { ServicesSection } from './sections/ServicesSection';
import { WhyChooseSection } from './sections/WhyChooseSection';

/**
 * The homepage content (sdmc/src/pages/index.html), 13 logical sections in the original order.
 * Rendered inside <SiteShell> by src/app/page.tsx. Server Component: all content is in the
 * server-rendered HTML. `content` is the request's published content.
 */
export function HomePage({ content: c }: { content: Content }) {
  const home = c.config.home;
  const site = getSiteConfig(c);
  const contact = getContact(c);
  const categories = getServiceCategories(c);
  return (
    <>
      {/* 01 */}<HeroSection hero={home.hero} photo={getSlotPhoto(c, 'hero')} />
      {/* 02 */}<ExpertiseSection cards={home.expertise.map((card) => ({ ...card, photo: getPhoto(c, card.photoId, EXPERTISE_PHOTO_SIZES) }))} />
      {/* 03 */}<AboutSection about={home.about} photo={getSlotPhoto(c, 'about')} />
      {/* 04 */}<ServicesSection intro={home.services} categories={categories} />
      {/* 05 */}<WhyChooseSection why={home.whyChoose} photo={getSlotPhoto(c, 'why')} />
      {/* 06 */}<ServicePrinciplesSection principles={home.principles} />
      {/* 07 */}<IndustriesSection intro={home.industries} industries={getIndustries(c)} photo={getSlotPhoto(c, 'industries')} />
      {/* 08 */}<ConsultationProcessSection process={home.process} photo={getSlotPhoto(c, 'process')} />
      {/* 09 */}<ConsultantsSection team={home.team} consultants={getConsultants(c)} />
      {/* 10 + 11 share one container */}
      <FaqConsultationSection
        faq={<FAQSection heading={home.faq} items={getFAQs(c)} photo={getSlotPhoto(c, 'faq')} />}
        form={
          <ConsultationFormSection intro={home.form}>
            <ConsultationFormFor forms={c.config.forms.consultation} contact={contact} categories={categories} services={getAllServices(c)} />
          </ConsultationFormSection>
        }
      />
      {/* 12 */}<KnowledgeCentreSection heading={home.knowledge} articles={getPublishedArticles(c)} emptyState={c.config.articles.emptyState} plannedCategories={c.config.articles.categories} />
      {/* 13 */}<CtaBand siteName={site.name} ctaHref={getNavigation(c).cta.href} telephone={contact.telephone} photo={getSlotPhoto(c, 'cta')} />
    </>
  );
}
