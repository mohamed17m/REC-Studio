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
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import { ROLE_LABELS_AR } from '../components/tasks/TaskAssignmentsSelector';
import { getOrderedSiblingStages, getBlockingPrecedingStage } from '../utils/taskSequence';
import { formatHours } from '../components/bookings/bookingUtils';

const TASK_ROLE_BADGES = {
  shooting: { label: '📸 تصوير', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.14)' },
  editing: { label: '🎬 مونتاج', color: '#A78BFA', bg: 'rgba(139, 92, 246, 0.14)' },
  uploading: { label: '☁️ رفع', color: '#10B981', bg: 'rgba(16, 185, 129, 0.14)' },
  all: { label: '⭐ كل المهام', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.14)' },
};

const TRANSFER_STATUS_LABELS = {
  pending: { label: '⏳ بانتظار موافقة الإدارة', color: '#F59E0B' },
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

function toDatetimeLocalValue(isoOrSql) {
  if (!isoOrSql) return '';
  const d = new Date(isoOrSql);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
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

ChartJS.register(ArcElement, Tooltip, Legend);

export default function TasksPage({ filterStatus }) {
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [pendingTransfers, setPendingTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState(filterStatus || '');
  const [roleFilter, setRoleFilter] = useState('');
  const [onlyMyTasks, setOnlyMyTasks] = useState(false);
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [taskToComplete, setTaskToComplete] = useState(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', description: '', priority: 'low' });
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [taskToAssign, setTaskToAssign] = useState(null);
  const [assignForm, setAssignForm] = useState({ assigned_user_ids: [], deadlines: {} });
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [taskToTransfer, setTaskToTransfer] = useState(null);
  const [transferForm, setTransferForm] = useState({ to_user_id: '', reason: '' });
  const [transferring, setTransferring] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [projectLink, setProjectLink] = useState('');
  const [errorMessage, setErrorMessage] = useState(null);
  const { user } = useAuth();
  const toast = useToast();

  const isManager = user?.role === 'super_admin' || user?.role === 'receptionist';

  useEffect(() => {
    setStatusFilter(filterStatus || '');
    setLoading(true);
  }, [filterStatus]);

  const getTaskAssignees = (task) => {
    const list = [];
    const seen = new Set();
    if (Array.isArray(task.assignees)) {
      for (const u of task.assignees) {
        if (u && !seen.has(Number(u.id))) {
          seen.add(Number(u.id));
          list.push(u);
        }
      }
    }
    if (task.assigned_to && typeof task.assigned_to === 'object' && !seen.has(Number(task.assigned_to.id))) {
      seen.add(Number(task.assigned_to.id));
      list.push(task.assigned_to);
    }
    return list;
  };

  // Check if montir has any in_progress assignment
  const hasActiveTask = tasks.some((t) => {
    const mine = getTaskAssignees(t).find((u) => Number(u.id) === Number(user?.id));
    return mine ? (mine.pivot?.status || t.status) === 'in_progress' : false;
  });

  const fetchTasksAndStats = async () => {
    try {
      const params = new URLSearchParams();
      const activeFilter = statusFilter || (user?.role === 'montir' ? 'pending' : '');
      if (activeFilter) params.set('status', activeFilter);
      if (roleFilter) params.set('task_role', roleFilter);
      if (onlyMyTasks && user?.role !== 'montir') params.set('assigned_to', 'me');

      const queryStr = params.toString();
      const url = queryStr ? `/tasks?${queryStr}` : '/tasks';

      const promises = [
        api.get(url),
        api.get('/tasks/stats'),
        api.get('/notes/assignable-users'),
      ];

      if (isManager) {
        promises.push(api.get('/task-transfers?status=pending'));
      }

      const res = await Promise.all(promises);

      setTasks(res[0].data.data || res[0].data);
      setStats(res[1].data);
      setEmployees(res[2].data?.users || []);
      if (res[3]) {
        setPendingTransfers(res[3].data?.data || []);
      }
    } catch (e) {
      setErrorMessage('خطأ في تحميل المهام');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasksAndStats();
  }, [statusFilter, filterStatus, roleFilter, onlyMyTasks]);

  const updateTask = async (id, payload) => {
    try {
      await api.patch(`/tasks/${id}`, payload);
      toast.success('تم تحديث المهمة');
      fetchTasksAndStats();
    } catch (e) {
      const msg = e.response?.data?.message || 'خطأ في التحديث';
      setErrorMessage(msg);
    }
  };

  const handleCompleteTask = (task) => {
    setTaskToComplete(task);
    setProjectLink('');
    setCompleteModalOpen(true);
  };

  const submitProjectLink = () => {
    const isShooting = taskToComplete?.task_role === 'shooting';
    if (!isShooting && !projectLink.trim()) {
      setErrorMessage('رابط المشروع مطلوب لإكمال المهمة.');
      return;
    }
    updateTask(taskToComplete.id, {
      status: 'completed',
      ...(projectLink.trim() ? { project_link: projectLink.trim() } : {}),
    });
    setCompleteModalOpen(false);
    setTaskToComplete(null);
  };

  const handleDeleteTask = (task) => {
    setTaskToDelete(task);
    setDeleteModalOpen(true);
  };

  const confirmDeleteTask = async () => {
    if (!taskToDelete) return;
    try {
      await api.delete(`/tasks/${taskToDelete.id}`);
      toast.success('تم حذف المهمة');
      setDeleteModalOpen(false);
      setTaskToDelete(null);
      fetchTasksAndStats();
    } catch (e) {
      setDeleteModalOpen(false);
      setTaskToDelete(null);
      setErrorMessage(e.response?.data?.message || 'خطأ في حذف المهمة');
    }
  };

  const handleEditTask = (task) => {
    setTaskToEdit(task);
    setEditForm({
      title: task.title || '',
      description: task.description || '',
      priority: task.priority || 'low',
    });
    setEditModalOpen(true);
  };

  const submitEditTask = async () => {
    try {
      await api.patch(`/tasks/${taskToEdit.id}`, editForm);
      toast.success('تم تعديل المهمة بنجاح');
      setEditModalOpen(false);
      setTaskToEdit(null);
      fetchTasksAndStats();
    } catch (e) {
      setErrorMessage(e.response?.data?.message || 'خطأ في تعديل المهمة');
    }
  };

  const handleAssignTask = (task) => {
    setTaskToAssign(task);
    const currentAssignees = getTaskAssignees(task);
    const currentIds = currentAssignees.map((u) => Number(u.id));
    const deadlines = {};
    for (const u of currentAssignees) {
      if (u.pivot?.due_date) {
        deadlines[String(u.id)] = toDatetimeLocalValue(u.pivot.due_date);
      }
    }
    setAssignForm({ assigned_user_ids: currentIds, deadlines });
    setAssignModalOpen(true);
  };

  const toggleAssignUser = (uid) => {
    const idNum = Number(uid);
    setAssignForm((prev) => {
      const exists = prev.assigned_user_ids.includes(idNum);
      const nextIds = exists
        ? prev.assigned_user_ids.filter((id) => id !== idNum)
        : [...prev.assigned_user_ids, idNum];
      const nextDeadlines = { ...prev.deadlines };
      if (exists) delete nextDeadlines[String(idNum)];
      return { assigned_user_ids: nextIds, deadlines: nextDeadlines };
    });
  };

  const submitAssignTask = async () => {
    if (assignForm.assigned_user_ids.length === 0) {
      toast.error('يجب اختيار موظف واحد على الأقل');
      return;
    }
    try {
      await api.patch(`/tasks/${taskToAssign.id}`, {
        assigned_user_ids: assignForm.assigned_user_ids,
        assignee_deadlines: assignForm.deadlines,
      });
      toast.success('تم تحديث المكلفين والمواعيد النهائية');
      setAssignModalOpen(false);
      setTaskToAssign(null);
      fetchTasksAndStats();
    } catch (e) {
      setErrorMessage(e.response?.data?.message || 'خطأ في إسناد المهمة');
    }
  };

  const openTransferModal = (task) => {
    setTaskToTransfer(task);
    setTransferForm({ to_user_id: '', reason: '' });
    setTransferModalOpen(true);
  };

  const submitTransferRequest = async (e) => {
    e.preventDefault();
    if (!transferForm.to_user_id) {
      toast.error('اختر الموظف المراد نقل المهمة إليه');
      return;
    }
    setTransferring(true);
    try {
      const res = await api.post(`/tasks/${taskToTransfer.id}/transfer-request`, {
        to_user_id: Number(transferForm.to_user_id),
        reason: transferForm.reason.trim() || null,
      });
      toast.success(res.data?.message || 'تم إرسال طلب النقل');
      setTransferModalOpen(false);
      setTaskToTransfer(null);
      fetchTasksAndStats();
    } catch (err) {
      toast.error(err.response?.data?.message || 'حدث خطأ أثناء طلب النقل');
    } finally {
      setTransferring(false);
    }
  };

  const handleReviewTransfer = async (transferId, action) => {
    try {
      const res = await api.post(`/task-transfers/${transferId}/${action}`);
      toast.success(res.data?.message || (action === 'approve' ? 'تمت الموافقة' : 'تم الرفض'));
      fetchTasksAndStats();
    } catch (err) {
      toast.error(err.response?.data?.message || 'حدث خطأ');
    }
  };

  const statusLabels = { pending: 'معلق', in_progress: 'جاري', completed: 'مكتمل', cancelled: 'ملغي' };
  const priorityLabels = { low: 'منخفض', medium: 'متوسط', high: 'عالي', urgent: 'عاجل', very_urgent: 'عاجل جداً 🔥' };

  if (loading) return <SkeletonLoader />;

  const getPageTitle = () => {
    if (user?.role !== 'montir') return 'إدارة المهام';
    if (filterStatus === 'pending') return 'المهام الجديدة';
    if (filterStatus === 'in_progress') return 'مهام قيد التنفيذ';
    if (filterStatus === 'completed') return 'المهام المكتملة';
    return 'مهامي';
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">{getPageTitle()}</h2>
          <p className="page-subtitle">
            {user?.role === 'montir'
              ? `${statusLabels[statusFilter || 'pending']} والمهام الخاصة بك`
              : 'تتبع المهام والمواعيد النهائية وطلبات النقل'}
          </p>
        </div>
      </div>

      {/* Pending Transfer Requests for Super Admin & Receptionist */}
      {isManager && pendingTransfers.length > 0 && (
        <div className="transfer-requests-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--color-warning)' }}>
              🔄 طلبات نقل المهام بانتظار الموافقة ({pendingTransfers.length})
            </h3>
          </div>
          {pendingTransfers.map((tr) => (
            <div key={tr.id} className="transfer-request-row">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--color-text)' }}>
                  {tr.task?.title || `مهمة #${tr.task_id}`}
                </div>
                <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)' }}>
                  من: <strong>{tr.from_user?.name}</strong> ➔ إلى: <strong style={{ color: 'var(--color-primary)' }}>{tr.to_user?.name}</strong>
                  {tr.reason && <span> • السبب: "{tr.reason}"</span>}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button type="button" className="btn btn-primary btn-sm" style={{ background: '#10B981', borderColor: '#10B981' }} onClick={() => handleReviewTransfer(tr.id, 'approve')}>
                  ✅ موافقة
                </button>
                <button type="button" className="btn-soft-danger" onClick={() => handleReviewTransfer(tr.id, 'reject')}>
                  ✕ رفض
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Active task warning for montir */}
      {user?.role === 'montir' && hasActiveTask && statusFilter === 'pending' && (
        <div style={{ marginBottom: 'var(--space-xl)', padding: '14px 20px', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.35)', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '12px', fontSize: '14px', color: 'var(--color-warning)' }}>
          <span style={{ fontSize: '20px' }}>⚠️</span>
          <span>لديك مهمة جارية حالياً — أكمل مهمتك الحالية أولاً قبل قبول مهمة جديدة.</span>
        </div>
      )}

      {/* Filters */}
      {(!filterStatus || user?.role !== 'montir') && (
        <div className="card" style={{ marginBottom: 'var(--space-xl)', display: 'flex', gap: 'var(--space-md)', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '180px' }}>
            <label className="form-label">تصفية حسب الحالة</label>
            <select className="form-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setLoading(true); }}>
              <option value="">الكل</option>
              <option value="pending">معلق</option>
              <option value="in_progress">جاري</option>
              <option value="completed">مكتمل</option>
            </select>
          </div>
          <div style={{ flex: 1, minWidth: '180px' }}>
            <label className="form-label">تصفية حسب المرحلة</label>
            <select className="form-select" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setLoading(true); }}>
              <option value="">كل المراحل</option>
              <option value="shooting">📸 تصوير</option>
              <option value="editing">🎬 مونتاج</option>
              <option value="uploading">☁️ رفع</option>
              <option value="all">⭐ كل المهام (شاملة)</option>
            </select>
          </div>
          {user?.role !== 'montir' && (
            <button
              type="button"
              className={`btn ${onlyMyTasks ? 'btn-primary' : 'btn-secondary'}`}
              style={{ height: '42px' }}
              onClick={() => { setOnlyMyTasks((v) => !v); setLoading(true); }}
            >
              {onlyMyTasks ? '👤 عرض مهامي فقط ✓' : '👤 مهامي فقط'}
            </button>
          )}
        </div>
      )}

      {/* Stats Section */}
      {(!filterStatus || user?.role !== 'montir') && stats && (
        <div style={{ marginBottom: 'var(--space-xl)' }}>
          <div className="stat-grid" style={{ marginBottom: 'var(--space-lg)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-md)' }}>
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.1) 0%, rgba(56, 189, 248, 0.02) 100%)', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
              <div className="stat-icon" style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>📋</div>
              <div>
                <div className="stat-value" style={{ color: '#38bdf8', fontSize: '1.4rem' }}>{stats.total}</div>
                <div className="stat-label">إجمالي المهام</div>
              </div>
            </div>
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.1) 0%, rgba(245, 158, 11, 0.02) 100%)', border: '1px solid rgba(245, 158, 11, 0.2)' }}>
              <div className="stat-icon" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#F59E0B' }}>⏳</div>
              <div>
                <div className="stat-value" style={{ color: '#F59E0B', fontSize: '1.4rem' }}>{stats.by_status?.pending || 0}</div>
                <div className="stat-label">مهام معلقة</div>
              </div>
            </div>
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(16, 185, 129, 0.02) 100%)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
              <div className="stat-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10B981' }}>✅</div>
              <div>
                <div className="stat-value" style={{ color: '#10B981', fontSize: '1.4rem' }}>{stats.by_status?.completed || 0}</div>
                <div className="stat-label">مهام مكتملة</div>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-lg)' }}>
            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="card-header">
                <h3 className="card-title">📊 توزيع المهام حسب الحالة</h3>
              </div>
              <div style={{ height: '250px', padding: 'var(--space-md)' }}>
                <Doughnut
                  data={{
                    labels: ['معلق', 'جاري', 'مكتمل'],
                    datasets: [{
                      data: [stats.by_status?.pending || 0, stats.by_status?.in_progress || 0, stats.by_status?.completed || 0],
                      backgroundColor: ['#F59E0B', '#3B82F6', '#10B981'],
                      borderColor: 'var(--color-bg-card)',
                      borderWidth: 2,
                    }],
                  }}
                  options={{
                    responsive: true, maintainAspectRatio: false, cutout: '65%',
                    plugins: { legend: { position: 'bottom', labels: { font: { family: 'Cairo' }, usePointStyle: true, padding: 15 } } },
                  }}
                />
              </div>
            </div>

            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="card-header">
                <h3 className="card-title">🔥 توزيع المهام حسب الأولوية</h3>
              </div>
              <div style={{ height: '250px', padding: 'var(--space-md)' }}>
                <Doughnut
                  data={{
                    labels: ['عاجل جداً', 'عاجل', 'عالي', 'متوسط', 'منخفض'],
                    datasets: [{
                      data: [stats.by_priority?.very_urgent || 0, stats.by_priority?.urgent || 0, stats.by_priority?.high || 0, stats.by_priority?.medium || 0, stats.by_priority?.low || 0],
                      backgroundColor: ['#7C3AED', '#EF4444', '#F97316', '#F59E0B', '#6366F1'],
                      borderColor: 'var(--color-bg-card)',
                      borderWidth: 2,
                    }],
                  }}
                  options={{
                    responsive: true, maintainAspectRatio: false, cutout: '65%',
                    plugins: { legend: { position: 'bottom', labels: { font: { family: 'Cairo' }, usePointStyle: true, padding: 15 } } },
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {tasks.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">📋</div>
            <div className="empty-state-text">لا توجد مهام {statusFilter ? `في حالة ${statusLabels[statusFilter]}` : ''}</div>
          </div>
        </div>
      ) : (
        <div className="sessions-cards-grid">
          {tasks.map((task) => {
            const assignees = getTaskAssignees(task);
            const myAssignee = assignees.find((u) => Number(u.id) === Number(user?.id));
            const myStatus = myAssignee?.pivot?.status || task.status;
            const isMyActiveTask = myStatus === 'in_progress';
            const canAccept = !hasActiveTask || isMyActiveTask;
            const orderedStages = getOrderedSiblingStages(task).filter((st) => st.status !== 'cancelled');
            const blockingStage = user?.role === 'montir' ? getBlockingPrecedingStage(task) : null;
            const transfers = Array.isArray(task.transfers) ? task.transfers : [];
            const myPendingTransfer = transfers.find(
              (tr) => Number(tr.from_user_id) === Number(user?.id) && tr.status === 'pending',
            );

            return (
              <div key={task.id} className="card session-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <span className={`badge badge-${task.priority}`}>{priorityLabels[task.priority]}</span>
                    {task.task_role && TASK_ROLE_BADGES[task.task_role] && (
                      <span
                        className="badge"
                        style={{
                          background: TASK_ROLE_BADGES[task.task_role].bg,
                          color: TASK_ROLE_BADGES[task.task_role].color,
                        }}
                      >
                        {TASK_ROLE_BADGES[task.task_role].label}
                      </span>
                    )}
                  </div>
                  <span className={`badge badge-${task.status}`}>{statusLabels[task.status]}</span>
                </div>

                <div style={{ fontWeight: 700, fontSize: '1.08rem', color: 'var(--color-text)' }}>
                  {task.title?.replace(/\d{2,4}[-/]\d{2}[-/]\d{2,4}\s\d{2}:\d{2}:\d{2}/g, '').replace(/\s-\s$/, '').trim()}
                </div>

                {/* Per-employee tracking */}
                <div className="employee-track-list">
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-text-secondary)' }}>
                    👥 تتبع الموظفين ({assignees.length})
                  </div>
                  {assignees.length === 0 ? (
                    <div className="employee-track-row" style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                      لا يوجد مكلفون حالياً
                    </div>
                  ) : (
                    assignees.map((u) => {
                      const pStatus = u.pivot?.status || task.status || 'pending';
                      const pDue = u.pivot?.due_date || task.due_date;
                      const isOverdue = pDue && pStatus !== 'completed' && new Date(pDue) < new Date();
                      const pMins = u.pivot?.duration_minutes;
                      const pCompletedAt = u.pivot?.completed_at;
                      const pLink = u.pivot?.project_link;
                      return (
                        <div key={u.id} className="employee-track-row">
                          <div className="employee-track-top">
                            <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--color-text)' }}>
                              {u.name} <span style={{ fontSize: '11.5px', color: 'var(--color-text-muted)', fontWeight: 500 }}>({ROLE_LABELS_AR[u.role] || u.role})</span>
                            </span>
                            <span className={`badge badge-${pStatus}`}>{statusLabels[pStatus] || pStatus}</span>
                          </div>
                          <div className="employee-track-meta">
                            {pDue && (
                              <span style={{ color: isOverdue ? 'var(--color-error)' : 'var(--color-text-secondary)', fontWeight: isOverdue ? 700 : 500 }}>
                                ⏰ الموعد: {formatCairoDateTime(pDue)} {isOverdue ? '⚠️ متأخر' : ''}
                              </span>
                            )}
                            {pStatus === 'completed' && (
                              <span style={{ color: 'var(--color-success)', fontWeight: 700 }}>
                                ⏱️ سلم في: {formatDurationMinutes(pMins)} ({formatCairoDateTime(pCompletedAt)})
                              </span>
                            )}
                            {pStatus === 'in_progress' && u.pivot?.started_at && (
                              <span>▶ بدأ: {formatCairoDateTime(u.pivot.started_at)}</span>
                            )}
                            {pLink && (
                              <a href={pLink} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary)', textDecoration: 'underline' }}>
                                🔗 رابط
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Sequential Session Stage Tracker */}
                {orderedStages.length > 1 && (
                  <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--color-background-soft)', border: '1px solid var(--color-border)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>🔗 تتبع مراحل المهمة بالترتيب</span>
                      {blockingStage && (
                        <span style={{ fontSize: '11px', fontWeight: 700, color: '#D97706', background: 'rgba(245, 158, 11, 0.14)', padding: '2px 8px', borderRadius: 'var(--radius-full)' }}>
                          🔒 بانتظار تسليم {blockingStage.roleLabel}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
                      {orderedStages.map((st, idx) => {
                        const stPeople = getTaskAssignees(st);
                        const stLabel = TASK_ROLE_BADGES[st.task_role]?.label || 'مهمة';
                        const isCurrent = Number(st.id) === Number(task.id);
                        const isDone = st.status === 'completed';
                        const isActive = st.status === 'in_progress';
                        const statusIcon = isDone ? '✅' : isActive ? '🔄' : '⏳';
                        return (
                          <div key={st.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            <div
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '4px 9px',
                                borderRadius: 'var(--radius-md)',
                                background: isDone
                                  ? 'rgba(16, 185, 129, 0.12)'
                                  : isCurrent
                                    ? 'rgba(99, 102, 241, 0.12)'
                                    : 'var(--color-bg-card)',
                                border: isCurrent
                                  ? '1px solid rgba(99, 102, 241, 0.45)'
                                  : isDone
                                    ? '1px solid rgba(16, 185, 129, 0.3)'
                                    : '1px solid var(--color-border)',
                                fontSize: '11.5px',
                              }}
                            >
                              <span>{statusIcon}</span>
                              <span style={{ fontWeight: 700 }}>{stLabel}:</span>
                              <strong>{stPeople.length > 0 ? stPeople.map((p) => p.name).join('، ') : '—'}</strong>
                            </div>
                            {idx < orderedStages.length - 1 && (
                              <span style={{ color: 'var(--color-text-muted)', fontWeight: 700 }}>←</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Transfer history */}
                {transfers.length > 0 && (
                  <div style={{ fontSize: '11.5px', padding: '8px 10px', borderRadius: 'var(--radius-md)', background: 'rgba(245, 158, 11, 0.06)', border: '1px solid rgba(245, 158, 11, 0.2)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontWeight: 700, color: 'var(--color-warning)' }}>🔄 سجل النقل:</span>
                    {transfers.map((tr) => {
                      const stInfo = TRANSFER_STATUS_LABELS[tr.status] || { label: tr.status, color: 'var(--color-text-muted)' };
                      return (
                        <div key={tr.id} style={{ color: 'var(--color-text-secondary)' }}>
                          {tr.from_user?.name} ➔ {tr.to_user?.name}
                          {tr.reason ? ` (${tr.reason})` : ''} —{' '}
                          <strong style={{ color: stInfo.color }}>{stInfo.label}</strong>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="session-card-meta">
                  <span>📅 {formatCairoDateTime(task.created_at)}</span>
                  {task.taskable?.duration_hours !== undefined && (
                    <span>🎬 الجلسة: {formatHours(task.taskable.duration_hours)} س</span>
                  )}
                </div>

                {task.project_link && (
                  <div style={{ fontSize: '12.5px' }}>
                    🔗 رابط المشروع: <a href={task.project_link} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary)', textDecoration: 'underline', fontWeight: 600 }}>اضغط للمعاينة</a>
                  </div>
                )}

                {task.status === 'completed' && (
                  <div style={{ fontSize: '12.5px' }}>
                    🛡️ الاعتماد: <strong style={{ color: task.is_approved ? '#10b981' : '#f59e0b' }}>{task.is_approved ? 'تم الاعتماد' : 'قيد المراجعة'}</strong>
                  </div>
                )}

                {/* Employee Actions */}
                {myAssignee && myStatus !== 'completed' && task.status !== 'cancelled' && (
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {myStatus === 'pending' && (
                      blockingStage ? (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ flex: 1, opacity: 0.55, cursor: 'not-allowed' }}
                          disabled
                          title={`لا يمكنك البدء قبل تسليم مرحلة ${blockingStage.roleLabel}${blockingStage.assigneeNames ? ` (${blockingStage.assigneeNames})` : ''}`}
                        >
                          🔒 بانتظار تسليم {blockingStage.roleLabel}
                        </button>
                      ) : (user?.role !== 'montir' || canAccept) ? (
                        <button type="button" className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => updateTask(task.id, { status: 'in_progress' })}>▶ بدء واستلام</button>
                      ) : (
                        <button type="button" className="btn btn-secondary btn-sm" style={{ flex: 1, opacity: 0.4, cursor: 'not-allowed' }} disabled title="أكمل مهمتك الحالية أولاً">🔒 لديك مهمة جارية</button>
                      )
                    )}
                    {myStatus === 'in_progress' && (
                      <button type="button" className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => handleCompleteTask(task)}>✅ تسليم وإكمال</button>
                    )}
                    {!myPendingTransfer ? (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => openTransferModal(task)} title="طلب نقل المهمة لموظف آخر">
                        🔄 نقل
                      </button>
                    ) : (
                      <span className="badge badge-pending">⏳ طلب نقل معلق</span>
                    )}
                  </div>
                )}

                {myAssignee && myStatus === 'completed' && (
                  <div className="session-card-status-banner paid" style={{ fontSize: '12.5px' }}>
                    <span>✅ سلمت دورك في {formatDurationMinutes(myAssignee.pivot?.duration_minutes)}</span>
                  </div>
                )}

                {isManager && task.status === 'completed' && !task.is_approved && (
                  <button type="button" className="btn btn-primary btn-sm" style={{ background: '#10b981', borderColor: '#10b981', color: 'white' }} onClick={() => updateTask(task.id, { is_approved: true })}>
                    👍 اعتماد المهمة
                  </button>
                )}

                {isManager && (
                  <div className="session-card-footer">
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {task.status !== 'completed' && task.status !== 'cancelled' ? (
                        <>
                          <button type="button" className="btn btn-primary btn-sm" style={{ padding: '6px 12px', fontSize: '12.5px' }} onClick={() => handleAssignTask(task)}>👥 إسناد ومواعيد</button>
                          {user?.role === 'super_admin' && (
                            <button type="button" className="btn btn-secondary btn-sm" style={{ padding: '6px 12px', fontSize: '12.5px' }} onClick={() => handleEditTask(task)}>✏️ تعديل</button>
                          )}
                        </>
                      ) : (
                        <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>🔒 مكتملة</span>
                      )}
                    </div>
                    {user?.role === 'super_admin' && (
                      <button type="button" className="btn-soft-danger" onClick={() => handleDeleteTask(task)}>🗑️ حذف</button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Complete Task Modal */}
      {completeModalOpen && (
        <div className="modal-overlay" onClick={() => setCompleteModalOpen(false)}>
          <div className="modal" style={{ padding: 'var(--space-xl)', maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 'var(--space-md)' }}>✅ تسليم وإكمال المهمة</h3>
            <p style={{ marginBottom: 'var(--space-md)', color: 'var(--color-text-secondary)', fontSize: '14px' }}>
              {taskToComplete?.task_role === 'shooting'
                ? 'الرجاء إدخال رابط إنجاز المشروع (اختياري لمهام التصوير):'
                : 'الرجاء إدخال رابط إنجاز المشروع لهذه المهمة:'}
            </p>
            <input
              type="url"
              className="form-input"
              placeholder="https://..."
              value={projectLink}
              onChange={(e) => setProjectLink(e.target.value)}
              style={{ width: '100%', marginBottom: 'var(--space-lg)' }}
              dir="ltr"
            />
            <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
              <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={submitProjectLink}>✅ تأكيد التسليم</button>
              <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setCompleteModalOpen(false)}>إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Request Modal */}
      {transferModalOpen && taskToTransfer && (
        <div className="modal-overlay" onClick={() => setTransferModalOpen(false)}>
          <div className="modal" style={{ padding: 'var(--space-xl)', maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 'var(--space-xs)' }}>🔄 طلب نقل المهمة</h3>
            <p style={{ marginBottom: 'var(--space-md)', color: 'var(--color-text-secondary)', fontSize: '13px' }}>
              سيتم إرسال طلب النقل لموظف الاستقبال أو السوبر أدمن للموافقة عليه قبل تغيير المكلفين.
            </p>
            <form onSubmit={submitTransferRequest}>
              <div className="form-group">
                <label className="form-label">نقل إلى الموظف</label>
                <select
                  className="form-select"
                  value={transferForm.to_user_id}
                  onChange={(e) => setTransferForm({ ...transferForm, to_user_id: e.target.value })}
                  required
                >
                  <option value="">-- اختر الموظف البديل --</option>
                  {employees
                    .filter((emp) => !getTaskAssignees(taskToTransfer).some((a) => Number(a.id) === Number(emp.id)))
                    .map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({ROLE_LABELS_AR[emp.role] || emp.role})
                      </option>
                    ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">سبب النقل (اختياري)</label>
                <textarea
                  className="form-input"
                  rows={2}
                  placeholder="مثال: لدي جلسة أخرى الآن..."
                  value={transferForm.reason}
                  onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-md)' }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={transferring}>
                  {transferring ? 'جاري الإرسال...' : 'إرسال طلب النقل'}
                </button>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setTransferModalOpen(false)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Task Modal */}
      {editModalOpen && (
        <div className="modal-overlay" onClick={() => setEditModalOpen(false)}>
          <div className="modal" style={{ padding: 'var(--space-xl)', maxWidth: '500px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 'var(--space-md)' }}>تعديل المهمة</h3>
            <div className="form-group">
              <label className="form-label">عنوان المهمة</label>
              <input
                type="text"
                className="form-input"
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">الوصف</label>
              <textarea
                className="form-input"
                rows="3"
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">الأولوية</label>
              <select
                className="form-select"
                value={editForm.priority}
                onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}
              >
                <option value="low">منخفض</option>
                <option value="medium">متوسط</option>
                <option value="high">عالي</option>
                <option value="urgent">عاجل</option>
                <option value="very_urgent">عاجل جداً</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-lg)' }}>
              <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={submitEditTask}>✅ حفظ التعديلات</button>
              <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setEditModalOpen(false)}>إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {/* Assign & Deadlines Modal */}
      {assignModalOpen && (
        <div className="modal-overlay" onClick={() => setAssignModalOpen(false)}>
          <div className="modal" style={{ padding: 'var(--space-xl)', maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 'var(--space-xs)' }}>👥 إسناد المهمة وتحديد الديدلاين</h3>
            <p style={{ marginBottom: 'var(--space-md)', color: 'var(--color-text-secondary)', fontSize: '13.5px' }}>
              اختر موظفاً واحداً أو أكثر، وحدد الموعد النهائي (الديدلاين) لكل موظف:
            </p>
            <div style={{ marginBottom: 'var(--space-md)' }}>
              <div className="employee-chips-grid">
                {employees.map((emp) => {
                  const selected = assignForm.assigned_user_ids.includes(Number(emp.id));
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      className={`employee-chip ${selected ? 'selected' : ''}`}
                      onClick={() => toggleAssignUser(emp.id)}
                    >
                      <span>{selected ? '✓' : '+'}</span>
                      <span>{emp.name}</span>
                      <span className="employee-chip-role">{ROLE_LABELS_AR[emp.role] || emp.role}</span>
                    </button>
                  );
                })}
              </div>

              {assignForm.assigned_user_ids.length > 0 && (
                <div className="deadline-rows-list">
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', fontWeight: 600 }}>
                    ⏰ الديدلاين لكل موظف (اختياري):
                  </div>
                  {assignForm.assigned_user_ids.map((uid) => {
                    const emp = employees.find((e) => Number(e.id) === uid);
                    if (!emp) return null;
                    return (
                      <div key={uid} className="deadline-row">
                        <span className="deadline-user-name">{emp.name}</span>
                        <input
                          type="datetime-local"
                          className="form-input deadline-input"
                          value={assignForm.deadlines[String(uid)] || ''}
                          onChange={(e) => setAssignForm((prev) => ({
                            ...prev,
                            deadlines: { ...prev.deadlines, [String(uid)]: e.target.value },
                          }))}
                          dir="ltr"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-lg)' }}>
              <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={submitAssignTask}>✅ حفظ الإسناد</button>
              <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setAssignModalOpen(false)}>إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && taskToDelete && (
        <div className="modal-overlay" onClick={() => { setDeleteModalOpen(false); setTaskToDelete(null); }}>
          <div className="modal" style={{ padding: 'var(--space-xl)', maxWidth: '400px', borderTop: '4px solid var(--color-error)' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: 'var(--space-md)' }}>
              <span style={{ fontSize: '24px' }}>🗑️</span>
              <h3 style={{ margin: 0, color: 'var(--color-error)' }}>تأكيد الحذف</h3>
            </div>
            <p style={{ marginBottom: 'var(--space-lg)', color: 'var(--color-text)', fontSize: '15px' }}>
              هل أنت متأكد من أنك تريد حذف المهمة <strong>{taskToDelete.title}</strong>؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
              <button type="button" className="btn btn-danger" style={{ flex: 1 }} onClick={confirmDeleteTask}>نعم، احذف المهمة</button>
              <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => { setDeleteModalOpen(false); setTaskToDelete(null); }}>إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {/* Error Modal */}
      {errorMessage && (
        <div className="modal-overlay" onClick={() => setErrorMessage(null)}>
          <div className="modal" style={{ padding: 'var(--space-xl)', maxWidth: '400px', borderTop: '4px solid var(--color-error)' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: 'var(--space-md)' }}>
              <span style={{ fontSize: '24px' }}>⚠️</span>
              <h3 style={{ margin: 0, color: 'var(--color-error)' }}>تنبيه</h3>
            </div>
            <p style={{ marginBottom: 'var(--space-lg)', color: 'var(--color-text)', fontSize: '15px' }}>
              {errorMessage}
            </p>
            <button type="button" className="btn btn-secondary" style={{ width: '100%' }} onClick={() => setErrorMessage(null)}>إغلاق</button>
          </div>
        </div>
      )}
    </div>
  );
}
