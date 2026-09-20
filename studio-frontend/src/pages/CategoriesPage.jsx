import { useState, useEffect, useMemo } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../contexts/ToastContext';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState(null);
  
  const [form, setForm] = useState({
    id: null,
    name: '',
    price_per_hour: '',
    points_per_session: '',
    montir_points_per_hour: '',
    description: '',
    is_active: true
  });

  const toast = useToast();

  const [stats, setStats] = useState(null);

  const fetchCategories = async () => {
    try {
      const res = await api.get('/categories');
      setCategories(res.data);
    } catch (e) {
      toast.error('خطأ في تحميل الفئات');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await api.get('/bookings/stats');
      setStats(res.data);
    } catch (e) {
      console.error('Stats error:', e);
    }
  };

  useEffect(() => {
    fetchCategories();
    fetchStats();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        price_per_hour: Number(form.price_per_hour),
        points_per_session: Number(form.points_per_session),
        montir_points_per_hour: Number(form.montir_points_per_hour),
        description: form.description,
        is_active: form.is_active
      };

      if (form.id) {
        await api.put(`/categories/${form.id}`, payload);
        toast.success('تم تحديث الفئة بنجاح');
      } else {
        await api.post('/categories', payload);
        toast.success('تم إضافة الفئة بنجاح');
      }
      setShowModal(false);
      fetchCategories();
    } catch (e) {
      toast.error(e.response?.data?.message || 'مشكلة في الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const openNew = () => {
    setForm({ id: null, name: '', price_per_hour: '', points_per_session: '0', montir_points_per_hour: '10', description: '', is_active: true });
    setShowModal(true);
  };

  const openEdit = (cat) => {
    setForm({
      id: cat.id,
      name: cat.name,
      price_per_hour: cat.price_per_hour,
      points_per_session: cat.points_per_session,
      montir_points_per_hour: cat.montir_points_per_hour || 0,
      description: cat.description || '',
      is_active: cat.is_active
    });
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    setConfirmDialog({
      title: 'حذف الفئة',
      message: 'هل أنت متأكد من حذف هذه الفئة؟ قد يؤثر ذلك على الجلسات المرتبطة.',
      confirmText: 'نعم، احذف',
      variant: 'trash',
      onConfirm: async () => {
        try {
          await api.delete(`/categories/${id}`);
          toast.success('تم الحذف بنجاح');
          fetchCategories();
        } catch (e) {
          toast.error('لا يمكن حذف فئة مستخدمة بالفعل');
        }
        setConfirmDialog(null);
      }
    });
  };

  if (loading) return <SkeletonLoader />;

  const renderStats = () => {
    if (!stats || !stats.category_stats || stats.category_stats.length === 0) return null;

    const catStats = stats.category_stats;
    const totalRevenue = catStats.reduce((sum, c) => sum + c.revenue, 0);
    const topRevenueCat = [...catStats].sort((a, b) => b.revenue - a.revenue)[0];
    const mostBookedCat = [...catStats].sort((a, b) => b.count - a.count)[0];

    const revenueDoughnutData = {
      labels: catStats.map(c => c.category_name),
      datasets: [{
        data: catStats.map(c => c.revenue),
        backgroundColor: ['#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#6366F1'],
        borderColor: 'var(--color-bg-card)',
        borderWidth: 2,
      }]
    };

    const countDoughnutData = {
      labels: catStats.map(c => c.category_name),
      datasets: [{
        data: catStats.map(c => c.count),
        backgroundColor: ['#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#6366F1'],
        borderColor: 'var(--color-bg-card)',
        borderWidth: 2,
      }]
    };

    const doughnutOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          rtl: true,
          labels: { 
            font: { family: 'Cairo', size: 10 },
            usePointStyle: true,
            padding: 15
          }
        },
        tooltip: {
          titleFont: { family: 'Cairo' },
          bodyFont: { family: 'Cairo' },
        }
      },
      cutout: '65%'
    };

    return (
      <div style={{ marginBottom: 'var(--space-xl)' }}>
        <div className="stat-grid" style={{ marginBottom: 'var(--space-lg)' }}>
          <div className="stat-card" style={{ background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.1) 0%, rgba(139, 92, 246, 0.02) 100%)', border: '1px solid rgba(139, 92, 246, 0.2)' }}>
            <div className="stat-icon" style={{ background: 'rgba(139, 92, 246, 0.15)', color: '#8B5CF6' }}>🏆</div>
            <div>
              <div className="stat-value" style={{ color: '#8B5CF6', fontSize: '1.4rem' }}>{topRevenueCat?.category_name || '—'}</div>
              <div className="stat-label">الأعلى إيراداً ({Number(topRevenueCat?.revenue || 0).toLocaleString('ar-EG')} ج.م)</div>
            </div>
          </div>
          <div className="stat-card" style={{ background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.1) 0%, rgba(56, 189, 248, 0.02) 100%)', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
            <div className="stat-icon" style={{ background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }}>🔥</div>
            <div>
              <div className="stat-value" style={{ color: '#38bdf8', fontSize: '1.4rem' }}>{mostBookedCat?.category_name || '—'}</div>
              <div className="stat-label">الأكثر طلباً ({mostBookedCat?.count || 0} حجز)</div>
            </div>
          </div>
          <div className="stat-card" style={{ background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(16, 185, 129, 0.02) 100%)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
            <div className="stat-icon" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10B981' }}>📊</div>
            <div>
              <div className="stat-value" style={{ color: '#10B981' }}>{categories.length}</div>
              <div className="stat-label">إجمالي الفئات النشطة والمتاحة</div>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-lg)' }}>
          <div className="card" style={{ overflow: 'hidden' }}>
            <div className="card-header">
              <h3 className="card-title">💰 توزيع الإيرادات حسب الفئة</h3>
            </div>
            <div style={{ height: '300px', padding: 'var(--space-md)' }}>
              <Doughnut data={revenueDoughnutData} options={doughnutOptions} />
            </div>
          </div>
          <div className="card" style={{ overflow: 'hidden' }}>
            <div className="card-header">
              <h3 className="card-title">📈 توزيع الحجوزات حسب الفئة</h3>
            </div>
            <div style={{ height: '300px', padding: 'var(--space-md)' }}>
              <Doughnut data={countDoughnutData} options={doughnutOptions} />
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">إدارة الفئات ومعدلات الدفع</h2>
          <p className="page-subtitle">تخصيص أسعار الجلسات ونقاط البونص الخاصة بالمونتير</p>
        </div>
        <button className="btn btn-primary" onClick={openNew}>+ فئة جديدة</button>
      </div>

      {renderStats()}

      {categories.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">🏷️</div>
            <div className="empty-state-text">لا توجد فئات مضافة بعد</div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: 'var(--space-lg)' }}>
          {categories.map(cat => (
            <div key={cat.id} className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: 'var(--space-lg)' }}>
              <div style={{ display: 'flex', justifySelf: 'stretch', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--space-md)' }}>
                <span className={`badge ${cat.is_active ? 'badge-completed' : 'badge-cancelled'}`}>{cat.is_active ? 'نشط' : 'معطل'}</span>
                <span className="badge badge-primary">{cat.montir_points_per_hour} ن/س</span>
              </div>
              
              <div style={{ fontWeight: 700, fontSize: '1.2rem', marginBottom: 'var(--space-xs)', color: 'var(--color-text)' }}>
                {cat.name}
              </div>
              
              <div style={{ flex: 1 }}></div>

              <div style={{ background: 'var(--color-background-soft)', padding: 'var(--space-md)', borderRadius: 'var(--radius-md)', fontSize: '14px', color: 'var(--color-text-muted)', marginBottom: 'var(--space-lg)', display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
                <div>💵 سعر الساعة: <strong style={{ color: 'var(--color-text)' }}>{Number(cat.price_per_hour).toLocaleString('ar-EG')} ج.م</strong></div>
                <div>🎁 نقاط العميل: <strong style={{ color: 'var(--color-text)' }}>{cat.points_per_session} نقطة</strong></div>
              </div>

              <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'auto' }}>
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => openEdit(cat)}>✏️ تعديل الفئة</button>
                <button className="btn btn-danger" onClick={() => handleDelete(cat.id)} title="حذف">🗑️</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{form.id ? 'تعديل الفئة' : 'إضافة فئة جديدة'}</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">اسم الفئة</label>
                  <input type="text" className="form-input" required value={form.name} onChange={e => setForm({...form, name: e.target.value})} />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">سعر الساعة (ج.م)</label>
                    <input type="number" step="0.01" className="form-input" required value={form.price_per_hour} onChange={e => setForm({...form, price_per_hour: e.target.value})} dir="ltr" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">نقاط المونتير للمكافأة (لكل ساعة)</label>
                    <input type="number" className="form-input" required value={form.montir_points_per_hour} onChange={e => setForm({...form, montir_points_per_hour: e.target.value})} dir="ltr" />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">نقاط ولاء للعميل (لكل جلسة)</label>
                    <input type="number" className="form-input" required value={form.points_per_session} onChange={e => setForm({...form, points_per_session: e.target.value})} dir="ltr" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">الحالة</label>
                    <select className="form-select" value={form.is_active ? '1' : '0'} onChange={e => setForm({...form, is_active: e.target.value === '1'})}>
                      <option value="1">نشط</option>
                      <option value="0">معطل</option>
                    </select>
                  </div>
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
