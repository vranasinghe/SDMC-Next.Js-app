// Consultation form validation — copied verbatim from sdmc/src/assets/js/sdmc.js
// (EMAIL_RE, PHONE_RE, check(), labelText()). Pure functions, unit-tested.

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^\+?[0-9 ()-]{9,20}$/;

export interface FieldSpec {
  id: string;
  name: string;
  /** input type, or 'select' / 'textarea' */
  type: 'text' | 'email' | 'tel' | 'date' | 'checkbox' | 'select' | 'textarea';
  required: boolean;
  /** Visible label text as in the static form (asterisk and "(optional)" are stripped like labelText()). */
  label: string;
}

/** Every field of the form in DOM order (sdmc.js validates `input, select, textarea` with an id). */
export const FIELDS: readonly FieldSpec[] = [
  { id: 'cf-name', name: 'fullName', type: 'text', required: true, label: 'Full name *' },
  { id: 'cf-email', name: 'email', type: 'email', required: true, label: 'Email address *' },
  { id: 'cf-phone', name: 'phone', type: 'tel', required: true, label: 'Telephone number *' },
  { id: 'cf-company', name: 'company', type: 'text', required: false, label: 'Company name (optional)' },
  { id: 'cf-service', name: 'service', type: 'select', required: true, label: 'Service required *' },
  { id: 'cf-date', name: 'preferredDate', type: 'date', required: false, label: 'Preferred date (optional)' },
  { id: 'cf-time', name: 'preferredTime', type: 'select', required: false, label: 'Preferred time (optional)' },
  { id: 'cf-mode', name: 'mode', type: 'select', required: false, label: 'Consultation mode (optional)' },
  { id: 'cf-message', name: 'message', type: 'textarea', required: false, label: 'Additional message (optional)' },
  { id: 'cf-privacy', name: 'privacyAcknowledged', type: 'checkbox', required: true, label: '' },
];

/** sdmc.js labelText(): label text without the (first) asterisk and "(optional)", trimmed. */
export function labelText(label: string): string {
  return label.replace('*', '').replace(/\(optional\)/i, '').trim();
}

/** sdmc.js check(): the error message for one field, or '' when valid. `min` is the date input's min (today). */
export function checkField(field: FieldSpec, value: string, checked: boolean, min = ''): string {
  const v = (value || '').trim();
  if (field.type === 'checkbox') return field.required && !checked ? 'Please confirm you agree before sending your request.' : '';
  if (field.required && !v) {
    return field.type === 'select' ? `Please select ${labelText(field.label).toLowerCase()}.` : `Please enter your ${labelText(field.label).toLowerCase()}.`;
  }
  if (!v) return '';
  if (field.name === 'fullName' && v.length < 2) return 'Please enter your full name.';
  if (field.type === 'email' && !EMAIL_RE.test(v)) return 'Enter a valid email address, for example name@company.lk.';
  if (field.type === 'tel' && (!PHONE_RE.test(v) || v.replace(/\D/g, '').length < 9)) return 'Enter a valid telephone number, for example 077 123 4567.';
  if (field.type === 'date' && min && v < min) return 'Please choose today or a future date.';
  return '';
}

/** Local date as YYYY-MM-DD (sdmc.js: date.min). */
export function todayIso(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Status text when the form is valid and no endpoint is approved (endpoint === null). */
export const NOT_SENT_STATUS = 'Your request has not been sent. Online consultation requests are not connected yet — please call or e-mail us using the details shown.';
