import { useEffect, useRef } from 'react';

function IconDanger() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#EF4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <line x1="12" y1="8" x2="12" y2="12"/>
      <line x1="12" y1="16" x2="12.01" y2="16"/>
    </svg>
  );
}

function IconWarning() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
      <line x1="12" y1="9" x2="12" y2="13"/>
      <line x1="12" y1="17" x2="12.01" y2="17"/>
    </svg>
  );
}

function IconTrash() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#EF4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6"/>
      <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
      <line x1="10" y1="11" x2="10" y2="17"/>
      <line x1="14" y1="11" x2="14" y2="17"/>
    </svg>
  );
}

function IconInfo() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <line x1="12" y1="16" x2="12" y2="12"/>
      <line x1="12" y1="8" x2="12.01" y2="8"/>
    </svg>
  );
}

const iconMap = { danger: IconDanger, warning: IconWarning, trash: IconTrash, info: IconInfo };

const colorMap = {
  danger: {
    iconBg: 'linear-gradient(135deg, rgba(239, 68, 68, 0.15) 0%, rgba(239, 68, 68, 0.05) 100%)',
    iconBorder: 'rgba(239, 68, 68, 0.3)',
    titleColor: '#EF4444',
    btnBg: 'linear-gradient(135deg, #EF4444, #DC2626)',
    btnShadow: '0 4px 14px rgba(239, 68, 68, 0.4)',
    barColor: '#EF4444',
  },
  warning: {
    iconBg: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(245, 158, 11, 0.05) 100%)',
    iconBorder: 'rgba(245, 158, 11, 0.3)',
    titleColor: '#F59E0B',
    btnBg: 'linear-gradient(135deg, #F59E0B, #D97706)',
    btnShadow: '0 4px 14px rgba(245, 158, 11, 0.4)',
    barColor: '#F59E0B',
  },
  trash: {
    iconBg: 'linear-gradient(135deg, rgba(239, 68, 68, 0.15) 0%, rgba(239, 68, 68, 0.05) 100%)',
    iconBorder: 'rgba(239, 68, 68, 0.3)',
    titleColor: '#EF4444',
    btnBg: 'linear-gradient(135deg, #EF4444, #DC2626)',
    btnShadow: '0 4px 14px rgba(239, 68, 68, 0.4)',
    barColor: '#EF4444',
  },
  info: {
    iconBg: 'linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(59, 130, 246, 0.05) 100%)',
    iconBorder: 'rgba(59, 130, 246, 0.3)',
    titleColor: '#3B82F6',
    btnBg: 'linear-gradient(135deg, #3B82F6, #2563EB)',
    btnShadow: '0 4px 14px rgba(59, 130, 246, 0.4)',
    barColor: '#3B82F6',
  },
};

export default function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmText, cancelText, variant }) {
  const confirmRef = useRef(null);
  const overlayRef = useRef(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => confirmRef.current?.focus(), 100);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  const v = colorMap[variant] || colorMap.danger;
  const IconComponent = iconMap[variant] || iconMap.danger;
  const isDanger = variant === 'danger' || variant === 'trash';

  return (
    <div className="modal-overlay" onClick={onClose} ref={overlayRef}>
      <div
        className="modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '420px',
          overflow: 'hidden',
          padding: 0,
        }}
      >
        {/* Top accent bar */}
        <div style={{
          height: '4px',
          background: v.barColor,
        }} />

        <div style={{ padding: 'var(--space-xl) var(--space-xl) var(--space-lg)' }}>
          {/* Icon circle */}
          <div style={{
            width: '72px',
            height: '72px',
            borderRadius: '50%',
            background: v.iconBg,
            border: `2px solid ${v.iconBorder}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto var(--space-lg)',
            boxShadow: `0 0 24px ${v.iconBorder}`,
          }}>
            <IconComponent />
          </div>

          {/* Title */}
          <h3 style={{
            fontSize: '1.25rem',
            fontWeight: 800,
            marginBottom: '10px',
            color: 'var(--color-text)',
            textAlign: 'center',
          }}>
            {title || 'تأكيد الحذف'}
          </h3>

          {/* Message */}
          <p style={{
            fontSize: '0.925rem',
            color: 'var(--color-text-secondary)',
            lineHeight: 1.7,
            textAlign: 'center',
            marginBottom: 0,
            maxWidth: '320px',
            margin: '0 auto',
          }}>
            {message}
          </p>
        </div>

        {/* Buttons */}
        <div style={{
          padding: '0 var(--space-xl) var(--space-xl)',
          display: 'flex',
          gap: 'var(--space-md)',
          justifyContent: 'center',
        }}>
          <button
            ref={confirmRef}
            onClick={onConfirm}
            style={{
              background: v.btnBg,
              color: '#fff',
              border: 'none',
              padding: '12px 32px',
              borderRadius: 'var(--radius-md)',
              fontWeight: 700,
              fontSize: '0.925rem',
              cursor: 'pointer',
              boxShadow: v.btnShadow,
              transition: 'all 0.2s ease',
              flex: 1,
              maxWidth: '200px',
            }}
          >
            {confirmText || 'نعم، تأكيد'}
          </button>
          <button
            className="btn btn-secondary"
            onClick={onClose}
            style={{
              flex: 1,
              maxWidth: '200px',
            }}
          >
            {cancelText || 'إلغاء'}
          </button>
        </div>
      </div>
    </div>
  );
}