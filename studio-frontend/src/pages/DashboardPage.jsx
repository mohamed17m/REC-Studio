import { useState, useEffect } from 'react';
import { Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import { useAuth } from '../contexts/AuthContext';
import StatsChart from '../components/StatsChart';
import FinancialChart from '../components/FinancialChart';
import EmployeeChart from '../components/EmployeeChart';
import MontirTasksDeadlineCard from '../components/MontirTasksDeadlineCard';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [salaryData, setSalaryData] = useState(null);
  const [montirTasks, setMontirTasks] = useState([]);
  const [montirTasksTotal, setMontirTasksTotal] = useState(0);
  const [montirTasksLoading, setMontirTasksLoading] = useState(user?.role === 'montir');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard')
      .then(res => setData(res.data))
      .catch(console.error)
      .finally(() => setLoading(false));

    if (user?.role === 'montir') {
      api.get('/leaderboard')
        .then(res => setLeaderboard(res.data || []))
        .catch(() => {});
      api.get('/my-salary')
        .then(res => setSalaryData(res.data))
        .catch(() => {});
      Promise.all([
        api.get('/tasks', { params: { status: 'in_progress' } }),
        api.get('/tasks', { params: { status: 'pending' } }),
      ])
        .then(([inProgRes, pendRes]) => {
          const inProgList = inProgRes.data?.data || [];
          const pendList = pendRes.data?.data || [];
          const merged = [...inProgList, ...pendList];
          const seen = new Set();
          const unique = merged.filter((t) => {
            if (seen.has(t.id)) return false;
            seen.add(t.id);
            return true;
          });
          setMontirTasks(unique);
          setMontirTasksTotal((inProgRes.data?.total ?? inProgList.length) + (pendRes.data?.total ?? pendList.length));
        })
        .catch(() => {})
        .finally(() => setMontirTasksLoading(false));
    }
  }, [user?.role]);

  if (loading) return <SkeletonLoader />;

  const fmt = (n) => Number(n || 0).toLocaleString('ar-EG');

  if (user?.role === 'montir') {
    const stats = salaryData?.stats || {};
    const currentPayment = salaryData?.current_month_payment;
    const total = (stats.completed_tasks || 0) + (stats.pending_tasks || 0) + (stats.in_progress_tasks || 0) + (stats.not_approved_tasks || 0) + (stats.rejected_tasks || 0);
    const completedPct = total > 0 ? ((stats.completed_tasks || 0) / total * 100).toFixed(0) : 0;

    const taskDoughnutData = {
      labels: ['مكتملة', 'قيد التنفيذ', 'لم تُسلّم', 'معلقة', 'مرفوضة'],
      datasets: [{
        data: [
          stats.completed_tasks || 0,
          stats.in_progress_tasks || 0,
          stats.not_approved_tasks || 0,
          stats.pending_tasks || 0,
          stats.rejected_tasks || 0,
        ],
        backgroundColor: ['#10B981', '#3B82F6', '#F59E0B', '#EF4444', '#6B7280'],
        borderColor: 'var(--color-bg-card)',
        borderWidth: 3,
        hoverOffset: 6,
      }],
    };

    const taskDoughnutOptions = {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '65%',
      plugins: {
        legend: {
          position: 'bottom',
          rtl: true,
          labels: {
            color: 'var(--color-text-secondary)',
            font: { size: 11, family: 'Cairo' },
            padding: 12,
            usePointStyle: true,
            pointStyleWidth: 8,
          },
        },
        tooltip: {
          backgroundColor: 'var(--color-bg-card)',
          titleColor: 'var(--color-text)',
          bodyColor: 'var(--color-text-secondary)',
          borderColor: 'var(--color-border)',
          borderWidth: 1,
          cornerRadius: 8,
          padding: 10,
        },
      },
      animation: { animateRotate: true, duration: 1200 },
    };

    const salaryPct = salaryData?.total_expected > 0
      ? (currentPayment?.amount_paid || 0) / salaryData.total_expected * 100
      : 0;

    return (
      <div>
        <div className="page-header">
          <div>
            <h2 className="page-title">مرحباً بك يا {user.name} 👋</h2>
            <p className="page-subtitle">ملخص أدائك ومعلومات الراتب</p>
          </div>
        </div>

        {/* Salary Hero Card */}
        <div style={{
          background: 'linear-gradient(135deg, rgba(204, 0, 0, 0.1) 0%, rgba(124, 58, 237, 0.05) 100%)',
          border: '1px solid rgba(204, 0, 0, 0.2)',
          borderRadius: 'var(--radius-xl)',
          padding: 'var(--space-xl)',
          marginBottom: 'var(--space-xl)',
          position: 'relative',
          overflow: 'hidden',
        }}>
          <div style={{ position: 'absolute', top: '-30px', left: '-30px', width: '180px', height: '180px', background: 'radial-gradient(circle, rgba(204, 0, 0, 0.08) 0%, transparent 70%)', borderRadius: '50%' }} />
          <div className="montir-salary-row" style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 'var(--space-lg)' }}>
            <div style={{ flex: 1, minWidth: '250px' }}>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                💰 راتب الشهر الحالي
              </div>
              <div style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--color-primary)', lineHeight: 1.1, marginBottom: 'var(--space-md)' }}>
                {fmt(salaryData?.total_expected || 0)} <span style={{ fontSize: '1rem', fontWeight: 600 }}>ج.م</span>
              </div>

              {/* Salary breakdown bar */}
              <div style={{ marginBottom: 'var(--space-md)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginBottom: '6px' }}>
                  <span>نسبة القبض</span>
                  <span style={{ fontWeight: 700, color: 'var(--color-text)' }}>{salaryPct.toFixed(0)}%</span>
                </div>
                <div style={{ height: '8px', borderRadius: 'var(--radius-full)', background: 'var(--color-bg-input)', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', borderRadius: 'var(--radius-full)',
                    background: currentPayment?.is_paid
                      ? 'linear-gradient(90deg, #10B981, #059669)'
                      : 'linear-gradient(90deg, #CC0000, #F59E0B)',
                    width: `${Math.min(salaryPct, 100)}%`,
                    transition: 'width 0.8s ease',
                  }} />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 'var(--space-lg)', flexWrap: 'wrap' }}>
                <div style={{ background: 'var(--color-bg-card)', padding: 'var(--space-sm) var(--space-md)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                  <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>الأساسي</div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{fmt(salaryData?.base_salary || 0)} ج.م</div>
                </div>
                <div style={{ background: 'rgba(139, 92, 246, 0.08)', padding: 'var(--space-sm) var(--space-md)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(139, 92, 246, 0.2)' }}>
                  <div style={{ fontSize: '11px', color: '#8B5CF6' }}>أرباح النقاط</div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#8B5CF6' }}>{fmt(salaryData?.points_earnings || 0)} ج.م</div>
                </div>
                <div style={{ background: 'rgba(245, 158, 11, 0.08)', padding: 'var(--space-sm) var(--space-md)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
                  <div style={{ fontSize: '11px', color: '#F59E0B' }}>النقاط</div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#F59E0B' }}>{salaryData?.bonus_points || 0}</div>
                </div>
              </div>
            </div>

            {/* Payment status box */}
            <div style={{
              background: currentPayment?.is_paid
                ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(16, 185, 129, 0.03))'
                : 'linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(245, 158, 11, 0.03))',
              border: `1px solid ${currentPayment?.is_paid ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
              borderRadius: 'var(--radius-lg)',
              padding: 'var(--space-lg)',
              textAlign: 'center',
              minWidth: '170px',
            }}>
              <div style={{
                width: '56px', height: '56px', borderRadius: '50%',
                background: currentPayment?.is_paid ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto var(--space-sm)', fontSize: '26px',
                boxShadow: currentPayment?.is_paid ? '0 0 20px rgba(16, 185, 129, 0.2)' : '0 0 20px rgba(245, 158, 11, 0.2)',
              }}>
                {currentPayment?.is_paid ? '✅' : '⏳'}
              </div>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: currentPayment?.is_paid ? '#10B981' : '#F59E0B' }}>
                {currentPayment?.is_paid ? 'تم القبض' : 'لم يُقبض بعد'}
              </div>
              {currentPayment?.due_date && (
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '6px' }}>
                  📅 موعد القبض: {currentPayment.due_date}
                </div>
              )}
              {currentPayment && !currentPayment.is_paid && Number(currentPayment.remaining) > 0 && (
                <div style={{
                  fontSize: 'var(--font-size-xs)', fontWeight: 700, marginTop: '6px',
                  padding: '4px 10px', borderRadius: 'var(--radius-full)',
                  background: 'rgba(239, 68, 68, 0.1)', color: '#EF4444',
                }}>
                  متبقي: {fmt(currentPayment.remaining)} ج.م
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Animated Active Tasks & Deadlines Hero Box */}
        <MontirTasksDeadlineCard
          tasks={montirTasks}
          totalCount={montirTasksTotal}
          loading={montirTasksLoading}
          userId={user.id}
        />

        {/* Two column layout: Doughnut + Stats */}
        <div className="montir-doughnut-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 'var(--space-lg)', marginBottom: 'var(--space-xl)' }}>
          {/* Task Distribution Doughnut */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: 'var(--space-lg) var(--space-lg) 0', fontWeight: 700, fontSize: '1rem' }}>
              📊 توزيع المهام
            </div>
            <div style={{ padding: 'var(--space-md)', height: '280px', position: 'relative' }}>
              <Doughnut data={taskDoughnutData} options={taskDoughnutOptions} />
              <div style={{
                position: 'absolute', top: '42%', left: '50%', transform: 'translate(-50%, -50%)',
                textAlign: 'center', pointerEvents: 'none',
              }}>
                <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--color-text)', lineHeight: 1 }}>{stats.completed_tasks || 0}</div>
                <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>مكتملة</div>
              </div>
            </div>
            {total > 0 && (
              <div style={{
                padding: 'var(--space-sm) var(--space-lg) var(--space-lg)',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>نسبة الإنجاز</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#10B981' }}>{completedPct}%</div>
              </div>
            )}
          </div>

          {/* Task Stats Cards Grid */}
          <div className="montir-stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-md)' }}>
            <div style={{
              background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.1), rgba(59, 130, 246, 0.02))',
              border: '1px solid rgba(59, 130, 246, 0.15)',
              borderRadius: 'var(--radius-lg)', padding: 'var(--space-lg)', display: 'flex', flexDirection: 'column', justifyContent: 'center',
            }}>
              <div style={{ fontSize: '24px', marginBottom: '6px' }}>⏱️</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#3B82F6', lineHeight: 1.1 }}>{stats.completed_hours || 0}</div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '2px' }}>ساعات تصوير مكتملة</div>
            </div>

            <div style={{
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(16, 185, 129, 0.02))',
              border: '1px solid rgba(16, 185, 129, 0.15)',
              borderRadius: 'var(--radius-lg)', padding: 'var(--space-lg)', display: 'flex', flexDirection: 'column', justifyContent: 'center',
            }}>
              <div style={{ fontSize: '24px', marginBottom: '6px' }}>✅</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#10B981', lineHeight: 1.1 }}>{stats.completed_tasks || 0}</div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '2px' }}>مهام مكتملة</div>
            </div>

            <div style={{
              background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.1), rgba(139, 92, 246, 0.02))',
              border: '1px solid rgba(139, 92, 246, 0.15)',
              borderRadius: 'var(--radius-lg)', padding: 'var(--space-lg)', display: 'flex', flexDirection: 'column', justifyContent: 'center',
            }}>
              <div style={{ fontSize: '24px', marginBottom: '6px' }}>🔄</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#8B5CF6', lineHeight: 1.1 }}>{stats.in_progress_tasks || 0}</div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '2px' }}>قيد التنفيذ</div>
            </div>

            <div style={{
              background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(245, 158, 11, 0.02))',
              border: '1px solid rgba(245, 158, 11, 0.15)',
              borderRadius: 'var(--radius-lg)', padding: 'var(--space-lg)', display: 'flex', flexDirection: 'column', justifyContent: 'center',
            }}>
              <div style={{ fontSize: '24px', marginBottom: '6px' }}>⏸️</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#F59E0B', lineHeight: 1.1 }}>{stats.not_approved_tasks || 0}</div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '2px' }}>لم تُسلّم بعد</div>
            </div>

            <div style={{
              background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.1), rgba(239, 68, 68, 0.02))',
              border: '1px solid rgba(239, 68, 68, 0.15)',
              borderRadius: 'var(--radius-lg)', padding: 'var(--space-lg)', display: 'flex', flexDirection: 'column', justifyContent: 'center',
            }}>
              <div style={{ fontSize: '24px', marginBottom: '6px' }}>❌</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#EF4444', lineHeight: 1.1 }}>{stats.rejected_tasks || 0}</div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '2px' }}>مهام مرفوضة</div>
            </div>

            <div style={{
              background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(245, 158, 11, 0.02))',
              border: '1px solid rgba(245, 158, 11, 0.15)',
              borderRadius: 'var(--radius-lg)', padding: 'var(--space-lg)', display: 'flex', flexDirection: 'column', justifyContent: 'center',
            }}>
              <div style={{ fontSize: '24px', marginBottom: '6px' }}>🕐</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#F59E0B', lineHeight: 1.1 }}>{stats.pending_tasks || 0}</div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginTop: '2px' }}>معلقة من الإدارة</div>
            </div>
          </div>
        </div>

        {/* Points Earnings Bar */}
        <div className="montir-points-bar" style={{
          background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.08), rgba(245, 158, 11, 0.05))',
          border: '1px solid rgba(124, 58, 237, 0.15)',
          borderRadius: 'var(--radius-lg)', padding: 'var(--space-lg)',
          marginBottom: 'var(--space-xl)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-md)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
            <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(124, 58, 237, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', flexShrink: 0 }}>⭐</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>نقاط الولاء المحتسبة</div>
              <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-muted)' }}>تحسب بناءً على ساعات التصوير × نقاط الفئة</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-lg)' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#7C3AED' }}>{salaryData?.bonus_points || 0}</div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>نقطة</div>
            </div>
            <div style={{ width: '1px', height: '40px', background: 'var(--color-border)' }} />
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#8B5CF6' }}>{fmt(salaryData?.points_earnings || 0)}</div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>ج.م أرباح</div>
            </div>
          </div>
        </div>

        {/* Payment History */}
        {salaryData?.payment_history?.length > 0 && (
          <div className="card" style={{ marginBottom: 'var(--space-xl)' }}>
            <div className="card-header">
              <h3 className="card-title">📋 سجل الأجور</h3>
            </div>
            <div className="table-container" style={{ border: 'none' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>الشهر</th>
                    <th>الراتب الأساسي</th>
                    <th>أرباح النقاط</th>
                    <th>الإجمالي</th>
                    <th>المدفوع</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {salaryData.payment_history.map(p => (
                    <tr key={p.id}>
                      <td style={{ fontWeight: 600 }}>{p.month_year}</td>
                      <td>{fmt(p.base_salary)} ج.م</td>
                      <td>{fmt(p.points_earnings)} ج.م</td>
                      <td style={{ fontWeight: 700 }}>{fmt(p.total_amount)} ج.م</td>
                      <td>{fmt(p.amount_paid)} ج.م</td>
                      <td>
                        <span className={`badge ${p.is_paid ? 'badge-completed' : 'badge-pending'}`}>
                          {p.is_paid ? '✅ مقبوض' : '⏳ معلق'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Leaderboard */}
        {leaderboard.length > 0 && (
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">🏆 جدول الصدارة</h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '0 var(--space-md) var(--space-md)' }}>
              {leaderboard.map((m, i) => (
                <div key={m.id} style={{
                  display: 'flex', alignItems: 'center', gap: '14px',
                  padding: '12px 16px', borderRadius: '12px',
                  background: m.id === user?.id ? 'rgba(204,0,0,0.08)' : 'rgba(255,255,255,0.03)',
                  border: `1px solid ${m.id === user?.id ? 'rgba(204,0,0,0.25)' : 'var(--color-border)'}`,
                }}>
                  <div style={{ width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: i < 3 ? ['#FFD700', '#C0C0C0', '#CD7F32'][i] : 'var(--color-bg-elevated)', color: i < 3 ? '#000' : 'var(--color-text-muted)', fontWeight: 800, fontSize: '15px', flexShrink: 0 }}>
                    {i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}
                  </div>
                  <div style={{ flex: 1, fontWeight: 700, color: m.id === user?.id ? 'var(--color-primary)' : 'var(--color-text)', fontSize: '15px' }}>
                    {m.name} {m.id === user?.id && <span style={{ fontSize: '12px', opacity: 0.7 }}>(أنت)</span>}
                  </div>
                  <div style={{ display: 'flex', gap: '20px', fontSize: '13px' }}>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ color: 'var(--color-success)', fontWeight: 700 }}>{m.completed_tasks}</div>
                      <div style={{ color: 'var(--color-text-muted)', fontSize: '11px' }}>مهمة</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ color: '#9b59b6', fontWeight: 700 }}>{m.bonus_points ?? 0}</div>
                      <div style={{ color: 'var(--color-text-muted)', fontSize: '11px' }}>نقطة</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Admin / Receptionist dashboard (بدون مخططات مالية لموظف الاستقبال)
  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">لوحة التحكم</h2>
          <p className="page-subtitle">نظرة عامة على النشاط اليومي لعمل الاستوديو</p>
        </div>
      </div>

      <StatsChart data={data} />
      {user?.role !== 'receptionist' && <FinancialChart data={data} />}
      <EmployeeChart data={data} />

      {data?.today_schedule && data.today_schedule.length > 0 && (
        <div className="card" style={{ marginBottom: 'var(--space-xl)' }}>
          <div className="card-header">
            <h3 className="card-title">جدول اليوم</h3>
          </div>
          <div className="table-container" style={{ border: 'none' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>العميل</th>
                  <th>الفئة</th>
                  <th>البداية</th>
                  <th>النهاية</th>
                  <th>الحالة</th>
                </tr>
              </thead>
              <tbody>
                {data.today_schedule.map(booking => (
                  <tr key={booking.id}>
                    <td style={{ color: 'var(--color-text)' }}>{booking.client?.name || '—'}</td>
                    <td>{booking.category?.name || '—'}</td>
                    <td dir="ltr">{new Date(booking.start_time).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' })}</td>
                    <td dir="ltr">{new Date(booking.end_time).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' })}</td>
                    <td><span className={`badge badge-${booking.status}`}>{statusLabel(booking.status)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function statusLabel(status) {
  const labels = { pending: 'معلق', confirmed: 'مؤكد', in_progress: 'جاري', completed: 'مكتمل', cancelled: 'ملغي' };
  return labels[status] || status;
}