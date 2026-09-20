import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import CryptoJS from 'crypto-js';
import api from '../services/api';
import { resolveUserAvatarUrl } from '../constants/avatars';
import { PASSWORD_RECOVERY_OATH_DISPLAY } from '../constants/passwordRecovery';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [displayName, setDisplayName] = useState('');
  const [avatarDraft, setAvatarDraft] = useState(null);
  const [avatarDraftUrl, setAvatarDraftUrl] = useState(null);
  const [profileSaving, setProfileSaving] = useState(false);

  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [showForgotOathModal, setShowForgotOathModal] = useState(false);
  const [oathModalDraft, setOathModalDraft] = useState('');
  const [passwordResetViaOath, setPasswordResetViaOath] = useState(false);
  const [recoveryOathStored, setRecoveryOathStored] = useState('');

  useEffect(() => {
    setDisplayName(user?.name || '');
  }, [user?.name]);

  useEffect(() => {
    if (!avatarDraft) {
      setAvatarDraftUrl(null);
      return;
    }
    const url = URL.createObjectURL(avatarDraft);
    setAvatarDraftUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarDraft]);

  const handleSaveProfileBasics = async (e) => {
    e.preventDefault();
    const nameChanged = displayName.trim() && displayName.trim() !== (user?.name || '');
    if (!nameChanged && !avatarDraft) {
      toast.info('عدّل الاسم أو اختر صورة للرفع');
      return;
    }
    const fd = new FormData();
    if (nameChanged) fd.append('name', displayName.trim());
    if (avatarDraft) fd.append('avatar', avatarDraft);
    setProfileSaving(true);
    try {
      await api.post('/profile', fd);
      toast.success('تم تحديث الاسم والصورة');
      setAvatarDraft(null);
      await refreshUser();
    } catch (err) {
      toast.error(err.response?.data?.message || 'تعذّر حفظ التغييرات');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!phone && !newPassword) {
      toast.info('الرجاء إدخال بيانات للتحديث');
      return;
    }

    if (newPassword && newPassword !== confirmPassword) {
      toast.error('كلمات المرور الجديدة غير متطابقة!');
      return;
    }

    if (newPassword && !passwordResetViaOath && !currentPassword.trim()) {
      toast.error('الرجاء إدخال كلمة المرور الحالية للتأكيد');
      return;
    }

    if (newPassword && passwordResetViaOath && !recoveryOathStored.trim()) {
      toast.error('افتح «نسيت كلمة السر» وأكمل التعهد أولاً');
      return;
    }

    setLoading(true);
    try {
      const payload = {};

      if (phone) {
        payload.phone = phone;
        payload.phone_hash = CryptoJS.SHA256(phone).toString();
      }

      if (newPassword) {
        payload.new_password = newPassword;
        payload.new_password_confirmation = confirmPassword;
        if (passwordResetViaOath) {
          payload.password_recovery_oath = recoveryOathStored.trim();
        } else {
          payload.current_password = currentPassword;
        }
      }

      const res = await api.put('/profile', payload);
      toast.success(res.data.message || 'تم تحديث الملف الشخصي بنجاح');

      setPhone('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
      setPasswordResetViaOath(false);
      setRecoveryOathStored('');
      setShowForgotOathModal(false);
      setOathModalDraft('');

    } catch (err) {
      toast.error(err.response?.data?.message || 'حدث خطأ أثناء التحديث');
    } finally {
      setLoading(false);
    }
  };

  const confirmForgotOath = () => {
    const t = oathModalDraft.trim();
    const expected = PASSWORD_RECOVERY_OATH_DISPLAY.trim();
    if (!t) {
      toast.error('اكتب التعهد في الحقل');
      return;
    }
    if (t !== expected) {
      toast.error(`يجب أن تكتب بالضبط: ${expected}`);
      return;
    }
    setRecoveryOathStored(t);
    setPasswordResetViaOath(true);
    setCurrentPassword('');
    setShowForgotOathModal(false);
    setOathModalDraft('');
    toast.success('يمكنك الآن إدخال كلمة المرور الجديدة وتأكيدها ثم الضغط على «تغيير كلمة المرور»');
  };

  const roleLabels = { super_admin: 'مدير النظام', receptionist: 'موظف استقبال', montir: 'مونتير' };
  const roleBadgeColors = { super_admin: '#CC0000', receptionist: '#3B82F6', montir: '#10B981' };

  const passwordStrength = () => {
    if (!newPassword) return { pct: 0, label: '', color: '' };
    let score = 0;
    if (newPassword.length >= 6) score++;
    if (newPassword.length >= 8) score++;
    if (/[A-Z]/.test(newPassword)) score++;
    if (/[0-9]/.test(newPassword)) score++;
    if (/[^A-Za-z0-9]/.test(newPassword)) score++;
    if (score <= 1) return { pct: 20, label: 'ضعيفة', color: '#EF4444' };
    if (score <= 2) return { pct: 40, label: 'مقبولة', color: '#F59E0B' };
    if (score <= 3) return { pct: 60, label: 'جيدة', color: '#3B82F6' };
    if (score <= 4) return { pct: 80, label: 'قوية', color: '#10B981' };
    return { pct: 100, label: 'قوية جداً', color: '#059669' };
  };
  const strength = passwordStrength();

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">الملف الشخصي</h2>
          <p className="page-subtitle">إدارة بياناتك الشخصية وإعدادات الأمان</p>
        </div>
      </div>

      {/* Profile Header Card */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(204, 0, 0, 0.08) 0%, rgba(204, 0, 0, 0.02) 100%)',
        border: '1px solid rgba(204, 0, 0, 0.15)',
        borderRadius: 'var(--radius-xl)',
        padding: 'var(--space-xl)',
        marginBottom: 'var(--space-xl)',
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-lg)',
        flexWrap: 'wrap',
      }}>
        <div style={{
          width: '132px', height: '132px', borderRadius: '24px',
          background: 'var(--color-bg-elevated)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
          boxShadow: '0 12px 32px rgba(0,0,0,0.2)',
          overflow: 'hidden',
          border: '2px solid var(--color-border)',
        }}>
          <img
            src={avatarDraftUrl || resolveUserAvatarUrl(user)}
            alt=""
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </div>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--color-text)' }}>{user?.name}</div>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '6px',
            background: `${roleBadgeColors[user?.role] || '#6B7280'}18`,
            border: `1px solid ${roleBadgeColors[user?.role] || '#6B7280'}30`,
            borderRadius: 'var(--radius-full)', padding: '4px 14px',
            fontSize: 'var(--font-size-xs)', fontWeight: 700,
            color: roleBadgeColors[user?.role] || '#6B7280',
            marginTop: '6px',
          }}>
            {roleLabels[user?.role] || user?.role}
          </div>
        </div>
        <div style={{
          display: 'flex', flexDirection: 'column', gap: '6px',
          background: 'var(--color-bg-card)', border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)', padding: 'var(--space-md) var(--space-lg)',
        }}>
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>رقم الهاتف</div>
          <div style={{ fontWeight: 700, color: 'var(--color-text)', direction: 'ltr', textAlign: 'right' }}>
            {user?.phone || '—'}
          </div>
        </div>
        <div style={{
          display: 'flex', flexDirection: 'column', gap: '6px',
          background: 'var(--color-bg-card)', border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)', padding: 'var(--space-md) var(--space-lg)',
        }}>
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>نقاط الولاء</div>
          <div style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{user?.total_points || 0}</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 'var(--space-xl)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: 'var(--space-lg)' }}>
          <div style={{
            width: '44px', height: '44px', borderRadius: '12px',
            background: 'rgba(16, 185, 129, 0.12)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0,
          }}>
            👤
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--color-text)' }}>الاسم والصورة الشخصية</div>
            <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>يظهران في أعلى النظام وبطاقة حسابك</div>
          </div>
        </div>
        <form onSubmit={handleSaveProfileBasics}>
          <div className="form-group">
            <label className="form-label" htmlFor="display_name">الاسم الظاهر</label>
            <input
              id="display_name"
              type="text"
              className="form-input"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="اسمك في النظام"
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="avatar_upload">صورة الملف الشخصي</label>
            <input
              id="avatar_upload"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="form-input"
              onChange={(e) => setAvatarDraft(e.target.files?.[0] || null)}
            />
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '6px' }}>
              صيغ مقبولة: JPG، PNG، WEBP — حتى 4 ميجابايت
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn btn-primary" disabled={profileSaving}>
              {profileSaving ? 'جاري الحفظ...' : 'حفظ الاسم والصورة'}
            </button>
          </div>
        </form>
      </div>

      <div className="form-row" style={{ gap: 'var(--space-lg)' }}>
        {/* Phone Card */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: 'var(--space-xl)' }}>
            <div style={{
              width: '44px', height: '44px', borderRadius: '12px',
              background: 'rgba(59, 130, 246, 0.12)', display: 'flex',
              alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0,
            }}>
              📱
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--color-text)' }}>بيانات الاتصال</div>
              <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>تحديث رقم الهاتف</div>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="phone">رقم الهاتف الجديد</label>
              <input
                id="phone"
                type="tel"
                className="form-input"
                dir="ltr"
                style={{ textAlign: 'right' }}
                placeholder="اتركه فارغاً إذا لا تريد تغييره"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '6px' }}>
                الرقم الحالي: <strong>{user?.phone || 'غير محدد'}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-md)' }}>
              <button type="submit" className="btn btn-primary" disabled={loading && !!phone}>
                {loading && phone ? 'جاري التحديث...' : 'حفظ رقم الهاتف'}
              </button>
            </div>
          </form>
        </div>

        {/* Password Card */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: 'var(--space-xl)' }}>
            <div style={{
              width: '44px', height: '44px', borderRadius: '12px',
              background: 'rgba(204, 0, 0, 0.12)', display: 'flex',
              alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0,
            }}>
              🔒
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--color-text)' }}>الأمان</div>
              <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>تغيير كلمة المرور</div>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            {passwordResetViaOath && (
              <div style={{
                marginBottom: 'var(--space-md)',
                padding: 'var(--space-md)',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(16, 185, 129, 0.1)',
                border: '1px solid rgba(16, 185, 129, 0.35)',
                fontSize: 'var(--font-size-sm)',
                color: 'var(--color-text)',
              }}>
                تم التحقق بالتعهد — يمكنك تعيين كلمة مرور جديدة دون كلمة المرور الحالية.
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ marginTop: '8px', display: 'block', padding: 0, height: 'auto' }}
                  onClick={() => {
                    setPasswordResetViaOath(false);
                    setRecoveryOathStored('');
                  }}
                >
                  إلغاء والعودة لكلمة المرور الحالية
                </button>
              </div>
            )}

            {!passwordResetViaOath && (
              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                  <label className="form-label" htmlFor="current_password" style={{ marginBottom: 0 }}>كلمة المرور الحالية</label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ fontSize: 'var(--font-size-xs)', padding: '4px 8px', color: 'var(--color-primary)' }}
                    onClick={() => {
                      setOathModalDraft('');
                      setShowForgotOathModal(true);
                    }}
                  >
                    نسيت كلمة السر؟
                  </button>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    id="current_password"
                    type={showCurrent ? 'text' : 'password'}
                    className="form-input"
                    style={{ paddingLeft: '44px' }}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent(!showCurrent)}
                    style={{
                      position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)',
                      background: 'none', border: 'none', color: 'var(--color-text-muted)',
                      cursor: 'pointer', fontSize: '16px', padding: '4px',
                    }}
                  >
                    {showCurrent ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="new_password">كلمة المرور الجديدة</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="new_password"
                  type={showNew ? 'text' : 'password'}
                  className="form-input"
                  style={{ paddingLeft: '44px' }}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  style={{
                    position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', color: 'var(--color-text-muted)',
                    cursor: 'pointer', fontSize: '16px', padding: '4px',
                  }}
                >
                  {showNew ? '🙈' : '👁️'}
                </button>
              </div>
              {newPassword && (
                <div style={{ marginTop: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>قوة كلمة المرور</span>
                    <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700, color: strength.color }}>{strength.label}</span>
                  </div>
                  <div style={{ height: '4px', borderRadius: 'var(--radius-full)', background: 'var(--color-border)', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%', borderRadius: 'var(--radius-full)',
                      background: strength.color, width: `${strength.pct}%`,
                      transition: 'all 0.3s ease',
                    }} />
                  </div>
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="confirm_password">تأكيد كلمة المرور الجديدة</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="confirm_password"
                  type={showConfirm ? 'text' : 'password'}
                  className="form-input"
                  style={{
                    paddingLeft: '44px',
                    ...(confirmPassword && newPassword && confirmPassword !== newPassword ? {
                      borderColor: 'var(--color-error)',
                      boxShadow: '0 0 0 3px rgba(239, 68, 68, 0.15)',
                    } : confirmPassword && newPassword && confirmPassword === newPassword ? {
                      borderColor: 'var(--color-success)',
                      boxShadow: '0 0 0 3px rgba(16, 185, 129, 0.15)',
                    } : {})
                  }}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  style={{
                    position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', color: 'var(--color-text-muted)',
                    cursor: 'pointer', fontSize: '16px', padding: '4px',
                  }}
                >
                  {showConfirm ? '🙈' : '👁️'}
                </button>
              </div>
              {confirmPassword && newPassword && confirmPassword !== newPassword && (
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-error)', marginTop: '6px' }}>
                  كلمات المرور غير متطابقة
                </div>
              )}
              {confirmPassword && newPassword && confirmPassword === newPassword && (
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-success)', marginTop: '6px' }}>
                  كلمات المرور متطابقة
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-md)' }}>
              <button type="submit" className="btn btn-primary" disabled={loading && !!newPassword}>
                {loading && newPassword ? 'جاري التحديث...' : 'تغيير كلمة المرور'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {showForgotOathModal && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-oath-title"
          onClick={() => setShowForgotOathModal(false)}
        >
          <div className="modal" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" id="forgot-oath-title">نسيت كلمة السر</h3>
              <button type="button" className="modal-close" onClick={() => setShowForgotOathModal(false)} aria-label="إغلاق">✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 'var(--space-md)', lineHeight: 1.6, color: 'var(--color-text-secondary)' }}>
                لو انت صاحب الحساب فعلا قول والله انا صاحب الحساب اكتب والله وانا هصدقك
              </p>
              <div style={{
                padding: 'var(--space-md)',
                marginBottom: 'var(--space-md)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border)',
                fontWeight: 700,
                textAlign: 'center',
                fontSize: '1.15rem',
                letterSpacing: '0.02em',
              }}>
                «{PASSWORD_RECOVERY_OATH_DISPLAY}»
              </div>
              <label className="form-label" htmlFor="oath_modal_input">اكتب التعهد</label>
              <input
                id="oath_modal_input"
                type="text"
                className="form-input"
                dir="rtl"
                value={oathModalDraft}
                onChange={(e) => setOathModalDraft(e.target.value)}
                placeholder={PASSWORD_RECOVERY_OATH_DISPLAY}
                autoComplete="off"
                style={{
                  ...(oathModalDraft.trim() &&
                  oathModalDraft.trim() !== PASSWORD_RECOVERY_OATH_DISPLAY.trim()
                    ? { borderColor: 'var(--color-error)', outlineColor: 'var(--color-error)' }
                    : {}),
                }}
              />
            </div>
            <div className="modal-footer" style={{ display: 'flex', gap: 'var(--space-sm)', justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowForgotOathModal(false)}>
                إلغاء
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={oathModalDraft.trim() !== PASSWORD_RECOVERY_OATH_DISPLAY.trim()}
                onClick={confirmForgotOath}
              >
                تأكيد — أنا صاحب الحساب
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}