import { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../contexts/ToastContext';
import CryptoJS from 'crypto-js';
import { resolveClientAvatarUrl } from '../constants/avatars';

export default function ClientsPage() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [packages, setPackages] = useState([]);
  const [assignPackageClient, setAssignPackageClient] = useState(null);
  const [packageForm, setPackageForm] = useState({ package_id: '', discount: '', amount_paid: '' });
  const [assigningPackage, setAssigningPackage] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [clientAvatarFile, setClientAvatarFile] = useState(null);

  const [editingPackage, setEditingPackage] = useState(null);
  const [packageEditForm, setPackageEditForm] = useState({ amount_paid: '', total_hours: '', used_hours: '', total_price: '', discount: '' });

  const toast = useToast();

  const fetchClients = async () => {
    try {
      let url = '/clients';
      if (searchQuery) {
        url += `?search=${encodeURIComponent(searchQuery)}`;
      }
      const res = await api.get(url);
      setClients(res.data.data || res.data);
    } catch (e) {
      toast.error('خطأ في تحميل العملاء');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
    api.get('/packages').then(res => setPackages(res.data)).catch(() => {});
  }, []);

  const stats = useMemo(() => {
    const total = clients.length;
    const debtClients = clients.filter(c => Number(c.balance) > 0);
    const totalDebt = debtClients.reduce((s, c) => s + Number(c.balance), 0);
    const totalSpent = clients.reduce((s, c) => s + Number(c.total_spent || 0), 0);
    const totalPoints = clients.reduce((s, c) => s + Number(c.total_points || 0), 0);
    const activePackages = clients.reduce((s, c) => {
      return s + (c.client_packages?.filter(p => !p.is_completed && Number(p.total_hours) > Number(p.used_hours)).length || 0);
    }, 0);
    return { total, debtCount: debtClients.length, totalDebt, totalSpent, totalPoints, activePackages };
  }, [clients]);

  const openNew = () => {
    setEditingClient(null);
    setClientAvatarFile(null);
    setForm({ name: '', phone: '', notes: '' });
    setShowModal(true);
  };

  const openEdit = (client) => {
    setEditingClient(client);
    setClientAvatarFile(null);
    setForm({ name: client.name, phone: '', notes: client.notes || '' });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name) { toast.error('اسم العميل مطلوب'); return; }

    setSaving(true);
    try {
      if (editingClient) {
        if (clientAvatarFile) {
          const fd = new FormData();
          fd.append('name', form.name);
          fd.append('notes', form.notes || '');
          if (form.phone) {
            fd.append('phone', form.phone);
            fd.append('phone_hash', CryptoJS.SHA256(form.phone).toString());
          }
          fd.append('avatar', clientAvatarFile);
          await api.post(`/clients/${editingClient.id}`, fd);
        } else {
          const payload = { name: form.name, notes: form.notes };
          if (form.phone) {
            payload.phone = form.phone;
            payload.phone_hash = CryptoJS.SHA256(form.phone).toString();
          }
          await api.put(`/clients/${editingClient.id}`, payload);
        }
        toast.success('تم تحديث العميل بنجاح');
      } else {
        if (!form.phone) { toast.error('رقم الهاتف مطلوب'); setSaving(false); return; }
        if (clientAvatarFile) {
          const fd = new FormData();
          fd.append('name', form.name);
          fd.append('phone', form.phone);
          fd.append('phone_hash', CryptoJS.SHA256(form.phone).toString());
          fd.append('notes', form.notes || '');
          fd.append('avatar', clientAvatarFile);
          await api.post('/clients', fd);
        } else {
          await api.post('/clients', {
            name: form.name,
            phone: form.phone,
            phone_hash: CryptoJS.SHA256(form.phone).toString(),
            notes: form.notes,
          });
        }
        toast.success('تم إضافة العميل بنجاح');
      }
      setShowModal(false);
      setClientAvatarFile(null);
      fetchClients();
    } catch (err) {
      toast.error(err.response?.data?.message || 'حدث خطأ');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setConfirmDialog({
      title: 'حذف العميل',
      message: 'هل أنت متأكد من حذف هذا العميل؟ سيتم حذف جميع بياناته المرتبطة.',
      confirmText: 'نعم، احذف',
      variant: 'trash',
      onConfirm: async () => {
        try {
          await api.delete(`/clients/${id}`);
          toast.success('تم حذف العميل');
          fetchClients();
        } catch (e) {
          toast.error('خطأ في حذف العميل');
        }
        setConfirmDialog(null);
      }
    });
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setLoading(true);
    fetchClients();
  };

  const handleDeleteSession = (id) => {
    setConfirmDialog({
      title: 'حذف الجلسة',
      message: 'هل أنت متأكد من حذف هذه الجلسة؟ سيتم تعديل إنفاق ومديونية العميل.',
      confirmText: 'حذف',
      variant: 'trash',
      onConfirm: async () => {
        try {
          await api.delete(`/sessions/${id}`);
          toast.success('تم حذف الجلسة بنجاح');
          fetchClients();
        } catch (e) {
          toast.error('خطأ في حذف الجلسة');
        }
        setConfirmDialog(null);
      }
    });
  };

  const handleDeletePackage = (id) => {
    setConfirmDialog({
      title: 'حذف الباقة',
      message: 'هل أنت متأكد من حذف هذه الباقة الخاصة بالعميل؟ سيتم تعديل الرصيد تلقائياً.',
      confirmText: 'حذف',
      variant: 'trash',
      onConfirm: async () => {
        try {
          await api.delete(`/client-packages/${id}`);
          toast.success('تم حذف الباقة بنجاح');
          fetchClients();
        } catch (e) {
          toast.error('خطأ في حذف الباقة');
        }
        setConfirmDialog(null);
      }
    });
  };

  const openEditPackage = (pkg) => {
    setEditingPackage(pkg);
    setPackageEditForm({
      amount_paid: pkg.amount_paid,
      total_hours: pkg.total_hours,
      used_hours: pkg.used_hours,
      total_price: pkg.total_price,
      discount: pkg.discount ?? 0,
    });
  };

  const packageEffectivePrice = (pkg) =>
    Math.max(0, Number(pkg.total_price || 0) - Number(pkg.discount || 0));

  const handleEditPackageSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/client-packages/${editingPackage.id}`, packageEditForm);
      toast.success('تم تعديل الباقة بنجاح');
      setEditingPackage(null);
      fetchClients();
    } catch (e) {
      toast.error('خطأ في تعديل الباقة');
    }
  };

  if (loading) {
    return <SkeletonLoader />;
  }

  return (
    <div>
      <style>{`
        .client-card-name { font-size: 1.3rem !important; }
        .client-card-phone { font-size: 0.95rem !important; }
        .client-quick-stat-val { font-size: 1.25rem !important; }
        .client-financial-chip-label { font-size: 0.85rem !important; }
        .client-financial-chip-value { font-size: 1.1rem !important; }
        .client-quick-stat-lbl { font-size: 0.85rem !important; }
      `}</style>
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h2 className="page-title">إدارة العملاء</h2>
          <p className="page-subtitle">عرض وإدارة بيانات العملاء وإحصائياتهم المالية</p>
        </div>
        <button className="btn btn-primary" onClick={openNew} id="add-client-btn">
          + إضافة عميل
        </button>
      </div>

      {/* Stats Row */}
      <div className="client-stats-row">
        <div className="client-stat-card" style={{ borderRight: '3px solid #3B82F6' }}>
          <div className="client-stat-icon" style={{ background: 'rgba(59, 130, 246, 0.12)' }}>👥</div>
          <div className="client-stat-info">
            <div className="client-stat-value" style={{ color: '#3B82F6' }}>{stats.total}</div>
            <div className="client-stat-label">إجمالي العملاء</div>
          </div>
        </div>
        <div className="client-stat-card" style={{ borderRight: '3px solid #E11D48' }}>
          <div className="client-stat-icon" style={{ background: 'rgba(225, 29, 72, 0.12)' }}>⚠️</div>
          <div className="client-stat-info">
            <div className="client-stat-value" style={{ color: '#E11D48' }}>{stats.debtCount}</div>
            <div className="client-stat-label">عملاء مدينين</div>
          </div>
        </div>
        <div className="client-stat-card" style={{ borderRight: '3px solid #F59E0B' }}>
          <div className="client-stat-icon" style={{ background: 'rgba(245, 158, 11, 0.12)' }}>💰</div>
          <div className="client-stat-info">
            <div className="client-stat-value" style={{ color: '#F59E0B' }}>{stats.totalDebt.toLocaleString('ar-EG')} ج.م</div>
            <div className="client-stat-label">إجمالي الديون</div>
          </div>
        </div>
        <div className="client-stat-card" style={{ borderRight: '3px solid #10B981' }}>
          <div className="client-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.12)' }}>💵</div>
          <div className="client-stat-info">
            <div className="client-stat-value" style={{ color: '#10B981' }}>{stats.totalSpent.toLocaleString('ar-EG')} ج.م</div>
            <div className="client-stat-label">إجمالي الإنفاق</div>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="client-search-bar">
        <div className="form-group">
          <label className="form-label">بحث بالاسم أو رقم الهاتف</label>
          <input
            className="form-input"
            placeholder="ابحث هنا..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="client-search-actions">
          <button type="submit" className="btn btn-primary" style={{ minHeight: 42 }}>بحث</button>
          {searchQuery && (
            <button type="button" className="btn btn-ghost" onClick={() => { setSearchQuery(''); setLoading(true); setTimeout(fetchClients, 100); }}>
              إلغاء
            </button>
          )}
        </div>
      </form>

      {/* Client Cards */}
      {clients.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">👥</div>
            <div className="empty-state-text">لا يوجد عملاء بعد</div>
          </div>
        </div>
      ) : (
        <div className="client-cards-grid">
          {clients.map((client) => {
            const hasDebt = Number(client.balance) > 0;
            const activePkgs = client.client_packages?.filter(p => !p.is_completed && Number(p.total_hours) > Number(p.used_hours)) || [];
            const completedPkgs = client.client_packages?.filter(p => p.is_completed).length || 0;
            const totalSessions = client.sessions?.length || 0;
            const historyItems = [
              ...(client.sessions || []).map(s => ({ ...s, _type: 'session', _date: s.session_date })),
              ...(client.client_packages || []).map(p => ({ ...p, _type: 'package', _date: p.created_at }))
            ].sort((a, b) => new Date(b._date) - new Date(a._date));

            return (
              <div key={client.id} className={`client-card${hasDebt ? ' client-card--debt' : ''}`}>
                {/* Top Accent */}
                <div className="client-card-accent" style={{ background: hasDebt ? 'linear-gradient(90deg, #E11D48, #F59E0B)' : 'linear-gradient(90deg, #10B981, #3B82F6)' }} />

                {/* Header */}
                <div className="client-card-header">
                  <div className="client-avatar">
                    <img
                      src={resolveClientAvatarUrl(client)}
                      alt=""
                      draggable={false}
                      key={`${client.id}-${client.updated_at || ''}-${client.avatar_url || ''}`}
                    />
                  </div>
                  <div className="client-card-identity">
                    <div className="client-card-name">{client.name}</div>
                    <div className="client-card-phone">
                      {client.phone || '—'}
                    </div>
                  </div>
                  {Number(client.total_points) > 0 && (
                    <div className="client-card-points">💎 {client.total_points}</div>
                  )}
                </div>

                {/* Quick Stats Row */}
                <div className="client-quick-stats">
                  <div className="client-quick-stat">
                    <span className="client-quick-stat-icon">🎬</span>
                    <span className="client-quick-stat-val">{totalSessions}</span>
                    <span className="client-quick-stat-lbl">جلسة</span>
                  </div>
                  <div className="client-quick-stat-divider" />
                  <div className="client-quick-stat">
                    <span className="client-quick-stat-icon">📦</span>
                    <span className="client-quick-stat-val">{activePkgs.length}</span>
                    <span className="client-quick-stat-lbl">باقة نشطة</span>
                  </div>
                  <div className="client-quick-stat-divider" />
                  <div className="client-quick-stat">
                    <span className="client-quick-stat-icon">✅</span>
                    <span className="client-quick-stat-val">{completedPkgs}</span>
                    <span className="client-quick-stat-lbl">مكتملة</span>
                  </div>
                </div>

                {/* Financial Section */}
                <div className="client-card-financials">
                  <div className={`client-financial-chip${hasDebt ? ' client-financial-chip--debt' : ' client-financial-chip--clear'}`}>
                    <span className="client-financial-chip-icon">{hasDebt ? '⚠️' : '✅'}</span>
                    <span className="client-financial-chip-label">الديون</span>
                    <span className="client-financial-chip-value">
                      {hasDebt ? `${Number(client.balance).toLocaleString('ar-EG')} ج.م` : 'لا يوجد'}
                    </span>
                  </div>
                  <div className="client-financial-chip client-financial-chip--spending">
                    <span className="client-financial-chip-icon">💵</span>
                    <span className="client-financial-chip-label">الإنفاق</span>
                    <span className="client-financial-chip-value">{Number(client.total_spent).toLocaleString('ar-EG')} ج.م</span>
                  </div>
                </div>

                {/* Active Packages */}
                {activePkgs.length > 0 && (
                  <div className="client-packages-row">
                    {activePkgs.map(cp => (
                      <span key={cp.id} className="client-package-tag">
                        📦 {cp.package?.name} ({Number(cp.total_hours) - Number(cp.used_hours)} ساعة)
                      </span>
                    ))}
                  </div>
                )}

                {/* History */}
                {historyItems.length > 0 ? (
                  <div className="client-history">
                    <div className="client-history-title">
                      🎬 السجل <span className="client-history-count">{historyItems.length}</span>
                    </div>
                    <div className="client-history-list">
                      {historyItems.slice(0, 5).map((item, idx) => item._type === 'session' ? (
                        <div key={`s-${item.id}-${idx}`} className="client-history-item">
                          <div className="client-history-item-right">
                            <span className="client-history-item-dot" style={{ background: 'var(--color-primary)' }} />
                            <div>
                              <div className="client-history-item-title">
                                {item.client_package_id ? `مخصومة من ${item.clientPackage?.package?.name || 'الباقة'}` : (item.category?.name || 'غير محدد')}
                              </div>
                              <div className="client-history-item-date">
                                {new Date(item.session_date).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'Africa/Cairo' })}
                              </div>
                            </div>
                          </div>
                          <div className="client-history-item-meta" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                              <span style={{ color: 'var(--color-primary)', fontWeight: 700, fontSize: '12px' }}>⏱ {Number(item.duration_hours).toFixed(1)} س</span>
                              <span style={{ color: 'var(--color-success)', fontSize: '10px' }}>
                                {item.client_package_id ? 'مدفوعة بالباقة' : `${Number(item.total_price).toLocaleString('ar-EG')} ج.م`}
                              </span>
                            </div>
                            <button onClick={() => handleDeleteSession(item.id)} style={{ background: 'none', border: 'none', color: 'var(--color-error)', cursor: 'pointer', fontSize: '12px' }} title="حذف الجلسة">
                              حذف 🗑️
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div key={`p-${item.id}-${idx}`} className="client-history-item client-history-item--package">
                          <div className="client-history-item-right">
                            <span className="client-history-item-dot" style={{ background: '#38bdf8' }} />
                            <div>
                              <div className="client-history-item-title" style={{ color: '#38bdf8' }}>
                                📦 {item.package?.name || 'باقة'}
                              </div>
                              <div className="client-history-item-date">
                                {new Date(item.created_at).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'Africa/Cairo' })}
                              </div>
                            </div>
                          </div>
                          <div className="client-history-item-meta" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                              <span style={{ color: '#38bdf8', fontWeight: 700, fontSize: '12px' }}>
                                {packageEffectivePrice(item).toLocaleString('ar-EG')} ج.م
                                {Number(item.discount || 0) > 0 && (
                                  <span style={{ fontWeight: 600, fontSize: '10px', color: 'var(--color-text-secondary)', marginRight: '6px' }}>
                                    ({Number(item.total_price).toLocaleString('ar-EG')} − خصم {Number(item.discount).toLocaleString('ar-EG')})
                                  </span>
                                )}
                              </span>
                              <span style={{ color: 'var(--color-success)', fontSize: '10px' }}>
                                دفع: {Number(item.amount_paid).toLocaleString('ar-EG')} ج.م — متبقي: {Math.max(0, packageEffectivePrice(item) - Number(item.amount_paid || 0)).toLocaleString('ar-EG')} ج.م
                              </span>
                            </div>
                            <div style={{ display: 'flex', gap: '8px' }}>
                              <button onClick={() => openEditPackage(item)} style={{ background: 'none', border: 'none', color: 'var(--color-text-secondary)', cursor: 'pointer', fontSize: '12px' }} title="تعديل الباقة">
                                تعديل ✏️
                              </button>
                              <button onClick={() => handleDeletePackage(item.id)} style={{ background: 'none', border: 'none', color: 'var(--color-error)', cursor: 'pointer', fontSize: '12px' }} title="حذف الباقة">
                                حذف 🗑️
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                      {historyItems.length > 5 && (
                        <div className="client-history-more">+ {historyItems.length - 5} المزيد</div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="client-history-empty">
                    لا يوجد سجل جلسات أو باقات
                  </div>
                )}

                {/* Actions */}
                <div className="client-card-actions">
                  <button className="client-action-btn client-action-btn--package" onClick={() => { setAssignPackageClient(client); setPackageForm({ package_id: '', discount: '', amount_paid: '' }); }}>
                    <span>📦</span> باقة
                  </button>
                  <button className="client-action-btn client-action-btn--edit" onClick={() => openEdit(client)}>
                    <span>✏️</span> تعديل
                  </button>
                  <button className="client-action-btn client-action-btn--delete" onClick={() => handleDelete(client.id)}>
                    <span>🗑️</span> حذف
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal client-modal" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header with Decorative Background */}
            <div className={`client-modal-header${editingClient ? ' client-modal-header--edit' : ''}`}>
              <div className="client-modal-header-bg">
                <div className="client-modal-header-circle client-modal-header-circle--1" />
                <div className="client-modal-header-circle client-modal-header-circle--2" />
              </div>
              <div className="client-modal-header-content">
                <div className="client-modal-icon">
                  {editingClient ? '✏️' : '👤'}
                </div>
                <div>
                  <h3 className="client-modal-title">{editingClient ? 'تعديل بيانات العميل' : 'إضافة عميل جديد'}</h3>
                  <p className="client-modal-subtitle">{editingClient ? 'قم بتحديث بيانات العميل' : 'أدخل بيانات العميل الجديد'}</p>
                </div>
              </div>
              <button className="client-modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="client-modal-body">
                <div className="client-modal-field">
                  <div className="client-modal-field-icon">👤</div>
                  <div className="client-modal-field-content">
                    <label className="client-modal-label">اسم العميل</label>
                    <input className="client-modal-input" placeholder="مثال: أحمد محمد" value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} required />
                  </div>
                </div>
                <div className="client-modal-field">
                  <div className="client-modal-field-icon">📞</div>
                  <div className="client-modal-field-content">
                    <label className="client-modal-label">رقم الهاتف {editingClient && <span className="client-modal-hint">(اتركه فارغ لعدم التغيير)</span>}</label>
                    <input className="client-modal-input" placeholder="01xxxxxxxxx" value={form.phone} onChange={(e) => setForm({...form, phone: e.target.value})} dir="ltr" required={!editingClient} />
                  </div>
                </div>
                <div className="client-modal-field client-modal-field--full">
                  <div className="client-modal-field-icon">📝</div>
                  <div className="client-modal-field-content">
                    <label className="client-modal-label">ملاحظات</label>
                    <textarea className="client-modal-input client-modal-textarea" rows={3} placeholder="أي ملاحظات إضافية..." value={form.notes} onChange={(e) => setForm({...form, notes: e.target.value})} />
                  </div>
                </div>
                <div className="client-modal-field client-modal-field--full">
                  <div className="client-modal-field-icon">🖼️</div>
                  <div className="client-modal-field-content">
                    <label className="client-modal-label">صورة العميل (اختياري)</label>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="client-modal-input"
                      onChange={(e) => setClientAvatarFile(e.target.files?.[0] || null)}
                    />
                  </div>
                </div>
              </div>
              <div className="client-modal-footer">
                <button type="submit" className="client-modal-submit" disabled={saving}>
                  {saving ? <span className="client-modal-spinner" /> : null}
                  {saving ? 'جاري الحفظ...' : editingClient ? 'تحديث البيانات' : 'إضافة العميل'}
                </button>
                <button type="button" className="client-modal-cancel" onClick={() => setShowModal(false)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Package Assignment Modal */}
      {assignPackageClient && (
        <div className="modal-overlay" onClick={() => setAssignPackageClient(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">إضافة باقة للعميل: {assignPackageClient.name}</h3>
              <button className="modal-close" onClick={() => setAssignPackageClient(null)}>✕</button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              setAssigningPackage(true);
              try {
                await api.post('/client-packages', {
                  client_id: assignPackageClient.id,
                  package_id: packageForm.package_id,
                  discount: Number(packageForm.discount || 0),
                  amount_paid: Number(packageForm.amount_paid || 0)
                });
                toast.success('تمت إضافة الباقة للعميل بنجاح');
                setAssignPackageClient(null);
                fetchClients();
              } catch (err) {
                toast.error(err.response?.data?.message || 'خطأ في إضافة الباقة');
              } finally {
                setAssigningPackage(false);
              }
            }}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">اختر الباقة</label>
                  <select className="form-select" required value={packageForm.package_id} onChange={e => setPackageForm({...packageForm, package_id: e.target.value})}>
                    <option value="">-- يرجى الاختيار --</option>
                    {packages.filter(p => p.is_active).map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.total_hours} ساعة) - {p.price} ج.م</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">المبلغ المدفوع الان (من ثمن الباقة)</label>
                  <input type="number" step="0.01" className="form-input" value={packageForm.amount_paid} onChange={e => setPackageForm({...packageForm, amount_paid: e.target.value})} dir="ltr" />
                </div>
                <div className="form-group">
                  <label className="form-label">خصم على الباقة (اختياري)</label>
                  <input type="number" step="0.01" className="form-input" value={packageForm.discount} onChange={e => setPackageForm({...packageForm, discount: e.target.value})} dir="ltr" placeholder="0" />
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={assigningPackage}>
                  {assigningPackage ? 'جاري الإضافة...' : 'إضافة الباقة'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setAssignPackageClient(null)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Package Modal */}
      {editingPackage && (
        <div className="modal-overlay" onClick={() => setEditingPackage(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">تعديل الباقة: {editingPackage.package?.name}</h3>
              <button className="modal-close" onClick={() => setEditingPackage(null)}>✕</button>
            </div>
            <form onSubmit={handleEditPackageSubmit}>
              <div className="modal-body">
                <div style={{ padding: '10px', backgroundColor: 'var(--color-info-soft, rgba(59, 130, 246, 0.1))', color: 'var(--color-info, #3B82F6)', borderRadius: 'var(--radius-sm)', marginBottom: 'var(--space-md)', fontSize: '13px' }}>
                  ℹ️ أي تعديل هنا سيُطبق كاستثناء خاص بهذا العميل فقط، ولن يؤثر على الباقة الأساسية في النظام.
                </div>
                <div className="form-group">
                  <label className="form-label">إجمالي الساعات</label>
                  <input type="number" step="0.5" className="form-input" required value={packageEditForm.total_hours} onChange={e => setPackageEditForm({...packageEditForm, total_hours: e.target.value})} dir="ltr" />
                </div>
                <div className="form-group">
                  <label className="form-label">الساعات المستخدمة</label>
                  <input type="number" step="0.5" className="form-input" required value={packageEditForm.used_hours} onChange={e => setPackageEditForm({...packageEditForm, used_hours: e.target.value})} dir="ltr" />
                </div>
                <div className="form-group">
                  <label className="form-label">سعر الباقة الأساسي (قبل الخصم)</label>
                  <input type="number" step="0.01" className="form-input" required value={packageEditForm.total_price} onChange={e => setPackageEditForm({...packageEditForm, total_price: e.target.value})} dir="ltr" />
                </div>
                <div className="form-group">
                  <label className="form-label">خصم على الباقة</label>
                  <input type="number" step="0.01" min="0" className="form-input" value={packageEditForm.discount} onChange={e => setPackageEditForm({...packageEditForm, discount: e.target.value})} dir="ltr" placeholder="0" />
                </div>
                <div className="form-group">
                  <label className="form-label">المبلغ المدفوع</label>
                  <input type="number" step="0.01" className="form-input" required value={packageEditForm.amount_paid} onChange={e => setPackageEditForm({...packageEditForm, amount_paid: e.target.value})} dir="ltr" />
                </div>
                <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', padding: '8px 10px', background: 'var(--color-bg-muted, rgba(0,0,0,0.04))', borderRadius: 'var(--radius-sm)' }}>
                  الإجمالي بعد الخصم:{' '}
                  <strong dir="ltr">
                    {Math.max(0, Number(packageEditForm.total_price || 0) - Number(packageEditForm.discount || 0)).toLocaleString('ar-EG')} ج.م
                  </strong>
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary">حفظ التعديلات</button>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingPackage(null)}>إلغاء</button>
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
