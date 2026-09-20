import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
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

export default function StatsChart({ data }) {
  if (!data) return null;

  const theme = getThemeColors();

  const stats = [
    { key: 'today_bookings', label: 'حجوزات اليوم', color: '#CC0000', colorAlpha: 'rgba(204, 0, 0, 0.65)', icon: '📅' },
    { key: 'today_sessions', label: 'جلسات اليوم', color: '#10B981', colorAlpha: 'rgba(16, 185, 129, 0.65)', icon: '🎬' },
    { key: 'total_clients', label: 'إجمالي العملاء', color: '#3B82F6', colorAlpha: 'rgba(59, 130, 246, 0.65)', icon: '👥' },
    { key: 'total_sessions', label: 'إجمالي الجلسات', color: '#0D9488', colorAlpha: 'rgba(13, 148, 136, 0.65)', icon: '🎬' },
    { key: 'total_lifetime_bookings', label: 'إجمالي الحجوزات', color: '#D97706', colorAlpha: 'rgba(217, 119, 6, 0.65)', icon: '📆' },
    { key: 'debt_clients_count', label: 'عملاء مدينين', color: '#E11D48', colorAlpha: 'rgba(225, 29, 72, 0.65)', icon: '👥' },
  ];

  const filteredStats = stats.filter(s => data[s.key] !== undefined);
  const values = filteredStats.map(s => Number(data[s.key]) || 0);
  const maxVal = Math.max(...values, 1);

  const barChartData = {
    labels: filteredStats.map(s => s.label),
    datasets: [{
      data: values,
      backgroundColor: filteredStats.map(s => s.colorAlpha),
      borderColor: filteredStats.map(s => s.color),
      borderWidth: 2,
      borderRadius: 8,
      borderSkipped: false,
      barPercentage: 0.6,
      categoryPercentage: 0.75,
    }],
  };

  const barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      title: {
        display: true,
        text: 'إحصائيات النظام',
        color: theme.text,
        font: { size: 18, weight: '700', family: 'Cairo' },
        padding: { bottom: 24 },
      },
      tooltip: {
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
        callbacks: {
          label: function(ctx) {
            return ` ${ctx.parsed.y}`;
          }
        }
      },
    },
    scales: {
      x: {
        grid: { color: theme.gridLine, drawBorder: false },
        ticks: {
          color: theme.textMuted,
          font: { size: 12, family: 'Cairo', weight: '500' },
        },
        border: { display: false },
      },
      y: {
        beginAtZero: true,
        grid: { color: theme.gridLine, drawBorder: false },
        ticks: {
          color: theme.textMuted,
          font: { size: 11, family: 'Cairo' },
          stepSize: Math.ceil(maxVal / 5) || 1,
        },
        border: { display: false },
      },
    },
    animation: {
      duration: 1200,
      easing: 'easeOutQuart',
    },
  };

  const doughnutData = {
    labels: filteredStats.map(s => s.label),
    datasets: [{
      data: values,
      backgroundColor: filteredStats.map(s => s.color),
      borderColor: theme.bgElevated,
      borderWidth: 3,
      hoverBorderColor: theme.bgCard,
      hoverOffset: 8,
    }],
  };

  const doughnutOptions = {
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
      tooltip: {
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
      },
    },
    animation: {
      animateRotate: true,
      duration: 1400,
      easing: 'easeOutQuart',
    },
  };

  const totalValue = values.reduce((a, b) => a + b, 0);

  return (
    <div className="stats-chart-section">
      {/* Summary Cards Row */}
      <div className="chart-summary-row">
        {filteredStats.map((stat, i) => (
          <div
            key={stat.key}
            className="chart-summary-card"
            style={{
              '--card-accent': stat.color,
              '--card-accent-alpha': stat.colorAlpha,
              animationDelay: `${i * 80}ms`,
            }}
          >
            <div className="chart-summary-icon">{stat.icon}</div>
            <div className="chart-summary-info">
              <div className="chart-summary-value">{data[stat.key]}</div>
              <div className="chart-summary-label">{stat.label}</div>
            </div>
            <div className="chart-summary-bar" style={{ background: stat.color }} />
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="charts-grid">
        <div className="chart-card chart-card--bar">
          <div className="chart-card-inner">
            <Bar data={barChartData} options={barChartOptions} />
          </div>
        </div>
        <div className="chart-card chart-card--doughnut">
          <div className="chart-card-inner chart-card-center">
            <div className="doughnut-center-label">
              <div className="doughnut-center-value">{totalValue}</div>
              <div className="doughnut-center-text">إجمالي</div>
            </div>
            <Doughnut data={doughnutData} options={doughnutOptions} />
          </div>
        </div>
      </div>
    </div>
  );
}
