// Every time in the admin panel is shown in Sri Lanka time, whatever the server's time zone.
export const ADMIN_TIME_ZONE = 'Asia/Colombo';

const dateTime = new Intl.DateTimeFormat('en-GB', { timeZone: ADMIN_TIME_ZONE, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const longDate = new Intl.DateTimeFormat('en-GB', { timeZone: ADMIN_TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const hour = new Intl.DateTimeFormat('en-GB', { timeZone: ADMIN_TIME_ZONE, hour: 'numeric', hourCycle: 'h23' });

/** "2 Dec 2026, 22:05" (Asia/Colombo). */
export const formatDateTime = (d: Date) => dateTime.format(d);
/** "Wednesday, 2 December 2026" (Asia/Colombo). */
export const formatLongDate = (d: Date) => longDate.format(d);
/** ISO string for a <time dateTime> attribute. */
export const isoString = (d: Date) => d.toISOString();

/** "Just now", "12 minutes ago", "3 hours ago"; older than a day falls back to the date. */
export function formatRelative(d: Date, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - d.getTime()) / 60_000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  return formatDateTime(d);
}

/** Good morning / afternoon / evening, by the hour in Colombo. */
export function greeting(now: Date = new Date()): string {
  const h = Number(hour.format(now));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
