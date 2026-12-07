import { useState, useEffect } from 'react';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import ConfirmDialog from '../components/ConfirmDialog';
import CryptoJS from 'crypto-js';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import TaskAssignmentsSelector, { createDefaultTaskAssignments, validateTaskAssignments } from '../components/tasks/TaskAssignmentsSelector';
import DurationTimeSelector from '../components/bookings/DurationTimeSelector';
import { computeDurationHours, formatDurationArabic, formatHours } from '../components/bookings/bookingUtils';
import { addDaysToDateString } from '../utils/dateUtils';
import { Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function SessionsPage() {
  const [sessions, setSessions] = useState([]);
  const [stats, setStats] = useState(null);
  const [clients, setClients] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalStep, setModalStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [isNewClient, setIsNewClient] = useState(false);
  const [estimatedTotal, setEstimatedTotal] = useState(0);
  const [packageWarning, setPackageWarning] = useState('');
  const getTodayStr = () => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  };

  const [form, setForm] = useState({
    client_id: '', client_name: '', client_phone: '', category_id: '', session_date: getTodayStr(), start_time: '', end_time: '', discount: '', amount_paid: '', notes: '', client_package_id: '', package_deducted_hours: '', new_package_id: '', new_package_amount_paid: '', create_montir_task: true, task_assignments: createDefaultTaskAssignments('session')
  });
  const [clientPackages, setClientPackages] = useState([]);
  const [packages, setPackages] = useState([]);
  const [assignableUsers, setAssignableUsers] = useState([]);
  const [packageMode, setPackageMode] = useState('normal');
  const [reelsCount, setReelsCount] = useState(1);
  const [clientSearch, setClientSearch] = useState('');
  const [showClientDropdown, setShowClientDropdown] = useState(false); 
  const [confirmDialog, setConfirmDialog] = useState(null); 

  // Payment Modal State
  const [paymentModal, setPaymentModal] = useState(null);
  const [editingSession, setEditingSession] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [paying, setPaying] = useState(false);

  const toast = useToast();
  const { user } = useAuth();

  const fetchSessions = async () => {
    try {
      const [res, statsRes] = await Promise.all([
        api.get('/sessions'),
        api.get('/sessions/stats')
      ]);
      setSessions(res.data.data || res.data);
      setStats(statsRes.data);
    } catch (e) {
      toast.error('خطأ في تحميل الجلسات');
    } finally {
      setLoading(false);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      await api.put(`/sessions/${editingSession.id}`, {
        total_price: Number(editingSession.total_price),
        discount: Number(editingSession.discount || 0),
        amount_paid: Number(editingSession.amount_paid),
        notes: editingSession.notes
      });
      toast.success('تم تحديث بيانات الجلسة بنجاح');
      setEditingSession(null);
      fetchSessions();
    } catch (err) {
      toast.error('حدث خطأ أثناء التحديث');
    } finally {
      setSavingEdit(false);
    }
  };

  const fetchDeps = async () => {
    try {
      const [clientsRes, catsRes, cpRes, pkgsRes, usersRes] = await Promise.all([
        api.get('/clients?all=1'), api.get('/categories'), api.get('/client-packages'), api.get('/packages'), api.get('/notes/assignable-users')
      ]);
      setClients(clientsRes.data.data || clientsRes.data);
      setCategories(catsRes.data);
      setClientPackages(cpRes.data.filter(cp => !cp.is_completed));
      setPackages(pkgsRes.data.filter(p => p.is_active));
      setAssignableUsers(usersRes.data?.users || []);
    } catch (e) {}
  };

  useEffect(() => { fetchSessions(); fetchDeps(); }, []);

  useEffect(() => {
    const selCat = categories.find(c => c.id == form.category_id);
    if (packageMode === 'normal' && selCat && selCat.name.includes('ريلز')) {
      setPackageWarning('');
      return;
    }

    if (form.start_time && form.end_time) {
      const hours = computeDurationHours(form.start_time, form.end_time);

      if (packageMode === 'existing' || packageMode === 'new_package') {
        setForm(prev => {
          const nextDeduct = hours > 0 ? formatHours(hours) : '';
          return prev.package_deducted_hours === nextDeduct ? prev : { ...prev, package_deducted_hours: nextDeduct };
        });
      }

      if (packageMode === 'normal' && selCat && hours > 0) {
        setEstimatedTotal(Number((hours * selCat.price_per_hour).toFixed(2)));
      } else {
        setEstimatedTotal(0);
      }

      if (packageMode === 'existing') {
        const cp = clientPackages.find(p => p.id == form.client_package_id);
        if (cp && hours > 0) {
          const rem = Number(cp.total_hours) - Number(cp.used_hours);
          if (hours > rem) {
            setPackageWarning(`الرصيد المتبقي للباقة (${formatHours(rem)} ساعة) فقط لا يكفي لتغطية الجلسة بالكامل (${formatHours(hours)} ساعة). يرجى تعديل المدة لتناسب الرصيد المتبقي.`);
          } else {
            setPackageWarning('');
          }
        } else {
          setPackageWarning('');
        }
      } else {
        setPackageWarning('');
      }
    } else {
      setEstimatedTotal(0);
      setPackageWarning('');
    }
  }, [form.category_id, form.start_time, form.end_time, form.client_package_id, categories, clientPackages, packageMode, reelsCount]);

  // Check if selected category is Reels
  const selectedCategory = categories.find(c => c.id == form.category_id);
  const isReelsCategory = selectedCategory && selectedCategory.name.includes('ريلز');

  // Recalculate when reels count changes
  useEffect(() => {
    if (isReelsCategory && form.category_id) {
      const cat = categories.find(c => c.id == form.category_id);
      if (cat && reelsCount > 0) {
        setEstimatedTotal(reelsCount * cat.price_per_hour);
      } else {
        setEstimatedTotal(0);
      }
    }
  }, [isReelsCategory, reelsCount, form.category_id, categories]);

  useEffect(() => {
    if (form.client_id && !isNewClient) {
      const activePkgs = clientPackages.filter(p => p.client_id == form.client_id);
      if (activePkgs.length > 0 && !form.client_package_id) {
        setPackageMode('existing');
        setForm(prev => ({...prev, client_package_id: activePkgs[0].id}));
      } else if (activePkgs.length === 0) {
        setPackageMode('normal');
        setForm(prev => ({...prev, client_package_id: ''}));
      }
    }
  }, [form.client_id, isNewClient, clientPackages]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      let finalClientId = form.client_id;
      
      if (isNewClient) {
        if (!form.client_name || !form.client_phone) {
          toast.error('رجاءً أدخل اسم ورقم هاتف العميل');
          setSaving(false);
          return;
        }
        try {
          const phoneHash = CryptoJS.SHA256(form.client_phone).toString();
          const clientRes = await api.post('/clients', {
            name: form.client_name,
            phone: form.client_phone,
            phone_hash: phoneHash
          });
          finalClientId = clientRes.data.client.id;
        } catch (clientErr) {
          if (clientErr.response?.status === 422) {
            toast.error('هذا الرقم مسجل مسبقاً في النظام. يرجى إزالة علامة "عميل جديد؟" واختياره من القائمة.');
          } else {
            toast.error('حدث خطأ أثناء حفظ بيانات العميل الجديد');
          }
          setSaving(false);
          return;
        }
      } else if (!finalClientId) {
        toast.error('رجاءً اختر عميلاً من القائمة');
        setSaving(false);
        return;
      }

      // Determine if it's a Reels session
      const selCat = categories.find(c => c.id == form.category_id);
      const isReels = selCat && selCat.name.includes('ريلز');

      let startDt, endDt;
      startDt = `${form.session_date} ${form.start_time}:00`;
      endDt = `${form.session_date} ${form.end_time}:00`;

      // Handle crossing midnight
      if (form.end_time && form.start_time && form.end_time <= form.start_time) {
        const nextDayStr = addDaysToDateString(form.session_date, 1);
        endDt = `${nextDayStr} ${form.end_time}:00`;
      }

      if (form.create_montir_task) {
        const assignErr = validateTaskAssignments(form.task_assignments);
        if (assignErr) {
          toast.error(assignErr);
          setSaving(false);
          return;
        }
      }

      const payload = {
        client_id: parseInt(finalClientId),
        category_id: packageMode !== 'normal' ? null : parseInt(form.category_id),
        session_date: form.session_date,
        start_time: startDt,
        end_time: endDt,
        discount: form.discount ? Number(form.discount) : 0,
        amount_paid: form.amount_paid ? Number(form.amount_paid) : 0,
        notes: form.notes,
        create_montir_task: form.create_montir_task,
        task_assignments: form.create_montir_task ? form.task_assignments : null,
        ...(isReels ? { reels_count: reelsCount, duration_hours: reelsCount } : {}),
      };

      if (packageMode === 'new_package' && form.new_package_id) {
        try {
          const cpRes = await api.post('/client-packages', {
            client_id: parseInt(finalClientId),
            package_id: parseInt(form.new_package_id),
            amount_paid: form.new_package_amount_paid ? Number(form.new_package_amount_paid) : 0,
          });
          payload.client_package_id = cpRes.data.id;
          payload.package_deducted_hours = form.package_deducted_hours ? Number(form.package_deducted_hours) : null;
        } catch (err) {
          toast.error('حدث خطأ أثناء شراء الباقة الجديدة');
          setSaving(false);
          return;
        }
      } else if (packageMode === 'existing' && form.client_package_id) {
        payload.client_package_id = parseInt(form.client_package_id);
        payload.package_deducted_hours = form.package_deducted_hours ? Number(form.package_deducted_hours) : null;
      }

      await api.post('/sessions', payload);
      toast.success(form.create_montir_task ? 'تم إنشاء الجلسة بنجاح' : 'تم تسجيل الجلسة بدون إنشاء مهمة مونتير');
      setShowModal(false);
      setModalStep(1);
      setIsNewClient(false);
      setReelsCount(1);
      setForm({...form, client_name: '', client_phone: '', amount_paid: '', client_package_id: '', package_deducted_hours: '', new_package_id: '', new_package_amount_paid: '', session_date: getTodayStr(), create_montir_task: true, task_assignments: createDefaultTaskAssignments('session')}); // reset
      setPackageMode('normal');
      setEstimatedTotal(0);
      fetchSessions();
      fetchDeps(); // refresh clients
    } catch (err) {
      if (err.response?.status === 422) {
         if (err.response.data.errors) {
           toast.error(Object.values(err.response.data.errors)[0][0]);
         } else {
           toast.error(err.response.data.message || 'بيانات غير صالحة');
         }
      } else {
         toast.error(err.response?.data?.message || 'حدث خطأ غير متوقع');
      }
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.patch(`/sessions/${id}`, { status });
      toast.success('تم تحديث الحالة');
      fetchSessions();
    } catch (e) {
      toast.error('خطأ في التحديث');
    }
  };

  const handleDelete = async (id) => {
    if (user.role === 'super_admin') {
      setConfirmDialog({
        title: 'حذف الجلسة',
        message: 'هل أنت متأكد من حذف هذه الجلسة بشكل نهائي؟ لا يمكن التراجع عن هذا الإجراء.',
        confirmText: 'نعم، احذف',
        variant: 'trash',
        onConfirm: async () => {
          try {
            await api.delete(`/sessions/${id}`);
            toast.success('تم حذف الجلسة بنجاح');
            fetchSessions();
          } catch (e) {
            toast.error('خطأ في الحذف');
          }
          setConfirmDialog(null);
        }
      });
    } else {
      setConfirmDialog({
        title: 'طلب حذف الجلسة',
        message: 'هل أنت متأكد من أنك تريد طلب حذف هذه الجلسة؟ ستحتاج لموافقة المشرف.',
        confirmText: 'نعم، أرسل الطلب',
        variant: 'warning',
        onConfirm: async () => {
          try {
            const res = await api.post(`/sessions/${id}/request-delete`);
            toast.success(res.data.message || 'تم ارسال الطلب وسيتم الرد عليه في اقرب وقت');
          } catch (e) {
            toast.error(e.response?.data?.message || 'خطأ في معالجة طلب الحذف');
          }
          setConfirmDialog(null);
        }
      });
    }
  };

  const statusLabels = {
    in_progress: 'جاري', completed: 'مكتمل', cancelled: 'ملغي',
  };

  const handlePackagePayment = async (e) => {
    e.preventDefault();
    setPaying(true);
    try {
      await api.patch(`/client-packages/${paymentModal.id}/payment`, {
        amount: Number(paymentAmount)
      });
      toast.success('تم تسجيل الدفعة بنجاح');
      setPaymentModal(null);
      setPaymentAmount('');
      fetchSessions();
    } catch (e) {
      toast.error('حدث خطأ أثناء تسجيل الدفعة');
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return <SkeletonLoader />;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">إدارة الجلسات</h2>
          <p className="page-subtitle">إنشاء وتتبع جلسات العمل</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setShowModal(true); setModalStep(1); setClientSearch(''); setShowClientDropdown(false); setForm(prev => ({...prev, session_date: getTodayStr(), create_montir_task: true, task_assignments: createDefaultTaskAssignments('session')})); }} id="add-session-btn">+ جلسة جديدة</button>
      </div>

      {/* Stats Section */}
      {stats && (
        <div style={{ marginBottom: 'var(--space-xl)' }}>
          <div className="stat-grid" style={{ marginBottom: 'var(--space-lg)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-md)' }}>
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.1) 0%, rgba(56, 189, 248, 0.02) 100%)', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
              <div className="stat-icon" style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>🎬</div>
              <div>
                <div className="stat-value" style={{ color: '#38bdf8', fontSize: '1.4rem' }}>{stats.total_sessions}</div>
                <div className="stat-label">إجمالي الجلسات</div>
              </div>
            </div>
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(16, 185, 129, 0.02) 100%)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
              <div className="stat-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10B981' }}>💰</div>
              <div>
                <div className="stat-value" style={{ color: '#10B981', fontSize: '1.4rem' }}>{Number(stats.total_revenue).toLocaleString('ar-EG')} ج.م</div>
                <div className="stat-label">إجمالي الأرباح</div>
              </div>
            </div>
            <div className="stat-card" style={{ background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.1) 0%, rgba(239, 68, 68, 0.02) 100%)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
              <div className="stat-icon" style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#EF4444' }}>⚠️</div>
              <div>
                <div className="stat-value" style={{ color: '#EF4444', fontSize: '1.4rem' }}>{Number(stats.total_debt).toLocaleString('ar-EG')} ج.م</div>
                <div className="stat-label">ديون مستحقة</div>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-lg)' }}>
            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="card-header">
                <h3 className="card-title">📊 توزيع الجلسات حسب الفئة</h3>
              </div>
              <div style={{ height: '250px', padding: 'var(--space-md)' }}>
                {stats.by_category?.length > 0 ? (
                  <Doughnut 
                    data={{
                      labels: stats.by_category.map(c => c.name),
                      datasets: [{
                        data: stats.by_category.map(c => c.count),
                        backgroundColor: ['#38bdf8', '#8b5cf6', '#f43f5e', '#f59e0b', '#10b981', '#64748b'],
                        borderColor: 'var(--color-bg-card)',
                        borderWidth: 2,
                      }]
                    }} 
                    options={{
                      responsive: true, maintainAspectRatio: false, cutout: '65%',
                      plugins: { legend: { position: 'bottom', labels: { font: { family: 'Cairo' }, usePointStyle: true, padding: 15 } } }
                    }} 
                  />
                ) : (
                  <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-muted)' }}>لا توجد بيانات</div>
                )}
              </div>
            </div>
            
            <div className="card" style={{ overflow: 'hidden' }}>
              <div className="card-header">
                <h3 className="card-title">💰 الأرباح حسب الفئة</h3>
              </div>
              <div style={{ height: '250px', padding: 'var(--space-md)' }}>
                {stats.by_category?.length > 0 ? (
                  <Doughnut 
                    data={{
                      labels: stats.by_category.map(c => c.name),
                      datasets: [{
                        data: stats.by_category.map(c => c.revenue),
                        backgroundColor: ['#10b981', '#f59e0b', '#3b82f6', '#ec4899', '#8b5cf6', '#64748b'],
                        borderColor: 'var(--color-bg-card)',
                        borderWidth: 2,
                      }]
                    }} 
                    options={{
                      responsive: true, maintainAspectRatio: false, cutout: '65%',
                      plugins: { 
                        legend: { position: 'bottom', labels: { font: { family: 'Cairo' }, usePointStyle: true, padding: 15 } },
                        tooltip: { callbacks: { label: (context) => ` ${Number(context.raw).toLocaleString('ar-EG')} ج.م` } }
                      }
                    }} 
                  />
                ) : (
                  <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-muted)' }}>لا توجد بيانات</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">🎬</div>
            <div className="empty-state-text">لا توجد جلسات</div>
          </div>
        </div>
      ) : (
        <div className="sessions-cards-grid">
          {sessions.map(session => {
            const clientName = session.client?.name || 'عميل غير محدد';
            const clientInitial = clientName.trim().charAt(0) || '؟';
            const netSessionPrice = Math.max(0, Number(session.total_price || 0) - Number(session.discount || 0));
            return (
            <div key={session.id} className="card session-card">
              <div className="session-card-head">
                <div className="session-card-client">
                  <div className="session-card-avatar">{clientInitial}</div>
                  <div style={{ minWidth: 0 }}>
                    <div className="session-card-name" title={clientName}>{clientName}</div>
                    <span className="badge" style={{ background: 'var(--color-primary-soft)', color: 'var(--color-primary)', marginTop: '4px' }}>
                      🏷️ {session.client_package ? `باقة: ${session.client_package.package?.name}` : (session.category?.name || 'بدون فئة')}
                    </span>
                  </div>
                </div>
                <div className="session-card-badges">
                  <span className={`badge badge-${session.status}`}>{statusLabels[session.status]}</span>
                  <span className="badge" style={{ background: 'rgba(139, 92, 246, 0.12)', color: '#8B5CF6' }}>
                    ⭐ {session.points_earned} نقطة
                  </span>
                </div>
              </div>

              <div className="session-card-meta">
                <span>
                  📅 {session.session_date ? new Date(session.session_date).toLocaleDateString('ar-EG', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Africa/Cairo' }) : '—'}
                </span>
                <span dir="ltr">
                  ⏰ {session.start_time ? new Date(session.start_time).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' }) : ''} – {session.end_time ? new Date(session.end_time).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' }) : ''}
                </span>
              </div>

              <div className="session-card-metrics">
                <div className="session-metric-box">
                  <div className="session-metric-label">⏱️ المدة</div>
                  <div className="session-metric-val">{formatHours(session.duration_hours)} س</div>
                </div>
                <div className="session-metric-box">
                  <div className="session-metric-label">💵 الإجمالي</div>
                  <div className="session-metric-val">
                    {session.client_package ? 'من باقة' : `${netSessionPrice.toLocaleString('ar-EG')} ج.م`}
                  </div>
                </div>
                <div className="session-metric-box">
                  <div className="session-metric-label">💰 المدفوع</div>
                  <div className="session-metric-val" style={{ color: 'var(--color-success)' }}>
                    {session.client_package ? '—' : `${Number(session.amount_paid || 0).toLocaleString('ar-EG')} ج.م`}
                  </div>
                </div>
              </div>

              {session.client_package ? (
                (() => {
                  const cp = session.client_package;
                  const remainingDebt = Number(cp.total_price) - Number(cp.amount_paid);
                  const remHours = Number(cp.total_hours) - Number(cp.used_hours);
                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div className="session-card-status-banner pkg">
                        <span>📦 خصم: {formatHours(session.package_deducted_hours)} س</span>
                        <span>متبقي {formatHours(remHours)} / {formatHours(cp.total_hours)} س</span>
                      </div>
                      {remainingDebt > 0 ? (
                        <div className="session-card-status-banner debt">
                          <span>⚠️ دين الباقة: {remainingDebt.toLocaleString('ar-EG')} ج.م</span>
                          <button className="btn btn-primary btn-sm" style={{ padding: '3px 10px', fontSize: '12px' }} onClick={() => setPaymentModal({ id: cp.id, remaining: remainingDebt })}>
                            تسديد
                          </button>
                        </div>
                      ) : (
                        <div className="session-card-status-banner paid">
                          <span>✅ باقة مسددة بالكامل</span>
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {Number(session.discount || 0) > 0 && (
                    <div
                      className="session-card-status-banner"
                      style={{
                        background: 'rgba(139, 92, 246, 0.08)',
                        border: '1px solid rgba(139, 92, 246, 0.25)',
                        color: '#7C3AED',
                      }}
                    >
                      <span>🎁 خصم مطبق (من أصل {Number(session.total_price || 0).toLocaleString('ar-EG')} ج.م)</span>
                      <strong>-{Number(session.discount).toLocaleString('ar-EG')} ج.م</strong>
                    </div>
                  )}
                  {Number(session.remaining_amount) > 0 ? (
                    <div className="session-card-status-banner debt">
                      <span>⚠️ متبقي على العميل</span>
                      <strong>{Number(session.remaining_amount).toLocaleString('ar-EG')} ج.م</strong>
                    </div>
                  ) : netSessionPrice === 0 && Number(session.discount || 0) > 0 ? (
                    <div
                      className="session-card-status-banner"
                      style={{
                        background: 'rgba(245, 158, 11, 0.1)',
                        border: '1px solid rgba(245, 158, 11, 0.25)',
                        color: 'var(--color-warning)',
                      }}
                    >
                      <span>🎁 خصم كامل 100% — لا يوجد مبلغ مستحق</span>
                    </div>
                  ) : (
                    <div className="session-card-status-banner paid">
                      <span>✅ {Number(session.discount || 0) > 0 ? 'تم سداد الصافي بالكامل' : 'تم الدفع بالكامل'}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="session-card-footer">
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '6px 12px', fontSize: '12.5px' }}
                    onClick={() => setEditingSession(session)}
                  >
                    ✏️ تعديل
                  </button>
                  {session.status === 'in_progress' && (
                    <button type="button" className="btn btn-primary btn-sm" style={{ padding: '6px 12px', fontSize: '12.5px' }} onClick={() => updateStatus(session.id, 'completed')}>
                      ✅ إكمال
                    </button>
                  )}
                  {session.status !== 'cancelled' && session.status !== 'completed' && (
                    <button type="button" className="btn btn-secondary btn-sm" style={{ padding: '6px 12px', fontSize: '12.5px' }} onClick={() => updateStatus(session.id, 'cancelled')}>
                      ✕ إلغاء
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="btn-soft-danger"
                  onClick={() => handleDelete(session.id)}
                >
                  🗑️ {user.role === 'super_admin' ? 'حذف' : 'طلب حذف'}
                </button>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {showModal && (() => {
        const SESSION_STEPS = [
          { num: 1, label: 'العميل والباقة' },
          { num: 2, label: 'الموعد والفئة' },
          { num: 3, label: 'الحساب المالي' },
          { num: 4, label: 'المهام والتأكيد' },
        ];
        const selectedClientName = isNewClient
          ? form.client_name
          : (clients.find(c => c.id == form.client_id)?.name || '—');
        const selectedPkgName = packageMode === 'existing'
          ? (clientPackages.find(p => p.id == form.client_package_id)?.package?.name || 'باقة')
          : packageMode === 'new_package'
            ? (packages.find(p => p.id == form.new_package_id)?.name || 'باقة جديدة')
            : (selectedCategory?.name || '—');
        const netTotal = Math.max(0, estimatedTotal - Number(form.discount || 0));
        const remainingDebt = Math.max(0, netTotal - Number(form.amount_paid || 0));

        const validateStep = (stepNum) => {
          if (stepNum === 1) {
            if (isNewClient && (!form.client_name.trim() || !form.client_phone.trim())) {
              toast.error('رجاءً أدخل اسم ورقم هاتف العميل');
              return false;
            }
            if (!isNewClient && !form.client_id) {
              toast.error('رجاءً اختر عميلاً من القائمة');
              return false;
            }
            if (packageMode === 'existing' && !form.client_package_id) {
              toast.error('اختر الباقة النشطة');
              return false;
            }
            if (packageMode === 'new_package' && !form.new_package_id) {
              toast.error('اختر الباقة المراد شراؤها');
              return false;
            }
          }
          if (stepNum === 2) {
            if (packageMode === 'normal' && !form.category_id) {
              toast.error('اختر الفئة');
              return false;
            }
            if (!form.session_date) {
              toast.error('التاريخ مطلوب');
              return false;
            }
            if (!form.start_time || !form.end_time) {
              toast.error('وقت البداية والنهاية مطلوبان');
              return false;
            }
          }
          return true;
        };

        const goNextStep = () => {
          if (!validateStep(modalStep)) return;
          setModalStep((s) => Math.min(4, s + 1));
        };

        const handleWizardSubmit = (e) => {
          if (modalStep < 4) {
            e.preventDefault();
            goNextStep();
            return;
          }
          handleSave(e);
        };

        return (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal session-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div>
                  <h3 className="modal-title">🎬 جلسة جديدة</h3>
                  <div className="session-modal-subtitle">
                    الخطوة {modalStep} من 4 — {SESSION_STEPS[modalStep - 1].label}
                  </div>
                </div>
                {form.session_date && form.session_date < getTodayStr() && (
                  <span className="badge badge-pending">📅 تاريخ قديم</span>
                )}
              </div>
              <button type="button" className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>

            <div className="wizard-stepper">
              {SESSION_STEPS.map((st) => {
                const isActive = modalStep === st.num;
                const isDone = modalStep > st.num;
                return (
                  <button
                    key={st.num}
                    type="button"
                    className={`wizard-step-item ${isActive ? 'active' : ''} ${isDone ? 'done clickable' : ''}`}
                    onClick={() => { if (isDone) setModalStep(st.num); }}
                  >
                    <span className="wizard-step-num">{isDone ? '✓' : st.num}</span>
                    <span className="wizard-step-label">{st.label}</span>
                  </button>
                );
              })}
            </div>

            <form className="session-modal-form" onSubmit={(e) => { e.preventDefault(); if (modalStep < 4) goNextStep(); }}>
              <div className="modal-body">
                {modalStep === 1 && (
                  <div className="session-section-card">
                    <div className="session-section-header">
                      <label className="form-label" style={{ marginBottom: 0 }}>👤 العميل</label>
                      <div className="segmented-toggle">
                        <button
                          type="button"
                          className={`segmented-toggle-btn ${!isNewClient ? 'active' : ''}`}
                          onClick={() => setIsNewClient(false)}
                        >
                          عميل مسجل
                        </button>
                        <button
                          type="button"
                          className={`segmented-toggle-btn ${isNewClient ? 'active' : ''}`}
                          onClick={() => setIsNewClient(true)}
                        >
                          + عميل جديد
                        </button>
                      </div>
                    </div>

                    {isNewClient ? (
                      <div className="form-row">
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: '12.5px' }}>اسم العميل</label>
                          <input type="text" className="form-input" placeholder="الاسم..." value={form.client_name} onChange={(e) => setForm({...form, client_name: e.target.value})} />
                        </div>
                        <div className="form-group">
                          <label className="form-label" style={{ fontSize: '12.5px' }}>رقم الهاتف</label>
                          <input type="tel" className="form-input" placeholder="01xxxxxxxxx" value={form.client_phone} onChange={(e) => setForm({...form, client_phone: e.target.value})} dir="ltr" style={{ textAlign: 'right' }} />
                        </div>
                      </div>
                    ) : (
                      <div style={{ position: 'relative' }}>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="بحث بالاسم أو رقم التلفون..."
                          value={form.client_id ? (clients.find(c => c.id == form.client_id)?.name || '') : clientSearch}
                          onChange={(e) => {
                            setClientSearch(e.target.value);
                            setForm(prev => ({...prev, client_id: ''}));
                            setShowClientDropdown(true);
                          }}
                          onFocus={() => {
                            if (!form.client_id) {
                              setClientSearch('');
                              setShowClientDropdown(true);
                            }
                          }}
                          onBlur={() => setTimeout(() => setShowClientDropdown(false), 200)}
                        />
                        {form.client_id && (
                          <button
                            type="button"
                            onClick={() => {
                              setForm(prev => ({...prev, client_id: ''}));
                              setClientSearch('');
                              setShowClientDropdown(true);
                            }}
                            style={{
                              position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)',
                              background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer',
                              fontSize: '16px', padding: '4px'
                            }}
                          >
                            ✕
                          </button>
                        )}
                        {showClientDropdown && !form.client_id && (
                          <div style={{
                            background: 'var(--color-bg-card)', border: '1px solid var(--color-border)',
                            borderRadius: 'var(--radius-md)', maxHeight: '220px', overflowY: 'auto',
                            boxShadow: 'var(--shadow-md)', marginTop: '6px'
                          }}>
                            {clients.filter(c => {
                              const q = clientSearch.toLowerCase();
                              return c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q));
                            }).length === 0 ? (
                              <div style={{ padding: '12px', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '14px' }}>
                                لا توجد نتائج
                              </div>
                            ) : (
                              clients.filter(c => {
                                const q = clientSearch.toLowerCase();
                                return c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q));
                              }).map(c => (
                                <div
                                  key={c.id}
                                  onMouseDown={() => {
                                    setForm(prev => ({...prev, client_id: c.id}));
                                    setClientSearch('');
                                    setShowClientDropdown(false);
                                  }}
                                  style={{
                                    padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid var(--color-border)',
                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                    transition: 'background var(--transition-fast)'
                                  }}
                                  onMouseEnter={(e) => e.currentTarget.style.background = 'var(--color-bg-card-hover)'}
                                  onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                >
                                  <span style={{ fontWeight: 600 }}>{c.name}</span>
                                  {c.phone && <span style={{ color: 'var(--color-text-muted)', fontSize: '13px', direction: 'ltr' }}>{c.phone}</span>}
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {(isNewClient || form.client_id) && (
                      <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
                        <label className="form-label" style={{ marginBottom: 0, fontSize: '13px' }}>💳 طريقة الدفع والحساب</label>
                        <div className="payment-mode-pills">
                          <button
                            type="button"
                            className={`payment-mode-pill ${packageMode === 'normal' ? 'active' : ''}`}
                            onClick={() => setPackageMode('normal')}
                          >
                            💵 جلسة عادية
                          </button>
                          {!isNewClient && form.client_id && clientPackages.filter(p => p.client_id == form.client_id).length > 0 && (
                            <button
                              type="button"
                              className={`payment-mode-pill ${packageMode === 'existing' ? 'active' : ''}`}
                              onClick={() => setPackageMode('existing')}
                            >
                              📦 خصم من باقة سابقة
                            </button>
                          )}
                          <button
                            type="button"
                            className={`payment-mode-pill ${packageMode === 'new_package' ? 'active-success' : ''}`}
                            onClick={() => setPackageMode('new_package')}
                          >
                            + شراء باقة جديدة
                          </button>
                        </div>

                        {packageMode === 'existing' && (
                          <div className="form-group">
                            <label className="form-label" style={{ fontSize: '12.5px' }}>الباقة النشطة</label>
                            <select className="form-select" value={form.client_package_id} onChange={(e) => setForm({...form, client_package_id: e.target.value})}>
                              {clientPackages.filter(p => p.client_id == form.client_id).map(cp => (
                                <option key={cp.id} value={cp.id}>
                                  {cp.package?.name} (متبقي: {Number(cp.total_hours) - Number(cp.used_hours)} ساعة من {Number(cp.total_hours)})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {packageMode === 'new_package' && (
                          <div className="form-row">
                            <div className="form-group">
                              <label className="form-label" style={{ fontSize: '12.5px' }}>اختر الباقة</label>
                              <select className="form-select" value={form.new_package_id} onChange={(e) => setForm({...form, new_package_id: e.target.value})}>
                                <option value="">-- اختر الباقة --</option>
                                {packages.map(p => (
                                  <option key={p.id} value={p.id}>{p.name} ({p.total_hours} س) - {p.price} ج.م</option>
                                ))}
                              </select>
                            </div>
                            <div className="form-group">
                              <label className="form-label" style={{ fontSize: '12.5px' }}>المدفوع من الباقة (ج.م)</label>
                              <input type="number" step="0.01" className="form-input" value={form.new_package_amount_paid} onChange={(e) => setForm({...form, new_package_amount_paid: e.target.value})} dir="ltr" placeholder="0" />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {modalStep === 2 && (
                  <div className="session-section-card">
                    {packageMode === 'normal' ? (
                      <div className="form-row">
                        <div className="form-group">
                          <label className="form-label">🏷️ الفئة</label>
                          <select className="form-select" value={form.category_id} onChange={(e) => setForm({...form, category_id: e.target.value})}>
                            <option value="">اختر الفئة</option>
                            {categories.map(c => <option key={c.id} value={c.id}>{c.name} — {c.price_per_hour} ج.م</option>)}
                          </select>
                        </div>
                        <div className="form-group">
                          <label className="form-label">📅 التاريخ</label>
                          <input
                            type="date"
                            className="form-input"
                            value={form.session_date}
                            onChange={(e) => setForm({ ...form, session_date: e.target.value })}
                            dir="ltr"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="form-group">
                        <label className="form-label">📅 التاريخ</label>
                        <input
                          type="date"
                          className="form-input"
                          value={form.session_date}
                          onChange={(e) => setForm({ ...form, session_date: e.target.value })}
                          dir="ltr"
                        />
                      </div>
                    )}

                    {form.session_date && form.session_date < getTodayStr() && (
                      <div className="past-date-banner">
                        <span>📅</span>
                        <span>تسجيل بتاريخ قديم — يمكنك في الخطوة الأخيرة اختيار ما إذا كانت تحتاج مهام أم منتهية بالفعل.</span>
                      </div>
                    )}

                    <DurationTimeSelector
                      startTime={form.start_time}
                      endTime={form.end_time}
                      onChangeTimes={(nextStart, nextEnd) => setForm((prev) => ({ ...prev, start_time: nextStart, end_time: nextEnd }))}
                      showDurationModeToggle={!isReelsCategory}
                      allowPresets={!isReelsCategory}
                    />

                    {packageMode !== 'normal' && form.start_time && form.end_time && (
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">📦 ساعات الخصم من الباقة</label>
                        <input
                          type="number"
                          step="0.25"
                          min="0.25"
                          className="form-input"
                          value={form.package_deducted_hours}
                          onChange={(e) => setForm({ ...form, package_deducted_hours: e.target.value })}
                          dir="ltr"
                        />
                      </div>
                    )}

                    {packageMode === 'normal' && !isReelsCategory && selectedCategory && computeDurationHours(form.start_time, form.end_time) > 0 && (
                      <div className="financial-summary-strip">
                        <div className="financial-summary-pill" style={{ background: 'var(--color-primary-soft)', color: 'var(--color-text)' }}>
                          <span>💵 السعر المحسوب ({formatDurationArabic(computeDurationHours(form.start_time, form.end_time))})</span>
                          <strong style={{ color: 'var(--color-primary)' }}>{estimatedTotal.toFixed(2)} ج.م</strong>
                        </div>
                      </div>
                    )}

                    {isReelsCategory && (
                      <div style={{ background: 'rgba(139, 92, 246, 0.08)', border: '1px solid rgba(139, 92, 246, 0.25)', borderRadius: 'var(--radius-md)', padding: 'var(--space-sm) var(--space-md)' }}>
                        <div className="session-section-header">
                          <label className="form-label" style={{ color: '#A78BFA', fontWeight: 700, marginBottom: 0 }}>🎬 عدد الريلز</label>
                          {selectedCategory && (
                            <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                              {reelsCount} × {selectedCategory.price_per_hour} = <strong style={{ color: '#A78BFA' }}>{(reelsCount * selectedCategory.price_per_hour).toFixed(2)} ج.م</strong>
                            </span>
                          )}
                        </div>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          className="form-input"
                          style={{ marginTop: '6px' }}
                          value={reelsCount}
                          onChange={(e) => setReelsCount(Math.max(1, Number(e.target.value)))}
                          dir="ltr"
                        />
                      </div>
                    )}

                    {packageWarning && (
                      <div style={{ padding: '10px 12px', background: 'rgba(239, 68, 68, 0.1)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(239, 68, 68, 0.3)', display: 'flex', gap: '8px', color: 'var(--color-error)', fontSize: '13px', fontWeight: 600 }}>
                        <span>⚠️</span>
                        <span style={{ lineHeight: '1.5' }}>{packageWarning}</span>
                      </div>
                    )}
                  </div>
                )}

                {modalStep === 3 && (
                  <div className="session-section-card" style={{ gap: 'var(--space-md)' }}>
                    <div className="wizard-summary-grid-3">
                      <div className="wizard-summary-item">
                        <div className="wizard-summary-label">👤 العميل</div>
                        <div className="wizard-summary-val">{selectedClientName}</div>
                      </div>
                      <div className="wizard-summary-item">
                        <div className="wizard-summary-label">🏷️ الفئة / الباقة</div>
                        <div className="wizard-summary-val">{selectedPkgName}</div>
                      </div>
                      <div className="wizard-summary-item">
                        <div className="wizard-summary-label">💵 السعر الأساسي</div>
                        <div className="wizard-summary-val">{estimatedTotal.toFixed(2)} ج.م</div>
                      </div>
                    </div>

                    <div className="form-row">
                      <div className="form-group">
                        <label className="form-label">🎁 خصم (ج.م)</label>
                        <input type="number" step="0.01" min="0" className="form-input" value={form.discount} onChange={(e) => setForm({...form, discount: e.target.value})} onWheel={(e) => e.target.blur()} dir="ltr" placeholder="0" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">💰 المبلغ المدفوع الآن</label>
                        <input type="number" step="0.01" min="0" className="form-input" value={form.amount_paid} onChange={(e) => setForm({...form, amount_paid: e.target.value})} onWheel={(e) => e.target.blur()} dir="ltr" placeholder="0" />
                      </div>
                    </div>

                    <div className="wizard-summary-grid-3">
                      <div className="wizard-summary-item" style={{ borderColor: 'rgba(204, 0, 0, 0.25)', background: 'var(--color-primary-soft)' }}>
                        <div className="wizard-summary-label">الصافي المطلوب</div>
                        <div className="wizard-summary-val" style={{ color: 'var(--color-primary)' }}>{netTotal.toFixed(2)} ج.م</div>
                      </div>
                      <div className="wizard-summary-item" style={{ borderColor: 'rgba(16, 185, 129, 0.25)', background: 'rgba(16, 185, 129, 0.08)' }}>
                        <div className="wizard-summary-label">المدفوع</div>
                        <div className="wizard-summary-val" style={{ color: 'var(--color-success)' }}>{Number(form.amount_paid || 0).toFixed(2)} ج.م</div>
                      </div>
                      <div
                        className="wizard-summary-item"
                        style={{
                          borderColor: remainingDebt > 0 ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.25)',
                          background: remainingDebt > 0 ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                        }}
                      >
                        <div className="wizard-summary-label">المتبقي على العميل</div>
                        <div className="wizard-summary-val" style={{ color: remainingDebt > 0 ? 'var(--color-error)' : 'var(--color-success)' }}>
                          {remainingDebt.toFixed(2)} ج.م
                        </div>
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">📝 ملاحظات (اختياري)</label>
                      <textarea className="form-input" rows={2} value={form.notes} onChange={(e) => setForm({...form, notes: e.target.value})} placeholder="أي تفاصيل إضافية..." style={{ resize: 'vertical' }} />
                    </div>
                  </div>
                )}

                {modalStep === 4 && (
                  <div className="session-section-card">
                    <div className="wizard-summary-grid">
                      <div className="wizard-summary-item">
                        <div className="wizard-summary-label">العميل والتاريخ</div>
                        <div className="wizard-summary-val">{selectedClientName} — {form.session_date}</div>
                      </div>
                      <div className="wizard-summary-item">
                        <div className="wizard-summary-label">الصافي / المدفوع</div>
                        <div className="wizard-summary-val">
                          {netTotal.toFixed(2)} ج.م (مدفوع: {Number(form.amount_paid || 0).toFixed(2)} ج.م)
                        </div>
                      </div>
                    </div>

                    <label className="form-label" style={{ marginBottom: 0 }}>🎞️ المهام وتكليف الموظفين</label>
                    <div className="task-choice-grid">
                      <button
                        type="button"
                        className={`task-choice-card ${form.create_montir_task ? 'active-task' : ''}`}
                        onClick={() => setForm({ ...form, create_montir_task: true })}
                      >
                        <span className="task-choice-title">🎬 إنشاء مهام للجلسة</span>
                        <span className="task-choice-desc">تحديد الموظفين أو إتاحتها للجميع</span>
                      </button>
                      <button
                        type="button"
                        className={`task-choice-card ${!form.create_montir_task ? 'active-archive' : ''}`}
                        onClick={() => setForm({ ...form, create_montir_task: false })}
                      >
                        <span className="task-choice-title">✅ تم تنفيذها (بدون مهام)</span>
                        <span className="task-choice-desc">جلسة أرشيفية / منتهية المونتاج</span>
                      </button>
                    </div>

                    {form.create_montir_task && (
                      <TaskAssignmentsSelector
                        users={assignableUsers}
                        value={form.task_assignments}
                        onChange={(val) => setForm({ ...form, task_assignments: val })}
                        context="session"
                      />
                    )}
                  </div>
                )}
              </div>

              <div className="modal-footer wizard-footer-between">
                <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
                  {modalStep < 4 ? (
                    <button key="wizard-next" type="button" className="btn btn-primary" onClick={goNextStep}>التالي ←</button>
                  ) : (
                    <button key="wizard-submit" type="button" className="btn btn-primary" disabled={saving} onClick={handleSave}>{saving ? 'جاري الحفظ...' : '✅ إنشاء الجلسة'}</button>
                  )}
                  {modalStep > 1 && (
                    <button key="wizard-prev" type="button" className="btn btn-secondary" onClick={() => setModalStep((s) => Math.max(1, s - 1))}>→ السابق</button>
                  )}
                </div>
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
        );
      })()}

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

      {paymentModal && (
        <div className="modal-overlay" onClick={() => setPaymentModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h3 className="modal-title">تسديد مبلغ من الباقة</h3>
              <button className="modal-close" onClick={() => setPaymentModal(null)}>✕</button>
            </div>
            <form onSubmit={handlePackagePayment}>
              <div className="modal-body">
                <div style={{ marginBottom: 'var(--space-md)', padding: 'var(--space-sm)', background: 'rgba(234, 179, 8, 0.1)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(234, 179, 8, 0.3)', color: '#ca8a04', fontWeight: 'bold' }}>
                  إجمالي الدين المتبقي للباقة: {paymentModal.remaining.toLocaleString('ar-EG')} ج.م
                </div>
                <div className="form-group">
                  <label className="form-label">المبلغ المدفوع الان</label>
                  <input type="number" step="0.01" max={paymentModal.remaining} className="form-input" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} required dir="ltr" autoFocus />
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={paying}>{paying ? 'جاري التسجيل...' : 'حفظ الدفعة'}</button>
                <button type="button" className="btn btn-secondary" onClick={() => setPaymentModal(null)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {editingSession && (() => {
        const editTotal = Number(editingSession.total_price || 0);
        const editDiscount = Number(editingSession.discount || 0);
        const editNet = Math.max(0, editTotal - editDiscount);
        const editPaid = Number(editingSession.amount_paid || 0);
        const editRemaining = Math.max(0, editNet - editPaid);
        return (
        <div className="modal-overlay" onClick={() => setEditingSession(null)}>
          <div className="modal session-modal" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">✏️ تعديل بيانات الجلسة</h3>
              <button type="button" className="modal-close" onClick={() => setEditingSession(null)}>✕</button>
            </div>
            <form className="session-modal-form" onSubmit={handleEditSubmit}>
              <div className="modal-body">
                <div className="session-section-card">
                  <div className="wizard-summary-grid">
                    <div className="wizard-summary-item">
                      <div className="wizard-summary-label">👤 العميل</div>
                      <div className="wizard-summary-val">{editingSession.client?.name}</div>
                    </div>
                    <div className="wizard-summary-item">
                      <div className="wizard-summary-label">🏷️ الفئة / الباقة</div>
                      <div className="wizard-summary-val">{editingSession.category?.name || (editingSession.client_package ? `باقة: ${editingSession.client_package.package?.name}` : '—')}</div>
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">💵 إجمالي السعر (ج.م)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="form-input"
                        value={editingSession.total_price}
                        onChange={(e) => setEditingSession({ ...editingSession, total_price: e.target.value })}
                        required
                        disabled={!!editingSession.client_package}
                        dir="ltr"
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">🎁 الخصم (ج.م)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="form-input"
                        value={editingSession.discount ?? 0}
                        onChange={(e) => setEditingSession({ ...editingSession, discount: e.target.value })}
                        disabled={!!editingSession.client_package}
                        dir="ltr"
                      />
                    </div>
                  </div>
                  {editingSession.client_package && <p style={{ fontSize: '11.5px', color: 'var(--color-text-muted)', margin: 0 }}>بما أن الجلسة من باقة، فالسعر والخصم لا يعدلان يدوياً.</p>}

                  <div className="form-group">
                    <label className="form-label">💰 المبلغ المدفوع (ج.م)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="form-input"
                      value={editingSession.amount_paid}
                      onChange={(e) => setEditingSession({ ...editingSession, amount_paid: e.target.value })}
                      required
                      dir="ltr"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">📝 ملاحظات</label>
                    <textarea
                      className="form-input"
                      rows={2}
                      value={editingSession.notes || ''}
                      onChange={(e) => setEditingSession({ ...editingSession, notes: e.target.value })}
                      style={{ resize: 'vertical' }}
                    />
                  </div>

                  {!editingSession.client_package && (
                    <div className="wizard-summary-grid">
                      <div className="wizard-summary-item" style={{ background: 'var(--color-primary-soft)', borderColor: 'rgba(204, 0, 0, 0.2)' }}>
                        <div className="wizard-summary-label">الصافي بعد الخصم</div>
                        <div className="wizard-summary-val" style={{ color: 'var(--color-primary)' }}>{editNet.toLocaleString('ar-EG')} ج.م</div>
                      </div>
                      <div
                        className="wizard-summary-item"
                        style={{
                          background: editRemaining > 0 ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                          borderColor: editRemaining > 0 ? 'rgba(239, 68, 68, 0.28)' : 'rgba(16, 185, 129, 0.28)',
                        }}
                      >
                        <div className="wizard-summary-label">الدين المتبقي</div>
                        <div className="wizard-summary-val" style={{ color: editRemaining > 0 ? 'var(--color-error)' : 'var(--color-success)' }}>
                          {editRemaining.toLocaleString('ar-EG')} ج.م
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                  {savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingSession(null)}>إلغاء</button>
              </div>
            </form>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
