import { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../contexts/ToastContext';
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
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

const fmt = (n) => Number(n || 0).toLocaleString('ar-EG');

export default function PackagesPage() {
  const [packages, setPackages] = useState([]);
  const [clientPackages, setClientPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState(null);
  
  const [form, setForm] = useState({
    id: null,
    name: '',
    total_hours: '',
    price: '',
    is_active: true
  });

  const toast = useToast();

  const fetchData = async () => {
    try {
      const [pkgRes, cpRes] = await Promise.all([
        api.get('/packages'),
        api.get('/client-packages')
      ]);
      setPackages(pkgRes.data);
      setClientPackages(cpRes.data);
    } catch (e) {
      toast.error('خطأ في تحميل بيانات الباقات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        total_hours: Number(form.total_hours),
        price: Number(form.price),
        is_active: form.is_active
      };

      if (form.id) {
        await api.put(`/packages/${form.id}`, payload);
        toast.success('تم تحديث الباقة بنجاح');
      } else {
        await api.post('/packages', payload);
        toast.success('تم إضافة الباقة بنجاح');
      }
      setShowModal(false);
      fetchData();
    } catch (e) {
      toast.error(e.response?.data?.message || 'مشكلة في الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const openNew = () => {
    setForm({ id: null, name: '', total_hours: '', price: '', is_active: true });
    setShowModal(true);
  };

  const openEdit = (pkg) => {
    setForm({
      id: pkg.id,
      name: pkg.name,
      total_hours: pkg.total_hours,
      price: pkg.price,
      is_active: pkg.is_active
    });
    setShowModal(true);
  };

  const handleToggleActive = async (pkg) => {
    try {
      await api.put(`/packages/${pkg.id}`, {
        is_active: !pkg.is_active
      });
      toast.success(!pkg.is_active ? 'تم تفعيل الباقة بنجاح' : 'تم تعطيل الباقة بنجاح');
      fetchData();
    } catch (e) {
      toast.error('فشل في تغيير حالة الباقة');
    }
  };

  const handleDelete = async (id) => {
    setConfirmDialog({
      title: 'حذف الباقة',
      message: 'هل أنت متأكد من حذف هذه الباقة؟ لا يمكن التراجع عن هذا الإجراء.',
      confirmText: 'نعم، احذف',
      variant: 'trash',
      onConfirm: async () => {
        try {
          await api.delete(`/packages/${id}`);
          toast.success('تم الحذف بنجاح');
          fetchData();
        } catch (e) {
          toast.error(e.response?.data?.message || 'لا يمكن حذف هذه الباقة');
        }
        setConfirmDialog(null);
      }
    });
  };

  // Calculations
  const stats = useMemo(() => {
    let totalRev = 0;
    let totalPaid = 0;
    let hoursSold = 0;
    let hoursUsed = 0;
    const pkgCounts = {};
    const pkgRevenue = {};

    clientPackages.forEach(cp => {
      totalRev += Number(cp.total_price);
      totalPaid += Number(cp.amount_paid);
      hoursSold += Number(cp.total_hours);
      hoursUsed += Number(cp.used_hours);

      const pName = cp.package?.name || 'باقة محذوفة';
      pkgCounts[pName] = (pkgCounts[pName] || 0) + 1;
      pkgRevenue[pName] = (pkgRevenue[pName] || 0) + Number(cp.total_price);
    });

    return {
      totalRev,
      totalPaid,
      totalDebt: totalRev - totalPaid,
      hoursSold,
      hoursUsed,
      pkgCounts,
      pkgRevenue
    };
  }, [clientPackages]);

  const styleColors = {
    text: getComputedStyle(document.documentElement).getPropertyValue('--color-text').trim() || '#F5F5F7',
    textSecondary: getComputedStyle(document.documentElement).getPropertyValue('--color-text-secondary').trim() || '#9CA3AF',
    bgCard: getComputedStyle(document.documentElement).getPropertyValue('--color-bg-card').trim() || '#1A1A25',
    border: getComputedStyle(document.documentElement).getPropertyValue('--color-border').trim() || 'rgba(255, 255, 255, 0.08)'
  };

  // Charts Config
  const sortedPop = Object.entries(stats.pkgCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const popLabels = sortedPop.map(i => i[0]);
  const popData = sortedPop.map(i => i[1]);

  const popDoughnutData = {
    labels: popLabels,
    datasets: [{
      label: 'عدد المبيعات',
      data: popData,
      backgroundColor: ['#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EF4444'],
      borderColor: styleColors.bgCard,
      borderWidth: 2,
    }]
  };

  const popDoughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '65%',
    plugins: {
      legend: { 
        position: 'bottom', 
        labels: { 
          color: styleColors.textSecondary, 
          font: { family: 'Cairo', size: 10 },
          usePointStyle: true,
          padding: 15
        } 
      },
      title: { display: true, text: 'أكثر الباقات مبيعاً', color: styleColors.text, font: { family: 'Cairo', size: 16 } }
    }
  };

  const doughnutData = {
    labels: ['الإيرادات المحصلة', 'الديون المتبقية'],
    datasets: [{
      data: [stats.totalPaid, stats.totalDebt],
      backgroundColor: ['#10B981', '#EF4444'],
      borderColor: styleColors.bgCard,
      borderWidth: 2,
      hoverOffset: 4,
    }]
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '70%',
    plugins: {
      legend: { position: 'bottom', labels: { color: styleColors.textSecondary, font: { family: 'Cairo' }, usePointStyle: true } },
      title: { display: true, text: 'التحصيل مقابل الديون', color: styleColors.text, font: { family: 'Cairo', size: 16 } }
    }
  };

  if (loading) return <SkeletonLoader />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">إدارة الباقات</h2>
          <p className="page-subtitle">إحصائيات المبيعات، وإدارة عروض الباقات والأسعار</p>
        </div>
        <button className="btn btn-primary" onClick={openNew}>+ باقة جديدة</button>
      </div>

      {/* Stats Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--space-md)', marginBottom: 'var(--space-xl)' }}>
        <div className="card" style={{ padding: 'var(--space-lg)', display: 'flex', alignItems: 'center', gap: '16px', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(16, 185, 129, 0.02))', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
          <div style={{ fontSize: '32px' }}>💰</div>
          <div>
            <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>إجمالي مبيعات الباقات</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#10B981' }}>{fmt(stats.totalRev)} ج.م</div>
          </div>
        </div>
        
        <div className="card" style={{ padding: 'var(--space-lg)', display: 'flex', alignItems: 'center', gap: '16px', background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.1), rgba(239, 68, 68, 0.02))', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
          <div style={{ fontSize: '32px' }}>⚠️</div>
          <div>
            <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>إجمالي ديون الباقات</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#EF4444' }}>{fmt(stats.totalDebt)} ج.م</div>
          </div>
        </div>

        <div className="card" style={{ padding: 'var(--space-lg)', display: 'flex', alignItems: 'center', gap: '16px', background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.1), rgba(56, 189, 248, 0.02))', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
          <div style={{ fontSize: '32px' }}>📦</div>
          <div>
            <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>إجمالي الباقات المباعة</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#38bdf8' }}>{fmt(clientPackages.length)} باقة</div>
          </div>
        </div>

        <div className="card" style={{ padding: 'var(--space-lg)', display: 'flex', alignItems: 'center', gap: '16px', background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.1), rgba(139, 92, 246, 0.02))', border: '1px solid rgba(139, 92, 246, 0.2)' }}>
          <div style={{ fontSize: '32px' }}>⏳</div>
          <div>
            <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>ساعات تم استهلاكها</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#8b5cf6' }}>{fmt(stats.hoursUsed)} / {fmt(stats.hoursSold)}</div>
          </div>
        </div>
      </div>

      {/* Charts */}
      {clientPackages.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-lg)', marginBottom: 'var(--space-xl)' }} className="packages-charts-grid">
          <div className="card" style={{ padding: 'var(--space-lg)', height: '320px' }}>
            <Doughnut data={popDoughnutData} options={popDoughnutOptions} />
          </div>
          <div className="card" style={{ padding: 'var(--space-lg)', height: '320px', position: 'relative' }}>
            <Doughnut data={doughnutData} options={doughnutOptions} />
            <div style={{ position: 'absolute', top: '48%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center', pointerEvents: 'none' }}>
              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>نسبة التحصيل</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-text)' }}>
                {stats.totalRev > 0 ? ((stats.totalPaid / stats.totalRev) * 100).toFixed(1) : 0}%
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Packages List */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-md)' }}>
        <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>عروض الباقات المتاحة</h3>
      </div>
      
      {packages.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">📦</div>
            <div className="empty-state-text">لا توجد باقات مضافة بعد</div>
          </div>
        </div>
      ) : (
        <div className="packages-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-lg)' }}>
          {packages.map(pkg => (
            <div key={pkg.id} className="card package-card" style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              aspectRatio: '1/1',
              padding: 'var(--space-lg)',
              justifyContent: 'center',
              textAlign: 'center'
            }}>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 'var(--space-md)' }}>
                <span className={`badge ${pkg.is_active ? 'badge-completed' : 'badge-cancelled'}`}>{pkg.is_active ? 'نشط' : 'معطل'}</span>
              </div>
              
              <div style={{ fontWeight: 700, fontSize: '1.4rem', marginBottom: 'var(--space-md)', color: 'var(--color-text)' }}>
                {pkg.name}
              </div>

              <div style={{ background: 'var(--color-background-soft)', padding: 'var(--space-md)', borderRadius: 'var(--radius-md)', fontSize: '14px', color: 'var(--color-text-muted)', marginBottom: 'var(--space-lg)', display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
                <div>⌚ عدد الساعات: <strong style={{ color: 'var(--color-text)' }}>{Number(pkg.total_hours)} ساعة</strong></div>
                <div>💵 السعر الكلي: <strong style={{ color: 'var(--color-text)' }}>{Number(pkg.price).toLocaleString('ar-EG')} ج.م</strong></div>
              </div>

              <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'auto' }}>
                <button 
                  className={`btn ${pkg.is_active ? 'btn-secondary' : 'btn-primary'}`} 
                  style={{ flex: 1, fontSize: '13px' }} 
                  onClick={() => handleToggleActive(pkg)}
                >
                  {pkg.is_active ? '🚫 تعطيل' : '✅ تفعيل'}
                </button>
                <button className="btn btn-secondary" onClick={() => openEdit(pkg)} title="تعديل">✏️</button>
                <button className="btn btn-danger" onClick={() => handleDelete(pkg.id)} title="حذف">🗑️</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{form.id ? 'تعديل الباقة' : 'إضافة باقة جديدة'}</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">اسم الباقة</label>
                  <input type="text" className="form-input" required value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">عدد الساعات الإجمالي</label>
                    <input type="number" step="0.25" min="0.25" className="form-input" required value={form.total_hours} onChange={e => setForm({...form, total_hours: e.target.value})} dir="ltr" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">سعر الباقة (ج.م)</label>
                    <input type="number" step="0.01" className="form-input" required value={form.price} onChange={e => setForm({...form, price: e.target.value})} dir="ltr" />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">الحالة</label>
                  <select className="form-select" value={form.is_active ? '1' : '0'} onChange={e => setForm({...form, is_active: e.target.value === '1'})}>
                    <option value="1">نشط</option>
                    <option value="0">معطل</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'جاري...' : 'حفظ التغييرات'}</button>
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
    </div>
  );
}
