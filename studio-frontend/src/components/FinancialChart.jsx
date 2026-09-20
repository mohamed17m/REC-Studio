import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  PointElement,
  LineElement,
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
  PointElement,
  LineElement,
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

const fmt = (n) => Number(n).toLocaleString('ar-EG');

export default function FinancialChart({ data }) {
  if (!data) return null;

  const theme = getThemeColors();
  const sharedTooltip = getSharedTooltip(theme);

  const hasProfits = data.total_profits !== undefined;
  const hasDebtClients = data.debt_clients_count !== undefined;
  const hasDebtAmount = data.total_debt_amount !== undefined;
  const hasWorkingHours = data.total_working_hours !== undefined;
  const hasMonthlyRev = data.monthly_revenue !== undefined;
  const hasYearlyRev = data.yearly_revenue !== undefined;
  const hasPointsCost = data.total_points_cost !== undefined;

  const profits = Number(data.total_profits) || 0;
  const debtAmount = Number(data.total_debt_amount) || 0;
  const monthlyRev = Number(data.monthly_revenue) || 0;
  const yearlyRev = Number(data.yearly_revenue) || 0;
  const pointsCost = Number(data.total_points_cost) || 0;
  const workingHours = Number(data.total_working_hours) || 0;
  const expenses = Number(data.total_expenses) || 0;
  const hasExpenses = data.total_expenses !== undefined;

  /* ── Financial Metric Cards ── */
  const financialCards = [
    hasProfits && {
      key: 'total_profits',
      label: 'إجمالي الأرباح',
      value: `${fmt(profits)} ج.م`,
      icon: '📈',
      color: '#10B981',
      colorAlpha: 'rgba(16, 185, 129, 0.12)',
      trend: profits > 0 ? 'up' : 'neutral',
    },
    hasExpenses && {
      key: 'total_expenses',
      label: 'إجمالي المصروفات',
      value: `${fmt(expenses)} ج.م`,
      icon: '💸',
      color: '#F97316',
      colorAlpha: 'rgba(249, 115, 22, 0.12)',
      trend: expenses > 0 ? 'down' : 'neutral',
    },
    hasDebtClients && {
      key: 'debt_clients_count',
      label: 'عملاء مدينين',
      value: data.debt_clients_count,
      icon: '👤',
      color: '#F59E0B',
      colorAlpha: 'rgba(245, 158, 11, 0.12)',
      trend: Number(data.debt_clients_count) > 0 ? 'down' : 'neutral',
    },
    hasDebtAmount && {
      key: 'total_debt_amount',
      label: 'إجمالي المديونية',
      value: `${fmt(debtAmount)} ج.م`,
      icon: '💰',
      color: '#E11D48',
      colorAlpha: 'rgba(225, 29, 72, 0.12)',
      trend: debtAmount > 0 ? 'down' : 'neutral',
    },
    hasWorkingHours && {
      key: 'total_working_hours',
      label: 'ساعات التصوير',
      value: `${workingHours.toFixed(1)} ساعة`,
      icon: '📷',
      color: '#7C3AED',
      colorAlpha: 'rgba(124, 58, 237, 0.12)',
      trend: 'neutral',
    },
  ].filter(Boolean);

  /* ── Horizontal Bar: Profits vs Costs vs Debt ── */
  const financialBarLabels = [];
  const financialBarValues = [];
  const financialBarColors = [];
  const financialBarAlphas = [];

  if (hasProfits) {
    financialBarLabels.push('صافي الأرباح');
    financialBarValues.push(profits);
    financialBarColors.push('#10B981');
    financialBarAlphas.push('rgba(16, 185, 129, 0.7)');
  }
  if (hasYearlyRev) {
    financialBarLabels.push('إيرادات السنة');
    financialBarValues.push(yearlyRev);
    financialBarColors.push('#3B82F6');
    financialBarAlphas.push('rgba(59, 130, 246, 0.7)');
  }
  if (hasMonthlyRev) {
    financialBarLabels.push('إيرادات الشهر');
    financialBarValues.push(monthlyRev);
    financialBarColors.push('#0D9488');
    financialBarAlphas.push('rgba(13, 148, 136, 0.7)');
  }
  if (hasPointsCost) {
    financialBarLabels.push('تكلفة النقاط');
    financialBarValues.push(pointsCost);
    financialBarColors.push('#D97706');
    financialBarAlphas.push('rgba(217, 119, 6, 0.7)');
  }
  if (hasExpenses) {
    financialBarLabels.push('المصروفات');
    financialBarValues.push(expenses);
    financialBarColors.push('#F97316');
    financialBarAlphas.push('rgba(249, 115, 22, 0.7)');
  }
  if (hasDebtAmount) {
    financialBarLabels.push('إجمالي الديون');
    financialBarValues.push(debtAmount);
    financialBarColors.push('#E11D48');
    financialBarAlphas.push('rgba(225, 29, 72, 0.7)');
  }

  const barMax = Math.max(...financialBarValues, 1);

  const hBarData = {
    labels: financialBarLabels,
    datasets: [{
      data: financialBarValues,
      backgroundColor: financialBarAlphas,
      borderColor: financialBarColors,
      borderWidth: 2,
      borderRadius: 8,
      borderSkipped: false,
      barPercentage: 0.55,
      categoryPercentage: 0.8,
    }],
  };

  const hBarOptions = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: {
        display: true,
        text: 'نظرة مالية شاملة',
        color: theme.text,
        font: { size: 17, weight: '700', family: 'Cairo' },
        padding: { bottom: 20 },
      },
      tooltip: {
        ...sharedTooltip,
        callbacks: {
          label: (ctx) => ` ${Number(ctx.parsed.x).toLocaleString('ar-EG')} ج.م`,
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
          callback: (v) => v.toLocaleString('ar-EG'),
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

  /* ── Doughnut: Revenue Breakdown ── */
  const doughnutLabels = [];
  const doughnutValues = [];
  const doughnutColors = [];

  if (hasProfits && profits > 0) {
    doughnutLabels.push('صافي الأرباح');
    doughnutValues.push(profits);
    doughnutColors.push('#10B981');
  }
  if (hasPointsCost && pointsCost > 0) {
    doughnutLabels.push('تكلفة النقاط');
    doughnutValues.push(pointsCost);
    doughnutColors.push('#D97706');
  }
  if (hasExpenses && expenses > 0) {
    doughnutLabels.push('المصروفات');
    doughnutValues.push(expenses);
    doughnutColors.push('#F97316');
  }
  if (hasDebtAmount && debtAmount > 0) {
    doughnutLabels.push('ديون مستحقة');
    doughnutValues.push(debtAmount);
    doughnutColors.push('#E11D48');
  }

  // If no data, show placeholder
  if (doughnutValues.length === 0) {
    doughnutLabels.push('لا توجد بيانات');
    doughnutValues.push(1);
    doughnutColors.push('#2A2A35');
  }

  const doughnutTotal = doughnutValues.reduce((a, b) => a + b, 0);

  const doughnutData = {
    labels: doughnutLabels,
    datasets: [{
      data: doughnutValues,
      backgroundColor: doughnutColors,
      borderColor: theme.bgElevated,
      borderWidth: 3,
      hoverBorderColor: theme.bgCard,
      hoverOffset: 8,
    }],
  };

  const doughnutOpts = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '68%',
    plugins: {
      legend: {
        position: 'bottom',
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
        text: 'توزيع الإيرادات',
        color: theme.text,
        font: { size: 17, weight: '700', family: 'Cairo' },
        padding: { bottom: 16 },
      },
      tooltip: {
        ...sharedTooltip,
        callbacks: {
          label: (ctx) => ` ${Number(ctx.parsed).toLocaleString('ar-EG')} ج.م`,
        },
      },
    },
    animation: {
      animateRotate: true,
      duration: 1400,
      easing: 'easeOutQuart',
    },
  };

  /* ── Profit Margin Gauge Logic ── */
  const totalRevenue = yearlyRev || profits + pointsCost;
  const profitMargin = totalRevenue > 0 ? ((profits / totalRevenue) * 100).toFixed(1) : 0;
  const debtRatio = totalRevenue > 0 ? ((debtAmount / totalRevenue) * 100).toFixed(1) : 0;

  /* ── Profit vs Debt Comparison Bar ── */
  const comparisonData = {
    labels: ['الأرباح', 'الديون'],
    datasets: [{
      data: [profits, debtAmount],
      backgroundColor: [
        'rgba(16, 185, 129, 0.7)',
        'rgba(225, 29, 72, 0.7)',
      ],
      borderColor: [
        '#10B981',
        '#E11D48',
      ],
      borderWidth: 2,
      borderRadius: 12,
      borderSkipped: false,
      barPercentage: 0.4,
      categoryPercentage: 0.7,
    }],
  };

  const comparisonOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: {
        display: true,
        text: 'الأرباح مقابل الديون',
        color: theme.text,
        font: { size: 17, weight: '700', family: 'Cairo' },
        padding: { bottom: 20 },
      },
      tooltip: {
        ...sharedTooltip,
        callbacks: {
          label: (ctx) => ` ${Number(ctx.parsed.y).toLocaleString('ar-EG')} ج.م`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: {
          color: theme.textSecondary,
          font: { size: 14, family: 'Cairo', weight: '600' },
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
    <div className="financial-chart-section">
      {/* Section Header */}
      <div className="financial-section-header">
        <div className="financial-section-icon">💳</div>
        <div>
          <h3 className="financial-section-title">المخططات المالية</h3>
          <p className="financial-section-subtitle">تحليل مالي شامل للأرباح والمديونيات وساعات العمل</p>
        </div>
      </div>

      {/* Financial Metric Cards */}
      <div className="financial-cards-row">
        {financialCards.map((card, i) => (
          <div
            key={card.key}
            className="financial-metric-card"
            style={{
              '--metric-color': card.color,
              '--metric-color-alpha': card.colorAlpha,
              animationDelay: `${i * 100}ms`,
            }}
          >
            <div className="financial-metric-icon" style={{ background: card.colorAlpha }}>
              {card.icon}
            </div>
            <div className="financial-metric-body">
              <div className="financial-metric-value" style={{ color: card.color }}>{card.value}</div>
              <div className="financial-metric-label">{card.label}</div>
            </div>
            <div className="financial-metric-indicator">
              {card.trend === 'up' && <span className="trend-up">▲</span>}
              {card.trend === 'down' && <span className="trend-down">▼</span>}
              {card.trend === 'neutral' && <span className="trend-neutral">●</span>}
            </div>
            <div className="financial-metric-bar" style={{ background: card.color }} />
          </div>
        ))}
      </div>

      {/* Financial Ratios Row */}
      <div className="financial-ratios-row">
        <div className="ratio-card">
          <div className="ratio-ring" style={{ '--ratio-pct': `${Math.min(profitMargin, 100)}%`, '--ratio-color': '#10B981' }}>
            <div className="ratio-ring-inner">
              <span className="ratio-value">{profitMargin}%</span>
              <span className="ratio-label">هامش الربح</span>
            </div>
          </div>
        </div>
        <div className="ratio-card">
          <div className="ratio-ring" style={{ '--ratio-pct': `${Math.min(debtRatio, 100)}%`, '--ratio-color': '#E11D48' }}>
            <div className="ratio-ring-inner">
              <span className="ratio-value">{debtRatio}%</span>
              <span className="ratio-label">نسبة المديونية</span>
            </div>
          </div>
        </div>
        <div className="ratio-card">
          <div className="ratio-ring" style={{ '--ratio-pct': hasWorkingHours ? `${Math.min((workingHours / Math.max(workingHours, 1)) * 100, 100)}%` : '0%', '--ratio-color': '#7C3AED' }}>
            <div className="ratio-ring-inner">
              <span className="ratio-value">{workingHours.toFixed(1)}</span>
              <span className="ratio-label">ساعة تصوير</span>
            </div>
          </div>
        </div>
        <div className="ratio-card">
          <div className="ratio-ring" style={{ '--ratio-pct': hasDebtClients ? `${Math.min((Number(data.debt_clients_count) / Math.max(Number(data.total_clients), 1)) * 100, 100)}%` : '0%', '--ratio-color': '#F59E0B' }}>
            <div className="ratio-ring-inner">
              <span className="ratio-value">{data.debt_clients_count || 0}</span>
              <span className="ratio-label">عميل مدين</span>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="financial-charts-grid">
        <div className="chart-card chart-card--financial">
          <div className="chart-card-inner chart-card-inner--sm">
            <Bar data={comparisonData} options={comparisonOpts} />
          </div>
        </div>
        <div className="chart-card chart-card--financial">
          <div className="chart-card-inner chart-card-center chart-card-inner--sm">
            <div className="doughnut-center-label">
              <div className="doughnut-center-value">{fmt(doughnutTotal)}</div>
              <div className="doughnut-center-text">ج.م إجمالي</div>
            </div>
            <Doughnut data={doughnutData} options={doughnutOpts} />
          </div>
        </div>
        <div className="chart-card chart-card--financial chart-card--wide">
          <div className="chart-card-inner chart-card-inner--sm">
            <Bar data={hBarData} options={hBarOptions} />
          </div>
        </div>
      </div>
    </div>
  );
}
