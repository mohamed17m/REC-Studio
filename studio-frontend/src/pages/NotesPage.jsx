import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import ConfirmDialog from '../components/ConfirmDialog';
import SkeletonLoader from '../components/SkeletonLoader';

const ROLE_LABELS = {
  super_admin: 'مدير النظام',
  receptionist: 'استقبال',
  montir: 'مونتير',
};

const COLOR_OPTIONS = [
  { value: '#FEF3C7', label: 'أصفر' },
  { value: '#DBEAFE', label: 'أزرق' },
  { value: '#D1FAE5', label: 'أخضر' },
  { value: '#FCE7F3', label: 'وردي' },
  { value: '#EDE9FE', label: 'بنفسجي' },
  { value: '#FFEDD5', label: 'برتقالي' },
  { value: '#FEE2E2', label: 'أحمر' },
  { value: '#F3F4F6', label: 'رمادي' },
];

const defaultForm = () => ({
  id: null,
  body: '',
  color: '#FEF3C7',
  for_self_only: false,
  visible_user_ids: [],
});

function textColorForBg(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#1F2937' : '#F9FAFB';
}

export default function NotesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [notes, setNotes] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(defaultForm());
  const [confirmDialog, setConfirmDialog] = useState(null);

  const load = async () => {
    try {
      const [notesRes, usersRes] = await Promise.all([
        api.get('/notes'),
        api.get('/notes/assignable-users'),
      ]);
      setNotes(notesRes.data.data || []);
      setEmployees(usersRes.data.users || []);
    } catch {
      toast.error('خطأ في تحميل الملاحظات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setForm(defaultForm());
    setShowModal(true);
  };

  const openEdit = (note) => {
    const visible = note.visible_to || [];
    const forSelfOnly = visible.length === 0;
    setForm({
      id: note.id,
      body: note.body,
      color: note.color || '#FEF3C7',
      for_self_only: forSelfOnly,
      visible_user_ids: forSelfOnly ? [] : visible.map((u) => u.id),
    });
    setShowModal(true);
  };

  const toggleUser = (id) => {
    setForm((prev) => {
      const ids = prev.visible_user_ids.includes(id)
        ? prev.visible_user_ids.filter((x) => x !== id)
        : [...prev.visible_user_ids, id];
      return { ...prev, visible_user_ids: ids };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.body.trim()) {
      toast.error('اكتب نص الملاحظة');
      return;
    }
    if (!form.for_self_only && form.visible_user_ids.length === 0) {
      toast.error('اختر موظفاً واحداً على الأقل أو فعّل «ملاحظة لي فقط»');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        body: form.body.trim(),
        color: form.color,
        for_self_only: form.for_self_only,
        visible_user_ids: form.for_self_only ? [] : form.visible_user_ids,
      };
      if (form.id) {
        await api.put(`/notes/${form.id}`, payload);
        toast.success('تم تحديث الملاحظة');
      } else {
        await api.post('/notes', payload);
        toast.success('تم إنشاء الملاحظة');
      }
      setShowModal(false);
      setForm(defaultForm());
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'خطأ في الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (note) => {
    setConfirmDialog({
      title: 'حذف الملاحظة',
      message: 'هل أنت متأكد من حذف هذه الملاحظة؟',
      confirmText: 'حذف',
      variant: 'trash',
      onConfirm: async () => {
        try {
          await api.delete(`/notes/${note.id}`);
          toast.success('تم الحذف');
          load();
        } catch (err) {
          toast.error(err.response?.data?.message || 'خطأ في الحذف');
        }
      },
    });
  };

  const canEdit = (note) => note.created_by === user?.id;
  const canDelete = (note) => note.created_by === user?.id || user?.role === 'super_admin';

  if (loading) return <SkeletonLoader />;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-lg)', flexWrap: 'wrap', gap: '12px' }}>
        <p style={{ color: 'var(--color-text-muted)', margin: 0, fontSize: '14px' }}>
          اكتب ملاحظة خاصة لك أو شاركها مع موظفين محددين
        </p>
        <button type="button" className="btn btn-primary" onClick={openCreate}>+ ملاحظة جديدة</button>
      </div>

      {notes.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon">📝</div>
          <div className="empty-state-text">لا توجد ملاحظات بعد</div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 'var(--space-md)',
          }}
        >
          {notes.map((note) => {
            const fg = textColorForBg(note.color || '#FEF3C7');
            const visible = note.visible_to || [];
            return (
              <div
                key={note.id}
                className="card"
                style={{
                  background: note.color || '#FEF3C7',
                  color: fg,
                  border: `2px solid ${note.color}`,
                  padding: 'var(--space-md)',
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: '160px',
                }}
              >
                <p style={{ flex: 1, whiteSpace: 'pre-wrap', margin: '0 0 12px', lineHeight: 1.6 }}>{note.body}</p>
                <div style={{ fontSize: '12px', opacity: 0.85, marginBottom: '8px' }}>
                  <div>بواسطة: <strong>{note.author?.name}</strong> ({ROLE_LABELS[note.author?.role] || note.author?.role})</div>
                  <div style={{ marginTop: '6px' }}>
                    يظهر لـ: {visible.length === 0 ? 'أنا فقط' : visible.map((u) => u.name).join('، ')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                  {canEdit(note) && (
                    <button type="button" className="btn btn-sm" style={{ background: 'rgba(0,0,0,0.08)', color: fg }} onClick={() => openEdit(note)}>تعديل</button>
                  )}
                  {canDelete(note) && (
                    <button type="button" className="btn btn-sm" style={{ background: 'rgba(239,68,68,0.2)', color: '#B91C1C' }} onClick={() => handleDelete(note)}>حذف</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{form.id ? 'تعديل ملاحظة' : 'ملاحظة جديدة'}</h3>
              <button type="button" className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">نص الملاحظة</label>
                  <textarea className="form-input" rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">لون الملاحظة</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {COLOR_OPTIONS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        title={c.label}
                        onClick={() => setForm({ ...form, color: c.value })}
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: '8px',
                          background: c.value,
                          border: form.color === c.value ? '3px solid var(--color-primary)' : '2px solid var(--color-border)',
                          cursor: 'pointer',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div className="form-group">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', marginBottom: '12px' }}>
                    <input
                      type="checkbox"
                      checked={form.for_self_only}
                      onChange={(e) => setForm({
                        ...form,
                        for_self_only: e.target.checked,
                        visible_user_ids: e.target.checked ? [] : form.visible_user_ids,
                      })}
                    />
                    <span className="form-label" style={{ marginBottom: 0 }}>ملاحظة لي فقط (خاصة)</span>
                  </label>
                  {!form.for_self_only && (
                  <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>يظهر للموظفين</label>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setForm((p) => ({
                        ...p,
                        visible_user_ids: p.visible_user_ids.length === employees.length
                          ? []
                          : employees.map((e) => e.id),
                      }))}
                    >
                      {form.visible_user_ids.length === employees.length ? 'إلغاء الكل' : 'تحديد الكل'}
                    </button>
                  </div>
                  <div
                    style={{
                      maxHeight: '200px',
                      overflowY: 'auto',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-md)',
                      padding: '8px',
                    }}
                  >
                    {employees.map((emp) => (
                      <label
                        key={emp.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '8px',
                          cursor: 'pointer',
                          borderRadius: 'var(--radius-sm)',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={form.visible_user_ids.includes(emp.id)}
                          onChange={() => toggleUser(emp.id)}
                        />
                        <span>{emp.name}</span>
                        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                          ({ROLE_LABELS[emp.role] || emp.role})
                        </span>
                      </label>
                    ))}
                  </div>
                  </>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'جاري...' : 'حفظ'}</button>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDialog && (
        <ConfirmDialog
          open
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmText={confirmDialog.confirmText}
          variant={confirmDialog.variant}
          onClose={() => setConfirmDialog(null)}
          onConfirm={async () => {
            await confirmDialog.onConfirm();
            setConfirmDialog(null);
          }}
        />
      )}
    </div>
  );
}
