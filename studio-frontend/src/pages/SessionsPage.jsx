import { useState, useEffect } from 'react';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import ConfirmDialog from '../components/ConfirmDialog';
import CryptoJS from 'crypto-js';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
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
  const [saving, setSaving] = useState(false);
  const [isNewClient, setIsNewClient] = useState(false);
  const [estimatedTotal, setEstimatedTotal] = useState(0);
  const [packageWarning, setPackageWarning] = useState('');
  const getTodayStr = () => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  };

  const [form, setForm] = useState({
    client_id: '', client_name: '', client_phone: '', category_id: '', session_date: getTodayStr(), start_time: '', end_time: '', discount: '', amount_paid: '', notes: '', client_package_id: '', package_deducted_hours: '', new_package_id: '', new_package_amount_paid: ''
  });
  const [clientPackages, setClientPackages] = useState([]);
  const [packages, setPackages] = useState([]);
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
      const [clientsRes, catsRes, cpRes, pkgsRes] = await Promise.all([
        api.get('/clients?all=1'), api.get('/categories'), api.get('/client-packages'), api.get('/packages')
      ]);
      setClients(clientsRes.data.data || clientsRes.data);
      setCategories(catsRes.data);
      setClientPackages(cpRes.data.filter(cp => !cp.is_completed));
      setPackages(pkgsRes.data.filter(p => p.is_active));
    } catch (e) {}
  };

  useEffect(() => { fetchSessions(); fetchDeps(); }, []);

  useEffect(() => {
    // Skip time-based calculation for Reels — handled by separate useEffect
    const selCat = categories.find(c => c.id == form.category_id);
    if (selCat && selCat.name.includes('ريلز')) return;

    if (form.category_id && form.start_time && form.end_time) {
      const start = new Date(`2000-01-01T${form.start_time}`);
      let end = new Date(`2000-01-01T${form.end_time}`);
      if (end <= start) end.setDate(end.getDate() + 1);
      const hours = (end - start) / (1000 * 60 * 60);
      
      if (packageMode === 'existing' || packageMode === 'new_package') {
        setForm(prev => ({...prev, package_deducted_hours: hours.toFixed(2)}));
      }

      const cat = categories.find(c => c.id == form.category_id);
      if (cat && hours > 0) {
        setEstimatedTotal(packageMode === 'normal' ? hours * cat.price_per_hour : 0);
      } else {
        setEstimatedTotal(0);
      }
      
      if (packageMode === 'existing') {
        const cp = clientPackages.find(p => p.id == form.client_package_id);
        if (cp) {
          const rem = Number(cp.total_hours) - Number(cp.used_hours);
          if (hours > rem) {
            setPackageWarning(`الرصيد المتبقي للباقة (${rem} ساعة) فقط لا يكفي لتغطية الجلسة بالكامل. سيتم احتساب ${rem} ساعة من الباقة، والباقي برجاء إضافته كجلسة فردية منفصلة بالسعر العادي أو عن طريق تفعيل باقة جديدة.`);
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
  }, [form.category_id, form.start_time, form.end_time, categories, packageMode, reelsCount]);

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
        const nextDay = new Date(form.session_date);
        nextDay.setDate(nextDay.getDate() + 1);
        const nextDayStr = nextDay.toISOString().split('T')[0];
        endDt = `${nextDayStr} ${form.end_time}:00`;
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
      toast.success('تم إنشاء الجلسة بنجاح');
      setShowModal(false);
      setIsNewClient(false);
      setReelsCount(1);
      setForm({...form, client_name: '', client_phone: '', amount_paid: '', client_package_id: '', package_deducted_hours: '', new_package_id: '', new_package_amount_paid: '', session_date: getTodayStr()}); // reset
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
        <button className="btn btn-primary" onClick={() => { setShowModal(true); setClientSearch(''); setShowClientDropdown(false); setForm(prev => ({...prev, session_date: getTodayStr()})); }} id="add-session-btn">+ جلسة جديدة</button>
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: 'var(--space-lg)' }}>
          {sessions.map(session => (
            <div key={session.id} className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: 'var(--space-lg)' }}>
              <div style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--space-md)' }}>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span className={`badge badge-${session.status}`}>{statusLabels[session.status]}</span>
                  <button 
                    className="btn-icon" 
                    style={{ 
                      width: '32px', height: '32px', 
                      background: 'rgba(59, 130, 246, 0.15)', 
                      border: '1.5px solid rgba(59, 130, 246, 0.4)',
                      borderRadius: '10px',
                      fontSize: '16px',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
                    }}
                    onClick={() => setEditingSession(session)}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(59, 130, 246, 0.25)';
                      e.currentTarget.style.transform = 'scale(1.05)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(59, 130, 246, 0.15)';
                      e.currentTarget.style.transform = 'scale(1)';
                    }}
                    title="تعديل بيانات الجلسة"
                  >✏️</button>
                </div>
                <span className="badge badge-completed">{session.points_earned} نقطة ولاء</span>
              </div>
              
              <div style={{ fontWeight: 700, fontSize: '1.2rem', marginBottom: 'var(--space-xs)', color: 'var(--color-text)' }}>
                العميل: {session.client?.name || 'عميل غير محدد'}
              </div>

              <div style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--font-size-sm)', marginBottom: 'var(--space-lg)', display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="badge" style={{ background: 'var(--color-primary-soft)', color: 'var(--color-primary)', fontWeight: 'bold' }}>
                  🏷️ {session.client_package ? `باقة: ${session.client_package.package?.name}` : (session.category?.name || 'بدون فئة')}
                </span>
                <span>
                  📅 {session.session_date ? new Date(session.session_date).toLocaleDateString('ar-EG', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Africa/Cairo' }) : '—'}
                  {' | '}
                  ⏱ {session.start_time ? new Date(session.start_time).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' }) : ''} - {session.end_time ? new Date(session.end_time).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' }) : ''}
                </span>
              </div>
              
              <div style={{ flex: 1 }}></div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-sm)', marginBottom: 'var(--space-md)' }}>
                <div style={{ background: 'var(--color-background-soft)', padding: 'var(--space-sm)', borderRadius: 'var(--radius-md)', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginBottom: '4px' }}>⏱️ المدة</div>
                  <div style={{ fontWeight: 'bold', fontSize: '1rem', color: 'var(--color-text)' }}>{Number(session.duration_hours).toFixed(2)} ساعة</div>
                </div>
                <div style={{ background: 'var(--color-background-soft)', padding: 'var(--space-sm)', borderRadius: 'var(--radius-md)', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginBottom: '4px' }}>💵 الإجمالي</div>
                  <div style={{ fontWeight: 'bold', fontSize: '1rem', color: 'var(--color-text)' }}>
                    {session.client_package ? (
                      <span style={{ color: 'var(--color-info)' }}>مخصومة بجلسة</span>
                    ) : (
                      `${Number(session.total_price).toLocaleString('ar-EG')} ج.م`
                    )}
                  </div>
                </div>
              </div>

              {session.client_package ? (
                (() => {
                  const cp = session.client_package;
                  const remainingDebt = Number(cp.total_price) - Number(cp.amount_paid);
                  const remHours = Number(cp.total_hours) - Number(cp.used_hours);
                  return (
                    <div style={{ 
                      background: 'rgba(56, 189, 248, 0.05)', 
                      border: '1px solid rgba(56, 189, 248, 0.2)', 
                      borderRadius: 'var(--radius-md)', 
                      padding: '12px', 
                      marginBottom: 'var(--space-lg)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <div style={{ fontSize: '13px', color: '#38bdf8', fontWeight: 'bold' }}>
                          📸 تم خصم: {Number(session.package_deducted_hours).toFixed(2)} ساعة في هذه الجلسة
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                          (الرصيد الحالي للباقة: متبقي {remHours} ساعة من أصل {Number(cp.total_hours)})
                        </div>
                      </div>
                      
                      {remainingDebt > 0 ? (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px', paddingTop: '8px', borderTop: '1px solid rgba(56, 189, 248, 0.1)' }}>
                          <div style={{ fontWeight: 'bold', fontSize: '1.1rem', color: '#ff4b4b' }}>دين الباقة: {remainingDebt.toLocaleString('ar-EG')} ج.م</div>
                          <button className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '12px' }} onClick={() => setPaymentModal({ id: cp.id, remaining: remainingDebt })}>
                            تسديد مبلغ
                          </button>
                        </div>
                      ) : (
                        <div style={{ fontSize: '13px', color: 'var(--color-success)', fontWeight: 'bold' }}>
                          ✅ تم تسديد ثمن هذه الباقة بالكامل
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : session.remaining_amount > 0 ? (
                <div style={{ 
                  background: 'rgba(239, 68, 68, 0.1)', 
                  border: '1px solid rgba(239, 68, 68, 0.3)', 
                  borderRadius: 'var(--radius-md)', 
                  padding: '12px', 
                  marginBottom: 'var(--space-lg)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div>
                    <div style={{ fontSize: '13px', color: 'var(--color-danger)', opacity: 0.9 }}>المدفوع: {Number(session.amount_paid).toLocaleString('ar-EG')} ج.م</div>
                    <div style={{ fontWeight: 'bold', fontSize: '1.2rem', color: '#ff4b4b', marginTop: '2px' }}>دين: {Number(session.remaining_amount).toLocaleString('ar-EG')} ج.م</div>
                  </div>
                  <div style={{ fontSize: '28px', opacity: 0.9 }}>⚠️</div>
                </div>
              ) : (
                <div style={{ 
                  background: 'rgba(34, 197, 94, 0.1)', 
                  border: '1px solid rgba(34, 197, 94, 0.2)',
                  borderRadius: 'var(--radius-md)', 
                  padding: '12px', 
                  marginBottom: 'var(--space-lg)',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: '8px',
                  color: 'var(--color-success)',
                  fontWeight: 'bold',
                  fontSize: '14px'
                }}>
                  ✅ تم الدفع بالكامل
                </div>
              )}

              <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'auto' }}>
                {session.status === 'in_progress' && (
                  <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => updateStatus(session.id, 'completed')}>✅ إكمال الجلسة</button>
                )}
                {session.status !== 'cancelled' && session.status !== 'completed' && (
                  <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => updateStatus(session.id, 'cancelled')}>✕ إلغاء الجلسة</button>
                )}
                <button className={session.status === 'in_progress' || session.status === 'pending' ? 'btn btn-ghost' : 'btn btn-danger'} style={{ ...(session.status === 'in_progress' || session.status === 'pending' ? {} : { flex: 1 }) }} onClick={() => handleDelete(session.id)} title="حذف">🗑️ {user.role === 'super_admin' ? 'حذف' : 'طلب حذف'}</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">جلسة جديدة</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>العميل</label>
                    <label style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', color: 'var(--color-primary)' }}>
                      <input type="checkbox" checked={isNewClient} onChange={(e) => setIsNewClient(e.target.checked)} />
                      عميل جديد؟
                    </label>
                  </div>
                  
                  {isNewClient ? (
                    <div className="form-row" style={{ marginTop: '10px' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <input type="text" className="form-input" placeholder="اسم العميل" value={form.client_name} onChange={(e) => setForm({...form, client_name: e.target.value})} required={isNewClient} />
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <input type="tel" className="form-input" placeholder="رقم الهاتف" value={form.client_phone} onChange={(e) => setForm({...form, client_phone: e.target.value})} dir="ltr" style={{ textAlign: 'right' }} required={isNewClient} />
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
                        required={!isNewClient}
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
                          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 1000,
                          background: 'var(--color-bg-card)', border: '1px solid var(--color-border)',
                          borderRadius: 'var(--radius-md)', maxHeight: '220px', overflowY: 'auto',
                          boxShadow: 'var(--shadow-lg)', marginTop: '4px'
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
                                onMouseEnter={(e) => e.target.style.background = 'var(--color-bg-card-hover)'}
                                onMouseLeave={(e) => e.target.style.background = 'transparent'}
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
                </div>

                {(isNewClient || form.client_id) && (
                  <div className="form-group" style={{ background: 'var(--color-primary-soft)', padding: 'var(--space-md)', borderRadius: 'var(--radius-md)' }}>
                    <label className="form-label" style={{ color: 'var(--color-primary)' }}>طريقة الدفع والحساب</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: 'var(--space-sm)' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                        <input type="radio" checked={packageMode === 'normal'} onChange={() => setPackageMode('normal')} />
                        جلسة عادية (الدفع لكل جلسة)
                      </label>
                      
                      {!isNewClient && form.client_id && clientPackages.filter(p => p.client_id == form.client_id).length > 0 && (
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                          <input type="radio" checked={packageMode === 'existing'} onChange={() => setPackageMode('existing')} />
                          خصم من باقة سابقة للعميل
                        </label>
                      )}

                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', cursor: 'pointer', color: 'var(--color-success)' }}>
                        <input type="radio" checked={packageMode === 'new_package'} onChange={() => setPackageMode('new_package')} />
                        شراء باقة جديدة وتفعيلها لهذه الجلسة +
                      </label>
                    </div>

                    {packageMode === 'existing' && (
                      <div style={{ background: 'var(--color-background-soft)', padding: 'var(--space-sm)', borderRadius: 'var(--radius-sm)' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '13px' }}>اختر الباقة النشطة</label>
                          <select className="form-select" value={form.client_package_id} onChange={(e) => setForm({...form, client_package_id: e.target.value})} required>
                            {clientPackages.filter(p => p.client_id == form.client_id).map(cp => (
                              <option key={cp.id} value={cp.id}>
                                {cp.package?.name} (متبقي: {Number(cp.total_hours) - Number(cp.used_hours)} ساعة من {Number(cp.total_hours)})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    {packageMode === 'new_package' && (
                      <div style={{ background: 'var(--color-success-soft)', padding: 'var(--space-sm)', borderRadius: 'var(--radius-sm)' }}>
                        <div className="form-group" style={{ marginBottom: '8px' }}>
                          <label className="form-label" style={{ fontSize: '13px' }}>اختر الباقة لشرائها</label>
                          <select className="form-select" value={form.new_package_id} onChange={(e) => setForm({...form, new_package_id: e.target.value})} required>
                            <option value="">-- يرجى اختيار الباقة --</option>
                            {packages.map(p => (
                              <option key={p.id} value={p.id}>{p.name} ({p.total_hours} ساعة) - {p.price} ج.م</option>
                            ))}
                          </select>
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '13px' }}>المبلغ المدفوع الان (من ثمن الباقة الكلي)</label>
                          <input type="number" step="0.01" className="form-input" value={form.new_package_amount_paid} onChange={(e) => setForm({...form, new_package_amount_paid: e.target.value})} dir="ltr" placeholder="0" />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {packageMode === 'normal' && (
                  <div className="form-group">
                    <label className="form-label">الفئة</label>
                    <select className="form-select" value={form.category_id} onChange={(e) => setForm({...form, category_id: e.target.value})} required>
                      <option value="">اختر الفئة</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name} — {c.price_per_hour} ج.م/ساعة</option>)}
                    </select>
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">التاريخ (اليوم فقط)</label>
                  <input type="date" className="form-input" value={form.session_date} min={getTodayStr()} max={getTodayStr()} readOnly style={{ backgroundColor: 'var(--color-bg-card-hover)', cursor: 'not-allowed', opacity: 0.8 }} dir="ltr" required />
                </div>
                {/* Time fields — always shown, for Reels they are for record only */}
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">وقت البداية</label>
                    <input type="time" className="form-input" value={form.start_time} onChange={(e) => setForm({...form, start_time: e.target.value})} dir="ltr" required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">وقت النهاية</label>
                    <input type="time" className="form-input" value={form.end_time} onChange={(e) => setForm({...form, end_time: e.target.value})} dir="ltr" required />
                  </div>
                </div>

                {/* Count field — shown only for Reels category */}
                {isReelsCategory && (
                  <div className="form-group" style={{ background: 'rgba(139, 92, 246, 0.06)', border: '1px solid rgba(139, 92, 246, 0.2)', borderRadius: 'var(--radius-md)', padding: 'var(--space-md)' }}>
                    <label className="form-label" style={{ color: '#8B5CF6', fontWeight: 700 }}>🎬 عدد الريلز</label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      className="form-input"
                      value={reelsCount}
                      onChange={(e) => setReelsCount(Math.max(1, Number(e.target.value)))}
                      dir="ltr"
                      required
                    />
                    {selectedCategory && (
                      <div style={{ marginTop: '8px', fontSize: '12px', color: 'var(--color-text-muted)' }}>
                        {reelsCount} ريل × {selectedCategory.price_per_hour} ج.م = <strong style={{ color: '#8B5CF6' }}>{(reelsCount * selectedCategory.price_per_hour).toFixed(2)} ج.م</strong>
                      </div>
                    )}
                  </div>
                )}

                {packageWarning && (
                  <div style={{ marginBottom: 'var(--space-md)', padding: '12px', background: 'rgba(239, 68, 68, 0.1)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                    <div style={{ display: 'flex', gap: '8px', color: '#ef4444', fontSize: '13.5px', fontWeight: 'bold' }}>
                      <span>⚠️</span>
                      <span style={{ lineHeight: '1.5' }}>{packageWarning}</span>
                    </div>
                  </div>
                )}

                <div style={{ marginBottom: 'var(--space-md)', padding: 'var(--space-sm)', background: 'var(--color-background-soft)', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
                  {estimatedTotal > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', padding: '8px 10px', background: 'var(--color-primary-soft)', borderRadius: 'var(--radius-sm)' }}>
                      <span style={{ fontWeight: 600 }}>💵 إجمالي تكلفة الجلسة:</span>
                      <strong style={{ color: 'var(--color-primary)', fontSize: '1.1rem' }}>{estimatedTotal.toFixed(2)} ج.م</strong>
                    </div>
                  )}
                  <div className="form-group" style={{ marginBottom: '8px' }}>
                    <label className="form-label">🎁 خصم على الجلسة (اختياري)</label>
                    <input type="number" step="0.01" min="0" className="form-input" value={form.discount} onChange={(e) => setForm({...form, discount: e.target.value})} onWheel={(e) => e.target.blur()} dir="ltr" placeholder="0" />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">💰 المبلغ المدفوع الآن</label>
                    <input type="number" step="0.01" min="0" className="form-input" value={form.amount_paid} onChange={(e) => setForm({...form, amount_paid: e.target.value})} onWheel={(e) => e.target.blur()} dir="ltr" placeholder="اتركه فارغاً إذا لم يدفع شيء" />
                  </div>
                  {(estimatedTotal > 0 || form.amount_paid !== '' || form.discount !== '') && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px', padding: '8px 10px', borderRadius: 'var(--radius-sm)', background: (estimatedTotal - Number(form.discount || 0) - Number(form.amount_paid || 0)) > 0 ? 'rgba(239,68,68,0.08)' : 'rgba(16,185,129,0.08)', color: (estimatedTotal - Number(form.discount || 0) - Number(form.amount_paid || 0)) > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>
                      <span style={{ fontWeight: 600 }}>📊 المتبقي على العميل:</span>
                      <strong style={{ fontSize: '1.05rem' }}>{Math.max(0, estimatedTotal - Number(form.discount || 0) - Number(form.amount_paid || 0)).toFixed(2)} ج.م</strong>
                    </div>
                  )}
                </div>
                <div className="form-group">
                  <label className="form-label">ملاحظات</label>
                  <textarea className="form-input" rows={2} value={form.notes} onChange={(e) => setForm({...form, notes: e.target.value})} style={{ resize: 'vertical' }} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'جاري...' : 'إنشاء الجلسة'}</button>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>إلغاء</button>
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
      {editingSession && (
        <div className="modal-overlay" onClick={() => setEditingSession(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px' }}>
            <div className="modal-header">
              <h3 className="modal-title">✏️ تعديل بيانات الجلسة</h3>
              <button className="modal-close" onClick={() => setEditingSession(null)}>✕</button>
            </div>
            <form onSubmit={handleEditSubmit}>
              <div className="modal-body">
                <div style={{ marginBottom: 'var(--space-md)', padding: '10px', background: 'var(--color-background-soft)', borderRadius: 'var(--radius-md)', fontSize: '14px' }}>
                  العميل: <strong>{editingSession.client?.name}</strong><br/>
                  الفئة: <strong>{editingSession.category?.name || (editingSession.client_package ? `باقة: ${editingSession.client_package.package?.name}` : '—')}</strong>
                </div>

                <div className="form-group">
                  <label className="form-label">إجمالي المبلغ (ج.م)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={editingSession.total_price}
                    onChange={(e) => setEditingSession({ ...editingSession, total_price: e.target.value })}
                    required
                    disabled={!!editingSession.client_package}
                  />
                  {editingSession.client_package && <p style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '4px' }}>بما أن الجلسة من باقة، فالسعر الإجمالي للجلسة لا يعدل يدوياً.</p>}
                </div>

                <div className="form-group">
                  <label className="form-label">المبلغ المدفوع (ج.م)</label>
                  <input
                    type="number"
                    step="0.01"
                    className="form-input"
                    value={editingSession.amount_paid}
                    onChange={(e) => setEditingSession({ ...editingSession, amount_paid: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">ملاحظات</label>
                  <textarea
                    className="form-input"
                    rows={2}
                    value={editingSession.notes || ''}
                    onChange={(e) => setEditingSession({ ...editingSession, notes: e.target.value })}
                    style={{ resize: 'vertical' }}
                  />
                </div>

                {!editingSession.client_package && (
                  <div style={{ padding: '10px', background: 'rgba(239, 68, 68, 0.05)', border: '1px solid rgba(239, 68, 68, 0.1)', borderRadius: 'var(--radius-md)', color: '#EF4444', fontWeight: 700, textAlign: 'center' }}>
                    الدين المتبقي: {(Number(editingSession.total_price) - Number(editingSession.amount_paid)).toLocaleString('ar-EG')} ج.م
                  </div>
                )}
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
      )}
    </div>
  );
}
