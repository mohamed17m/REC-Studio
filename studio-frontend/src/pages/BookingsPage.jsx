import { useState, useEffect } from 'react';
import { Doughnut, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import ConfirmDialog from '../components/ConfirmDialog';
import CreateBookingWizard from '../components/bookings/CreateBookingWizard';
import ConfirmBookingModal from '../components/bookings/ConfirmBookingModal';
import CompleteBookingModal from '../components/bookings/CompleteBookingModal';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import { formatDateShort } from '../utils/dateUtils';
import { formatHours } from '../components/bookings/bookingUtils';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const STATUS_CFG = {
  pending: { label: 'معلق', color: '#F59E0B', bg: 'rgba(245,158,11,0.1)', border: 'rgba(245,158,11,0.25)', icon: '⏳' },
  confirmed: { label: 'مؤكد', color: '#3B82F6', bg: 'rgba(59,130,246,0.1)', border: 'rgba(59,130,246,0.25)', icon: '✅' },
  completed: { label: 'مكتمل', color: '#10B981', bg: 'rgba(16,185,129,0.1)', border: 'rgba(16,185,129,0.25)', icon: '🏁' },
  cancelled: { label: 'ملغي', color: '#EF4444', bg: 'rgba(239,68,68,0.1)', border: 'rgba(239,68,68,0.25)', icon: '✕' },
};

const fmt = (n) => Number(n || 0).toLocaleString('ar-EG');

export default function BookingsPage({ readOnly: readOnlyProp }) {
  const { user } = useAuth();
  const readOnly = readOnlyProp ?? user?.role === 'montir';
  const [bookings, setBookings] = useState([]);
  const [clients, setClients] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [confirmBooking, setConfirmBooking] = useState(null);
  const [completeBooking, setCompleteBooking] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [clientPackages, setClientPackages] = useState([]);
  const [assignableUsers, setAssignableUsers] = useState([]);
  const toast = useToast();

  const fetchData = async () => {
    try {
      const requests = [
        api.get('/bookings', { params: { date: dateFilter || undefined, status: statusFilter || undefined, all: readOnly ? 1 : undefined } }),
      ];
      if (!readOnly) {
        requests.push(
          api.get('/clients?all=1'),
          api.get('/categories'),
          api.get('/client-packages'),
          api.get('/notes/assignable-users'),
        );
      }
      const results = await Promise.all(requests);
      setBookings(results[0].data.data || results[0].data);
      if (!readOnly) {
        setClients(results[1].data.data || results[1].data);
        setCategories(results[2].data);
        setClientPackages(results[3].data ? results[3].data.filter((cp) => !cp.is_completed) : []);
        setAssignableUsers(results[4]?.data?.users || []);
      }
    } catch (e) {
      toast.error('خطأ في تحميل البيانات');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const now = new Date();
      const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const res = await api.get('/bookings/stats', { params: { month } });
      setStats(res.data);
    } catch (e) {
      console.error('Stats error:', e);
      setStats(null);
    }
  };

  useEffect(() => { fetchData(); fetchStats(); }, []);

  const refreshBookings = () => {
    fetchData();
    fetchStats();
  };

  const cancelBooking = async (id) => {
    try {
      await api.patch(`/bookings/${id}`, { status: 'cancelled' });
      toast.success('تم إلغاء الحجز');
      refreshBookings();
    } catch (e) {
      toast.error('خطأ في الإلغاء');
    }
  };

  const handleDelete = (id) => {
    setConfirmDialog({
      title: 'حذف الحجز',
      message: 'هل أنت متأكد من حذف هذا الحجز؟',
      confirmText: 'نعم، احذف',
      variant: 'trash',
      onConfirm: async () => {
        try {
          await api.delete(`/bookings/${id}`);
          toast.success('تم الحذف');
          fetchData();
          fetchStats();
        } catch (e) {
          toast.error('خطأ في الحذف');
        }
        setConfirmDialog(null);
      },
    });
  };

  const applyFilters = () => {
    setLoading(true);
    api.get('/bookings', { params: { date: dateFilter || undefined, status: statusFilter || undefined } })
      .then(res => { setBookings(res.data.data || res.data); })
      .catch(() => toast.error('خطأ في التصفية'))
      .finally(() => setLoading(false));
  };

  const getThemeColor = (v) => {
    if (typeof document === 'undefined') return '#fff';
    return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '#fff';
  };

  if (loading) return <SkeletonLoader />;

  const renderStats = () => {
    if (!stats) return null;
    const s = stats;
    const totalStatus = Object.values(s.status_counts).reduce((a, b) => a + b, 0);
    const completionRate = totalStatus > 0 ? ((s.status_counts.completed / totalStatus) * 100).toFixed(0) : 0;
    const occupancyPct = s.month_bookings > 0 ? Math.min((s.month_bookings / Math.max(s.prev_month_bookings, 1)) * 100, 200).toFixed(0) : 0;
    const isUp = s.prev_month_bookings > 0 ? s.month_bookings >= s.prev_month_bookings : null;
    const revenueChange = s.prev_month_revenue > 0 ? (((s.month_revenue - s.prev_month_revenue) / s.prev_month_revenue) * 100).toFixed(1) : null;

    const statsCards = [
      { label: 'إجمالي الحجوزات', value: s.total_bookings, icon: '📅', color: '#3B82F6', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.2)' },
      { label: 'حجوزات الشهر', value: s.month_bookings, icon: '📆', color: '#8B5CF6', bg: 'rgba(139,92,246,0.08)', border: 'rgba(139,92,246,0.2)', change: isUp },
      { label: 'حجوزات اليوم', value: s.today_bookings, icon: '📌', color: '#CC0000', bg: 'rgba(204,0,0,0.08)', border: 'rgba(204,0,0,0.2)' },
      { label: 'إيرادات الشهر', value: `${fmt(s.month_revenue)} ج.م`, icon: '💰', color: '#10B981', bg: 'rgba(16,185,129,0.08)', border: 'rgba(16,185,129,0.2)', change: revenueChange !== null ? Number(revenueChange) >= 0 : null },
      { label: 'إجمالي الإيرادات', value: `${fmt(s.total_revenue)} ج.م`, icon: '📈', color: '#0D9488', bg: 'rgba(13,148,136,0.08)', border: 'rgba(13,148,136,0.2)' },
      { label: 'ساعات التصوير', value: `${formatHours(s.total_hours)} س`, icon: '📷', color: '#7C3AED', bg: 'rgba(124,58,237,0.08)', border: 'rgba(124,58,237,0.2)' },
    ];

    const statusDoughnut = {
      labels: ['معلق', 'مؤكد', 'مكتمل', 'ملغي'],
      datasets: [{
        data: [s.status_counts.pending, s.status_counts.confirmed, s.status_counts.completed, s.status_counts.cancelled],
        backgroundColor: ['#F59E0B', '#3B82F6', '#10B981', '#EF4444'],
        borderColor: 'var(--color-bg-card)',
        borderWidth: 3,
        hoverOffset: 6,
      }],
    };

    const monthStatusDoughnut = {
      labels: ['معلق', 'مؤكد', 'مكتمل', 'ملغي'],
      datasets: [{
        data: [s.month_status_counts.pending, s.month_status_counts.confirmed, s.month_status_counts.completed, s.month_status_counts.cancelled],
        backgroundColor: ['#F59E0B', '#3B82F6', '#10B981', '#EF4444'],
        borderColor: 'var(--color-bg-card)',
        borderWidth: 3,
        hoverOffset: 6,
      }],
    };

    const doughnutOpts = {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: {
          position: 'bottom',
          rtl: true,
          labels: { color: getThemeColor('--color-text-secondary'), font: { size: 11, family: 'Cairo' }, padding: 10, usePointStyle: true, pointStyleWidth: 8 },
        },
        tooltip: {
          backgroundColor: getThemeColor('--color-bg-card'),
          titleColor: getThemeColor('--color-text'),
          bodyColor: getThemeColor('--color-text-secondary'),
          borderColor: getThemeColor('--color-border'),
          borderWidth: 1,
          cornerRadius: 8,
          padding: 10,
        },
      },
      animation: { animateRotate: true, duration: 1200 },
    };

    const catLabels = s.category_stats.map(c => c.category_name);
    const catBarData = {
      labels: catLabels.length ? catLabels : ['لا توجد بيانات'],
      datasets: [
        {
          label: 'عدد الحجوزات',
          data: s.category_stats.length ? s.category_stats.map(c => c.count) : [0],
          backgroundColor: 'rgba(59, 130, 246, 0.7)',
          borderRadius: 4,
        },
        {
          label: 'الإيرادات (ج.م)',
          data: s.category_stats.length ? s.category_stats.map(c => c.revenue) : [0],
          backgroundColor: 'rgba(16, 185, 129, 0.7)',
          borderRadius: 4,
        },
      ],
    };

    const catBarHeight = Math.max(220, (catLabels.length || 1) * 50);
    const barOpts = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', rtl: true, labels: { color: getThemeColor('--color-text-secondary'), font: { size: 11, family: 'Cairo' }, usePointStyle: true, pointStyleWidth: 8 } },
        tooltip: {
          backgroundColor: getThemeColor('--color-bg-card'),
          titleColor: getThemeColor('--color-text'),
          bodyColor: getThemeColor('--color-text-secondary'),
          borderColor: getThemeColor('--color-border'),
          borderWidth: 1,
          cornerRadius: 8,
        },
      },
      scales: {
        x: { ticks: { color: getThemeColor('--color-text-muted'), font: { size: 11, family: 'Cairo' } }, grid: { display: false } },
        y: { ticks: { color: getThemeColor('--color-text-muted'), font: { size: 11 } }, grid: { color: getThemeColor('--color-border') } },
      },
    };

    return (
      <>
        {/* Stats Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 'var(--space-md)', marginBottom: 'var(--space-xl)' }}>
          {statsCards.map(card => (
            <div key={card.label} style={{ background: card.bg, border: `1px solid ${card.border}`, borderRadius: 'var(--radius-lg)', padding: 'var(--space-lg)', position: 'relative', overflow: 'hidden' }}>
              <div style={{ fontSize: '24px', marginBottom: '6px' }}>{card.icon}</div>
              <div style={{ fontSize: typeof card.value === 'number' ? '1.6rem' : '1.2rem', fontWeight: 800, color: card.color, lineHeight: 1.1 }}>{card.value}</div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '4px' }}>{card.label}</div>
              {card.change !== null && card.change !== undefined && (
                <div style={{ position: 'absolute', top: '12px', left: '12px', fontSize: '12px', fontWeight: 700, color: Number(card.change) >= 0 || card.change === true ? '#10B981' : '#EF4444' }}>
                  {Number(card.change) >= 0 || card.change === true ? '↑' : '↓'} {typeof card.change === 'number' ? `${Math.abs(card.change)}%` : ''}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Completion rate bar */}
        <div style={{
          background: 'linear-gradient(135deg, rgba(16,185,129,0.08), rgba(59,130,246,0.05))',
          border: '1px solid rgba(16,185,129,0.2)',
          borderRadius: 'var(--radius-xl)', padding: 'var(--space-lg)',
          marginBottom: 'var(--space-xl)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>📊 نسبة الإنجاز</div>
              <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>الشهر الحالي — نسبة الحجوزات المكتملة</div>
            </div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10B981' }}>{completionRate}%</div>
          </div>
          <div style={{ height: '10px', borderRadius: 'var(--radius-full)', background: 'var(--color-bg-input)', overflow: 'hidden' }}>
            <div style={{
              height: '100%', borderRadius: 'var(--radius-full)',
              background: 'linear-gradient(90deg, #10B981, #059669)',
              width: `${Math.min(Number(completionRate), 100)}%`,
              transition: 'width 0.8s ease',
            }} />
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-lg)', marginTop: '10px', flexWrap: 'wrap' }}>
            {Object.entries(STATUS_CFG).map(([key, cfg]) => (
              <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: 'var(--font-size-sm)' }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: cfg.color }} />
                <span style={{ color: 'var(--color-text-secondary)' }}>{cfg.label}: <strong style={{ color: 'var(--color-text)' }}>{s.month_status_counts[key]}</strong></span>
              </div>
            ))}
          </div>
        </div>

        {/* Charts Row */}
        <div className="bookings-charts-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-lg)', marginBottom: 'var(--space-xl)' }}>
          {/* All-time status doughnut */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: 'var(--space-lg) var(--space-lg) 0', fontWeight: 700, fontSize: '1rem' }}>
              📊 توزيع الحالات (كلي)
            </div>
            <div style={{ padding: 'var(--space-md)', height: '260px', position: 'relative' }}>
              <Doughnut data={statusDoughnut} options={doughnutOpts} />
              <div style={{
                position: 'absolute', top: '38%', left: '50%', transform: 'translate(-50%, -50%)',
                textAlign: 'center', pointerEvents: 'none',
              }}>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--color-text)', lineHeight: 1 }}>{totalStatus}</div>
                <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>حجز</div>
              </div>
            </div>
          </div>

          {/* Monthly status doughnut */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: 'var(--space-lg) var(--space-lg) 0', fontWeight: 700, fontSize: '1rem' }}>
              📊 توزيع حالات الشهر
            </div>
            <div style={{ padding: 'var(--space-md)', height: '260px', position: 'relative' }}>
              <Doughnut data={monthStatusDoughnut} options={doughnutOpts} />
              <div style={{
                position: 'absolute', top: '38%', left: '50%', transform: 'translate(-50%, -50%)',
                textAlign: 'center', pointerEvents: 'none',
              }}>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--color-text)', lineHeight: 1 }}>{s.month_bookings}</div>
                <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>هذا الشهر</div>
              </div>
            </div>
          </div>
        </div>

        {/* Category bar chart */}
        {s.category_stats.length > 0 && (
          <div className="card" style={{ marginBottom: 'var(--space-xl)', overflow: 'hidden' }}>
            <div className="card-header">
              <h3 className="card-title">📊 الحجوزات حسب الفئة</h3>
            </div>
            <div style={{ height: `${catBarHeight}px`, padding: '0 var(--space-md) var(--space-md)' }}>
              <Bar data={catBarData} options={barOpts} />
            </div>
          </div>
        )}

        {/* Top clients */}
        {s.top_clients.length > 0 && (
          <div className="card" style={{ marginBottom: 'var(--space-xl)' }}>
            <div className="card-header">
              <h3 className="card-title">🏆 أكثر العملاء حجزاً</h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '0 var(--space-md) var(--space-md)' }}>
              {s.top_clients.map((c, i) => (
                <div key={c.client_id} style={{
                  display: 'flex', alignItems: 'center', gap: '14px',
                  padding: '10px 14px', borderRadius: '12px',
                  background: i < 3 ? ['rgba(255,215,0,0.06)', 'rgba(192,192,192,0.06)', 'rgba(205,127,50,0.06)'][i] : 'rgba(255,255,255,0.02)',
                  border: `1px solid ${i < 3 ? ['rgba(255,215,0,0.2)', 'rgba(192,192,192,0.2)', 'rgba(205,127,50,0.2)'][i] : 'var(--color-border)'}`,
                }}>
                  <div style={{ width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: i < 3 ? ['#FFD700', '#C0C0C0', '#CD7F32'][i] : 'var(--color-bg-elevated)', color: i < 3 ? '#000' : 'var(--color-text-muted)', fontWeight: 800, fontSize: '13px', flexShrink: 0 }}>
                    {i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}
                  </div>
                  <div style={{ flex: 1, fontWeight: 600 }}>{c.client_name}</div>
                  <div style={{ display: 'flex', gap: '16px', fontSize: '13px' }}>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ color: '#3B82F6', fontWeight: 700 }}>{c.bookings_count}</div>
                      <div style={{ color: 'var(--color-text-muted)', fontSize: '11px' }}>حجز</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ color: '#10B981', fontWeight: 700 }}>{fmt(c.total_spent)}</div>
                      <div style={{ color: 'var(--color-text-muted)', fontSize: '11px' }}>ج.م</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </>
    );
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">{readOnly ? 'عرض الحجوزات' : 'إدارة الحجوزات'}</h2>
          <p className="page-subtitle">{readOnly ? 'مشاهدة الحجوزات فقط' : 'إنشاء وتتبع الحجوزات والإحصائيات'}</p>
        </div>
        {!readOnly && (
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            + حجز جديد
          </button>
        )}
      </div>

      {/* Stats Section */}
      {renderStats()}

      {/* Filter bar */}
      <div className="card" style={{ padding: 'var(--space-md)', marginBottom: 'var(--space-lg)' }}>
        <div style={{ display: 'flex', gap: 'var(--space-md)', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: '160px' }}>
            <label className="form-label">التاريخ</label>
            <input type="date" className="form-input" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} dir="ltr" />
          </div>
          <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: '160px' }}>
            <label className="form-label">الحالة</label>
            <select className="form-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">الكل</option>
              {Object.entries(STATUS_CFG).map(([k, v]) => <option key={k} value={k}>{v.icon} {v.label}</option>)}
            </select>
          </div>
          <button className="btn btn-primary" onClick={applyFilters} style={{ height: '42px' }}>🔍 بحث</button>
          {(dateFilter || statusFilter) && (
            <button className="btn btn-ghost" onClick={() => { setDateFilter(''); setStatusFilter(''); setLoading(true); setTimeout(fetchData, 100); }} style={{ height: '42px' }}>✕ إلغاء</button>
          )}
        </div>
      </div>

      {/* Bookings Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {bookings.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📅</div>
            <div className="empty-state-text">لا توجد حجوزات</div>
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>العميل</th>
                  <th>الفئة</th>
                  <th>التاريخ</th>
                  <th>الوقت</th>
                  <th>المدة</th>
                  <th>السعر</th>
                  <th>المدفوع</th>
                  <th>المتبقي</th>
                  <th>الحالة</th>
                  {!readOnly && <th>إجراءات</th>}
                </tr>
              </thead>
              <tbody>
                {bookings.map(booking => {
                  const cfg = STATUS_CFG[booking.status] || STATUS_CFG.pending;
                  return (
                    <tr key={booking.id}>
                      <td style={{ fontWeight: 600, color: 'var(--color-text)' }}>{booking.client?.name || '—'}</td>
                      <td>{booking.category?.name || booking.shooting_description || (booking.status === 'pending' ? 'لم يُحدد' : '—')}</td>
                      <td dir="ltr" style={{ whiteSpace: 'nowrap' }}>
                        {formatDateShort(booking.booking_date)}
                      </td>
                      <td dir="ltr" style={{ fontSize: '13px', whiteSpace: 'nowrap' }}>
                        {new Date(booking.start_time).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' })}
                        {' – '}
                        {new Date(booking.end_time).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' })}
                      </td>
                      <td>{formatHours(booking.duration_hours)} س</td>
                      <td>
                        {(booking.status === 'completed' || (booking.status === 'confirmed' && Number(booking.total_price) > 0)) ? (
                          <div>
                            <span style={{ fontWeight: 700 }}>{fmt(Math.max(0, Number(booking.total_price || 0) - Number(booking.discount || 0)))} ج.م</span>
                            {Number(booking.discount || 0) > 0 && (
                              <div style={{ fontSize: '11px', color: '#7C3AED' }}>خصم: {fmt(booking.discount)} ج.م</div>
                            )}
                          </div>
                        ) : '—'}
                      </td>
                      <td style={{ color: 'var(--color-success)', fontWeight: 600 }}>
                        {(booking.status === 'completed' || (booking.status === 'confirmed' && Number(booking.amount_paid) > 0)) ? `${fmt(booking.amount_paid)} ج.م` : '—'}
                      </td>
                      <td style={{
                        fontWeight: 600,
                        color: (booking.status === 'completed' || booking.status === 'confirmed') && Number(booking.remaining_amount) > 0
                          ? 'var(--color-danger)'
                          : 'var(--color-text-muted)',
                      }}>
                        {(booking.status === 'completed' || (booking.status === 'confirmed' && Number(booking.total_price) > 0)) ? `${fmt(booking.remaining_amount)} ج.م` : '—'}
                      </td>
                      <td>
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: '4px',
                          padding: '3px 10px', borderRadius: 'var(--radius-full)',
                          fontSize: '12px', fontWeight: 600,
                          background: cfg.bg, color: cfg.color,
                          border: `1px solid ${cfg.border}`,
                        }}>
                          {cfg.icon} {cfg.label}
                        </span>
                      </td>
                      {!readOnly && (
                        <td>
                          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                            {booking.status === 'pending' && (
                              <button className="btn btn-sm" style={{ background: '#3B82F6', color: '#fff', fontSize: '11px' }} onClick={() => setConfirmBooking(booking)}>✓ تأكيد الحجز</button>
                            )}
                            {booking.status === 'confirmed' && (
                              <button className="btn btn-sm" style={{ background: '#10B981', color: '#fff', fontSize: '11px' }} onClick={() => setCompleteBooking(booking)}>✅ إكمال</button>
                            )}
                            {(booking.status === 'pending' || booking.status === 'confirmed') && (
                              <button className="btn btn-sm" style={{ background: '#EF4444', color: '#fff', fontSize: '11px' }} onClick={() => cancelBooking(booking.id)}>✕ إلغاء</button>
                            )}
                            <button className="btn btn-ghost btn-sm" style={{ fontSize: '11px', color: '#EF4444' }} onClick={() => handleDelete(booking.id)}>🗑️</button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>


      {!readOnly && (
        <>
          <CreateBookingWizard
            open={showModal}
            onClose={() => setShowModal(false)}
            clients={clients}
            categories={categories}
            clientPackages={clientPackages}
            assignableUsers={assignableUsers}
            toast={toast}
            onSuccess={refreshBookings}
          />

          <ConfirmBookingModal
            open={!!confirmBooking}
            booking={confirmBooking}
            categories={categories}
            clientPackages={clientPackages}
            toast={toast}
            onClose={() => setConfirmBooking(null)}
            onSuccess={refreshBookings}
          />

          <CompleteBookingModal
            open={!!completeBooking}
            booking={completeBooking}
            assignableUsers={assignableUsers}
            toast={toast}
            onClose={() => setCompleteBooking(null)}
            onSuccess={refreshBookings}
          />
        </>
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