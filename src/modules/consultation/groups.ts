import type { Service, ServiceCategory } from '@/config';
import type { ServiceGroup } from './ConsultationForm';

/** The service <select>'s option groups (category order, services.json order). Only slugs and titles reach the browser. */
export function toServiceGroups(categories: readonly ServiceCategory[], services: readonly Service[]): ServiceGroup[] {
  return categories.map((c) => ({
    id: c.id,
    title: c.title,
    services: services.filter((s) => s.categoryId === c.id).map((s) => ({ slug: s.slug, title: s.title })),
  }));
}
