import { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import { useToast } from '../contexts/ToastContext';
import { resolveClientAvatarUrl } from '../constants/avatars';

const AVATAR_COLORS = [
  '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6',
  '#EC4899', '#14B8A6', '#F97316', '#6366F1', '#DC2626',
];

function avatarColor(id) {
  return AVATAR_COLORS[(id - 1) % AVATAR_COLORS.length];
}

export default function ClientDebtsPage() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('balance_desc');
  const [paymentModal, setPaymentModal] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paying, setPaying] = useState(false);
  const [savingItem, setSavingItem] = useState(false);

  const toast = useToast();

  const fetchDebts = async () => {
    try {
      setLoading(true);
      const res = await api.get('/clients?debt_only=1');
      setClients(res.data.data || res.data);
    } catch (e) {
      toast.error('حدث خطأ أثناء جلب سجلات الديون');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDebts();
  }, []);

  const stats = useMemo(() => {
    const totalDebt = clients.reduce((s, c) => s + Math.abs(Number(c.balance)), 0);
    const maxDebt = clients.length > 0 ? Math.max(...clients.map(c => Math.abs(Number(c.balance)))) : 0;
    const avgDebt = clients.length > 0 ? totalDebt / clients.length : 0;
    const totalSessions = clients.reduce((s, c) => s + (c.sessions?.filter(s2 => Number(s2.remaining_amount) > 0).length || 0), 0);
    const totalPackages = clients.reduce((s, c) => s + (c.client_packages?.filter(p => Number(p.total_price) > Number(p.amount_paid)).length || 0), 0);
    return { totalDebt, maxDebt, avgDebt, totalSessions, totalPackages, clientCount: clients.length };
  }, [clients]);

  const sortedClients = useMemo(() => {
    let filtered = clients;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = clients.filter(c =>
        c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q))
      );
    }
    switch (sortBy) {
      case 'balance_desc':
        return [...filtered].sort((a, b) => Math.abs(Number(b.balance)) - Math.abs(Number(a.balance)));
      case 'balance_asc':
        return [...filtered].sort((a, b) => Math.abs(Number(a.balance)) - Math.abs(Number(b.balance)));
      case 'name_asc':
        return [...filtered].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
      default:
        return filtered;
    }
  }, [clients, searchQuery, sortBy]);

  const handlePayDebt = async (e) => {
    e.preventDefault();
    setPaying(true);
    try {
      await api.post(`/clients/${paymentModal.id}/pay-debt`, {
        amount: Number(paymentAmount)
      });
      toast.success('تم تسديد المبلغ وتقفيل حسابات العميل بنجاح');
      setPaymentModal(null);
      setPaymentAmount('');
      fetchDebts();
    } catch (err) {
      if (err.response?.status === 422) {
        toast.error(Object.values(err.response.data.errors)[0][0]);
      } else {
        toast.error('حدث خطأ أثناء تسديد الدين');
      }
    } finally {
      setPaying(false);
    }
  };

  const handleEditItemSubmit = async (e) => {
    e.preventDefault();
    setSavingItem(true);
    try {
      const isSession = editingItem.type === 'session';
      const endpoint = isSession ? `/sessions/${editingItem.id}` : `/client-packages/${editingItem.id}`;
      
      await api.put(endpoint, {
        total_price: Number(editingItem.total_price),
        amount_paid: Number(editingItem.amount_paid)
      });

      toast.success('تم تحديث البيانات المالية بنجاح');
      setEditingItem(null);
      fetchDebts();
    } catch (err) {
      toast.error('حدث خطأ أثناء التحديث');
    } finally {
      setSavingItem(false);
    }
  };

  function formatCurrency(num) {
    return Number(num).toLocaleString('ar-EG');
  }

  if (loading) return <SkeletonLoader />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">ديون العملاء</h2>
          <p className="page-subtitle">تتبع المتأخرات المالية والجلسات والباقات غير المسددة</p>
        </div>
      </div>

      {clients.length > 0 && (
        <div className="stat-grid" style={{ marginBottom: 'var(--space-xl)' }}>
          <div className="stat-card" style={{ background: 'linear-gradient(145deg, rgba(239, 68, 68, 0.15) 0%, rgba(220, 38, 38, 0.05) 100%)' }}>
            <div className="stat-icon" style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#EF4444' }}>
              💰
            </div>
            <div>
              <div className="stat-value" style={{ color: '#EF4444' }}>{formatCurrency(stats.totalDebt)}</div>
              <div className="stat-label">إجمالي الديون (ج.م)</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#F59E0B' }}>
              👥
            </div>
            <div>
              <div className="stat-value">{stats.clientCount}</div>
              <div className="stat-label">عملاء مديونين</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#3B82F6' }}>
              🎬
            </div>
            <div>
              <div className="stat-value">{stats.totalSessions}</div>
              <div className="stat-label">جلسات غير مسددة</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(139, 92, 246, 0.15)', color: '#8B5CF6' }}>
              📦
            </div>
            <div>
              <div className="stat-value">{stats.totalPackages}</div>
              <div className="stat-label">باقات غير مسددة</div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10B981' }}>
              📊
            </div>
            <div>
              <div className="stat-value">{formatCurrency(Math.round(stats.avgDebt))}</div>
              <div className="stat-label">متوسط الدين لكل عميل (ج.م)</div>
            </div>
          </div>
        </div>
      )}

      {clients.length > 0 && (
        <div className="client-search-bar" style={{ marginBottom: 'var(--space-xl)' }}>
          <div className="form-group" style={{ marginBottom: 0, flex: 2 }}>
            <input
              type="text"
              className="form-input"
              placeholder="بحث بالاسم أو رقم التلفون..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <select className="form-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="balance_desc">الأعلى ديناً</option>
              <option value="balance_asc">الأقل ديناً</option>
              <option value="name_asc">بالاسم (أبجدي)</option>
            </select>
          </div>
        </div>
      )}

      {clients.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">🎉</div>
            <div className="empty-state-text">لا توجد أي ديون متأخرة على العملاء حالياً!</div>
          </div>
        </div>
      ) : sortedClients.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">🔍</div>
            <div className="empty-state-text">لا توجد نتائج مطابقة للبحث</div>
          </div>
        </div>
      ) : (
        <div className="client-cards-grid">
          {sortedClients.map(client => {
            const unpaidPackages = client.client_packages?.filter(p => Number(p.total_price) > Number(p.amount_paid)) || [];
            const unpaidSessions = client.sessions?.filter(s => Number(s.remaining_amount) > 0) || [];
            const balance = Math.abs(Number(client.balance));
            const percentage = stats.maxDebt > 0 ? (balance / stats.maxDebt) * 100 : 0;
            const color = avatarColor(client.id);

            return (
              <div key={client.id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{
                  background: `linear-gradient(135deg, ${color}18 0%, ${color}08 100%)`,
                  borderBottom: `3px solid ${color}`,
                  padding: 'var(--space-lg)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div className="client-avatar">
                        <img src={resolveClientAvatarUrl(client)} alt="" draggable={false} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--color-text)' }}>{client.name}</div>
                        <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-sm)', direction: 'ltr', textAlign: 'right' }}>
                          {client.phone}
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'left' }}>
                      <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', fontWeight: 600, marginBottom: '2px' }}>إجمالي الدين</div>
                      <div style={{ fontWeight: 800, fontSize: '1.4rem', color: '#EF4444' }}>{formatCurrency(balance)} <span style={{ fontSize: '12px', fontWeight: 600 }}>ج.م</span></div>
                    </div>
                  </div>

                  <div style={{ marginTop: 'var(--space-md)', background: 'rgba(0,0,0,0.15)', borderRadius: 'var(--radius-full)', height: '6px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', borderRadius: 'var(--radius-full)', background: `linear-gradient(90deg, #EF4444, #F59E0B)`, width: `${Math.min(percentage, 100)}%`, transition: 'width 0.6s ease' }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '11px', color: 'var(--color-text-muted)' }}>
                    <span>{unpaidSessions.length} جلسة غير مسددة</span>
                    <span>{unpaidPackages.length} باقة غير مسددة</span>
                  </div>
                </div>

                <div style={{ padding: '0 var(--space-lg) var(--space-lg)' }}>
                  {(unpaidPackages.length > 0 || unpaidSessions.length > 0) && (
                    <div style={{ marginBottom: 'var(--space-md)' }}>
                      <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, color: 'var(--color-text-secondary)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        📋 تفاصيل المستحقات
                      </div>

                      {unpaidPackages.map(pkg => {
                        const pkgDebt = Number(pkg.total_price) - Number(pkg.amount_paid);
                        const pkgPaid = Number(pkg.amount_paid);
                        const pkgTotal = Number(pkg.total_price);
                        const pkgPct = pkgTotal > 0 ? (pkgPaid / pkgTotal) * 100 : 0;
                        return (
                          <div key={`pkg-${pkg.id}`} style={{
                            display: 'flex', alignItems: 'center', gap: '10px',
                            padding: '10px', borderRadius: 'var(--radius-md)',
                            background: 'rgba(139, 92, 246, 0.06)', border: '1px solid rgba(139, 92, 246, 0.12)',
                            marginBottom: '8px',
                          }}>
                            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(139, 92, 246, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', flexShrink: 0 }}>📦</div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{pkg.package?.name}</span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <button 
                                    className="btn-icon" 
                                    style={{ 
                                      width: '28px', height: '28px', 
                                      background: 'rgba(139, 92, 246, 0.15)', 
                                      border: '1px solid rgba(139, 92, 246, 0.3)',
                                      borderRadius: '8px',
                                      fontSize: '14px', 
                                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                                      cursor: 'pointer', transition: 'all 0.2s'
                                    }}
                                    onClick={() => setEditingItem({ type: 'package', ...pkg })}
                                    title="تعديل القيمة المالية"
                                  >✏️</button>
                                  <span style={{ fontWeight: 700, color: '#8B5CF6', fontSize: '0.9rem' }}>{formatCurrency(pkgDebt)} ج.م</span>
                                </span>
                              </div>
                              <div style={{ marginTop: '4px', background: 'rgba(139, 92, 246, 0.1)', borderRadius: 'var(--radius-full)', height: '4px', overflow: 'hidden' }}>
                                <div style={{ height: '100%', borderRadius: 'var(--radius-full)', background: '#8B5CF6', width: `${pkgPct}%`, transition: 'width 0.5s ease' }} />
                              </div>
                              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                                مدفوع {formatCurrency(pkgPaid)} من {formatCurrency(pkgTotal)} | {new Date(pkg.created_at).toLocaleDateString('ar-EG', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Africa/Cairo' })}
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {unpaidSessions.map(session => {
                        const sesDebt = Number(session.remaining_amount);
                        const sesPaid = Number(session.amount_paid);
                        const sesTotal = Number(session.total_price);
                        const sesPct = sesTotal > 0 ? (sesPaid / sesTotal) * 100 : 0;
                        return (
                          <div key={`ses-${session.id}`} style={{
                            display: 'flex', alignItems: 'center', gap: '10px',
                            padding: '10px', borderRadius: 'var(--radius-md)',
                            background: 'rgba(245, 158, 11, 0.06)', border: '1px solid rgba(245, 158, 11, 0.12)',
                            marginBottom: '8px',
                          }}>
                            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', flexShrink: 0 }}>🎬</div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{session.category?.name || 'بدون فئة'}</span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <button 
                                    className="btn-icon" 
                                    style={{ 
                                      width: '28px', height: '28px', 
                                      background: 'rgba(245, 158, 11, 0.15)', 
                                      border: '1px solid rgba(245, 158, 11, 0.3)',
                                      borderRadius: '8px',
                                      fontSize: '14px', 
                                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                                      cursor: 'pointer', transition: 'all 0.2s'
                                    }}
                                    onClick={() => setEditingItem({ type: 'session', ...session })}
                                    title="تعديل القيمة المالية"
                                  >✏️</button>
                                  <span style={{ fontWeight: 700, color: '#F59E0B', fontSize: '0.9rem' }}>{formatCurrency(sesDebt)} ج.م</span>
                                </span>
                              </div>
                              <div style={{ marginTop: '4px', background: 'rgba(245, 158, 11, 0.1)', borderRadius: 'var(--radius-full)', height: '4px', overflow: 'hidden' }}>
                                <div style={{ height: '100%', borderRadius: 'var(--radius-full)', background: '#F59E0B', width: `${sesPct}%`, transition: 'width 0.5s ease' }} />
                              </div>
                              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                                {new Date(session.session_date).toLocaleDateString('ar-EG', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Africa/Cairo' })} | {Number(session.duration_hours).toFixed(1)} ساعة
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {unpaidPackages.length === 0 && unpaidSessions.length === 0 && (
                    <div style={{
                      textAlign: 'center', padding: 'var(--space-md)', borderRadius: 'var(--radius-md)',
                      background: 'var(--color-background-soft)', color: 'var(--color-text-muted)', fontSize: '0.9rem',
                      marginBottom: 'var(--space-md)',
                    }}>
                      ديون متراكمة بدون بنود محددة
                    </div>
                  )}

                  <button
                    className="btn btn-primary"
                    style={{ width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}
                    onClick={() => setPaymentModal({ id: client.id, name: client.name, max_amount: balance })}
                  >
                    💳 تسديد جزء من الدين
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {paymentModal && (
        <div className="modal-overlay" onClick={() => setPaymentModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px' }}>
            <div className="modal-header">
              <h3 className="modal-title">💳 تسديد مستحقات العميل</h3>
              <button className="modal-close" onClick={() => setPaymentModal(null)}>✕</button>
            </div>
            <form onSubmit={handlePayDebt}>
              <div className="modal-body">
                <div style={{
                  textAlign: 'center', marginBottom: 'var(--space-lg)',
                  padding: 'var(--space-md)',
                  background: `linear-gradient(135deg, rgba(239, 68, 68, 0.08) 0%, rgba(245, 158, 11, 0.06) 100%)`,
                  borderRadius: 'var(--radius-lg)', border: '1px solid rgba(239, 68, 68, 0.15)',
                }}>
                  <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: '4px' }}>
                    العميل: <strong style={{ color: 'var(--color-text)' }}>{paymentModal.name}</strong>
                  </div>
                  <div style={{ fontSize: '2rem', fontWeight: 800, color: '#EF4444', lineHeight: 1.2 }}>
                    {formatCurrency(paymentModal.max_amount)} <span style={{ fontSize: '14px', fontWeight: 600 }}>ج.م</span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>إجمالي المديونية المستحقة</div>
                </div>
                <div className="form-group">
                  <label className="form-label">المبلغ المسدد الآن</label>
                  <input
                    type="number"
                    step="0.01"
                    max={paymentModal.max_amount}
                    className="form-input"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    required
                    dir="ltr"
                    autoFocus
                    placeholder="أدخل المبلغ..."
                  />
                  {paymentAmount && Number(paymentAmount) > 0 && (
                    <div style={{
                      marginTop: '10px', padding: '10px',
                      background: Number(paymentAmount) >= paymentModal.max_amount
                        ? 'rgba(16, 185, 129, 0.08)' : 'rgba(59, 130, 246, 0.08)',
                      border: `1px solid ${Number(paymentAmount) >= paymentModal.max_amount ? 'rgba(16, 185, 129, 0.2)' : 'rgba(59, 130, 246, 0.2)'}`,
                      borderRadius: 'var(--radius-md)', fontSize: '13px',
                      color: Number(paymentAmount) >= paymentModal.max_amount ? '#10B981' : '#3B82F6',
                      fontWeight: 600,
                    }}>
                      {Number(paymentAmount) >= paymentModal.max_amount
                        ? '✅ سيتم تسديد الدين بالكامل'
                        : `متبقي بعد الدفع: ${formatCurrency(Math.max(0, paymentModal.max_amount - Number(paymentAmount)))} ج.م`
                      }
                    </div>
                  )}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '-8px' }}>
                  💡 سيقوم النظام بتوزيع المبلغ تلقائياً لتسديد الفواتير الأقدم فالأحدث
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={paying}>
                  {paying ? 'جاري التسديد...' : '✅ تأكيد عملية الدفع'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setPaymentModal(null)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingItem && (
        <div className="modal-overlay" onClick={() => setEditingItem(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h3 className="modal-title">✏️ تعديل تفاصيل المستحق</h3>
              <button className="modal-close" onClick={() => setEditingItem(null)}>✕</button>
            </div>
            <form onSubmit={handleEditItemSubmit}>
              <div className="modal-body">
                <div style={{ marginBottom: 'var(--space-md)', padding: '10px', background: 'var(--color-background-soft)', borderRadius: 'var(--radius-md)', fontSize: '14px' }}>
                  البند: <strong>{editingItem.type === 'session' ? (editingItem.category?.name || 'جلسة') : (editingItem.package?.name || 'باقة')}</strong>
                </div>

                <div className="form-group">
                  <label className="form-label">إجمالي المبلغ (ج.م)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={editingItem.total_price}
                    onChange={(e) => setEditingItem({ ...editingItem, total_price: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">المبلغ المدفوع (ج.م)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={editingItem.amount_paid}
                    onChange={(e) => setEditingItem({ ...editingItem, amount_paid: e.target.value })}
                    required
                  />
                </div>

                <div style={{ padding: '10px', background: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.1)', borderRadius: 'var(--radius-md)', color: '#EF4444', fontWeight: 700, textAlign: 'center' }}>
                  الدين المتبقي: {formatCurrency(Math.max(0, Number(editingItem.total_price) - Number(editingItem.amount_paid)))} ج.م
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={savingItem}>
                  {savingItem ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingItem(null)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}