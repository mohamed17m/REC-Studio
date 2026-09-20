import { useState, useEffect } from 'react';
import api from '../services/api';
import SkeletonLoader from '../components/SkeletonLoader';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../contexts/ToastContext';

export default function DeletionRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const toast = useToast();

  const fetchRequests = async () => {
    try {
      const res = await api.get('/deletion-requests');
      setRequests(res.data.data || res.data);
    } catch (e) {
      toast.error('خطأ في تحميل طلبات الحذف');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleUpdateStatus = async (id, status) => {
    try {
      await api.patch(`/deletion-requests/${id}`, { status });
      toast.success(status === 'approved' ? 'تم الموافقة على الحذف بنجاح' : 'تم رفض طلب الحذف');
      fetchRequests();
    } catch (e) {
      toast.error('خطأ في معالجة الطلب');
    }
  };

  const statusLabels = {
    pending: 'قيد الانتظار',
    approved: 'مقبول',
    rejected: 'مرفوض',
  };

  if (loading) {
    return <SkeletonLoader />;
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">طلبات الحذف</h2>
          <p className="page-subtitle">مراجعة طلبات حذف الجلسات من قبل الموظفين</p>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {requests.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🗑️</div>
            <div className="empty-state-text">لا توجد طلبات حذف حالياً</div>
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none' }}>
            <table className="table">
              <thead>
                <tr>
                  <th>الموظف الطالب</th>
                  <th>الجلسة / العميل</th>
                  <th>تاريخ الطلب</th>
                  <th>الحالة</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {requests.map(req => (
                  <tr key={req.id}>
                    <td style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
                      {req.requested_by.name}
                    </td>
                    <td>
                      {req.session ? (
                        <>
                          <div style={{ fontWeight: 600 }}>{req.session.client?.name || 'بدون عميل'}</div>
                          <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }} dir="ltr">
                            {req.session.session_date ? req.session.session_date.split('T')[0] : ''}
                          </div>
                        </>
                      ) : (
                        <span style={{ color: 'var(--color-text-muted)', fontStyle: 'italic' }}>تم حذف الجلسة</span>
                      )}
                    </td>
                    <td dir="ltr">
                      {new Date(req.created_at).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo' })}
                    </td>
                    <td>
                      <span className={`badge badge-${req.status}`}>
                        {statusLabels[req.status]}
                      </span>
                    </td>
                    <td>
                      {req.status === 'pending' && req.session && (
                        <div style={{ display: 'flex', gap: 'var(--space-xs)', flexWrap: 'wrap' }}>
                          <button 
                            className="btn btn-primary btn-sm" 
                            style={{ backgroundColor: 'var(--color-success)', color: 'white', borderColor: 'var(--color-success)' }}
                            onClick={() => {
                                setConfirmDialog({
                                  title: 'موافقة على حذف الجلسة',
                                  message: 'هل أنت متأكد من الموافقة وحذف هذه الجلسة بشكل نهائي؟',
                                  confirmText: 'نعم، وافق واحذف',
                                  variant: 'trash',
                                  onConfirm: () => { handleUpdateStatus(req.id, 'approved'); setConfirmDialog(null); }
                                });
                              }}>
                            ✓ موافقة
                          </button>
                          <button 
                            className="btn btn-danger btn-sm" 
                            onClick={() => handleUpdateStatus(req.id, 'rejected')}>
                            ✕ رفض
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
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
