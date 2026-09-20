/**
 * للعرض في واجهة «نسيت كلمة السر» فقط.
 * يجب أن تطابق قيمة STUDIO_PASSWORD_RECOVERY_OATH في ملف .env للباكند.
 * يمكن ضبطها عبر VITE_STUDIO_PASSWORD_RECOVERY_OATH في الواجهة.
 */
export const PASSWORD_RECOVERY_OATH_DISPLAY =
  import.meta.env.VITE_STUDIO_PASSWORD_RECOVERY_OATH ?? 'والله';
