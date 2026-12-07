import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTheme } from '../contexts/ThemeContext';
import CryptoJS from 'crypto-js';

export default function LoginPage() {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();

    const cleanPhone = phone.trim();
    if (!cleanPhone || !password) {
      toast.error('الرجاء إدخال رقم الهاتف وكلمة المرور.');
      return;
    }

    setLoading(true);
    try {
      const phoneHash = CryptoJS.SHA256(cleanPhone).toString();
      const userData = await login(phoneHash, password);

      if (userData.is_first_login) {
        navigate('/first-login');
      } else {
        const routes = {
          super_admin: '/admin',
          receptionist: '/receptionist',
          montir: '/montir',
        };
        navigate(routes[userData.role] || '/');
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'حدث خطأ أثناء تسجيل الدخول.';
      toast.error(msg);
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
        <img src="/abdo.png" alt="Studio Setup" className="login-image" />
      </div>

      <div className="login-form-container">

        <div className="login-card">
          <div className="login-logo">
            <img src="/logo.png" alt="Rec Studio Logo" style={{ width: '60px', height: '60px', objectFit: 'contain', margin: '0 auto var(--space-md)' }} />
            <div className="login-logo-text">Rec Studio</div>
            <div className="login-logo-subtitle">نظام إدارة الاستوديو</div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="phone">رقم الهاتف</label>
              <input
                id="phone"
                type="tel"
                className="form-input"
                placeholder="01xxxxxxxxx"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                dir="ltr"
                style={{ textAlign: 'right' }}
                autoComplete="tel"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="password">كلمة المرور</label>
              <input
                id="password"
                type="password"
                className="form-input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%', marginTop: 'var(--space-md)' }}
              disabled={loading}
              id="login-submit"
            >
              {loading ? (
                <div className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }}></div>
              ) : (
                'تسجيل الدخول'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
