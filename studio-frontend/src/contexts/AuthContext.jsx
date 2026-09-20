import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('studio_user');
    if (!saved || saved === 'undefined') return null;
    try {
      return JSON.parse(saved);
    } catch {
      localStorage.removeItem('studio_user');
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('studio_token'));
  const [impersonator, setImpersonator] = useState(() => {
    const saved = localStorage.getItem('studio_impersonator');
    if (!saved || saved === 'undefined') return null;
    try {
      return JSON.parse(saved);
    } catch {
      localStorage.removeItem('studio_impersonator');
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Verify token on mount
  useEffect(() => {
    if (token) {
      api.get('/me')
        .then(res => {
          setUser(res.data.user);
          localStorage.setItem('studio_user', JSON.stringify(res.data.user));
        })
        .catch(() => {
          setUser(null);
          setToken(null);
          localStorage.removeItem('studio_token');
          localStorage.removeItem('studio_user');
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  // Poll notifications every 30s
  const fetchNotifications = useCallback(async () => {
    if (!token) return;
    try {
      const res = await api.get('/notifications');
      const list = res.data?.notifications;
      setNotifications(Array.isArray(list) ? list : []);
      setUnreadCount(Number(res.data?.unread_count) || 0);
    } catch (e) {
      // silently fail
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 30000);
      return () => clearInterval(interval);
    }
  }, [token, fetchNotifications]);

  const login = async (phoneHash, password) => {
    const res = await api.post('/login', { phone_hash: phoneHash, password });
    const { token: newToken, user: userData } = res.data;
    setToken(newToken);
    setUser(userData);
    localStorage.setItem('studio_token', newToken);
    localStorage.setItem('studio_user', JSON.stringify(userData));
    return userData;
  };

  const firstLoginChangePassword = async (newPassword, newPasswordConfirmation) => {
    await api.post('/first-login', {
      new_password: newPassword,
      new_password_confirmation: newPasswordConfirmation,
    });
    setUser(prev => ({ ...prev, is_first_login: false }));
    const updatedUser = { ...user, is_first_login: false };
    localStorage.setItem('studio_user', JSON.stringify(updatedUser));
  };

  const logout = async () => {
    try {
      await api.post('/logout');
    } catch (e) {
      // ignore
    }
    setUser(null);
    setToken(null);
    setImpersonator(null);
    localStorage.removeItem('studio_token');
    localStorage.removeItem('studio_user');
    localStorage.removeItem('studio_impersonator');
  };

  const roleHomePath = (role) => ({
    super_admin: '/admin',
    receptionist: '/receptionist',
    montir: '/montir',
  }[role] || '/login');

  const startImpersonation = async (targetUserId) => {
    const savedAdmin = {
      token: localStorage.getItem('studio_token'),
      user: JSON.parse(localStorage.getItem('studio_user') || 'null'),
    };
    if (!savedAdmin.token || !savedAdmin.user) {
      throw new Error('جلسة غير صالحة');
    }

    const res = await api.post(`/users/${targetUserId}/impersonate`);
    const { token: newToken, user: targetUser, impersonator: imp } = res.data;

    localStorage.setItem('studio_impersonator', JSON.stringify({
      token: savedAdmin.token,
      user: savedAdmin.user,
      impersonator: imp,
    }));
    setImpersonator({ token: savedAdmin.token, user: savedAdmin.user, impersonator: imp });

    setToken(newToken);
    setUser(targetUser);
    localStorage.setItem('studio_token', newToken);
    localStorage.setItem('studio_user', JSON.stringify(targetUser));

    return { user: targetUser, homePath: roleHomePath(targetUser.role) };
  };

  const stopImpersonation = async () => {
    const saved = localStorage.getItem('studio_impersonator');
    if (!saved) return null;

    let backup;
    try {
      backup = JSON.parse(saved);
    } catch {
      localStorage.removeItem('studio_impersonator');
      return null;
    }

    try {
      await api.post('/logout');
    } catch (e) {
      // ignore — revoke impersonation session if possible
    }

    setToken(backup.token);
    setUser(backup.user);
    setImpersonator(null);
    localStorage.setItem('studio_token', backup.token);
    localStorage.setItem('studio_user', JSON.stringify(backup.user));
    localStorage.removeItem('studio_impersonator');

    return { user: backup.user, homePath: roleHomePath(backup.user.role) };
  };

  const markNotificationRead = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    setNotifications((prev) =>
      (Array.isArray(prev) ? prev : []).map((n) => (n.id === id ? { ...n, is_read: true } : n)),
    );
    setUnreadCount(prev => Math.max(0, prev - 1));
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    setNotifications((prev) => (Array.isArray(prev) ? prev : []).map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  const refreshUser = useCallback(async () => {
    const res = await api.get('/me');
    setUser(res.data.user);
    localStorage.setItem('studio_user', JSON.stringify(res.data.user));
  }, []);

  const value = {
    user,
    token,
    loading,
    login,
    logout,
    firstLoginChangePassword,
    refreshUser,
    notifications,
    unreadCount,
    fetchNotifications,
    markNotificationRead,
    markAllRead,
    impersonator,
    isImpersonating: !!impersonator,
    startImpersonation,
    stopImpersonation,
    roleHomePath,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
