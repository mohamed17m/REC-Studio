import { Bar, Doughnut, PolarArea } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  RadialLinearScale,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  RadialLinearScale,
  Title,
  Tooltip,
  Legend,
  Filler
);

function getThemeColors() {
  const style = getComputedStyle(document.documentElement);
  return {
    text: style.getPropertyValue('--color-text').trim() || '#F5F5F7',
    textSecondary: style.getPropertyValue('--color-text-secondary').trim() || '#9CA3AF',
    textMuted: style.getPropertyValue('--color-text-muted').trim() || '#6B7280',
    bgCard: style.getPropertyValue('--color-bg-card').trim() || '#1A1A25',
    border: style.getPropertyValue('--color-border').trim() || 'rgba(255, 255, 255, 0.08)',
    bgElevated: style.getPropertyValue('--color-bg-elevated').trim() || '#12121A',
    gridLine: style.getPropertyValue('--color-grid-line').trim() || 'rgba(255, 255, 255, 0.04)',
  };
}

function getSharedTooltip(theme) {
  return {
    backgroundColor: theme.bgElevated,
    titleColor: theme.text,
    bodyColor: theme.textSecondary,
    borderColor: theme.border,
    borderWidth: 1,
    cornerRadius: 12,
    padding: 14,
    titleFont: { size: 14, weight: '600', family: 'Cairo' },
    bodyFont: { size: 13, family: 'Cairo' },
    displayColors: true,
    boxPadding: 6,
  };
}

const EMPLOYEE_COLORS = [
  '#7C3AED', '#0D9488', '#D97706', '#E11D48', '#2563EB',
  '#10B981', '#F59E0B', '#EC4899', '#6366F1', '#14B8A6',
];

function getInitials(name) {
  if (!name) return '؟';
  const parts = name.split(' ');
  return parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase();
}

export default function EmployeeChart({ data }) {
  const employees = data?.employee_tasks_stats;
  if (!employees || employees.length === 0) return null;

  const theme = getThemeColors();
  const sharedTooltip = getSharedTooltip(theme);

  const topEmployee = employees[0]; // already sorted by completed_tasks desc
  const names = employees.map(e => e.name);
  const completedTasks = employees.map(e => e.completed_tasks);
  const pendingTasks = employees.map(e => e.pending_tasks);
  const inProgressTasks = employees.map(e => e.in_progress_tasks);
  const workingHours = employees.map(e => e.working_hours);
  const bonusPoints = employees.map(e => e.bonus_points);
  const totalTasks = employees.map(e => e.total_tasks);

  const colors = employees.map((_, i) => EMPLOYEE_COLORS[i % EMPLOYEE_COLORS.length]);
  const colorsAlpha = colors.map(c => c + 'B3'); // ~70% alpha

  const totalCompleted = completedTasks.reduce((a, b) => a + b, 0);
  const totalPending = pendingTasks.reduce((a, b) => a + b, 0);
  const totalInProgress = inProgressTasks.reduce((a, b) => a + b, 0);
  const totalHours = workingHours.reduce((a, b) => a + b, 0);
  const totalPoints = bonusPoints.reduce((a, b) => a + b, 0);

  /* ── Stacked Bar: Tasks per Employee by Status ── */
  const stackedBarData = {
    labels: names,
    datasets: [
      {
        label: 'مكتملة',
        data: completedTasks,
        backgroundColor: 'rgba(16, 185, 129, 0.7)',
        borderColor: '#10B981',
        borderWidth: 1,
        borderRadius: 4,
        borderSkipped: false,
      },
      {
        label: 'جارية',
        data: inProgressTasks,
        backgroundColor: 'rgba(59, 130, 246, 0.7)',
        borderColor: '#3B82F6',
        borderWidth: 1,
        borderRadius: 4,
        borderSkipped: false,
      },
      {
        label: 'معلقة',
        data: pendingTasks,
        backgroundColor: 'rgba(245, 158, 11, 0.7)',
        borderColor: '#F59E0B',
        borderWidth: 1,
        borderRadius: 4,
        borderSkipped: false,
      },
    ],
  };

  const stackedBarOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        rtl: true,
        labels: {
          color: theme.textSecondary,
          font: { size: 12, family: 'Cairo', weight: '500' },
          padding: 16,
          usePointStyle: true,
          pointStyleWidth: 10,
        },
      },
      title: {
        display: true,
        text: 'المهام لكل موظف حسب الحالة',
        color: theme.text,
        font: { size: 17, weight: '700', family: 'Cairo' },
        padding: { bottom: 16 },
      },
      tooltip: sharedTooltip,
    },
    scales: {
      x: {
        stacked: true,
        grid: { display: false },
        ticks: {
          color: theme.textSecondary,
          font: { size: 12, family: 'Cairo', weight: '600' },
          maxRotation: 30,
        },
        border: { display: false },
      },
      y: {
        stacked: true,
        beginAtZero: true,
        grid: { color: theme.gridLine, drawBorder: false },
        ticks: {
          color: theme.textMuted,
          font: { size: 11, family: 'Cairo' },
          stepSize: 1,
        },
        border: { display: false },
      },
    },
    animation: {
      duration: 1200,
      easing: 'easeOutQuart',
    },
  };

  /* ── Horizontal Bar: Working Hours ── */
  const hoursBarData = {
    labels: names,
    datasets: [{
      label: 'ساعات العمل',
      data: workingHours,
      backgroundColor: colorsAlpha,
      borderColor: colors,
      borderWidth: 2,
      borderRadius: 8,
      borderSkipped: false,
      barPercentage: 0.55,
      categoryPercentage: 0.8,
    }],
  };

  const hoursBarOpts = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: {
        display: true,
        text: 'ساعات التصوير لكل موظف',
        color: theme.text,
        font: { size: 17, weight: '700', family: 'Cairo' },
        padding: { bottom: 16 },
      },
      tooltip: {
        ...sharedTooltip,
        callbacks: {
          label: (ctx) => ` ${Number(ctx.parsed.x).toFixed(1)} ساعة`,
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        grid: { color: theme.gridLine, drawBorder: false },
        ticks: {
          color: theme.textMuted,
          font: { size: 11, family: 'Cairo' },
        },
        border: { display: false },
      },
      y: {
        grid: { display: false },
        ticks: {
          color: theme.textSecondary,
          font: { size: 13, family: 'Cairo', weight: '600' },
        },
        border: { display: false },
      },
    },
    animation: {
      duration: 1200,
      easing: 'easeOutQuart',
    },
  };

  /* ── Doughnut: Task Distribution ── */
  const taskDistData = {
    labels: names,
    datasets: [{
      data: totalTasks,
      backgroundColor: colors,
      borderColor: theme.bgElevated,
      borderWidth: 3,
      hoverBorderColor: theme.bgCard,
      hoverOffset: 8,
    }],
  };

  const taskDistOpts = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '62%',
    plugins: {
      legend: {
        position: 'bottom',
        rtl: true,
        labels: {
          color: theme.textSecondary,
          font: { size: 12, family: 'Cairo', weight: '500' },
          padding: 14,
          usePointStyle: true,
          pointStyleWidth: 10,
        },
      },
      title: {
        display: true,
        text: 'توزيع المهام على الموظفين',
        color: theme.text,
        font: { size: 17, weight: '700', family: 'Cairo' },
        padding: { bottom: 12 },
      },
      tooltip: sharedTooltip,
    },
    animation: {
      animateRotate: true,
      duration: 1400,
      easing: 'easeOutQuart',
    },
  };

  const allTasksCount = totalTasks.reduce((a, b) => a + b, 0);

  /* ── Bonus Points Bar ── */
  const pointsBarData = {
    labels: names,
    datasets: [{
      label: 'نقاط البونص',
      data: bonusPoints,
      backgroundColor: colors.map(c => c + '99'),
      borderColor: colors,
      borderWidth: 2,
      borderRadius: 8,
      borderSkipped: false,
      barPercentage: 0.5,
      categoryPercentage: 0.75,
    }],
  };

  const pointsBarOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: {
        display: true,
        text: 'نقاط البونص لكل موظف',
        color: theme.text,
        font: { size: 17, weight: '700', family: 'Cairo' },
        padding: { bottom: 16 },
      },
      tooltip: sharedTooltip,
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          color: theme.textSecondary,
          font: { size: 12, family: 'Cairo', weight: '600' },
          maxRotation: 30,
        },
        border: { display: false },
      },
      y: {
        beginAtZero: true,
        grid: { color: theme.gridLine, drawBorder: false },
        ticks: {
          color: theme.textMuted,
          font: { size: 11, family: 'Cairo' },
        },
        border: { display: false },
      },
    },
    animation: {
      duration: 1200,
      easing: 'easeOutQuart',
    },
  };

  return (
    <div className="employee-chart-section">
      {/* Section Header */}
      <div className="employee-section-header">
        <div className="employee-section-icon">👷</div>
        <div>
          <h3 className="employee-section-title">إحصائيات الموظفين</h3>
          <p className="employee-section-subtitle">أداء الموظفين والمهام المسندة إليهم</p>
        </div>
      </div>

      {/* Top Employee Highlight + Summary Cards */}
      <div className="employee-highlight-row">
        {topEmployee && (
          <div className="employee-top-card">
            <div className="employee-top-rank">🥇</div>
            <div className="employee-top-avatar" style={{ background: EMPLOYEE_COLORS[0] }}>
              {getInitials(topEmployee.name)}
            </div>
            <div className="employee-top-info">
              <div className="employee-top-name">{topEmployee.name}</div>
              <div className="employee-top-role">
                {topEmployee.role === 'montir' ? 'فني' : 'استقبال'}
              </div>
            </div>
            <div className="employee-top-stats">
              <div className="employee-top-stat">
                <span className="employee-top-stat-value">{topEmployee.completed_tasks}</span>
                <span className="employee-top-stat-label">مهمة مكتملة</span>
              </div>
              <div className="employee-top-stat">
                <span className="employee-top-stat-value">{topEmployee.working_hours.toFixed(1)}</span>
                <span className="employee-top-stat-label">ساعة عمل</span>
              </div>
              <div className="employee-top-stat">
                <span className="employee-top-stat-value">{topEmployee.bonus_points}</span>
                <span className="employee-top-stat-label">نقطة بونص</span>
              </div>
            </div>
            <div className="employee-top-badge">أكثر الموظفين أخذاً للمهام</div>
          </div>
        )}

        <div className="employee-summary-grid">
          <div className="employee-summary-card">
            <div className="employee-summary-icon" style={{ background: 'rgba(16, 185, 129, 0.12)' }}>✅</div>
            <div className="employee-summary-value">{totalCompleted}</div>
            <div className="employee-summary-label">مهام مكتملة</div>
          </div>
          <div className="employee-summary-card">
            <div className="employee-summary-icon" style={{ background: 'rgba(59, 130, 246, 0.12)' }}>🔄</div>
            <div className="employee-summary-value">{totalInProgress}</div>
            <div className="employee-summary-label">مهام جارية</div>
          </div>
          <div className="employee-summary-card">
            <div className="employee-summary-icon" style={{ background: 'rgba(245, 158, 11, 0.12)' }}>⏳</div>
            <div className="employee-summary-value">{totalPending}</div>
            <div className="employee-summary-label">مهام معلقة</div>
          </div>
          <div className="employee-summary-card">
            <div className="employee-summary-icon" style={{ background: 'rgba(124, 58, 237, 0.12)' }}>⏰</div>
            <div className="employee-summary-value">{totalHours.toFixed(1)}</div>
            <div className="employee-summary-label">ساعة تصوير</div>
          </div>
          <div className="employee-summary-card">
            <div className="employee-summary-icon" style={{ background: 'rgba(124, 58, 237, 0.12)' }}>💎</div>
            <div className="employee-summary-value">{totalPoints}</div>
            <div className="employee-summary-label">نقاط بونص</div>
          </div>
          <div className="employee-summary-card">
            <div className="employee-summary-icon" style={{ background: 'rgba(204, 0, 0, 0.12)' }}>👷</div>
            <div className="employee-summary-value">{employees.length}</div>
            <div className="employee-summary-label">موظف نشط</div>
          </div>
        </div>
      </div>

      {/* Employee Ranking List */}
      <div className="employee-ranking-list">
        {employees.map((emp, i) => {
          const maxTasks = Math.max(...totalTasks, 1);
          const pct = (emp.total_tasks / maxTasks) * 100;
          const completedPct = emp.total_tasks > 0 ? (emp.completed_tasks / emp.total_tasks) * 100 : 0;
          return (
            <div
              key={emp.id}
              className="employee-ranking-item"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <div className="employee-ranking-rank" style={{
                background: i < 3
                  ? ['linear-gradient(135deg, #FFD700, #D4A017)', 'linear-gradient(135deg, #C0C0C0, #8E8E8E)', 'linear-gradient(135deg, #CD7F32, #8B5E3C)'][i]
                  : 'var(--color-bg-elevated)',
                color: i < 3 ? '#000' : 'var(--color-text-muted)',
              }}>
                {i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}
              </div>
              <div className="employee-ranking-avatar" style={{ background: EMPLOYEE_COLORS[i % EMPLOYEE_COLORS.length] }}>
                {getInitials(emp.name)}
              </div>
              <div className="employee-ranking-info">
                <div className="employee-ranking-name">{emp.name}</div>
                <div className="employee-ranking-meta">
                  {emp.role === 'montir' ? 'فني' : 'استقبال'} · {emp.working_hours.toFixed(1)} ساعة · {emp.bonus_points} نقطة
                </div>
              </div>
              <div className="employee-ranking-bar-container">
                <div className="employee-ranking-bar-bg">
                  <div
                    className="employee-ranking-bar-fill"
                    style={{
                      width: `${pct}%`,
                      background: EMPLOYEE_COLORS[i % EMPLOYEE_COLORS.length],
                    }}
                  />
                  <div
                    className="employee-ranking-bar-completed"
                    style={{
                      width: `${completedPct}%`,
                    }}
                  />
                </div>
              </div>
              <div className="employee-ranking-tasks">
                <span className="employee-ranking-tasks-done">{emp.completed_tasks}</span>
                <span className="employee-ranking-tasks-sep">/</span>
                <span className="employee-ranking-tasks-total">{emp.total_tasks}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="employee-charts-grid">
        <div className="chart-card chart-card--employee chart-card--wide">
          <div className="chart-card-inner chart-card-inner--sm">
            <Bar data={stackedBarData} options={stackedBarOpts} />
          </div>
        </div>
        <div className="chart-card chart-card--employee">
          <div className="chart-card-inner chart-card-center chart-card-inner--sm">
            <div className="doughnut-center-label">
              <div className="doughnut-center-value">{allTasksCount}</div>
              <div className="doughnut-center-text">إجمالي المهام</div>
            </div>
            <Doughnut data={taskDistData} options={taskDistOpts} />
          </div>
        </div>
        <div className="chart-card chart-card--employee">
          <div className="chart-card-inner chart-card-inner--sm">
            <Bar data={pointsBarData} options={pointsBarOpts} />
          </div>
        </div>
        <div className="chart-card chart-card--employee chart-card--wide">
          <div className="chart-card-inner chart-card-inner--hbar">
            <Bar data={hoursBarData} options={hoursBarOpts} />
          </div>
        </div>
      </div>
    </div>
  );
}
