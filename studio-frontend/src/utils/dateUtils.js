/**
 * dateUtils.js
 * تنسيق التواريخ والأوقات بتوقيت القاهرة (Africa/Cairo)
 */

const CAIRO_TIMEZONE = 'Africa/Cairo';
const AR_LOCALE = 'ar-EG';

/**
 * تنسيق التاريخ فقط
 * مثال: ١٥ مايو ٢٠٢٦
 */
export function formatDate(dateStr, options = {}) {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (isNaN(date)) return '—';
  return date.toLocaleDateString(AR_LOCALE, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: CAIRO_TIMEZONE,
    ...options,
  });
}

/**
 * تنسيق التاريخ مختصر
 * مثال: ١٥/٥/٢٠٢٦
 */
export function formatDateShort(dateStr) {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (isNaN(date)) return '—';
  return date.toLocaleDateString(AR_LOCALE, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: CAIRO_TIMEZONE,
  });
}

/**
 * تنسيق الوقت فقط
 * مثال: ١٠:٣٠ م
 */
export function formatTime(dateStr) {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (isNaN(date)) return '—';
  return date.toLocaleTimeString(AR_LOCALE, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: CAIRO_TIMEZONE,
  });
}

/**
 * تنسيق التاريخ والوقت معاً
 * مثال: ١٥ مايو ٢٠٢٦، ١٠:٣٠ م
 */
export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  const date = new Date(dateStr);
  if (isNaN(date)) return '—';
  return date.toLocaleString(AR_LOCALE, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: CAIRO_TIMEZONE,
  });
}

/**
 * الوقت الحالي بتوقيت القاهرة (للعرض)
 */
export function nowCairo() {
  return new Date().toLocaleString(AR_LOCALE, {
    timeZone: CAIRO_TIMEZONE,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * تحويل تاريخ إلى Y-m-d بتوقيت القاهرة
 * مفيد لإرسال التاريخ للـ API
 */
export function toCairoDateString(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CAIRO_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * مفتاح Y-m-d لتاريخ الحجز (تقويم القاهرة) — لا تستخدم slice على ISO UTC
 */
export function bookingDateKey(raw) {
  if (!raw) return '';
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }
  const d = raw instanceof Date ? raw : new Date(raw);
  if (!Number.isNaN(d.getTime())) {
    return toCairoDateString(d);
  }
  const m = String(raw).match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
}

export function addDaysToDateString(dateStr, days = 1) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const next = new Date(y, m - 1, d + days);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
}

/** Y-m-d H:i:s بتوقيت القاهرة (للـ API) */
export function formatCairoDateTimeForApi(date) {
  const d = date instanceof Date ? date : new Date(date);
  const datePart = toCairoDateString(d);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: CAIRO_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const h = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const min = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const sec = parts.find((p) => p.type === 'second')?.value ?? '00';
  return `${datePart} ${h}:${min}:${sec}`;
}
