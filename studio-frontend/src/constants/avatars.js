/** صورة افتراضية للعملاء ومدير النظام (بدون صورة مرفوعة) */
export const DEFAULT_CLIENT_AVATAR_URL = '/prof.jpg';

/** صورة افتراضية لموظفي الاستقبال والمونتير فقط */
export const DEFAULT_EMPLOYEE_AVATAR_URL = '/sala.png';

export function isEmployeeRole(role) {
  return role === 'montir' || role === 'receptionist';
}

/** يصلح روابط storage القديمة أو بدون /api */
export function normalizeMediaUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  if (typeof window !== 'undefined') {
    try {
      const parsed = new URL(trimmed);
      if (parsed.pathname.startsWith('/storage/') && !parsed.pathname.startsWith('/api/storage/')) {
        return `${window.location.origin}/api${parsed.pathname}`;
      }
    } catch {
      return trimmed;
    }
  }

  return trimmed;
}

/** مستخدم مسجّل: رفع مخصص، أو sala للموظفين، أو prof لغيرهم */
export function resolveUserAvatarUrl(user) {
  const uploaded = normalizeMediaUrl(user?.avatar_url);
  if (uploaded) return uploaded;
  if (isEmployeeRole(user?.role)) return DEFAULT_EMPLOYEE_AVATAR_URL;
  return DEFAULT_CLIENT_AVATAR_URL;
}

/** عميل: رفع مخصص أو prof */
export function resolveClientAvatarUrl(client) {
  const uploaded = normalizeMediaUrl(client?.avatar_url);
  if (uploaded) return uploaded;
  return DEFAULT_CLIENT_AVATAR_URL;
}
