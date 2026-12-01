// Public interface of the consultation module.
import { ConsultationForm } from './ConsultationForm';
import { toServiceGroups } from './groups';
import type { SdmcConfig, Service, ServiceCategory } from '@/config';

export { ConsultationPage } from './ConsultationPage';
export { ConsultationForm, toServiceGroups };

/** Server-side convenience: the consultation form with exactly the props it needs (serialisable, no secrets). */
export function ConsultationFormFor({ forms, contact, categories, services }: {
  forms: SdmcConfig['forms']['consultation'];
  contact: SdmcConfig['contact'];
  categories: readonly ServiceCategory[];
  services: readonly Service[];
}) {
  return (
    <ConsultationForm
      form={{ notAppointmentNote: forms.notAppointmentNote, privacyLabel: forms.privacyLabel, previewNotice: forms.previewNotice, modes: forms.modes }}
      contact={{ telephone: contact.telephone, mobile: contact.mobile, email: contact.email }}
      groups={toServiceGroups(categories, services)}
    />
  );
}
