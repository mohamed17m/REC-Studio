import { addDaysToDateString, formatCairoDateTimeForApi } from '../../utils/dateUtils';

export const fmt = (n) => Number(n || 0).toLocaleString('ar-EG');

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
