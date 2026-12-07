import { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import { useToast } from '../contexts/ToastContext';
import { resolveClientAvatarUrl } from '../constants/avatars';

const Icons = {
  Wallet: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
      <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
    </svg>
  ),
  Users: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  Session: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M7 3v18" />
      <path d="M3 7.5h4" />
      <path d="M3 12h18" />
      <path d="M3 16.5h4" />
      <path d="M17 3v18" />
      <path d="M17 7.5h4" />
      <path d="M17 16.5h4" />
    </svg>
  ),
  Package: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m7.5 4.27 9 5.15" />
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </svg>
  ),
  Chart: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3v18h18" />
      <path d="m19 9-5 5-4-4-3 3" />
    </svg>
  ),
  Search: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  ),
  Close: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  ),
  Refresh: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </svg>
  ),
  Grid: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="7" height="7" x="3" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="14" rx="1" />
      <rect width="7" height="7" x="3" y="14" rx="1" />
    </svg>
  ),
  List: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="8" x2="21" y1="6" y2="6" />
      <line x1="8" x2="21" y1="12" y2="12" />
      <line x1="8" x2="21" y1="18" y2="18" />
      <line x1="3" x2="3.01" y1="6" y2="6" />
      <line x1="3" x2="3.01" y1="12" y2="12" />
      <line x1="3" x2="3.01" y1="18" y2="18" />
    </svg>
  ),
  Phone: () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  ),
  Edit: () => (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    </svg>
  ),
  CreditCard: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <line x1="2" x2="22" y1="10" y2="10" />
    </svg>
  ),
  Receipt: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
      <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
      <path d="M12 17.5v-11" />
    </svg>
  ),
};

function formatCurrency(num) {
  return Number(num).toLocaleString('ar-EG');
}

function formatDate(value) {
  return new Date(value).toLocaleDateString('ar-EG', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Africa/Cairo',
  });
}

export default function ClientDebtsPage() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'sessions' | 'packages'
  const [sortBy, setSortBy] = useState('balance_desc');
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'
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
    } catch {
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
    const avgDebt = clients.length > 0 ? totalDebt / clients.length : 0;
    const totalSessions = clients.reduce(
      (s, c) => s + (c.sessions?.filter((s2) => Number(s2.remaining_amount) > 0).length || 0),
      0
    );
    const totalPackages = clients.reduce(
      (s, c) => s + (c.client_packages?.filter((p) => Number(p.total_price) > Number(p.amount_paid)).length || 0),
      0
    );
    return { totalDebt, avgDebt, totalSessions, totalPackages, clientCount: clients.length };
  }, [clients]);

  const sortedClients = useMemo(() => {
    let filtered = clients;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(
        (c) => c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q))
      );
    }

    if (typeFilter === 'sessions') {
      filtered = filtered.filter((c) => c.sessions?.some((s) => Number(s.remaining_amount) > 0));
    } else if (typeFilter === 'packages') {
      filtered = filtered.filter((c) =>
        c.client_packages?.some((p) => Number(p.total_price) > Number(p.amount_paid))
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
  }, [clients, searchQuery, typeFilter, sortBy]);

  const handleCopyPhone = (phone) => {
    if (!phone) return;
    navigator.clipboard?.writeText(phone);
    toast.success('تم نسخ رقم الهاتف');
  };

  const openPaymentModal = (client) => {
    setPaymentAmount('');
    setPaymentModal({
      id: client.id,
      name: client.name,
      avatar: resolveClientAvatarUrl(client),
      max_amount: Math.abs(Number(client.balance)),
    });
  };

  const handlePayDebt = async (e) => {
    e.preventDefault();
    setPaying(true);
    try {
      await api.post(`/clients/${paymentModal.id}/pay-debt`, {
        amount: Number(paymentAmount),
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
        amount_paid: Number(editingItem.amount_paid),
      });

      toast.success('تم تحديث البيانات المالية بنجاح');
      setEditingItem(null);
      fetchDebts();
    } catch {
      toast.error('حدث خطأ أثناء التحديث');
    } finally {
      setSavingItem(false);
    }
  };

  if (loading) return <SkeletonLoader />;

  return (
    <div className="debts-page">
      {/* Header */}
      <div className="debts-header">
        <div>
          <div className="debts-title-row">
            <h2 className="page-title">ديون العملاء</h2>
            {clients.length > 0 && (
              <span className="debts-count-pill">
                {stats.clientCount} {stats.clientCount === 1 ? 'عميل' : 'عملاء'}
              </span>
            )}
          </div>
          <p className="page-subtitle">تتبع المتأخرات المالية والجلسات والباقات غير المسددة</p>
        </div>

        <div className="debts-header-actions">
          <button type="button" className="debts-refresh-btn" onClick={fetchDebts} title="تحديث البيانات">
            <Icons.Refresh />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      {clients.length > 0 && (
        <div className="debts-kpi-grid">
          <div className="debts-kpi-card debts-kpi-card--hero">
            <div className="debts-kpi-icon" style={{ background: 'rgba(239, 68, 68, 0.14)', color: '#EF4444' }}>
              <Icons.Wallet />
            </div>
            <div className="debts-kpi-body">
              <div className="debts-kpi-label">إجمالي الديون المستحقة</div>
              <div className="debts-kpi-value">
                {formatCurrency(stats.totalDebt)}
                <span className="debts-kpi-unit">ج.م</span>
              </div>
            </div>
          </div>

          <div className="debts-kpi-card">
            <div className="debts-kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.14)', color: '#F59E0B' }}>
              <Icons.Users />
            </div>
            <div className="debts-kpi-body">
              <div className="debts-kpi-label">عملاء مديونين</div>
              <div className="debts-kpi-value">{formatCurrency(stats.clientCount)}</div>
            </div>
          </div>

          <div className="debts-kpi-card">
            <div className="debts-kpi-icon" style={{ background: 'rgba(59, 130, 246, 0.14)', color: '#3B82F6' }}>
              <Icons.Session />
            </div>
            <div className="debts-kpi-body">
              <div className="debts-kpi-label">جلسات غير مسددة</div>
              <div className="debts-kpi-value">{formatCurrency(stats.totalSessions)}</div>
            </div>
          </div>

          <div className="debts-kpi-card">
            <div className="debts-kpi-icon" style={{ background: 'rgba(139, 92, 246, 0.14)', color: '#8B5CF6' }}>
              <Icons.Package />
            </div>
            <div className="debts-kpi-body">
              <div className="debts-kpi-label">باقات غير مسددة</div>
              <div className="debts-kpi-value">{formatCurrency(stats.totalPackages)}</div>
            </div>
          </div>

          <div className="debts-kpi-card">
            <div className="debts-kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#10B981' }}>
              <Icons.Chart />
            </div>
            <div className="debts-kpi-body">
              <div className="debts-kpi-label">متوسط الدين للعميل</div>
              <div className="debts-kpi-value">
                {formatCurrency(Math.round(stats.avgDebt))}
                <span className="debts-kpi-unit">ج.م</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unified Filter & Search Toolbar */}
      {clients.length > 0 && (
        <div className="debts-toolbar">
          <div className="debts-search-wrap">
            <span className="debts-search-icon">
              <Icons.Search />
            </span>
            <input
              type="text"
              className="debts-search-input"
              placeholder="بحث بالاسم أو رقم التلفون..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="debts-search-clear"
                onClick={() => setSearchQuery('')}
                title="مسح البحث"
              >
                <Icons.Close />
              </button>
            )}
          </div>

          <div className="debts-toolbar-controls">
            <div className="debts-filter-pills" role="group" aria-label="تصفية حسب النوع">
              <button
                type="button"
                className={`debts-filter-pill ${typeFilter === 'all' ? 'active' : ''}`}
                onClick={() => setTypeFilter('all')}
              >
                الكل
              </button>
              <button
                type="button"
                className={`debts-filter-pill ${typeFilter === 'sessions' ? 'active' : ''}`}
                onClick={() => setTypeFilter('sessions')}
              >
                جلسات ({stats.totalSessions})
              </button>
              <button
                type="button"
                className={`debts-filter-pill ${typeFilter === 'packages' ? 'active' : ''}`}
                onClick={() => setTypeFilter('packages')}
              >
                باقات ({stats.totalPackages})
              </button>
            </div>

            <select
              className="debts-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="ترتيب"
            >
              <option value="balance_desc">الأعلى ديناً</option>
              <option value="balance_asc">الأقل ديناً</option>
              <option value="name_asc">بالاسم (أبجدي)</option>
            </select>

            <div className="debts-view-toggle" role="group" aria-label="طريقة العرض">
              <button
                type="button"
                className={`debts-view-btn ${viewMode === 'cards' ? 'active' : ''}`}
                onClick={() => setViewMode('cards')}
                title="عرض البطاقات"
              >
                <Icons.Grid />
              </button>
              <button
                type="button"
                className={`debts-view-btn ${viewMode === 'table' ? 'active' : ''}`}
                onClick={() => setViewMode('table')}
                title="عرض الجدول"
              >
                <Icons.List />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Content */}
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
            <div className="empty-state-text">لا توجد نتائج مطابقة للبحث أو التصفية</div>
          </div>
        </div>
      ) : viewMode === 'table' ? (
        <div className="debts-table-card">
          <div className="debts-table-wrap">
            <table className="debts-table">
              <thead>
                <tr>
                  <th>العميل</th>
                  <th>الجلسات غير المسددة</th>
                  <th>الباقات غير المسددة</th>
                  <th>إجمالي الدين</th>
                  <th style={{ width: '150px' }}>الإجراء</th>
                </tr>
              </thead>
              <tbody>
                {sortedClients.map((client) => {
                  const unpaidPackages =
                    client.client_packages?.filter((p) => Number(p.total_price) > Number(p.amount_paid)) || [];
                  const unpaidSessions =
                    client.sessions?.filter((s) => Number(s.remaining_amount) > 0) || [];
                  const balance = Math.abs(Number(client.balance));

                  return (
                    <tr key={client.id}>
                      <td>
                        <div className="debt-client-info">
                          <div className="debt-client-avatar" style={{ width: '38px', height: '38px' }}>
                            <img src={resolveClientAvatarUrl(client)} alt="" draggable={false} />
                          </div>
                          <div>
                            <div className="debt-client-name" style={{ fontSize: '0.95rem' }}>{client.name}</div>
                            {client.phone && (
                              <button
                                type="button"
                                className="debt-client-phone"
                                onClick={() => handleCopyPhone(client.phone)}
                                title="نسخ رقم الهاتف"
                              >
                                <Icons.Phone />
                                <span dir="ltr">{client.phone}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`debt-badge ${unpaidSessions.length > 0 ? 'debt-badge--session' : 'debt-badge--muted'}`}>
                          {unpaidSessions.length} جلسة
                        </span>
                      </td>
                      <td>
                        <span className={`debt-badge ${unpaidPackages.length > 0 ? 'debt-badge--package' : 'debt-badge--muted'}`}>
                          {unpaidPackages.length} باقة
                        </span>
                      </td>
                      <td>
                        <span style={{ fontWeight: 800, color: '#EF4444', fontVariantNumeric: 'tabular-nums' }}>
                          {formatCurrency(balance)} ج.م
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ padding: '7px 14px', fontSize: '12.5px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                          onClick={() => openPaymentModal(client)}
                        >
                          <Icons.CreditCard />
                          <span>تسديد</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="debts-cards-grid">
          {sortedClients.map((client) => {
            const unpaidPackages =
              client.client_packages?.filter((p) => Number(p.total_price) > Number(p.amount_paid)) || [];
            const unpaidSessions =
              client.sessions?.filter((s) => Number(s.remaining_amount) > 0) || [];
            const balance = Math.abs(Number(client.balance));

            const totalItemsValue =
              unpaidPackages.reduce((s, p) => s + Number(p.total_price), 0) +
              unpaidSessions.reduce((s, ses) => s + Number(ses.total_price), 0);
            const totalItemsPaid =
              unpaidPackages.reduce((s, p) => s + Number(p.amount_paid), 0) +
              unpaidSessions.reduce((s, ses) => s + Number(ses.amount_paid), 0);
            const overallPaidPct = totalItemsValue > 0 ? Math.round((totalItemsPaid / totalItemsValue) * 100) : 0;

            return (
              <div key={client.id} className="debt-card">
                {/* Card Header */}
                <div className="debt-card-header">
                  <div className="debt-card-top">
                    <div className="debt-client-info">
                      <div className="debt-client-avatar">
                        <img src={resolveClientAvatarUrl(client)} alt="" draggable={false} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="debt-client-name">{client.name}</div>
                        {client.phone && (
                          <button
                            type="button"
                            className="debt-client-phone"
                            onClick={() => handleCopyPhone(client.phone)}
                            title="اضغط لنسخ رقم الهاتف"
                          >
                            <Icons.Phone />
                            <span dir="ltr">{client.phone}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="debt-amount-box">
                      <div className="debt-amount-label">إجمالي الدين</div>
                      <div className="debt-amount-value">
                        {formatCurrency(balance)} <span className="debt-amount-unit">ج.م</span>
                      </div>
                    </div>
                  </div>

                  <div className="debt-meta-row">
                    <div className="debt-type-badges">
                      <span className={`debt-badge ${unpaidSessions.length > 0 ? 'debt-badge--session' : 'debt-badge--muted'}`}>
                        <Icons.Session />
                        <span>{unpaidSessions.length} جلسة غير مسددة</span>
                      </span>
                      <span className={`debt-badge ${unpaidPackages.length > 0 ? 'debt-badge--package' : 'debt-badge--muted'}`}>
                        <Icons.Package />
                        <span>{unpaidPackages.length} باقة غير مسددة</span>
                      </span>
                    </div>
                    {totalItemsValue > 0 && (
                      <span className="debt-paid-ratio">مسدد {overallPaidPct}%</span>
                    )}
                  </div>
                </div>

                {/* Card Body */}
                <div className="debt-card-body">
                  {unpaidPackages.length > 0 || unpaidSessions.length > 0 ? (
                    <>
                      <div className="debt-section-title">
                        <Icons.Receipt />
                        <span>تفاصيل المستحقات</span>
                      </div>

                      <div className="debt-items-list">
                        {unpaidPackages.map((pkg) => {
                          const pkgDebt = Number(pkg.total_price) - Number(pkg.amount_paid);
                          const pkgPaid = Number(pkg.amount_paid);
                          const pkgTotal = Number(pkg.total_price);
                          const pkgPct = pkgTotal > 0 ? Math.min((pkgPaid / pkgTotal) * 100, 100) : 0;

                          return (
                            <div key={`pkg-${pkg.id}`} className="debt-item-row">
                              <div className="debt-item-icon debt-item-icon--package">
                                <Icons.Package />
                              </div>
                              <div className="debt-item-content">
                                <div className="debt-item-top">
                                  <span className="debt-item-name">{pkg.package?.name || 'باقة'}</span>
                                  <div className="debt-item-actions">
                                    <span className="debt-item-amount debt-item-amount--package">
                                      {formatCurrency(pkgDebt)} ج.م
                                    </span>
                                    <button
                                      type="button"
                                      className="debt-edit-btn"
                                      onClick={() => setEditingItem({ type: 'package', ...pkg })}
                                      title="تعديل القيمة المالية"
                                    >
                                      <Icons.Edit />
                                    </button>
                                  </div>
                                </div>
                                <div className="debt-item-progress">
                                  <div
                                    className="debt-item-progress-fill"
                                    style={{ width: `${pkgPct}%`, background: '#8B5CF6' }}
                                  />
                                </div>
                                <div className="debt-item-meta">
                                  <span>مدفوع {formatCurrency(pkgPaid)} من {formatCurrency(pkgTotal)} ج.م</span>
                                  <span>{formatDate(pkg.created_at)}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {unpaidSessions.map((session) => {
                          const sesDebt = Number(session.remaining_amount);
                          const sesPaid = Number(session.amount_paid);
                          const sesTotal = Number(session.total_price);
                          const sesPct = sesTotal > 0 ? Math.min((sesPaid / sesTotal) * 100, 100) : 0;

                          return (
                            <div key={`ses-${session.id}`} className="debt-item-row">
                              <div className="debt-item-icon debt-item-icon--session">
                                <Icons.Session />
                              </div>
                              <div className="debt-item-content">
                                <div className="debt-item-top">
                                  <span className="debt-item-name">{session.category?.name || 'بدون فئة'}</span>
                                  <div className="debt-item-actions">
                                    <span className="debt-item-amount debt-item-amount--session">
                                      {formatCurrency(sesDebt)} ج.م
                                    </span>
                                    <button
                                      type="button"
                                      className="debt-edit-btn"
                                      onClick={() => setEditingItem({ type: 'session', ...session })}
                                      title="تعديل القيمة المالية"
                                    >
                                      <Icons.Edit />
                                    </button>
                                  </div>
                                </div>
                                <div className="debt-item-progress">
                                  <div
                                    className="debt-item-progress-fill"
                                    style={{ width: `${sesPct}%`, background: '#F59E0B' }}
                                  />
                                </div>
                                <div className="debt-item-meta">
                                  <span>{Number(session.duration_hours).toFixed(1)} ساعة • مدفوع {formatCurrency(sesPaid)} ج.م</span>
                                  <span>{formatDate(session.session_date)}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <div
                      style={{
                        textAlign: 'center',
                        padding: 'var(--space-md)',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--color-bg-input)',
                        border: '1px solid var(--color-border)',
                        color: 'var(--color-text-muted)',
                        fontSize: '0.875rem',
                      }}
                    >
                      ديون متراكمة بدون بنود محددة
                    </div>
                  )}

                  <div className="debt-card-footer">
                    <button
                      type="button"
                      className="btn btn-primary debt-pay-btn"
                      onClick={() => openPaymentModal(client)}
                    >
                      <Icons.CreditCard />
                      <span>تسديد دفعة من الدين</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Payment Modal */}
      {paymentModal && (
        <div className="modal-overlay" onClick={() => setPaymentModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '430px' }}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Icons.CreditCard />
                <span>تسديد مستحقات العميل</span>
              </h3>
              <button type="button" className="modal-close" onClick={() => setPaymentModal(null)}>
                <Icons.Close />
              </button>
            </div>
            <form onSubmit={handlePayDebt}>
              <div className="modal-body">
                <div
                  style={{
                    textAlign: 'center',
                    marginBottom: 'var(--space-lg)',
                    padding: 'var(--space-md)',
                    background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.08) 0%, rgba(245, 158, 11, 0.05) 100%)',
                    borderRadius: 'var(--radius-lg)',
                    border: '1px solid rgba(239, 68, 68, 0.18)',
                  }}
                >
                  <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: '4px' }}>
                    العميل: <strong style={{ color: 'var(--color-text)' }}>{paymentModal.name}</strong>
                  </div>
                  <div style={{ fontSize: '2rem', fontWeight: 800, color: '#EF4444', lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>
                    {formatCurrency(paymentModal.max_amount)} <span style={{ fontSize: '14px', fontWeight: 600 }}>ج.م</span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>إجمالي المديونية المستحقة</div>
                </div>

                <div className="form-group">
                  <label className="form-label">المبلغ المسدد الآن</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={paymentModal.max_amount}
                    className="form-input"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    required
                    dir="ltr"
                    autoFocus
                    placeholder="أدخل المبلغ..."
                  />

                  <div className="debt-preset-row">
                    <button
                      type="button"
                      className="debt-preset-btn"
                      onClick={() => setPaymentAmount(String(Math.round(paymentModal.max_amount * 0.25)))}
                    >
                      25% ({formatCurrency(Math.round(paymentModal.max_amount * 0.25))})
                    </button>
                    <button
                      type="button"
                      className="debt-preset-btn"
                      onClick={() => setPaymentAmount(String(Math.round(paymentModal.max_amount * 0.5)))}
                    >
                      50% ({formatCurrency(Math.round(paymentModal.max_amount * 0.5))})
                    </button>
                    <button
                      type="button"
                      className="debt-preset-btn"
                      onClick={() => setPaymentAmount(String(paymentModal.max_amount))}
                    >
                      كامل المبلغ
                    </button>
                  </div>

                  {paymentAmount && Number(paymentAmount) > 0 && (
                    <div
                      style={{
                        marginTop: '10px',
                        padding: '10px',
                        background:
                          Number(paymentAmount) >= paymentModal.max_amount
                            ? 'rgba(16, 185, 129, 0.08)'
                            : 'rgba(59, 130, 246, 0.08)',
                        border: `1px solid ${
                          Number(paymentAmount) >= paymentModal.max_amount
                            ? 'rgba(16, 185, 129, 0.2)'
                            : 'rgba(59, 130, 246, 0.2)'
                        }`,
                        borderRadius: 'var(--radius-md)',
                        fontSize: '13px',
                        color: Number(paymentAmount) >= paymentModal.max_amount ? '#10B981' : '#3B82F6',
                        fontWeight: 600,
                      }}
                    >
                      {Number(paymentAmount) >= paymentModal.max_amount
                        ? 'سيتم تسديد الدين بالكامل وتصفية الحساب'
                        : `متبقي بعد الدفع: ${formatCurrency(
                            Math.max(0, paymentModal.max_amount - Number(paymentAmount))
                          )} ج.م`}
                    </div>
                  )}
                </div>

                <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '-4px' }}>
                  سيقوم النظام بتوزيع المبلغ تلقائياً لتسديد الفواتير الأقدم فالأحدث
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={paying}>
                  {paying ? 'جاري التسديد...' : 'تأكيد عملية الدفع'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setPaymentModal(null)}>
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Item Modal */}
      {editingItem && (
        <div className="modal-overlay" onClick={() => setEditingItem(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Icons.Edit />
                <span>تعديل تفاصيل المستحق</span>
              </h3>
              <button type="button" className="modal-close" onClick={() => setEditingItem(null)}>
                <Icons.Close />
              </button>
            </div>
            <form onSubmit={handleEditItemSubmit}>
              <div className="modal-body">
                <div
                  style={{
                    marginBottom: 'var(--space-md)',
                    padding: '10px 12px',
                    background: 'var(--color-bg-input)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-md)',
                    fontSize: '14px',
                  }}
                >
                  البند:{' '}
                  <strong>
                    {editingItem.type === 'session'
                      ? editingItem.category?.name || 'جلسة'
                      : editingItem.package?.name || 'باقة'}
                  </strong>
                </div>

                <div className="form-group">
                  <label className="form-label">إجمالي المبلغ (ج.م)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    dir="ltr"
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
                    dir="ltr"
                    value={editingItem.amount_paid}
                    onChange={(e) => setEditingItem({ ...editingItem, amount_paid: e.target.value })}
                    required
                  />
                </div>

                <div
                  style={{
                    padding: '10px',
                    background: 'rgba(239, 68, 68, 0.06)',
                    border: '1px solid rgba(239, 68, 68, 0.16)',
                    borderRadius: 'var(--radius-md)',
                    color: '#EF4444',
                    fontWeight: 700,
                    textAlign: 'center',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  الدين المتبقي:{' '}
                  {formatCurrency(Math.max(0, Number(editingItem.total_price) - Number(editingItem.amount_paid)))} ج.م
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={savingItem}>
                  {savingItem ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingItem(null)}>
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
