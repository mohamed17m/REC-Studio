import { useState } from 'react';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import { useToast } from '../contexts/ToastContext';

export default function ReportsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const fetchReports = async (e) => {
    e.preventDefault();
    if (!from || !to) { toast.error('حدد الفترة الزمنية'); return; }

    setLoading(true);
    try {
      const res = await api.get(`/reports?from=${from}&to=${to}`);
      setData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'خطأ في تحميل التقارير');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">التقارير</h2>
          <p className="page-subtitle">تحليل الإيرادات والجلسات حسب الفترة</p>
        </div>
      </div>

      {/* Date range form */}
      <form onSubmit={fetchReports} className="card" style={{ marginBottom: 'var(--space-xl)', display: 'flex', gap: 'var(--space-md)', alignItems: 'flex-end' }}>
        <div style={{ flex: 1 }}>
          <label className="form-label">من</label>
          <input type="date" className="form-input" value={from} onChange={(e) => setFrom(e.target.value)} dir="ltr" required />
        </div>
        <div style={{ flex: 1 }}>
          <label className="form-label">إلى</label>
          <input type="date" className="form-input" value={to} onChange={(e) => setTo(e.target.value)} dir="ltr" required />
        </div>
        <button type="submit" className="btn btn-primary" disabled={loading} style={{ minHeight: 42 }}>
          {loading ? 'جاري...' : 'عرض التقرير'}
        </button>
      </form>

      {loading && <SkeletonLoader />}

      {data && !loading && (
        <div>
          {/* Summary Stats */}
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-icon primary">💰</div>
              <div>
                <div className="stat-value">{Number(data.total_revenue).toLocaleString('ar-EG')}</div>
                <div className="stat-label">إجمالي الإيرادات (ج.م)</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon info">📅</div>
              <div>
                <div className="stat-value">{data.total_bookings}</div>
                <div className="stat-label">إجمالي الحجوزات</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon success">✅</div>
              <div>
                <div className="stat-value">{data.completed_bookings}</div>
                <div className="stat-label">حجوزات مكتملة</div>
              </div>
            </div>
          </div>

          {/* Sessions by Category */}
          {data.sessions_by_category && data.sessions_by_category.length > 0 && (
            <div className="card">
              <div className="card-header">
                <h3 className="card-title">الجلسات حسب الفئة</h3>
              </div>
              <div className="table-container" style={{ border: 'none' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>الفئة</th>
                      <th>عدد الجلسات</th>
                      <th>الإيرادات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.sessions_by_category.map(item => (
                      <tr key={item.category_id}>
                        <td style={{ color: 'var(--color-text)', fontWeight: 600 }}>{item.category?.name || '—'}</td>
                        <td>{item.total_sessions}</td>
                        <td>{Number(item.revenue).toLocaleString('ar-EG')} ج.م</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
