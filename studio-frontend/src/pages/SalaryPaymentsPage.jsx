import { useState, useEffect } from 'react';
import { Doughnut, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
} from 'chart.js';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../contexts/ToastContext';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

export default function SalaryPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [montirs, setMontirs] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({ user_id: '', month_year: '', base_salary: '', bonus_points: '', price_per_point: '5', notes: '' });

  const [bonusModal, setBonusModal] = useState(null);
  const [bonusForm, setBonusForm] = useState({ type: 'bonus', amount: '', notes: '' });

  const [filterMonth, setFilterMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [filterUserId, setFilterUserId] = useState('');
  const toast = useToast();

  const fetchDeps = async () => {
    try {
      const [payRes, montirsRes] = await Promise.all([
        api.get('/salary-payments', { params: { month_year: filterMonth } }),
        api.get('/users'),
      ]);
      setPayments(payRes.data);
      setMontirs(montirsRes.data.data || montirsRes.data || []);
    } catch (e) {
      toast.error('خطأ في تحميل البيانات');
    }
    try {
      const statsRes = await api.get('/salary-payments/stats', { params: { month_year: filterMonth } });
      setStats(statsRes.data);
    } catch (e) {
      console.error('Stats load error:', e);
      setStats(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDeps(); }, [filterMonth]);

  const handleGenerate = async () => {
    setSaving(true);
    try {
      const res = await api.post('/salary-payments/generate', { month_year: filterMonth });
      toast.success(res.data.message || 'تم إنشاء الأجور بنجاح');
      fetchDeps();
    } catch (err) {
      toast.error(err.response?.data?.message || 'خطأ في إنشاء الأجور');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSave = async (e) => {
    e.preventDefault();
    if (!addForm.user_id || !addForm.month_year) {
      toast.error('اختر الموظف والشهر');
      return;
    }
    setSaving(true);
    try {
      const montir = montirs.find(m => String(m.id) === String(addForm.user_id));
      const baseSalary = addForm.base_salary !== '' ? Number(addForm.base_salary) : Number(montir?.base_salary || 0);
      const bonusPoints = Number(addForm.bonus_points) || 0;
      const pricePerPoint = Number(addForm.price_per_point) || 0;
      const pointsEarnings = bonusPoints * pricePerPoint;
      const dueDayNum = montir?.salary_due_day || 1;
      const [year, month] = addForm.month_year.split('-');
      const dueDate = `${year}-${month}-${String(dueDayNum).padStart(2, '0')}`;

      await api.post('/salary-payments', {
        user_id: addForm.user_id,
        base_salary: baseSalary,
        points_earnings: pointsEarnings,
        month_year: addForm.month_year,
        due_date: dueDate,
        amount_paid: 0,
        notes: addForm.notes,
      });
      toast.success('تم إضافة سجل الأجر');
      setShowAddModal(false);
      setAddForm({ user_id: '', month_year: filterMonth, base_salary: '', bonus_points: '', price_per_point: '5', notes: '' });
      fetchDeps();
    } catch (err) {
      toast.error(err.response?.data?.message || 'خطأ في الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const openBonusModal = (payment) => {
    const montir = montirs.find(m => m.id === payment.user_id);
    const dueDay = montir?.salary_due_day || 1;
    let currentDue = payment.due_date;
    if (!currentDue && payment.month_year) {
      const [year, month] = payment.month_year.split('-');
      currentDue = `${year}-${month}-${String(dueDay).padStart(2, '0')}`;
    }
    setBonusModal(payment);
    setBonusForm({ type: 'bonus', amount: '', notes: '', due_date: currentDue || '' });
  };

  const handleBonusSave = async (e) => {
    e.preventDefault();
    if (bonusForm.type !== 'due_date' && (!bonusForm.amount || Number(bonusForm.amount) <= 0)) {
      toast.error('أدخل مبلغاً صحيحاً');
      return;
    }
    if (bonusForm.type === 'due_date' && !bonusForm.due_date) {
      toast.error('اختر التاريخ');
      return;
    }
    setSaving(true);
    try {
      const payment = bonusModal;
      let patch = {};

      if (bonusForm.type === 'due_date') {
        patch.due_date = bonusForm.due_date;
        if (bonusForm.notes) {
          const existingNotes = payment.notes ? payment.notes + '\n' : '';
          patch.notes = existingNotes + `[تعديل موعد القبض] إلى ${bonusForm.due_date} — ${bonusForm.notes}`;
        }
      } else {
        const currentPoints = Number(payment.points_earnings) || 0;
        const currentBase = Number(payment.base_salary) || 0;
        const added = Number(bonusForm.amount);

        if (bonusForm.type === 'bonus') {
          patch = { points_earnings: currentPoints + added };
        } else if (bonusForm.type === 'base_increase') {
          patch = { base_salary: currentBase + added };
        } else if (bonusForm.type === 'exceptional') {
          patch = { points_earnings: currentPoints + added };
        }

        const newBase = patch.base_salary ?? currentBase;
        const newPoints = patch.points_earnings ?? currentPoints;
        patch.total_amount = newBase + newPoints;
        patch.remaining = Math.max(0, patch.total_amount - (Number(payment.amount_paid) || 0));
        if (patch.remaining <= 0) patch.is_paid = true;

        if (bonusForm.notes) {
          const existingNotes = payment.notes ? payment.notes + '\n' : '';
          patch.notes = existingNotes + `[${typeLabel(bonusForm.type)}] ${bonusForm.amount} ج.م — ${bonusForm.notes}`;
        }
      }

      await api.patch(`/salary-payments/${payment.id}`, patch);
      toast.success('تم تطبيق التعديل بنجاح');
      setBonusModal(null);
      fetchDeps();
    } catch (err) {
      toast.error('خطأ في التحديث');
    } finally {
      setSaving(false);
    }
  };

  const typeLabel = (t) => ({ bonus: 'حوافز نقاط', base_increase: 'زيادة راتب', exceptional: 'زيادة استثنائية', due_date: 'تعديل موعد القبض' }[t] || t);

  const togglePaid = async (payment) => {
    try {
      await api.patch(`/salary-payments/${payment.id}`, {
        is_paid: !payment.is_paid,
        amount_paid: payment.total_amount,
      });
      toast.success(payment.is_paid ? 'تم إلغاء حالة القبض' : 'تم تأكيد القبض');
      fetchDeps();
    } catch (err) {
      toast.error('خطأ في التحديث');
    }
  };

  const handleDelete = async (id) => {
    setConfirmDialog({
      title: 'حذف سجل الأجر',
      message: 'هل أنت متأكد من حذف سجل الأجر هذا؟',
      confirmText: 'نعم، احذف',
      variant: 'trash',
      onConfirm: async () => {
        try {
          await api.delete(`/salary-payments/${id}`);
          toast.success('تم الحذف بنجاح');
          fetchDeps();
        } catch (e) {
          toast.error('خطأ في الحذف');
        }
        setConfirmDialog(null);
      },
    });
  };

  const filteredPayments = filterUserId
    ? payments.filter(p => String(p.user_id) === filterUserId)
    : payments;

  const fmt = (n) => Number(n || 0).toLocaleString('ar-EG');

  if (loading) return <SkeletonLoader />;

  const getThemeColor = (varName) => {
    if (typeof document === 'undefined') return '#fff';
    return getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || '#fff';
  };

  // ─── Stats section ───
  const renderStats = () => {
    if (!stats) return null;
    const s = stats;
    const paidPct = s.total_employees > 0 ? ((s.paid_employees / s.total_employees) * 100).toFixed(0) : 0;
    const collectionPct = s.total_amount > 0 ? ((s.total_paid / s.total_amount) * 100).toFixed(0) : 0;
    const prevDiff = s.prev_month_total > 0 ? ((s.total_amount - s.prev_month_total) / s.prev_month_total * 100).toFixed(1) : null;

    // Doughnut: Paid vs Unpaid
    const paidDoughnut = {
      labels: ['تم القبض', 'لم يُقبض بعد'],
      datasets: [{
        data: [s.paid_employees, s.total_employees - s.paid_employees],
        backgroundColor: ['#10B981', '#EF4444'],
        borderColor: 'var(--color-bg-card)',
        borderWidth: 3,
        hoverOffset: 6,
      }],
    };

    // Doughnut: Salary breakdown
    const breakdownDoughnut = {
      labels: ['الراتب الأساسي', 'أرباح النقاط', 'زيادات استثنائية', 'زيادات دائمة', 'خصومات'],
      datasets: [{
        data: [
          s.total_base_salaries,
          s.total_points_earnings,
          s.exceptional_increases,
          s.permanent_increases,
          s.deductions,
        ],
        backgroundColor: ['#3B82F6', '#8B5CF6', '#F59E0B', '#10B981', '#EF4444'],
        borderColor: 'var(--color-bg-card)',
        borderWidth: 3,
        hoverOffset: 6,
      }],
    };

    const doughnutOpts = (showLegend = true) => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: {
          display: showLegend,
          position: 'bottom',
          rtl: true,
          labels: {
            color: getThemeColor('--color-text-secondary'),
            font: { size: 11, family: 'Cairo' },
            padding: 10,
            usePointStyle: true,
            pointStyleWidth: 8,
          },
        },
        tooltip: {
          backgroundColor: getThemeColor('--color-bg-card'),
          titleColor: getThemeColor('--color-text'),
          bodyColor: getThemeColor('--color-text-secondary'),
          borderColor: getThemeColor('--color-border'),
          borderWidth: 1,
          cornerRadius: 8,
          padding: 10,
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ${fmt(ctx.raw)} ج.م`,
          },
        },
      },
      animation: { animateRotate: true, duration: 1200 },
    });

    // Bar chart: Per-employee comparison
    const empNames = s.employees.map(e => e.name);
    const empBarData = {
      labels: empNames,
      datasets: [
        {
          label: 'الراتب الأساسي',
          data: s.employees.map(e => e.base_salary),
          backgroundColor: 'rgba(59, 130, 246, 0.7)',
          borderRadius: 4,
        },
        {
          label: 'الإجمالي',
          data: s.employees.map(e => e.total_amount),
          backgroundColor: 'rgba(139, 92, 246, 0.7)',
          borderRadius: 4,
        },
        {
          label: 'المدفوع',
          data: s.employees.map(e => e.amount_paid),
          backgroundColor: 'rgba(16, 185, 129, 0.7)',
          borderRadius: 4,
        },
      ],
    };

    const barOpts = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          rtl: true,
          labels: {
            color: getThemeColor('--color-text-secondary'),
            font: { size: 11, family: 'Cairo' },
            usePointStyle: true,
            pointStyleWidth: 8,
          },
        },
        tooltip: {
          backgroundColor: getThemeColor('--color-bg-card'),
          titleColor: getThemeColor('--color-text'),
          bodyColor: getThemeColor('--color-text-secondary'),
          borderColor: getThemeColor('--color-border'),
          borderWidth: 1,
          cornerRadius: 8,
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${fmt(ctx.raw)} ج.م`,
          },
        },
      },
      scales: {
        x: {
          ticks: { color: getThemeColor('--color-text-muted'), font: { size: 11, family: 'Cairo' } },
          grid: { display: false },
        },
        y: {
          ticks: {
            color: getThemeColor('--color-text-muted'),
            font: { size: 11 },
            callback: (v) => fmt(v),
          },
          grid: { color: getThemeColor('--color-border') },
        },
      },
    };

    return (
      <>
        {/* Summary Stats Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 'var(--space-md)', marginBottom: 'var(--space-xl)' }}>
          {[
            { label: 'إجمالي الموظفين', value: s.total_employees, icon: '👥', color: '#3B82F6', bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.2)' },
            { label: 'تم القبض', value: s.paid_employees, icon: '✅', color: '#10B981', bg: 'rgba(16,185,129,0.08)', border: 'rgba(16,185,129,0.2)' },
            { label: 'إجمالي الرواتب', value: `${fmt(s.total_amount)} ج.م`, icon: '💰', color: '#CC0000', bg: 'rgba(204,0,0,0.08)', border: 'rgba(204,0,0,0.2)' },
            { label: 'المدفوع', value: `${fmt(s.total_paid)} ج.م`, icon: '💵', color: '#10B981', bg: 'rgba(16,185,129,0.08)', border: 'rgba(16,185,129,0.2)' },
            { label: 'المتبقي', value: `${fmt(s.total_remaining)} ج.م`, icon: '⏳', color: '#F59E0B', bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.2)' },
            { label: 'الخصومات', value: `${fmt(s.deductions)} ج.م`, icon: '📉', color: '#EF4444', bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.2)' },
            { label: 'زيادات استثنائية', value: `${fmt(s.exceptional_increases)} ج.م`, icon: '🎁', color: '#F59E0B', bg: 'rgba(245,158,11,0.08)', border: 'rgba(245,158,11,0.2)' },
            { label: 'زيادات دائمة', value: `${fmt(s.permanent_increases)} ج.م`, icon: '📈', color: '#8B5CF6', bg: 'rgba(139,92,246,0.08)', border: 'rgba(139,92,246,0.2)' },
          ].map(card => (
            <div key={card.label} style={{
              background: card.bg,
              border: `1px solid ${card.border}`,
              borderRadius: 'var(--radius-lg)',
              padding: 'var(--space-lg)',
              position: 'relative',
              overflow: 'hidden',
            }}>
              <div style={{ fontSize: '24px', marginBottom: '6px' }}>{card.icon}</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: card.color, lineHeight: 1.1 }}>{card.value}</div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '4px' }}>{card.label}</div>
            </div>
          ))}
        </div>

        {/* Collection Progress */}
        <div style={{
          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, rgba(59, 130, 246, 0.05) 100%)',
          border: '1px solid rgba(16, 185, 129, 0.2)',
          borderRadius: 'var(--radius-xl)',
          padding: 'var(--space-xl)',
          marginBottom: 'var(--space-xl)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-md)', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
            <div>
              <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-text)' }}>📊 نسبة التحصيل</div>
              <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>نسبة الرواتب التي تم قبضها من إجمالي الرواتب المستحقة</div>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-lg)', alignItems: 'center' }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10B981' }}>{collectionPct}%</div>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>نسبة التحصيل</div>
              </div>
              <div style={{ width: '1px', height: '40px', background: 'var(--color-border)' }} />
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: '#3B82F6' }}>{paidPct}%</div>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>موظفين قبضوا</div>
              </div>
            </div>
          </div>

          {/* Progress bars */}
          <div style={{ marginBottom: 'var(--space-md)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: '4px' }}>
              <span>التحصيل المالي</span>
              <span>{fmt(s.total_paid)} / {fmt(s.total_amount)} ج.م</span>
            </div>
            <div style={{ height: '10px', borderRadius: 'var(--radius-full)', background: 'var(--color-bg-input)', overflow: 'hidden' }}>
              <div style={{
                height: '100%', borderRadius: 'var(--radius-full)',
                background: 'linear-gradient(90deg, #10B981, #059669)',
                width: `${Math.min(Number(collectionPct), 100)}%`,
                transition: 'width 0.8s ease',
              }} />
            </div>
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: '4px' }}>
              <span>موظفين قبضوا الرواتب</span>
              <span>{s.paid_employees} / {s.total_employees}</span>
            </div>
            <div style={{ height: '10px', borderRadius: 'var(--radius-full)', background: 'var(--color-bg-input)', overflow: 'hidden' }}>
              <div style={{
                height: '100%', borderRadius: 'var(--radius-full)',
                background: 'linear-gradient(90deg, #3B82F6, #2563EB)',
                width: `${Math.min(Number(paidPct), 100)}%`,
                transition: 'width 0.8s ease',
              }} />
            </div>
          </div>

          {prevDiff !== null && (
            <div style={{ marginTop: 'var(--space-md)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: 'var(--font-size-sm)' }}>
              <span style={{ color: Number(prevDiff) >= 0 ? '#10B981' : '#EF4444' }}>
                {Number(prevDiff) >= 0 ? '📈' : '📉'} {Number(prevDiff) >= 0 ? '+' : ''}{prevDiff}%
              </span>
              <span style={{ color: 'var(--color-text-muted)' }}>مقارنة بالشهر السابق</span>
            </div>
          )}
        </div>

        {/* Charts Row */}
        <div className="salary-charts-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-lg)', marginBottom: 'var(--space-xl)' }}>
          {/* Paid vs Unpaid Doughnut */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: 'var(--space-lg) var(--space-lg) 0', fontWeight: 700, fontSize: '1rem' }}>
              ✅ حالة القبض
            </div>
            <div style={{ padding: 'var(--space-md)', height: '260px', position: 'relative' }}>
              <Doughnut data={paidDoughnut} options={doughnutOpts()} />
              <div style={{
                position: 'absolute', top: '38%', left: '50%', transform: 'translate(-50%, -50%)',
                textAlign: 'center', pointerEvents: 'none',
              }}>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--color-text)', lineHeight: 1 }}>{s.paid_employees}</div>
                <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>من {s.total_employees}</div>
              </div>
            </div>
          </div>

          {/* Salary Breakdown Doughnut */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: 'var(--space-lg) var(--space-lg) 0', fontWeight: 700, fontSize: '1rem' }}>
              💰 تفاصيل الرواتب
            </div>
            <div style={{ padding: 'var(--space-md)', height: '260px', position: 'relative' }}>
              <Doughnut data={breakdownDoughnut} options={doughnutOpts()} />
              <div style={{
                position: 'absolute', top: '38%', left: '50%', transform: 'translate(-50%, -50%)',
                textAlign: 'center', pointerEvents: 'none',
              }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--color-text)', lineHeight: 1 }}>{fmt(s.total_amount)}</div>
                <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>ج.م إجمالي</div>
              </div>
            </div>
          </div>
        </div>

        {/* Per-Employee Bar Chart */}
        {s.employees.length > 0 && (
          <div className="card" style={{ marginBottom: 'var(--space-xl)', overflow: 'hidden' }}>
            <div className="card-header">
              <h3 className="card-title">📊 مقارنة الرواتب لكل موظف</h3>
            </div>
            <div style={{ height: `${Math.max(250, s.employees.length * 55)}px`, padding: '0 var(--space-md) var(--space-md)' }}>
              <Bar data={empBarData} options={barOpts} />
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
          <h2 className="page-title">إدارة الأجور</h2>
          <p className="page-subtitle">إدارة رواتب وأجور الموظفين</p>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-sm)', flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={handleGenerate} disabled={saving}>
            {saving ? 'جاري...' : '⚡ إنشاء أجور الشهر تلقائياً'}
          </button>
          <button className="btn btn-primary" onClick={() => {
            setAddForm({ user_id: '', month_year: filterMonth, base_salary: '', bonus_points: '', price_per_point: '5', notes: '' });
            setShowAddModal(true);
          }}>
            + إضافة أجر
          </button>
        </div>
      </div>

      {/* Stats Section */}
      {renderStats()}

      {/* Filter bar */}
      <div className="card" style={{ padding: 'var(--space-md)', marginBottom: 'var(--space-lg)' }}>
        <div style={{ display: 'flex', gap: 'var(--space-md)', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: '200px' }}>
            <label className="form-label">الشهر</label>
            <input type="month" className="form-input" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)} dir="ltr" />
          </div>
          <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: '200px' }}>
            <label className="form-label">الموظف</label>
            <select className="form-select" value={filterUserId} onChange={(e) => setFilterUserId(e.target.value)}>
              <option value="">الكل</option>
              {montirs.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      {filteredPayments.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">💰</div>
            <div className="empty-state-text">لا توجد سجلات أجور لهذا الشهر</div>
          </div>
        </div>
      ) : (
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>الموظف</th>
                <th>الراتب الأساسي</th>
                <th>أرباح النقاط</th>
                <th>الإجمالي</th>
                <th>المدفوع</th>
                <th>المتبقي</th>
                <th>موعد القبض</th>
                <th>الحالة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.map(p => {
                const montir = montirs.find(m => m.id === p.user_id);
                const dueDay = montir?.salary_due_day || (p.due_date ? new Date(p.due_date).getDate() : '—');
                
                let isLate = false;
                if (!p.is_paid) {
                  let dueDateStr = p.due_date;
                  if (!dueDateStr && p.month_year && dueDay !== '—') {
                    const [year, month] = p.month_year.split('-');
                    dueDateStr = `${year}-${month}-${String(dueDay).padStart(2, '0')}`;
                  }
                  if (dueDateStr) {
                    const due = new Date(dueDateStr);
                    due.setDate(due.getDate() + 4);
                    const today = new Date();
                    due.setHours(0,0,0,0);
                    today.setHours(0,0,0,0);
                    if (today > due) {
                      isLate = true;
                    }
                  }
                }

                return (
                  <tr key={p.id}>
                    <td style={{ fontWeight: 600, color: 'var(--color-text)' }}>{p.user?.name || '—'}</td>
                    <td>{fmt(p.base_salary)} ج.م</td>
                    <td>{fmt(p.points_earnings)} ج.م</td>
                    <td style={{ fontWeight: 700 }}>{fmt(p.total_amount)} ج.م</td>
                    <td>{fmt(p.amount_paid)} ج.م</td>
                    <td style={{ fontWeight: 700, color: Number(p.remaining) > 0 ? '#EF4444' : '#10B981' }}>
                      {fmt(p.remaining)} ج.م
                    </td>
                    <td>
                      <span style={{
                        background: 'var(--color-bg-elevated)', borderRadius: '8px',
                        padding: '4px 10px', fontSize: '13px', fontWeight: 600,
                      }}>
                        يوم {dueDay}
                      </span>
                    </td>
                    <td>
                      {p.is_paid ? (
                        <span className="badge badge-completed">مقبوض</span>
                      ) : isLate ? (
                        <span className="badge" style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#EF4444', border: '1px solid rgba(239, 68, 68, 0.2)' }}>متأخر</span>
                      ) : (
                        <span className="badge badge-pending">معلق</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          className="btn btn-sm"
                          style={{ background: '#7C3AED', color: '#fff', fontSize: '11px', whiteSpace: 'nowrap' }}
                          onClick={() => openBonusModal(p)}
                          title="إضافة حوافز أو تعديل راتب هذا الشهر"
                        >
                          ⭐ حوافز / تعديل
                        </button>
                        {!p.is_paid && (
                          <button
                            className="btn btn-sm"
                            style={{ background: '#10B981', color: '#fff', fontSize: '11px' }}
                            onClick={() => togglePaid(p)}
                          >
                            ✓ قبض
                          </button>
                        )}
                        {p.is_paid && (
                          <button className="btn btn-ghost btn-sm" onClick={() => togglePaid(p)} style={{ fontSize: '11px' }}>
                            إلغاء القبض
                          </button>
                        )}
                        <button className="btn btn-danger btn-sm" style={{ fontSize: '11px' }} onClick={() => handleDelete(p.id)}>🗑️</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Add modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">إضافة سجل أجر يدوياً</h3>
              <button className="modal-close" onClick={() => setShowAddModal(false)}>✕</button>
            </div>
            <form onSubmit={handleAddSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">الموظف</label>
                  <select className="form-select" value={addForm.user_id} onChange={(e) => {
                    const m = montirs.find(x => String(x.id) === String(e.target.value));
                    setAddForm({ 
                      ...addForm, 
                      user_id: e.target.value, 
                      base_salary: m?.base_salary ?? '',
                      bonus_points: m?.earned_points ?? ''
                    });
                  }} required>
                    <option value="">اختر الموظف</option>
                    {montirs.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.name} — راتب: {fmt(m.base_salary)} ج.م | يوم القبض: {m.salary_due_day || 1} | نقاط: {m.earned_points || 0}
                      </option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: 'var(--space-md)', color: 'var(--color-text-muted)', fontSize: '13px' }}>
                  📅 الشهر:
                  <span style={{ fontWeight: 700, color: 'var(--color-primary)', background: 'rgba(204,0,0,0.07)', padding: '4px 12px', borderRadius: '8px' }}>
                    {addForm.month_year}
                  </span>
                </div>
                <div className="form-group">
                  <label className="form-label">💰 الراتب الأساسي (ج.م)</label>
                  <input type="number" step="0.01" min="0" className="form-input" value={addForm.base_salary} onChange={(e) => setAddForm({ ...addForm, base_salary: e.target.value })} dir="ltr" placeholder="يُسحب من ملف الموظف تلقائياً" />
                </div>
                <div style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.18)', borderRadius: 'var(--radius-md)', padding: 'var(--space-md)', marginBottom: 'var(--space-md)' }}>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: '#7C3AED', marginBottom: 'var(--space-sm)' }}>⭐ حساب أرباح النقاط</div>
                  <div className="form-row">
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ fontSize: '12px' }}>عدد النقاط المكتسبة</label>
                      <input type="number" min="0" className="form-input" value={addForm.bonus_points} onChange={(e) => setAddForm({ ...addForm, bonus_points: e.target.value })} dir="ltr" placeholder="0" />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ fontSize: '12px' }}>سعر النقطة (ج.م / نقطة)</label>
                      <input type="number" step="0.01" min="0" className="form-input" value={addForm.price_per_point} onChange={(e) => setAddForm({ ...addForm, price_per_point: e.target.value })} dir="ltr" placeholder="5" />
                    </div>
                  </div>
                  {(Number(addForm.bonus_points) > 0 || Number(addForm.price_per_point) > 0) && (
                    <div style={{ marginTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(124,58,237,0.08)', padding: '8px 12px', borderRadius: '8px' }}>
                      <span style={{ color: 'var(--color-text-muted)', fontSize: '13px' }}>
                        {addForm.bonus_points || 0} نقطة × {addForm.price_per_point || 0} ج.م
                      </span>
                      <span style={{ fontWeight: 800, color: '#7C3AED', fontSize: '16px' }}>
                        = {fmt(Number(addForm.bonus_points || 0) * Number(addForm.price_per_point || 0))} ج.م
                      </span>
                    </div>
                  )}
                </div>
                {(Number(addForm.base_salary) > 0 || Number(addForm.bonus_points) > 0) && (
                  <div style={{ background: 'rgba(16,185,129,0.07)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 'var(--radius-md)', padding: 'var(--space-md)', textAlign: 'center', marginBottom: 'var(--space-md)' }}>
                    <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>الإجمالي المتوقع</div>
                    <div style={{ fontWeight: 800, fontSize: '1.5rem', color: '#10B981' }}>
                      {fmt(Number(addForm.base_salary || 0) + Number(addForm.bonus_points || 0) * Number(addForm.price_per_point || 0))} ج.م
                    </div>
                  </div>
                )}
                {addForm.user_id && (() => {
                  const m = montirs.find(x => String(x.id) === String(addForm.user_id));
                  return m ? (<div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginBottom: 'var(--space-sm)' }}>📌 موعد القبض: يوم <strong>{m.salary_due_day || 1}</strong> من كل شهر</div>) : null;
                })()}
                <div className="form-group">
                  <label className="form-label">ملاحظات (اختياري)</label>
                  <textarea className="form-input" rows={2} value={addForm.notes} onChange={(e) => setAddForm({ ...addForm, notes: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'جاري...' : 'إضافة'}</button>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bonus modal */}
      {bonusModal && (
        <div className="modal-overlay" onClick={() => setBonusModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">⭐ حوافز / تعديل راتب الشهر</h3>
              <button className="modal-close" onClick={() => setBonusModal(null)}>✕</button>
            </div>
            <form onSubmit={handleBonusSave}>
              <div className="modal-body">
                <div style={{ background: 'var(--color-bg-elevated)', borderRadius: 'var(--radius-md)', padding: 'var(--space-md)', marginBottom: 'var(--space-md)', fontSize: '13px' }}>
                  <div style={{ fontWeight: 700, marginBottom: '8px', color: 'var(--color-text)' }}>
                    {bonusModal.user?.name}
                  </div>
                  <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', color: 'var(--color-text-secondary)' }}>
                    <span>الأساسي: <strong>{fmt(bonusModal.base_salary)} ج.م</strong></span>
                    <span>الحوافز الحالية: <strong style={{ color: '#8B5CF6' }}>{fmt(bonusModal.points_earnings)} ج.م</strong></span>
                    <span>الإجمالي: <strong style={{ color: 'var(--color-primary)' }}>{fmt(bonusModal.total_amount)} ج.م</strong></span>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">نوع التعديل</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                    {[
                      { value: 'bonus', label: '⭐ حوافز نقاط', desc: 'يُضاف لأرباح النقاط' },
                      { value: 'base_increase', label: '📈 زيادة الراتب الأساسي', desc: 'هذا الشهر فقط' },
                      { value: 'exceptional', label: '🎁 زيادة استثنائية', desc: 'مكافأة إضافية' },
                      { value: 'due_date', label: '📅 موعد القبض', desc: 'تأجيل أو تقديم الموعد' },
                    ].map(opt => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setBonusForm({ ...bonusForm, type: opt.value })}
                        style={{
                          padding: '10px 8px', borderRadius: 'var(--radius-md)',
                          border: `2px solid ${bonusForm.type === opt.value ? 'var(--color-primary)' : 'var(--color-border)'}`,
                          background: bonusForm.type === opt.value ? 'rgba(204,0,0,0.07)' : 'var(--color-bg-card)',
                          cursor: 'pointer', textAlign: 'center', transition: 'all 0.2s',
                        }}
                      >
                        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-text)' }}>{opt.label}</div>
                        <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px' }}>{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {bonusForm.type === 'due_date' ? (
                  <div className="form-group">
                    <label className="form-label">موعد القبض الجديد</label>
                    <input
                      type="date"
                      className="form-input"
                      value={bonusForm.due_date}
                      onChange={(e) => setBonusForm({ ...bonusForm, due_date: e.target.value })}
                      required
                    />
                  </div>
                ) : (
                  <div className="form-group">
                    <label className="form-label">المبلغ المُضاف (ج.م)</label>
                    <input
                      type="number" step="0.01" min="0.01"
                      className="form-input"
                      value={bonusForm.amount}
                      onChange={(e) => setBonusForm({ ...bonusForm, amount: e.target.value })}
                      dir="ltr"
                      placeholder="0.00"
                      required
                    />
                  </div>
                )}

                {bonusForm.type !== 'due_date' && bonusForm.amount && Number(bonusForm.amount) > 0 && (
                  <div style={{ background: 'rgba(16,185,129,0.07)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 'var(--radius-md)', padding: 'var(--space-md)', textAlign: 'center' }}>
                    <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>الإجمالي بعد التعديل</div>
                    <div style={{ fontWeight: 800, fontSize: '1.4rem', color: '#10B981' }}>
                      {fmt(Number(bonusModal.total_amount) + Number(bonusForm.amount))} ج.م
                    </div>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">سبب / ملاحظة (اختياري)</label>
                  <input
                    type="text" className="form-input"
                    value={bonusForm.notes}
                    onChange={(e) => setBonusForm({ ...bonusForm, notes: e.target.value })}
                    placeholder="مثال: مكافأة على الأداء المتميز"
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'جاري...' : '✓ تطبيق التعديل'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setBonusModal(null)}>إلغاء</button>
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