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

ChartJS.register(ArcElement, Tooltip, Legend);

export default function TasksPage({ filterStatus }) {
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState(filterStatus || '');
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [taskToComplete, setTaskToComplete] = useState(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', description: '', priority: 'low' });
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [taskToAssign, setTaskToAssign] = useState(null);
  const [assignForm, setAssignForm] = useState({ assigned_to: '' });
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState(null);
  const [projectLink, setProjectLink] = useState('');
  const [errorMessage, setErrorMessage] = useState(null);
  const { user } = useAuth();
  const toast = useToast();

  // Update status filter whenever the prop changes (e.g., when switching sidebar links)
  useEffect(() => {
    setStatusFilter(filterStatus || '');
    setLoading(true);
  }, [filterStatus]);

  // Check if montir has any in_progress task
  const hasActiveTask = tasks.some(t => t.status === 'in_progress' && (t.assigned_to?.id === user?.id || t.assigned_to === user?.id));

  const fetchTasksAndStats = async () => {
    try {
      let url = '/tasks';
      // Use statusFilter if set, otherwise if montir and no filter, default to pending
      const activeFilter = statusFilter || (user?.role === 'montir' ? 'pending' : '');
      
      if (activeFilter) {
        url += `?status=${activeFilter}`;
      }
      
      const promises = [
        api.get(url),
        api.get('/tasks/stats')
      ];
      
      // If super_admin, fetch users to allow assignment
      if (user?.role === 'super_admin') {
        promises.push(api.get('/users'));
      }
      
      const res = await Promise.all(promises);
      
      setTasks(res[0].data.data || res[0].data);
      setStats(res[1].data);
      
      if (res[2]) {
        const users = res[2].data.data || res[2].data;
        setEmployees(users.filter(u => u.role === 'montir' && u.is_active));
      }
    } catch (e) {
      setErrorMessage('خطأ في تحميل المهام');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasksAndStats();
  }, [statusFilter, filterStatus]);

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
    if (!projectLink.trim()) {
      setErrorMessage('رابط المشروع مطلوب لإكمال المهمة.');
      return;
    }
    updateTask(taskToComplete.id, { status: 'completed', project_link: projectLink.trim() });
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
      priority: task.priority || 'low'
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
    setAssignForm({ assigned_to: task.assigned_to?.id || task.assigned_to || '' });
    setAssignModalOpen(true);
  };

  const submitAssignTask = async () => {
    try {
      const payload = { assigned_to: assignForm.assigned_to === '' ? null : assignForm.assigned_to };
      await api.patch(`/tasks/${taskToAssign.id}`, payload);
      toast.success('تم إسناد المهمة بنجاح');
      setAssignModalOpen(false);
      setTaskToAssign(null);
      fetchTasksAndStats();
    } catch (e) {
      setErrorMessage(e.response?.data?.message || 'خطأ في إسناد المهمة');
    }
  };

  const statusLabels   = { pending: 'معلق', in_progress: 'جاري', completed: 'مكتمل', cancelled: 'ملغي' };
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
              : 'جميع المهام في النظام'}
          </p>
        </div>
      </div>

      {/* Active task warning for montir - only show on pending tasks page */}
      {user?.role === 'montir' && hasActiveTask && statusFilter === 'pending' && (
        <div style={{ marginBottom: 'var(--space-xl)', padding: '14px 20px', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.35)', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '12px', fontSize: '14px', color: 'var(--color-warning)' }}>
          <span style={{ fontSize: '20px' }}>⚠️</span>
          <span>لديك مهمة جارية حالياً — أكمل مهمتك الحالية أولاً قبل قبول مهمة جديدة.</span>
        </div>
      )}

      {/* Filter - only show for admin/receptionist or if not using sidebar sub-links */}
      {(!filterStatus || user?.role !== 'montir') && (
        <div className="card" style={{ marginBottom: 'var(--space-xl)', display: 'flex', gap: 'var(--space-md)', alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <label className="form-label">تصفية حسب الحالة</label>
            <select className="form-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setLoading(true); }}>
              <option value="">الكل</option>
              <option value="pending">معلق</option>
              <option value="in_progress">جاري</option>
              <option value="completed">مكتمل</option>
            </select>
          </div>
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
                    }]
                  }} 
                  options={{
                    responsive: true, maintainAspectRatio: false, cutout: '65%',
                    plugins: { legend: { position: 'bottom', labels: { font: { family: 'Cairo' }, usePointStyle: true, padding: 15 } } }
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
                    }]
                  }} 
                  options={{
                    responsive: true, maintainAspectRatio: false, cutout: '65%',
                    plugins: { legend: { position: 'bottom', labels: { font: { family: 'Cairo' }, usePointStyle: true, padding: 15 } } }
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: 'var(--space-lg)' }}>
          {tasks.map(task => {
            const isMyActiveTask = task.status === 'in_progress' && (task.assigned_to?.id === user?.id || task.assigned_to === user?.id);
            const canAccept = !hasActiveTask || isMyActiveTask;

            return (
              <div key={task.id} className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: 'var(--space-lg)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--space-md)' }}>
                  <span className={`badge badge-${task.priority}`}>{priorityLabels[task.priority]}</span>
                  <span className={`badge badge-${task.status}`}>{statusLabels[task.status]}</span>
                </div>

                <div style={{ fontWeight: 700, fontSize: '1.2rem', marginBottom: 'var(--space-sm)', color: 'var(--color-text)' }}>
                  {task.title?.replace(/\d{2,4}[-/]\d{2}[-/]\d{2,4}\s\d{2}:\d{2}:\d{2}/g, '').replace(/\s-\s$/, '').trim()}
                </div>

                {task.description && (
                  <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-md)' }}>
                    {task.description}
                  </div>
                )}

                <div style={{ flex: 1 }}></div>

                <div style={{ background: 'rgba(0,0,0,0.02)', padding: 'var(--space-md)', borderRadius: 'var(--radius-md)', fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: 'var(--space-lg)', border: '1px solid var(--color-border)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    {task.assigned_to && typeof task.assigned_to === 'object' && (
                      <div style={{ gridColumn: '1 / -1', marginBottom: '6px', color: 'var(--color-text)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '16px' }}>👤</span> مسند إلى: <strong style={{ color: 'var(--color-primary)' }}>{task.assigned_to.name}</strong>
                      </div>
                    )}
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', gridColumn: '1 / -1' }}>
                      <span style={{ fontSize: '14px', opacity: 0.7 }}>📅</span> 
                      <span>الإنشاء: {new Date(task.created_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Cairo' })}</span>
                      <span style={{ margin: '0 4px', opacity: 0.4 }}>•</span>
                      <span style={{ color: 'var(--color-primary)', fontWeight: 600 }}>🕒 {new Date(task.created_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' })}</span>
                    </div>

                    {task.started_at && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '14px', opacity: 0.7 }}>🕒</span> 
                        <span>بدأ {new Date(task.started_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' })}</span>
                      </div>
                    )}

                    {task.completed_at && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '14px', opacity: 0.7 }}>✅</span> 
                        <span>انتهى {new Date(task.completed_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' })}</span>
                      </div>
                    )}

                    {task.duration_hours !== null && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '14px', opacity: 0.7 }}>⏳</span> 
                        <span>عمل: {Number(task.duration_hours).toFixed(1)} س</span>
                      </div>
                    )}

                    {task.taskable?.duration_hours !== undefined && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '14px', opacity: 0.7 }}>🎬</span> 
                        <span>الجلسة: {Number(task.taskable.duration_hours).toFixed(1)} س</span>
                      </div>
                    )}

                    {task.taskable?.duration_hours !== undefined && task.taskable?.category?.montir_points_per_hour !== undefined && (
                      <div style={{ gridColumn: '1 / -1', marginTop: '4px', padding: '6px 10px', background: 'rgba(139, 92, 246, 0.08)', borderRadius: '6px', color: '#8B5CF6', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '6px', width: 'fit-content' }}>
                        💎 المكتسب المتوقع: {Math.floor(task.taskable.duration_hours * task.taskable.category.montir_points_per_hour)} ن
                      </div>
                    )}

                    {task.project_link && (
                      <div style={{ gridColumn: '1 / -1', marginTop: '8px', paddingTop: '8px', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                        🔗 رابط الإنجاز: <a href={task.project_link} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-primary)', textDecoration: 'underline', fontWeight: 600 }} onClick={e => e.stopPropagation()}>اضغط للمعاينة</a>
                      </div>
                    )}

                    {task.status === 'completed' && (
                       <div style={{ gridColumn: '1 / -1', marginTop: '4px' }}>
                           🛡️ الحالة: <strong style={{ color: task.is_approved ? '#10b981' : '#f59e0b' }}>{task.is_approved ? 'تم الاعتماد' : 'قيد المراجعة'}</strong>
                       </div>
                    )}
                  </div>
                </div>

                {user?.role === 'montir' && (
                  <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'auto', flexDirection: 'column' }}>
                    {task.status === 'pending' && (!task.assigned_to || task.assigned_to?.id === user?.id || task.assigned_to === user?.id) && (
                      canAccept ? (
                        <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => updateTask(task.id, { status: 'in_progress', assigned_to: user.id })}>▶ بدء واستلام</button>
                      ) : (
                        <button className="btn btn-secondary" style={{ flex: 1, opacity: 0.4, cursor: 'not-allowed' }} disabled title="أكمل مهمتك الحالية أولاً">🔒 لديك مهمة جارية</button>
                      )
                    )}
                    {task.status === 'in_progress' && isMyActiveTask && (
                      <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => handleCompleteTask(task)}>✅ إكمال المهمة</button>
                    )}
                  </div>
                )}

                {(user?.role === 'super_admin' || user?.role === 'receptionist') && task.status === 'completed' && !task.is_approved && (
                  <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'auto', flexDirection: 'column' }}>
                     <button className="btn btn-primary" style={{ background: '#10b981', borderColor: '#10b981', color: 'white' }} onClick={() => updateTask(task.id, { is_approved: true })}>👍 اعتماد وإضافة النقاط</button>
                  </div>
                )}

                {user?.role === 'super_admin' && (
                  <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: (task.status === 'completed' && !task.is_approved) ? 'var(--space-sm)' : 'auto' }}>
                    {task.status !== 'completed' && task.status !== 'cancelled' ? (
                      <>
                        <button className="btn btn-secondary" style={{ flex: 1.5, background: 'var(--color-primary)', color: 'white', borderColor: 'var(--color-primary)' }} onClick={() => handleAssignTask(task)}>👤 إسناد</button>
                        <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => handleEditTask(task)}>✏️ تعديل</button>
                      </>
                    ) : (
                      <div style={{ flex: 1, padding: '8px 12px', background: 'var(--color-background-soft)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', color: 'var(--color-text-muted)', fontSize: '13px', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                        🔒 المهمة مكتملة ولا يمكن تعديلها
                      </div>
                    )}
                    <button className="btn btn-danger" style={{ flex: 1 }} onClick={() => handleDeleteTask(task)}>🗑️ حذف</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Complete Task Modal */}
      {completeModalOpen && (
        <div className="modal-overlay">
          <div className="modal" style={{ padding: 'var(--space-xl)', maxWidth: '400px' }}>
            <h3 style={{ marginBottom: 'var(--space-md)' }}>إكمال المهمة</h3>
            <p style={{ marginBottom: 'var(--space-md)', color: 'var(--color-text-secondary)', fontSize: '14px' }}>
              الرجاء إدخال رابط إنجاز المشروع لهذه المهمة:
            </p>
            <input 
              type="url" 
              className="form-input" 
              placeholder="https://..." 
              value={projectLink} 
              onChange={(e) => setProjectLink(e.target.value)} 
              style={{ width: '100%', marginBottom: 'var(--space-lg)' }}
            />
            <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={submitProjectLink}>✅ تأكيد وإكمال</button>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setCompleteModalOpen(false)}>إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Task Modal */}
      {editModalOpen && (
        <div className="modal-overlay">
          <div className="modal" style={{ padding: 'var(--space-xl)', maxWidth: '500px' }}>
            <h3 style={{ marginBottom: 'var(--space-md)' }}>تعديل المهمة</h3>
            <div className="form-group">
              <label className="form-label">عنوان المهمة</label>
              <input 
                type="text" 
                className="form-input" 
                value={editForm.title} 
                onChange={(e) => setEditForm({...editForm, title: e.target.value})} 
              />
            </div>
            <div className="form-group">
              <label className="form-label">الوصف</label>
              <textarea 
                className="form-input" 
                rows="3"
                value={editForm.description} 
                onChange={(e) => setEditForm({...editForm, description: e.target.value})} 
              />
            </div>
            <div className="form-group">
              <label className="form-label">الأولوية</label>
              <select 
                className="form-select" 
                value={editForm.priority} 
                onChange={(e) => setEditForm({...editForm, priority: e.target.value})}
              >
                <option value="low">منخفض</option>
                <option value="medium">متوسط</option>
                <option value="high">عالي</option>
                <option value="urgent">عاجل</option>
                <option value="very_urgent">عاجل جداً</option>
              </select>
            </div>
            
            <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-lg)' }}>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={submitEditTask}>✅ حفظ التعديلات</button>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setEditModalOpen(false)}>إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Task Modal */}
      {assignModalOpen && (
        <div className="modal-overlay">
          <div className="modal" style={{ padding: 'var(--space-xl)', maxWidth: '400px' }}>
            <h3 style={{ marginBottom: 'var(--space-md)' }}>إسناد المهمة</h3>
            <p style={{ marginBottom: 'var(--space-md)', color: 'var(--color-text-secondary)', fontSize: '14px' }}>
              اختر الموظف (المونتير) الذي سيتولى تنفيذ المهمة:
            </p>
            <div className="form-group">
              <select 
                className="form-select" 
                value={assignForm.assigned_to || ''} 
                onChange={(e) => setAssignForm({...assignForm, assigned_to: e.target.value})}
              >
                <option value="">بدون تعيين (متاحة للجميع)</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.name}</option>
                ))}
              </select>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-lg)' }}>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={submitAssignTask}>✅ تأكيد الإسناد</button>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setAssignModalOpen(false)}>إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && taskToDelete && (
        <div className="modal-overlay">
          <div className="modal" style={{ padding: 'var(--space-xl)', maxWidth: '400px', borderTop: '4px solid var(--color-error)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: 'var(--space-md)' }}>
              <span style={{ fontSize: '24px' }}>🗑️</span>
              <h3 style={{ margin: 0, color: 'var(--color-error)' }}>تأكيد الحذف</h3>
            </div>
            <p style={{ marginBottom: 'var(--space-lg)', color: 'var(--color-text)', fontSize: '15px' }}>
              هل أنت متأكد من أنك تريد حذف المهمة <strong>{taskToDelete.title}</strong>؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
              <button className="btn btn-danger" style={{ flex: 1 }} onClick={confirmDeleteTask}>نعم، احذف المهمة</button>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => { setDeleteModalOpen(false); setTaskToDelete(null); }}>إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {/* Error Modal */}
      {errorMessage && (
        <div className="modal-overlay">
          <div className="modal" style={{ padding: 'var(--space-xl)', maxWidth: '400px', borderTop: '4px solid var(--color-error)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: 'var(--space-md)' }}>
              <span style={{ fontSize: '24px' }}>⚠️</span>
              <h3 style={{ margin: 0, color: 'var(--color-error)' }}>تنبيه</h3>
            </div>
            <p style={{ marginBottom: 'var(--space-lg)', color: 'var(--color-text)', fontSize: '15px' }}>
              {errorMessage}
            </p>
            <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => setErrorMessage(null)}>إغلاق</button>
          </div>
        </div>
      )}
    </div>
  );
}
