import { addDaysToDateString, formatCairoDateTimeForApi } from '../../utils/dateUtils';

export const fmt = (n) => Number(n || 0).toLocaleString('ar-EG');

export const DURATION_PRESETS = [
  { hours: 0.25, label: 'ربع ساعة' },
  { hours: 0.5, label: 'نص ساعة' },
  { hours: 0.75, label: 'ساعة إلا ربع' },
  { hours: 1, label: 'ساعة' },
  { hours: 1.5, label: 'ساعة ونص' },
  { hours: 2, label: 'ساعتين' },
];

export function formatHours(hours) {
  const n = Number(hours || 0);
  if (!Number.isFinite(n)) return '0';
  return String(Number(n.toFixed(2)));
}

export function formatDurationArabic(hours) {
  const n = Number(hours || 0);
  if (!Number.isFinite(n) || n <= 0) return '—';
  const rounded = Number(n.toFixed(2));
  const mins = Math.round(rounded * 60);
  if (rounded === 0.25) return 'ربع ساعة (0.25 س)';
  if (rounded === 0.5) return 'نص ساعة (0.5 س)';
  if (rounded === 0.75) return 'ساعة إلا ربع (0.75 س)';
  if (rounded === 1) return 'ساعة واحدة (1 س)';
  if (rounded === 1.5) return 'ساعة ونص (1.5 س)';
  if (rounded === 2) return 'ساعتين (2 س)';
  if (mins < 60) return `${mins} دقيقة (${rounded} س)`;
  return `${rounded} ساعة (${mins} دقيقة)`;
}

export function computeDurationHours(startTime, endTime) {
  if (!startTime || !endTime) return 0;
  const start = new Date(`2000-01-01T${startTime}:00`);
  const end = new Date(`2000-01-01T${endTime}:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  if (end <= start) {
    end.setDate(end.getDate() + 1);
  }
  const ms = end - start;
  return ms > 0 ? Number((ms / (1000 * 60 * 60)).toFixed(2)) : 0;
}

export function addHoursToTimeInput(startTime, hours) {
  if (!startTime || !/^\d{2}:\d{2}$/.test(startTime)) return '';
  const [sh, sm] = startTime.split(':').map(Number);
  const addMins = Math.round(Number(hours || 0) * 60);
  if (!Number.isFinite(addMins) || addMins <= 0) return '';
  const total = (sh * 60 + sm + addMins) % (24 * 60);
  const eh = Math.floor(total / 60);
  const em = total % 60;
  return `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`;
}

export function getCairoNowTimeInput() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const h = parts.find((p) => p.type === 'hour')?.value ?? '12';
  const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${h === '24' ? '00' : h}:${m}`;
}

/** ريلز أو تصوير فيديو — التسعير بعدد الوحدات وليس بالساعة */
export function isCountBasedCategory(category) {
  if (!category?.name) return false;
  const n = category.name;
  if (n.includes('ريلز')) return true;
  if (n.includes('تصوير فيديو')) return true;
  if (n.includes('فيديو') && !n.includes('فوتو')) return true;
  return false;
}

export function countUnitLabel(category) {
  if (!category?.name) return 'العدد';
  if (category.name.includes('ريلز')) return 'عدد الريلز';
  if (category.name.includes('فيديو')) return 'عدد الفيديوهات';
  return 'العدد';
}

/** يبني أوقات البداية/النهاية من تاريخ الحجز + عدد الساعات (يبدأ من وقت الحجز المجدول) */
export function buildTimesFromHours(bookingDate, scheduledStartIso, hours) {
  const start = scheduledStartIso
    ? new Date(String(scheduledStartIso).replace(' ', 'T'))
  : new Date(`${bookingDate}T10:00:00`);
  const end = new Date(start.getTime() + Number(hours) * 60 * 60 * 1000);
  return {
    start_time: formatCairoDateTimeForApi(start),
    end_time: formatCairoDateTimeForApi(end),
  };
}

export function buildBookingDateTimes(bookingDate, startTime, endTime) {
  const start = `${bookingDate} ${startTime}:00`;
  let endDate = bookingDate;
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if (eh < sh || (eh === sh && em <= sm)) {
    endDate = addDaysToDateString(bookingDate, 1);
  }
  const end = `${endDate} ${endTime}:00`;
  return { start_time: start, end_time: end };
}

export function formatTimeRange(startIso, endIso) {
  const opts = { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' };
  return `${new Date(startIso).toLocaleTimeString('ar-EG', opts)} – ${new Date(endIso).toLocaleTimeString('ar-EG', opts)}`;
}

export function isoToTimeInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const h = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const m = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${h}:${m}`;
}

/** نفس المعاد بالضبط: نفس وقت البداية ونفس وقت النهاية */
export function bookingSameTimeSlot(startA, endA, startB, endB) {
  return isoToTimeInput(startA) === isoToTimeInput(startB)
    && isoToTimeInput(endA) === isoToTimeInput(endB);
}

/** حجوزات اليوم بنفس المعاد (ما عدا الملغاة) */
export function getOverlappingBookings(dayBookings, startTime, endTime) {
  return (dayBookings || []).filter(
    (b) => b.status !== 'cancelled'
      && bookingSameTimeSlot(startTime, endTime, b.start_time, b.end_time),
  );
}
