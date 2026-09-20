import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';

export default function FirstLoginPage() {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { firstLoginChangePassword, user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      toast.error('كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error('كلمة المرور غير متطابقة.');
      return;
    }

    setLoading(true);
    try {
      await firstLoginChangePassword(newPassword, confirmPassword);
      toast.success('تم تغيير كلمة المرور بنجاح!');

      const routes = {
        super_admin: '/admin',
        receptionist: '/receptionist',
        montir: '/montir',
      };
      navigate(routes[user?.role] || '/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'حدث خطأ.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <button 
        onClick={toggleTheme}
        title="تغيير المظهر"
        style={{ 
          position: 'absolute', top: '20px', left: '20px', zIndex: 10, 
          background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border)', 
          borderRadius: '50%', width: '40px', height: '40px', display: 'flex', 
          alignItems: 'center', justifyContent: 'center', cursor: 'pointer', 
          color: 'var(--color-text)', fontSize: '18px', boxShadow: 'var(--shadow-sm)'
        }}
      >
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>

      <div className="login-image-container">
        <img src="/f1.png" alt="Studio Setup" className="login-image" />
      </div>

      <div className="login-form-container">
        <div className="login-card">
          <div className="login-logo">
            <div className="login-logo-icon">🔐</div>
            <div className="login-logo-text">تغيير كلمة المرور</div>
            <div className="login-logo-subtitle">يجب تغيير كلمة المرور عند أول تسجيل دخول</div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="new-password">كلمة المرور الجديدة</label>
              <input
                id="new-password"
                type="password"
                className="form-input"
                placeholder="8 أحرف على الأقل"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="confirm-password">تأكيد كلمة المرور</label>
              <input
                id="confirm-password"
                type="password"
                className="form-input"
                placeholder="أعد كتابة كلمة المرور"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%', marginTop: 'var(--space-md)' }}
              disabled={loading}
              id="first-login-submit"
            >
              {loading ? (
                <div className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }}></div>
              ) : (
                'حفظ كلمة المرور'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
