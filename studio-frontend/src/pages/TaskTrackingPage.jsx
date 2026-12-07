import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import { ROLE_LABELS_AR } from '../components/tasks/TaskAssignmentsSelector';

const STATUS_LABELS = {
  pending: 'معلق',
  in_progress: 'جاري',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};

const ROLE_BADGES = {
  shooting: { label: '📸 تصوير', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.14)' },
  editing: { label: '🎬 مونتاج', color: '#A78BFA', bg: 'rgba(139, 92, 246, 0.14)' },
  uploading: { label: '☁️ رفع', color: '#10B981', bg: 'rgba(16, 185, 129, 0.14)' },
  all: { label: '⭐ كل المهام', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.14)' },
};

const TRANSFER_STATUS = {
  pending: { label: '⏳ بانتظار الموافقة', color: '#F59E0B' },
  approved: { label: '✅ تمت الموافقة', color: '#10B981' },
  rejected: { label: '✕ مرفوض', color: '#EF4444' },
};

function formatDurationMinutes(mins) {
  if (mins === null || mins === undefined) return '—';
  const total = Math.max(0, Number(mins));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h > 0 && m > 0) return `${h} س ${m} د`;
  if (h > 0) return `${h} ساعة`;
  return `${m} دقيقة`;
}

function formatCairoDateTime(dt) {
  if (!dt) return '—';
  return new Date(dt).toLocaleString('ar-EG', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Cairo',
  });
}

export default function TaskTrackingPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('assignments'); // 'assignments' | 'transfers'
  const [filters, setFilters] = useState({
    user_id: '',
    status: '',
    task_role: '',
    overdue_only: false,
  });
  const [transferStatusFilter, setTransferStatusFilter] = useState('');
  const toast = useToast();
  const { user } = useAuth();
  const isMontir = user?.role === 'montir';
  const canReviewTransfers = user?.role === 'super_admin' || user?.role === 'receptionist';

  const fetchTracking = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filters.user_id) params.set('user_id', filters.user_id);
      if (filters.status) params.set('status', filters.status);
      if (filters.task_role) params.set('task_role', filters.task_role);
      if (filters.overdue_only) params.set('overdue_only', '1');
      const qs = params.toString();
      const res = await api.get(qs ? `/tasks/tracking?${qs}` : '/tasks/tracking');
      setData(res.data);
    } catch (e) {
      toast.error('خطأ في تحميل بيانات تتبع المهام');
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    fetchTracking();
  }, [fetchTracking]);

  const handleReviewTransfer = async (transferId, action) => {
    try {
      const res = await api.post(`/task-transfers/${transferId}/${action}`);
      toast.success(res.data?.message || (action === 'approve' ? 'تمت الموافقة' : 'تم الرفض'));
      fetchTracking();
    } catch (err) {
      toast.error(err.response?.data?.message || 'حدث خطأ');
    }
  };

  if (loading) return <SkeletonLoader rows={8} />;

  const summary = data?.summary || {};
  const employeesSummary = data?.employees_summary || [];
  const assignments = data?.assignments || [];
  const transfers = (data?.transfers || []).filter(
    (tr) => !transferStatusFilter || tr.status === transferStatusFilter,
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">{isMontir ? '🛰️ تتبع مهامي' : '🛰️ تتبع المهام وأداء الموظفين'}</h2>
          <p className="page-subtitle">
            {isMontir
              ? 'متابعة مهامك، المواعيد النهائية، أوقات التسليم، ومن يعمل معك على كل مهمة'
              : 'متابعة حالة كل موظف، المواعيد النهائية، أوقات التسليم، وسجل النقل'}
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={fetchTracking}>
          🔄 تحديث
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="stat-grid" style={{ marginBottom: 'var(--space-xl)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-md)' }}>
        <div className="stat-card" style={{ background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.1) 0%, rgba(56, 189, 248, 0.02) 100%)', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
          <div className="stat-icon" style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>📋</div>
          <div>
            <div className="stat-value" style={{ color: '#38bdf8', fontSize: '1.4rem' }}>{summary.total_assignments || 0}</div>
            <div className="stat-label">إجمالي التكليفات</div>
          </div>
        </div>
        <div className="stat-card" style={{ background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.1) 0%, rgba(59, 130, 246, 0.02) 100%)', border: '1px solid rgba(59, 130, 246, 0.2)' }}>
          <div className="stat-icon" style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#3B82F6' }}>⏳</div>
          <div>
            <div className="stat-value" style={{ color: '#3B82F6', fontSize: '1.4rem' }}>{summary.in_progress_count || 0}</div>
            <div className="stat-label">قيد التنفيذ الآن</div>
          </div>
        </div>
        <div className="stat-card" style={{ background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(16, 185, 129, 0.02) 100%)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
          <div className="stat-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10B981' }}>✅</div>
          <div>
            <div className="stat-value" style={{ color: '#10B981', fontSize: '1.4rem' }}>{summary.completed_count || 0}</div>
            <div className="stat-label">تكليفات مسلّمة</div>
          </div>
        </div>
        <div className="stat-card" style={{ background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(239, 68, 68, 0.02) 100%)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
          <div className="stat-icon" style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#EF4444' }}>⚠️</div>
          <div>
            <div className="stat-value" style={{ color: '#EF4444', fontSize: '1.4rem' }}>{summary.overdue_count || 0}</div>
            <div className="stat-label">متأخرة عن الديدلاين</div>
          </div>
        </div>
      </div>

      {/* Employee Workload & Speed Summary Cards (hidden for montir) */}
      {!isMontir && employeesSummary.length > 0 && (
        <div style={{ marginBottom: 'var(--space-xl)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-md)', flexWrap: 'wrap', gap: '8px' }}>
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>👥 ملخص أداء الموظفين (اضغط للتصفية)</h3>
            {filters.user_id && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setFilters((f) => ({ ...f, user_id: '' }))}
              >
                ✕ عرض كل الموظفين
              </button>
            )}
          </div>
          <div className="sessions-cards-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
            {employeesSummary.map((emp) => {
              const isSelected = String(filters.user_id) === String(emp.id);
              return (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, user_id: isSelected ? '' : String(emp.id) }))}
                  className="card"
                  style={{
                    textAlign: 'right',
                    padding: 'var(--space-md)',
                    cursor: 'pointer',
                    borderColor: isSelected ? 'var(--color-primary)' : undefined,
                    background: isSelected ? 'var(--color-primary-subtle)' : undefined,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-sm)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                    <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--color-text)' }}>{emp.name}</span>
                    <span className="badge" style={{ background: 'var(--color-background-soft)', color: 'var(--color-text-secondary)' }}>
                      {ROLE_LABELS_AR[emp.role] || emp.role}
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', width: '100%' }}>
                    <div className="session-metric-box" style={{ padding: '6px 4px' }}>
                      <div className="session-metric-label">معلق</div>
                      <div className="session-metric-val" style={{ color: '#F59E0B', fontSize: '0.9rem' }}>{emp.pending_count}</div>
                    </div>
                    <div className="session-metric-box" style={{ padding: '6px 4px' }}>
                      <div className="session-metric-label">جاري</div>
                      <div className="session-metric-val" style={{ color: '#3B82F6', fontSize: '0.9rem' }}>{emp.in_progress_count}</div>
                    </div>
                    <div className="session-metric-box" style={{ padding: '6px 4px' }}>
                      <div className="session-metric-label">سلم</div>
                      <div className="session-metric-val" style={{ color: '#10B981', fontSize: '0.9rem' }}>{emp.completed_count}</div>
                    </div>
                    <div className="session-metric-box" style={{ padding: '6px 4px' }}>
                      <div className="session-metric-label">متأخر</div>
                      <div className="session-metric-val" style={{ color: emp.overdue_count > 0 ? '#EF4444' : 'var(--color-text-muted)', fontSize: '0.9rem' }}>{emp.overdue_count}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--color-text-muted)', width: '100%' }}>
                    <span>⏱️ متوسط التسليم: <strong style={{ color: 'var(--color-text)' }}>{formatDurationMinutes(emp.avg_duration_minutes)}</strong></span>
                    {emp.late_deliveries > 0 && (
                      <span style={{ color: '#EF4444' }}>تأخير سابق: {emp.late_deliveries}</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main View Tabs */}
      <div className="payment-mode-pills" style={{ marginBottom: 'var(--space-lg)', maxWidth: '480px' }}>
        <button
          type="button"
          className={`payment-mode-pill ${activeTab === 'assignments' ? 'active' : ''}`}
          onClick={() => setActiveTab('assignments')}
        >
          📋 {isMontir ? 'جدول تتبع مهامي' : 'جدول تتبع الموظفين'} ({assignments.length})
        </button>
        <button
          type="button"
          className={`payment-mode-pill ${activeTab === 'transfers' ? 'active' : ''}`}
          onClick={() => setActiveTab('transfers')}
        >
          🔄 سجل وطلبات النقل {summary.pending_transfers_count > 0 ? `(${summary.pending_transfers_count} معلق)` : ''}
        </button>
      </div>

      {activeTab === 'assignments' ? (
        <>
          {/* Filter Bar */}
          <div className="card" style={{ marginBottom: 'var(--space-lg)', display: 'flex', gap: 'var(--space-md)', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            {!isMontir && (
              <div style={{ flex: 1, minWidth: '160px' }}>
                <label className="form-label">الموظف</label>
                <select
                  className="form-select"
                  value={filters.user_id}
                  onChange={(e) => setFilters({ ...filters, user_id: e.target.value })}
                >
                  <option value="">كل الموظفين</option>
                  {employeesSummary.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.name} ({ROLE_LABELS_AR[emp.role] || emp.role})</option>
                  ))}
                </select>
              </div>
            )}
            <div style={{ flex: 1, minWidth: '160px' }}>
              <label className="form-label">الحالة</label>
              <select
                className="form-select"
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              >
                <option value="">كل الحالات</option>
                <option value="pending">معلق</option>
                <option value="in_progress">جاري</option>
                <option value="completed">مكتمل</option>
              </select>
            </div>
            <div style={{ flex: 1, minWidth: '160px' }}>
              <label className="form-label">المرحلة</label>
              <select
                className="form-select"
                value={filters.task_role}
                onChange={(e) => setFilters({ ...filters, task_role: e.target.value })}
              >
                <option value="">كل المراحل</option>
                <option value="shooting">📸 تصوير</option>
                <option value="editing">🎬 مونتاج</option>
                <option value="uploading">☁️ رفع</option>
                <option value="all">⭐ كل المهام (شاملة)</option>
              </select>
            </div>
            <button
              type="button"
              className={`btn ${filters.overdue_only ? 'btn-danger' : 'btn-secondary'}`}
              style={{ height: '42px' }}
              onClick={() => setFilters((f) => ({ ...f, overdue_only: !f.overdue_only }))}
            >
              ⚠️ المتأخرين فقط {filters.overdue_only ? '✓' : ''}
            </button>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {assignments.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">🛰️</div>
                <div className="empty-state-text">لا توجد تكليفات مطابقة للتصفية</div>
              </div>
            ) : (
              <div className="table-container" style={{ border: 'none' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>{isMontir ? 'المشاركون معك' : 'الموظف'}</th>
                      <th>المهمة</th>
                      <th>المرحلة</th>
                      <th>الحالة</th>
                      <th>الديدلاين</th>
                      <th>وقت البدء</th>
                      <th>وقت التسليم</th>
                      <th>مدة التنفيذ</th>
                      <th>الرابط</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignments.map((row) => {
                      const roleBadge = row.task_role ? ROLE_BADGES[row.task_role] : null;
                      return (
                        <tr key={row.id} style={row.is_overdue ? { background: 'rgba(239, 68, 68, 0.05)' } : undefined}>
                          <td>
                            {isMontir ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '170px' }}>
                                {Array.isArray(row.session_stages) && row.session_stages.length > 1 ? (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                    {row.session_stages.map((st) => {
                                      const stBadge = ROLE_BADGES[st.task_role];
                                      const stIcon = st.status === 'completed' ? '✅' : st.status === 'in_progress' ? '🔄' : '⏳';
                                      const names = st.assignees?.map((u) => u.name).join('، ') || '—';
                                      return (
                                        <div
                                          key={st.id}
                                          style={{
                                            fontSize: '11.5px',
                                            color: st.is_current ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                                            fontWeight: st.is_current ? 700 : 500,
                                          }}
                                        >
                                          {stIcon} {stBadge?.label || st.task_role}: <strong>{names}</strong>
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : Array.isArray(row.coworkers) && row.coworkers.length > 0 ? (
                                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                                    {row.coworkers.map((cw) => (
                                      <span
                                        key={cw.id}
                                        className="badge"
                                        style={{ background: 'var(--color-background-soft)', color: 'var(--color-text)', fontSize: '11px' }}
                                      >
                                        👥 {cw.name}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>مهمة فردية</span>
                                )}
                              </div>
                            ) : (
                              <>
                                <div style={{ fontWeight: 700, color: 'var(--color-text)' }}>{row.user.name}</div>
                                <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{ROLE_LABELS_AR[row.user.role] || row.user.role}</div>
                              </>
                            )}
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, color: 'var(--color-text)', maxWidth: '260px' }}>{row.task_title}</div>
                            {row.client_name && (
                              <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)' }}>العميل: {row.client_name}</div>
                            )}
                          </td>
                          <td>
                            {roleBadge ? (
                              <span className="badge" style={{ background: roleBadge.bg, color: roleBadge.color }}>{roleBadge.label}</span>
                            ) : '—'}
                          </td>
                          <td>
                            <span className={`badge badge-${row.status}`}>{STATUS_LABELS[row.status] || row.status}</span>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {row.due_date ? (
                              <div>
                                <div style={{ color: row.is_overdue ? 'var(--color-error)' : 'var(--color-text)', fontWeight: row.is_overdue ? 700 : 500 }}>
                                  {formatCairoDateTime(row.due_date)}
                                </div>
                                {row.is_overdue && <span className="badge badge-cancelled" style={{ marginTop: '2px' }}>⚠️ متأخر</span>}
                                {row.delivered_late && <span className="badge badge-pending" style={{ marginTop: '2px' }}>سُلم متأخراً</span>}
                              </div>
                            ) : '—'}
                          </td>
                          <td style={{ whiteSpace: 'nowrap', fontSize: '12.5px' }}>{formatCairoDateTime(row.started_at)}</td>
                          <td style={{ whiteSpace: 'nowrap', fontSize: '12.5px' }}>{formatCairoDateTime(row.completed_at)}</td>
                          <td style={{ whiteSpace: 'nowrap', fontWeight: 700, color: row.duration_minutes != null ? 'var(--color-success)' : 'var(--color-text-muted)' }}>
                            {formatDurationMinutes(row.duration_minutes)}
                          </td>
                          <td>
                            {row.project_link ? (
                              <a href={row.project_link} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary)', textDecoration: 'underline', fontWeight: 600 }}>
                                🔗 معاينة
                              </a>
                            ) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="card" style={{ marginBottom: 'var(--space-lg)', maxWidth: '300px' }}>
            <label className="form-label">حالة الطلب</label>
            <select
              className="form-select"
              value={transferStatusFilter}
              onChange={(e) => setTransferStatusFilter(e.target.value)}
            >
              <option value="">الكل</option>
              <option value="pending">بانتظار الموافقة</option>
              <option value="approved">تمت الموافقة</option>
              <option value="rejected">مرفوض</option>
            </select>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {transfers.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">🔄</div>
                <div className="empty-state-text">لا توجد طلبات نقل مسجلة</div>
              </div>
            ) : (
              <div className="table-container" style={{ border: 'none' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>المهمة</th>
                      <th>من الموظف</th>
                      <th>إلى الموظف</th>
                      <th>السبب</th>
                      <th>الحالة</th>
                      <th>المراجع</th>
                      <th>التوقيت</th>
                      <th>إجراء</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transfers.map((tr) => {
                      const info = TRANSFER_STATUS[tr.status] || { label: tr.status, color: 'var(--color-text-muted)' };
                      return (
                        <tr key={tr.id}>
                          <td style={{ fontWeight: 600, color: 'var(--color-text)', maxWidth: '240px' }}>
                            {tr.task?.title || `#${tr.task_id}`}
                          </td>
                          <td>{tr.from_user?.name || '—'}</td>
                          <td style={{ fontWeight: 700, color: 'var(--color-primary)' }}>{tr.to_user?.name || '—'}</td>
                          <td>{tr.reason || '—'}</td>
                          <td>
                            <strong style={{ color: info.color }}>{info.label}</strong>
                          </td>
                          <td>{tr.reviewed_by?.name || '—'}</td>
                          <td style={{ whiteSpace: 'nowrap', fontSize: '12px' }}>{formatCairoDateTime(tr.created_at)}</td>
                          <td>
                            {canReviewTransfers && tr.status === 'pending' ? (
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  style={{ background: '#10B981', borderColor: '#10B981', padding: '4px 10px', fontSize: '12px' }}
                                  onClick={() => handleReviewTransfer(tr.id, 'approve')}
                                >
                                  ✅ موافقة
                                </button>
                                <button
                                  type="button"
                                  className="btn-soft-danger"
                                  style={{ padding: '4px 10px', fontSize: '12px' }}
                                  onClick={() => handleReviewTransfer(tr.id, 'reject')}
                                >
                                  ✕ رفض
                                </button>
                              </div>
                            ) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
