import { useState, useRef, useEffect, useMemo } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { resolveUserAvatarUrl, DEFAULT_CLIENT_AVATAR_URL } from '../constants/avatars';
import ErrorBoundary from './ErrorBoundary';

const DASHBOARD_PATHS = ['/admin', '/receptionist', '/montir'];

export default function AppLayout({ navItems, title, children }) {
  const {
    user,
    logout,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllRead,
    isImpersonating,
    impersonator,
    stopImpersonation,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('sidebar_collapsed') === 'true',
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [dismissedNotifIds, setDismissedNotifIds] = useState([]);

  const notifRef = useRef(null);
  const userMenuRef = useRef(null);

  const profilePath =
    user?.role === 'super_admin'
      ? '/admin/profile'
      : user?.role === 'receptionist'
        ? '/receptionist/profile'
        : user?.role === 'montir'
          ? '/montir/profile'
          : '/login';

  const roleLabel = {
    super_admin: 'مدير النظام',
    receptionist: 'موظف استقبال',
    montir: 'مونتير',
  };

  const adminName =
    impersonator?.user?.name || impersonator?.impersonator?.name || 'المدير';

  useEffect(() => {
    localStorage.setItem('sidebar_collapsed', sidebarCollapsed ? 'true' : 'false');
  }, [sidebarCollapsed]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setShowUserMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const safeNotifications = useMemo(
    () => (Array.isArray(notifications) ? notifications : []),
    [notifications],
  );

  const popupNotification = useMemo(
    () => safeNotifications.find((n) => !n.is_read && !dismissedNotifIds.includes(n.id)) || null,
    [safeNotifications, dismissedNotifIds],
  );

  const remainingUnreadCount = useMemo(
    () => safeNotifications.filter((n) => !n.is_read && !dismissedNotifIds.includes(n.id)).length,
    [safeNotifications, dismissedNotifIds],
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleStopImpersonation = async () => {
    const result = await stopImpersonation();
    if (result?.homePath) navigate(result.homePath);
  };

  const formatNotifTime = (dateStr) => {
    if (!dateStr) return '';
    try {
      return new Date(dateStr).toLocaleString('ar-EG', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const getNotificationTarget = (notif) => {
    const rolePrefix =
      user?.role === 'super_admin'
        ? '/admin'
        : user?.role === 'receptionist'
          ? '/receptionist'
          : user?.role === 'montir'
            ? '/montir'
            : null;
    if (!rolePrefix) return null;
    const data = notif?.data || {};
    if (data.task_id) return `${rolePrefix}/tasks`;
    if (data.booking_id) return `${rolePrefix}/bookings`;
    if (data.note_id) return `${rolePrefix}/notes`;
    return null;
  };

  const dismissNotificationPopup = async () => {
    if (!popupNotification) return;
    const id = popupNotification.id;
    setDismissedNotifIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    if (id) {
      try {
        await markNotificationRead(id);
      } catch {
        // ignore
      }
    }
  };

  const goToNotificationTarget = async () => {
    if (!popupNotification) return;
    const target = getNotificationTarget(popupNotification);
    await dismissNotificationPopup();
    if (target) {
      navigate(target);
    }
  };

  return (
    <div className="app-layout">
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      )}

      <aside
        className={`app-sidebar${sidebarCollapsed ? ' collapsed' : ''}${sidebarOpen ? ' open' : ''}`}
      >
        <div className="app-sidebar-brand">
          <img src="/logo.png" alt="Rec Studio" width={40} height={40} style={{ objectFit: 'contain' }} />
          <div>
            <div className="app-sidebar-brand-text">Rec Studio</div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
              نظام إدارة الاستوديو
            </div>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="إغلاق القائمة"
          >
            ✕
          </button>
        </div>

        <nav className="app-sidebar-nav">
          <div className="app-sidebar-section">
            <div className="app-sidebar-section-title">القائمة الرئيسية</div>
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={DASHBOARD_PATHS.includes(item.path)}
                className={({ isActive }) =>
                  `app-sidebar-link${isActive ? ' active' : ''}`
                }
                onClick={() => setSidebarOpen(false)}
              >
                <span className="app-sidebar-link-icon">{item.icon}</span>
                <span className="app-sidebar-link-text">{item.label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      </aside>

      <div className={`main-content${sidebarCollapsed ? ' expanded' : ''}`}>
        {isImpersonating && (
          <div className="impersonation-banner" role="status">
            <span>
              أنت تتصفح النظام كـ <strong>{user?.name}</strong>
              {user?.role ? ` (${roleLabel[user.role] || user.role})` : ''}
            </span>
            <button type="button" className="btn btn-secondary" onClick={handleStopImpersonation}>
              ↩ العودة لحساب {adminName}
            </button>
          </div>
        )}

        <header className="top-nav">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
            <button
              type="button"
              className="toggle-sidebar-btn"
              onClick={() => {
                if (window.innerWidth <= 768) {
                  setSidebarOpen((v) => !v);
                } else {
                  setSidebarCollapsed((v) => !v);
                }
              }}
              aria-label="القائمة الجانبية"
            >
              ☰
            </button>
            <h1 className="top-nav-title">{title}</h1>
          </div>

          <div className="top-nav-actions">
            <button
              type="button"
              className="toggle-sidebar-btn"
              onClick={toggleTheme}
              title="تغيير المظهر"
              aria-label="تغيير المظهر"
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>

            <div ref={notifRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="notification-bell"
                onClick={() => {
                  setShowNotifications((v) => !v);
                  setShowUserMenu(false);
                }}
                id="notification-bell"
                aria-label="الإشعارات"
              >
                🔔
                {unreadCount > 0 && (
                  <span className="notification-badge">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="notification-dropdown">
                  <div
                    style={{
                      padding: 'var(--space-md) var(--space-lg)',
                      borderBottom: '1px solid var(--color-border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontWeight: 700 }}>الإشعارات</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '4px 10px', fontSize: '12px' }}
                        onClick={markAllRead}
                      >
                        قراءة الكل
                      </button>
                    )}
                  </div>
                  {safeNotifications.length === 0 ? (
                    <div
                      style={{
                        padding: 'var(--space-lg)',
                        textAlign: 'center',
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      لا توجد إشعارات
                    </div>
                  ) : (
                    safeNotifications.map((n) => (
                      <div
                        key={n.id}
                        className={`notification-item${n.is_read ? '' : ' unread'}`}
                        onClick={() => {
                          if (!n.is_read) markNotificationRead(n.id);
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !n.is_read) markNotificationRead(n.id);
                        }}
                      >
                        <div className="notification-item-title">{String(n.title ?? '')}</div>
                        <div className="notification-item-message">{String(n.message ?? '')}</div>
                        <div className="notification-item-time">
                          {formatNotifTime(n.created_at)}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div ref={userMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="user-avatar user-avatar--photo"
                onClick={() => {
                  setShowUserMenu((v) => !v);
                  setShowNotifications(false);
                }}
                aria-expanded={showUserMenu}
                aria-haspopup="menu"
                title="الحساب"
              >
                <img
                  src={resolveUserAvatarUrl(user)}
                  alt=""
                  className="user-avatar-img"
                  draggable={false}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = DEFAULT_CLIENT_AVATAR_URL;
                  }}
                />
              </button>

              {showUserMenu && (
                <div className="user-menu-dropdown" role="menu">
                  <div
                    style={{
                      padding: 'var(--space-md) var(--space-lg)',
                      borderBottom: '1px solid var(--color-border)',
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>{user?.name}</div>
                    <div
                      style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}
                    >
                      {roleLabel[user?.role] || ''}
                    </div>
                  </div>
                  <NavLink
                    to={profilePath}
                    className={({ isActive }) =>
                      `user-menu-item${isActive ? ' active' : ''}`
                    }
                    role="menuitem"
                    onClick={() => setShowUserMenu(false)}
                  >
                    <span className="user-menu-item-icon">⚙️</span>
                    الملف الشخصي
                  </NavLink>
                  <button
                    type="button"
                    className="user-menu-item user-menu-item--danger"
                    role="menuitem"
                    onClick={async () => {
                      setShowUserMenu(false);
                      await handleLogout();
                    }}
                  >
                    <span className="user-menu-item-icon">🚪</span>
                    تسجيل الخروج
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="page-content">
          <ErrorBoundary>{children}</ErrorBoundary>
        </main>
      </div>

      {popupNotification && (() => {
        const typeMeta = {
          urgent: { icon: '🚨', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.3)' },
          error: { icon: '❌', color: '#EF4444', bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.3)' },
          warning: { icon: '⚠️', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(245, 158, 11, 0.3)' },
          success: { icon: '✅', color: '#10B981', bg: 'rgba(16, 185, 129, 0.12)', border: 'rgba(16, 185, 129, 0.3)' },
          info: { icon: '🔔', color: '#6366F1', bg: 'rgba(99, 102, 241, 0.12)', border: 'rgba(99, 102, 241, 0.3)' },
        }[popupNotification.type] || { icon: '🔔', color: '#6366F1', bg: 'rgba(99, 102, 241, 0.12)', border: 'rgba(99, 102, 241, 0.3)' };
        const targetPath = getNotificationTarget(popupNotification);

        return (
          <div className="modal-overlay" onClick={dismissNotificationPopup} style={{ zIndex: 2000 }}>
            <div
              className="modal"
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: 440,
                border: `1px solid ${typeMeta.border}`,
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.2)',
                animation: 'montirFadeSlideUp 0.3s cubic-bezier(0.22, 1, 0.36, 1) both',
              }}
            >
              <div className="modal-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '12px',
                      background: typeMeta.bg,
                      color: typeMeta.color,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '18px',
                      flexShrink: 0,
                    }}
                  >
                    {typeMeta.icon}
                  </span>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1rem' }}>{popupNotification.title || 'إشعار جديد'}</h3>
                    {popupNotification.created_at && (
                      <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                        {formatNotifTime(popupNotification.created_at)}
                      </div>
                    )}
                  </div>
                </div>
                {remainingUnreadCount > 1 && (
                  <span
                    className="badge"
                    style={{ background: typeMeta.bg, color: typeMeta.color, fontSize: '11px', fontWeight: 700 }}
                  >
                    {remainingUnreadCount} إشعارات جديدة
                  </span>
                )}
              </div>
              <div className="modal-body">
                <p style={{ margin: 0, lineHeight: 1.7, color: 'var(--color-text)' }}>
                  {popupNotification.message}
                </p>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={dismissNotificationPopup}>
                  تم الاطلاع
                </button>
                {targetPath && (
                  <button type="button" className="btn btn-primary" onClick={goToNotificationTarget}>
                    عرض التفاصيل ←
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
