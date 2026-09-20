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
import { useToast } from '../contexts/ToastContext';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const fmt = (n) => Number(n || 0).toLocaleString('ar-EG');

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [filterMonth, setFilterMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [form, setForm] = useState({ id: '', amount: '', reason: '', notes: '' });
  const toast = useToast();

  const fetchExpenses = async () => {
    try {
      const res = await api.get('/expenses');
      setExpenses(res.data.data || res.data);
    } catch (e) {
      toast.error('خطأ في تحميل المصروفات');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await api.get('/expenses/stats', { params: { month: filterMonth } });
      setStats(res.data);
    } catch (e) {
      console.error('Stats error:', e);
      setStats(null);
    }
  };

  useEffect(() => { fetchExpenses(); fetchStats(); }, []);
  useEffect(() => { fetchStats(); }, [filterMonth]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (form.id) {
        await api.put(`/expenses/${form.id}`, form);
        toast.success('تم التعديل بنجاح');
      } else {
        await api.post('/expenses', form);
        toast.success('تم تسجيل المصروف بنجاح');
      }
      setShowModal(false);
      setForm({ id: '', amount: '', reason: '', notes: '' });
      fetchExpenses();
      fetchStats();
    } catch (e) {
      toast.error('خطأ في الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (expense) => {
    setForm({ id: expense.id, amount: expense.amount, reason: expense.reason, notes: expense.notes || '' });
    setShowModal(true);
  };

  const handleDelete = (id) => {
    setConfirmDialog({
      title: 'حذف مصروف',
      message: 'هل أنت متأكد من حذف هذا المصروف؟ (سيؤدي ذلك إلى استعادة قيمته للأرباح)',
      confirmText: 'حذف',
      variant: 'trash',
      onConfirm: async () => {
        try {
          await api.delete(`/expenses/${id}`);
          toast.success('تم الحذف بنجاح');
          fetchExpenses();
          fetchStats();
        } catch (e) {
          toast.error('خطأ في الحذف');
        }
        setConfirmDialog(null);
      },
    });
  };

  const getThemeColor = (v) => {
    if (typeof document === 'undefined') return '#fff';
    return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '#fff';
  };

  if (loading && expenses.length === 0) return <SkeletonLoader />;

  const renderStats = () => {
    if (!stats) return null;
    const s = stats;
    const monthChange = s.prev_month_expenses > 0 ? (((s.month_expenses - s.prev_month_expenses) / s.prev_month_expenses) * 100).toFixed(1) : null;

    const cards = [
      { label: 'إجمالي المصروفات', value: `${fmt(s.total_expenses)} ج.م`, icon: '💸', color: '#EF4444', bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.2)' },
      { label: 'مصروفات الشهر', value: `${fmt(s.month_expenses)} ج.م`, icon: '📅', color: '#F59E0B', bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.2)', change: monthChange },
      { label: 'مصروفات اليوم', value: `${fmt(s.today_expenses)} ج.م`, icon: '📌', color: '#CC0000', bg: 'rgba(204,0,0,0.08)', border: 'rgba(204,0,0,0.2)' },
      { label: 'عد عمليات الشهر', value: s.month_count, icon: '🔢', color: '#3B82F6', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.2)' },
      { label: 'متوسط المصروف', value: `${fmt(s.avg_expense)} ج.م`, icon: '📊', color: '#8B5CF6', bg: 'rgba(139,92,246,0.08)', border: 'rgba(139,92,246,0.2)' },
      { label: 'مصروفات الشهر السابق', value: `${fmt(s.prev_month_expenses)} ج.م`, icon: '📆', color: '#6B7280', bg: 'rgba(107,114,128,0.08)', border: 'rgba(107,114,128,0.2)' },
    ];

    const topReasons = s.reason_breakdown_all_time.length > 0 ? s.reason_breakdown_all_time.slice(0, 8) : [];
    const reasonLabels = topReasons.map(r => r.reason.length > 15 ? r.reason.slice(0, 15) + '...' : r.reason);
    const reasonDoughnut = {
      labels: topReasons.map(r => r.reason),
      datasets: [{
        data: topReasons.map(r => r.total),
        backgroundColor: ['#EF4444', '#F59E0B', '#3B82F6', '#10B981', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316'],
        borderColor: 'var(--color-bg-card)',
        borderWidth: 3,
        hoverOffset: 6,
      }],
    };

    const reasonBar = {
      labels: reasonLabels.length ? reasonLabels : ['لا توجد بيانات'],
      datasets: [{
        label: 'المبلغ (ج.م)',
        data: topReasons.length ? topReasons.map(r => r.total) : [0],
        backgroundColor: 'rgba(239, 68, 68, 0.7)',
        borderRadius: 4,
      }, {
        label: 'عد العمليات',
        data: topReasons.length ? topReasons.map(r => r.count) : [0],
        backgroundColor: 'rgba(59, 130, 246, 0.7)',
        borderRadius: 4,
      }],
    };

    const dailyBar = {
      labels: s.daily_this_month.length > 0 ? s.daily_this_month.map(d => d.date.slice(8)) : ['لا توجد بيانات'],
      datasets: [{
        label: 'المصروفات اليومية (ج.م)',
        data: s.daily_this_month.length > 0 ? s.daily_this_month.map(d => d.total) : [0],
        backgroundColor: 'rgba(245, 158, 11, 0.7)',
        borderRadius: 4,
      }],
    };

    const doughnutOpts = {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: { position: 'bottom', rtl: true, labels: { color: getThemeColor('--color-text-secondary'), font: { size: 11, family: 'Cairo' }, padding: 10, usePointStyle: true, pointStyleWidth: 8 } },
        tooltip: { backgroundColor: getThemeColor('--color-bg-card'), titleColor: getThemeColor('--color-text'), bodyColor: getThemeColor('--color-text-secondary'), borderColor: getThemeColor('--color-border'), borderWidth: 1, cornerRadius: 8, padding: 10, callbacks: { label: (ctx) => ` ${ctx.label}: ${fmt(ctx.raw)} ج.م` } },
      },
      animation: { animateRotate: true, duration: 1200 },
    };

    const barOpts = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', rtl: true, labels: { color: getThemeColor('--color-text-secondary'), font: { size: 11, family: 'Cairo' }, usePointStyle: true, pointStyleWidth: 8 } },
        tooltip: { backgroundColor: getThemeColor('--color-bg-card'), titleColor: getThemeColor('--color-text'), bodyColor: getThemeColor('--color-text-secondary'), borderColor: getThemeColor('--color-border'), borderWidth: 1, cornerRadius: 8 },
      },
      scales: {
        x: { ticks: { color: getThemeColor('--color-text-muted'), font: { size: 11, family: 'Cairo' } }, grid: { display: false } },
        y: { ticks: { color: getThemeColor('--color-text-muted'), font: { size: 11 } }, grid: { color: getThemeColor('--color-border') } },
      },
    };

    const totalReasonExpenses = topReasons.reduce((a, r) => a + r.total, 0);

    return (
      <>
        {/* Stats Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 'var(--space-md)', marginBottom: 'var(--space-xl)' }}>
          {cards.map(card => (
            <div key={card.label} style={{ background: card.bg, border: `1px solid ${card.border}`, borderRadius: 'var(--radius-lg)', padding: 'var(--space-lg)', position: 'relative', overflow: 'hidden' }}>
              <div style={{ fontSize: '24px', marginBottom: '6px' }}>{card.icon}</div>
              <div style={{ fontSize: typeof card.value === 'number' ? '1.6rem' : '1.2rem', fontWeight: 800, color: card.color, lineHeight: 1.1 }}>{card.value}</div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '4px' }}>{card.label}</div>
              {card.change !== null && card.change !== undefined && (
                <div style={{ position: 'absolute', top: '12px', left: '12px', fontSize: '12px', fontWeight: 700, color: Number(card.change) <= 0 ? '#10B981' : '#EF4444' }}>
                  {Number(card.change) <= 0 ? '↓' : '↑'} {Math.abs(Number(card.change))}%
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Monthly comparison bar */}
        {s.month_expenses > 0 && (
          <div style={{
            background: 'linear-gradient(135deg, rgba(239,68,68,0.06) 0%, rgba(245,158,11,0.04) 100%)',
            border: '1px solid rgba(239,68,68,0.15)',
            borderRadius: 'var(--radius-xl)', padding: 'var(--space-lg)',
            marginBottom: 'var(--space-xl)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>📊 مقارنة الشهر الحالي بالسابق</div>
                <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>مصروفات هذا الشهر مقارنة بالشهر الماضي</div>
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-xl)', alignItems: 'center' }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#F59E0B' }}>{fmt(s.month_expenses)}</div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>هذا الشهر</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#6B7280' }}>{fmt(s.prev_month_expenses)}</div>
                  <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>الشهر السابق</div>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', height: '24px', borderRadius: 'var(--radius-full)', overflow: 'hidden' }}>
              <div style={{
                flex: s.month_expenses, background: 'linear-gradient(90deg, #F59E0B, #D97706)',
                borderRadius: 'var(--radius-full)' + ' 0 0 ' + 'var(--radius-full)',
                minWidth: 2, transition: 'flex 0.6s ease',
              }} />
              <div style={{
                flex: s.prev_month_expenses, background: 'linear-gradient(90deg, #9CA3AF, #6B7280)',
                borderRadius: '0 var(--radius-full) var(--radius-full) 0',
                minWidth: 2, transition: 'flex 0.6s ease',
              }} />
            </div>
          </div>
        )}

        {/* Charts Row */}
        <div className="expenses-charts-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-lg)', marginBottom: 'var(--space-xl)' }}>
          {/* Reason breakdown doughnut */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: 'var(--space-lg) var(--space-lg) 0', fontWeight: 700, fontSize: '1rem' }}>
              🏷️ توزيع المصروفات حسب السبب
            </div>
            {topReasons.length > 0 ? (
              <div style={{ padding: 'var(--space-md)', height: '300px', position: 'relative' }}>
                <Doughnut data={reasonDoughnut} options={doughnutOpts} />
                <div style={{ position: 'absolute', top: '38%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center', pointerEvents: 'none' }}>
                  <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--color-text)', lineHeight: 1 }}>{fmt(totalReasonExpenses)}</div>
                  <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>ج.م إجمالي</div>
                </div>
              </div>
            ) : (
              <div style={{ padding: 'var(--space-xl)', textAlign: 'center', color: 'var(--color-text-muted)' }}>لا توجد مصروفات بعد</div>
            )}
          </div>

          {/* Reason bar chart */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: 'var(--space-lg) var(--space-lg) 0', fontWeight: 700, fontSize: '1rem' }}>
              📊 تفصيل الأسباب
            </div>
            {topReasons.length > 0 ? (
              <div style={{ padding: 'var(--space-md)', height: `${Math.max(280, topReasons.length * 45)}px` }}>
                <Bar data={reasonBar} options={barOpts} />
              </div>
            ) : (
              <div style={{ padding: 'var(--space-xl)', textAlign: 'center', color: 'var(--color-text-muted)' }}>لا توجد مصروفات بعد</div>
            )}
          </div>
        </div>

        {/* Daily spending chart */}
        {s.daily_this_month.length > 0 && (
          <div className="card" style={{ marginBottom: 'var(--space-xl)', overflow: 'hidden' }}>
            <div className="card-header">
              <h3 className="card-title">📈 المصروفات اليومية — الشهر الحالي</h3>
            </div>
            <div style={{ height: `${Math.max(220, s.daily_this_month.length * 28)}px`, padding: '0 var(--space-md) var(--space-md)' }}>
              <Bar data={dailyBar} options={{
                ...barOpts,
                plugins: {
                  ...barOpts.plugins,
                  legend: { display: false },
                },
              }} />
            </div>
          </div>
        )}

        {/* Top expenses this month */}
        {s.top_expenses.length > 0 && (
          <div className="card" style={{ marginBottom: 'var(--space-xl)' }}>
            <div className="card-header">
              <h3 className="card-title">🔍 أعلى المصروفات هذا الشهر</h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '0 var(--space-md) var(--space-md)' }}>
              {s.top_expenses.map((e, i) => {
                const maxAmt = s.top_expenses[0].amount || 1;
                const pct = (e.amount / maxAmt) * 100;
                return (
                  <div key={e.id} style={{
                    display: 'flex', alignItems: 'center', gap: '14px',
                    padding: '12px 16px', borderRadius: '12px',
                    background: 'rgba(239,68,68,0.04)',
                    border: '1px solid var(--color-border)',
                  }}>
                    <div style={{ width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: i < 3 ? ['#EF4444', '#F59E0B', '#F97316'][i] : 'var(--color-bg-elevated)', color: i < 3 ? '#fff' : 'var(--color-text-muted)', fontWeight: 800, fontSize: '13px', flexShrink: 0 }}>
                      {i + 1}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '14px' }}>{e.reason}</div>
                      <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{new Date(e.created_at).toLocaleDateString('ar-EG')}</div>
                    </div>
                    <div style={{ minWidth: '80px', textAlign: 'center' }}>
                      <div style={{ fontWeight: 800, color: '#EF4444', fontSize: '15px' }}>{fmt(e.amount)}</div>
                      <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>ج.م</div>
                    </div>
                    <div style={{ width: '100px', height: '8px', borderRadius: 'var(--radius-full)', background: 'var(--color-bg-input)', overflow: 'hidden', flexShrink: 0 }}>
                      <div style={{ height: '100%', borderRadius: 'var(--radius-full)', background: 'linear-gradient(90deg, #EF4444, #F59E0B)', width: `${pct}%`, transition: 'width 0.6s ease' }} />
                    </div>
                  </div>
                );
              })}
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
          <h2 className="page-title">إدارة المصروفات</h2>
          <p className="page-subtitle">تسجيل وتتبع المصروفات والإحصائيات</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setForm({ id: '', amount: '', reason: '', notes: '' }); setShowModal(true); }}>
          + إضافة مصروف جديد
        </button>
      </div>

      {/* Stats Section */}
      {renderStats()}

      {/* Expenses Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {expenses.length === 0 && !loading ? (
          <div className="empty-state">
            <div className="empty-state-icon">💸</div>
            <div className="empty-state-text">لا توجد مصروفات مسجلة حتى الآن</div>
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th>السبب</th>
                  <th>المبلغ</th>
                  <th>ملاحظات</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map(expense => (
                  <tr key={expense.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{new Date(expense.created_at).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo' })}</div>
                      <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>
                        {new Date(expense.created_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' })}
                      </div>
                    </td>
                    <td><div style={{ fontWeight: 600, color: 'var(--color-primary)' }}>{expense.reason}</div></td>
                    <td>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: '4px',
                        padding: '3px 10px', borderRadius: 'var(--radius-full)',
                        fontSize: '13px', fontWeight: 700,
                        background: 'rgba(239,68,68,0.1)', color: '#EF4444',
                        border: '1px solid rgba(239,68,68,0.2)',
                      }}>
                        {fmt(expense.amount)} ج.م
                      </span>
                    </td>
                    <td style={{ color: 'var(--color-text-secondary)', maxWidth: '200px' }}>{expense.notes || '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button className="btn btn-sm" style={{ background: 'rgba(59,130,246,0.1)', color: '#3B82F6', border: '1px solid rgba(59,130,246,0.2)', fontSize: '12px' }} onClick={() => handleEdit(expense)}>تعديل</button>
                        <button className="btn btn-sm" style={{ background: 'rgba(239,68,68,0.1)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.2)', fontSize: '12px' }} onClick={() => handleDelete(expense.id)}>حذف</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{form.id ? 'تعديل المصروف' : 'مصروف جديد'}</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">سبب الصرف (فيما تم الصرف)</label>
                  <input type="text" className="form-input" placeholder="مثال: فاتورة كهرباء، أدوات نظافة..." value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">المبلغ (ج.م)</label>
                  <input type="number" step="0.01" className="form-input" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} dir="ltr" required />
                </div>
                <div className="form-group">
                  <label className="form-label">ملاحظات إضافية (اختياري)</label>
                  <textarea className="form-input" rows="3" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'جاري الحفظ...' : 'حفظ المصروف'}
                </button>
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