import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../contexts/ToastContext';
import CryptoJS from 'crypto-js';
import { resolveUserAvatarUrl } from '../constants/avatars';
import { useAuth } from '../contexts/AuthContext';

export default function UsersPage() {
  const { user: authUser, startImpersonation, isImpersonating } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [userToEdit, setUserToEdit] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [form, setForm] = useState({
    name: '', phone: '', email: '', role: 'montir', password: '',
    base_salary: '', salary_due_day: 1,
  });
  const toast = useToast();

  const fetchUsers = async () => {
    try {
      const res = await api.get('/users');
      setUsers(res.data);
    } catch (e) {
      toast.error('خطأ في تحميل المستخدمين');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name || !form.phone || (!userToEdit && !form.password)) {
      toast.error('الاسم، الهاتف، وكلمة المرور مطلوبين'); return;
    }

    setSaving(true);
    try {
      if (userToEdit) {
        if (avatarFile) {
          const fd = new FormData();
          fd.append('name', form.name);
          fd.append('phone', form.phone);
          if (form.email) fd.append('email', form.email);
          fd.append('role', form.role);
          fd.append('base_salary', String(form.base_salary ? Number(form.base_salary) : 0));
          fd.append('salary_due_day', String(form.salary_due_day ? Number(form.salary_due_day) : 1));
          fd.append('avatar', avatarFile);
          await api.post(`/users/${userToEdit.id}`, fd);
        } else {
          await api.patch(`/users/${userToEdit.id}`, {
            name: form.name,
            phone: form.phone,
            email: form.email || null,
            role: form.role,
            base_salary: form.base_salary ? Number(form.base_salary) : 0,
            salary_due_day: form.salary_due_day ? Number(form.salary_due_day) : 1,
          });
        }
        toast.success('تم تحديث بيانات المستخدم بنجاح');
      } else {
        if (avatarFile) {
          const fd = new FormData();
          fd.append('name', form.name);
          fd.append('phone', form.phone);
          fd.append('phone_hash', CryptoJS.SHA256(form.phone).toString());
          if (form.email) fd.append('email', form.email);
          fd.append('role', form.role);
          fd.append('password', form.password);
          fd.append('base_salary', String(form.base_salary ? Number(form.base_salary) : 0));
          fd.append('salary_due_day', String(form.salary_due_day ? Number(form.salary_due_day) : 1));
          fd.append('avatar', avatarFile);
          await api.post('/users', fd);
        } else {
          await api.post('/users', {
            name: form.name,
            phone: form.phone,
            phone_hash: CryptoJS.SHA256(form.phone).toString(),
            email: form.email || null,
            role: form.role,
            password: form.password,
            base_salary: form.base_salary ? Number(form.base_salary) : 0,
            salary_due_day: form.salary_due_day ? Number(form.salary_due_day) : 1,
          });
        }
        toast.success('تم إنشاء المستخدم بنجاح');
      }
      setShowModal(false);
      setUserToEdit(null);
      setAvatarFile(null);
      setForm({ name: '', phone: '', email: '', role: 'montir', password: '', base_salary: '', salary_due_day: 1 });
      fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'حدث خطأ');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (user) => {
    setUserToEdit(user);
    setAvatarFile(null);
    setForm({
      name: user.name,
      phone: user.phone || '',
      email: user.email || '',
      role: user.role || 'montir',
      password: '',
      base_salary: user.base_salary || '',
      salary_due_day: user.salary_due_day || 1,
    });
    setShowModal(true);
  };

  const openNewUserModal = () => {
    setUserToEdit(null);
    setAvatarFile(null);
    setForm({ name: '', phone: '', email: '', role: 'montir', password: '', base_salary: '', salary_due_day: 1 });
    setShowModal(true);
  };

  const toggleActive = async (user) => {
    try {
      await api.patch(`/users/${user.id}`, { is_active: !user.is_active });
      toast.success(user.is_active ? 'تم تعطيل المستخدم' : 'تم تفعيل المستخدم');
      fetchUsers();
    } catch (e) {
      toast.error('خطأ في التحديث');
    }
  };

  const handleImpersonate = async (target) => {
    if (isImpersonating) {
      toast.error('أنهِ جلسة الانتحال الحالية أولاً');
      return;
    }
    try {
      const { homePath } = await startImpersonation(target.id);
      toast.success(`تم الدخول كـ ${target.name}`);
      navigate(homePath);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'تعذّر الدخول');
    }
  };

  const handleDelete = async (id) => {
    setConfirmDialog({
      title: 'حذف المستخدم',
      message: 'هل أنت متأكد من حذف هذا المستخدم؟ لا يمكن التراجع عن هذا الإجراء.',
      confirmText: 'نعم، احذف',
      variant: 'trash',
      onConfirm: async () => {
        try {
          await api.delete(`/users/${id}`);
          toast.success('تم حذف المستخدم');
          fetchUsers();
        } catch (err) {
          toast.error(err.response?.data?.message || 'خطأ في الحذف');
        }
        setConfirmDialog(null);
      }
    });
  };

  const roleLabels = {
    super_admin: 'مدير النظام',
    receptionist: 'موظف استقبال',
    montir: 'مونتير',
  };

  const superAdminCount = users.filter((u) => u.role === 'super_admin').length;

  if (loading) {
    return <SkeletonLoader />;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">إدارة المستخدمين</h2>
          <p className="page-subtitle">إدارة حسابات المستخدمين والصلاحيات</p>
        </div>
        <button className="btn btn-primary" onClick={openNewUserModal} id="add-user-btn">
          + مستخدم جديد
        </button>
      </div>

      {users.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">👤</div>
            <div className="empty-state-text">لا يوجد مستخدمين</div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: 'var(--space-lg)' }}>
          {users.map(u => (
            <div key={u.id} className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: 'var(--space-lg)' }}>
              <div style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--space-md)' }}>
                <span className="badge badge-confirmed" style={{ fontSize: '13px' }}>{roleLabels[u.role]}</span>
                <span className={`badge ${u.is_active ? 'badge-completed' : 'badge-cancelled'}`}>
                  {u.is_active ? 'فعال' : 'معطل'}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)', marginBottom: 'var(--space-md)' }}>
                <img
                  src={resolveUserAvatarUrl(u)}
                  alt=""
                  style={{
                    width: '56px', height: '56px', borderRadius: '14px', objectFit: 'cover',
                    border: '1px solid var(--color-border)', flexShrink: 0,
                  }}
                />
                <div style={{ fontWeight: 700, fontSize: '1.2rem', color: 'var(--color-text)', lineHeight: 1.3 }}>
                  {u.name}
                </div>
              </div>
              
              <div style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)', marginBottom: 'var(--space-lg)', direction: 'ltr', textAlign: 'right' }}>
                {u.phone} {u.email ? ` | ${u.email}` : ''}
              </div>

              <div style={{ flex: 1 }}></div>

              <div style={{ background: 'var(--color-background-soft)', padding: 'var(--space-md)', borderRadius: 'var(--radius-md)', fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: 'var(--space-lg)', display: 'flex', justifyContent: 'space-between' }}>
                <div>تسجيل الدخول الأول:</div>
                <div style={{ fontWeight: 'bold' }}>{u.is_first_login ? '❌ لم يتم' : '✅ تم'}</div>
              </div>

              <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'auto', flexWrap: 'wrap' }}>
                {u.is_active && u.id !== authUser?.id && u.role !== 'super_admin' && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ flex: '1 1 100%' }}
                    onClick={() => handleImpersonate(u)}
                    title="انتحال شخصية — عرض النظام كما يراه الموظف"
                  >
                    👤 دخول كـ {u.name.split(' ')[0]}
                  </button>
                )}
                <button className={u.is_active ? "btn btn-secondary" : "btn btn-primary"} style={{ flex: 1 }} onClick={() => toggleActive(u)}>
                  {u.is_active ? '🚫 تعطيل الحساب' : '✅ تفعيل الحساب'}
                </button>
                <button className="btn btn-secondary" onClick={() => handleEdit(u)} title="تعديل البيانات">✏️</button>
                {(u.role !== 'super_admin' || (superAdminCount > 1 && u.id !== authUser?.id)) && (
                  <button className="btn btn-danger" onClick={() => handleDelete(u.id)} title="حذف">🗑️</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{userToEdit ? 'تعديل بيانات المستخدم' : 'مستخدم جديد'}</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">الاسم</label>
                  <input className="form-input" value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label className="form-label">رقم الهاتف</label>
                  <input className="form-input" value={form.phone} onChange={(e) => setForm({...form, phone: e.target.value})} dir="ltr" required />
                </div>
                <div className="form-group">
                  <label className="form-label">البريد الإلكتروني (اختياري)</label>
                  <input className="form-input" type="email" value={form.email} onChange={(e) => setForm({...form, email: e.target.value})} dir="ltr" />
                </div>
                <div className="form-group">
                  <label className="form-label">الدور</label>
                  <select className="form-select" value={form.role} onChange={(e) => setForm({...form, role: e.target.value})}>
                    <option value="montir">مونتير</option>
                    <option value="receptionist">موظف استقبال</option>
                    <option value="super_admin">مدير النظام</option>
                  </select>
                </div>
                {(form.role === 'montir' || form.role === 'receptionist') && (
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">الراتب الأساسي (ج.م)</label>
                      <input type="number" step="0.01" className="form-input" value={form.base_salary} onChange={(e) => setForm({...form, base_salary: e.target.value})} dir="ltr" placeholder="0" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">يوم قبض الراتب</label>
                      <select className="form-select" value={form.salary_due_day} onChange={(e) => setForm({...form, salary_due_day: e.target.value})}>
                        {[1,5,10,15,20,25,28].map(d => <option key={d} value={d}>يوم {d}</option>)}
                      </select>
                    </div>
                  </div>
                )}
                {!userToEdit && (
                  <div className="form-group">
                    <label className="form-label">كلمة المرور المؤقتة</label>
                    <input className="form-input" type="password" value={form.password} onChange={(e) => setForm({...form, password: e.target.value})} required />
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">صورة الملف الشخصي (اختياري)</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="form-input"
                    onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'جاري...' : (userToEdit ? 'تحديث البيانات' : 'إنشاء')}</button>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {confirmDialog && (
        <ConfirmDialog
          open={true}
          onClose={() => setConfirmDialog(null)}
          onConfirm={confirmDialog.onConfirm}
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmText={confirmDialog.confirmText}
          variant={confirmDialog.variant}
        />
      )}
    </div>
  );
}
