import { useState, useMemo } from 'react';
import api from '../../services/api';
import { formatDate, toCairoDateString } from '../../utils/dateUtils';
import { buildBookingDateTimes, formatTimeRange } from '../bookings/bookingUtils';
import ConfirmDialog from '../ConfirmDialog';

const STATUS_CFG = {
  pending: { label: 'معلق', color: '#F59E0B' },
  confirmed: { label: 'مؤكد', color: '#3B82F6' },
  completed: { label: 'مكتمل', color: '#10B981' },
  cancelled: { label: 'ملغي', color: '#EF4444' },
};

function bookingDescription(b) {
  return b.notes || b.shooting_description || b.category?.name || '—';
}

export default function DayBookingsPanel({
  open,
  date,
  bookings,
  clients,
  onClose,
  onBookingAdded,
  onBookingDeleted,
  toast,
  readOnly = false,
}) {
  const [clientSearch, setClientSearch] = useState('');
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const [form, setForm] = useState({ client_id: '', start_time: '', end_time: '', notes: '' });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const today = toCairoDateString();
  const canAdd = !readOnly && date && date >= today;

  const sortedBookings = useMemo(
    () => [...bookings].sort((a, b) => new Date(a.start_time) - new Date(b.start_time)),
    [bookings],
  );

  const filteredClients = clients.filter((c) => {
    const q = clientSearch.toLowerCase();
    return c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q));
  });

  const resetForm = () => {
    setForm({ client_id: '', start_time: '', end_time: '', notes: '' });
    setClientSearch('');
    setShowClientDropdown(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canAdd) {
      toast.error('لا يمكن إضافة حجوزات لأيام ماضية');
      return;
    }
    if (!form.client_id) {
      toast.error('اختر عميلاً');
      return;
    }
    if (!form.start_time || !form.end_time) {
      toast.error('وقت البداية والنهاية مطلوبان');
      return;
    }
    setSaving(true);
    try {
      const { start_time, end_time } = buildBookingDateTimes(date, form.start_time, form.end_time);
      const res = await api.post('/bookings', {
        client_id: form.client_id,
        booking_date: date,
        start_time,
        end_time,
        notes: form.notes || null,
      });
      toast.success('تمت إضافة الحجز');
      if (res.data?.has_time_overlap) {
        toast.info('تنبيه: يوجد حجز آخر في نفس المعاد');
      }
      const booking = res.data.booking || res.data;
      onBookingAdded(booking);
      resetForm();
    } catch (err) {
      toast.error(err.response?.data?.message || 'حدث خطأ');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/bookings/${deleteTarget.id}`);
      toast.success('تم الحذف');
      onBookingDeleted(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'حدث خطأ');
    }
  };

  if (!open || !date) return null;

  return (
    <>
      <div className="modal-overlay" onClick={handleClose}>
        <div className="modal calendar-day-modal" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h3 className="modal-title">حجوزات {formatDate(date)}</h3>
            <button type="button" className="modal-close" onClick={handleClose}>
              ✕
            </button>
          </div>

          <div className="modal-body">
            {sortedBookings.length === 0 ? (
              <p className="calendar-day-empty">لا توجد حجوزات في هذا اليوم</p>
            ) : (
              <div className="table-responsive">
                <table className="table calendar-day-table">
                  <thead>
                    <tr>
                      <th>العميل</th>
                      <th>الوقت</th>
                      <th>هيصور إيه</th>
                      <th>الحالة</th>
                      {!readOnly && <th></th>}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedBookings.map((b) => {
                      const st = STATUS_CFG[b.status] || STATUS_CFG.pending;
                      return (
                        <tr key={b.id}>
                          <td>{b.client?.name || '—'}</td>
                          <td dir="ltr">{formatTimeRange(b.start_time, b.end_time)}</td>
                          <td>{bookingDescription(b)}</td>
                          <td>
                            <span
                              className="calendar-status-badge"
                              style={{ color: st.color, borderColor: st.color }}
                            >
                              {st.label}
                            </span>
                          </td>
                          {!readOnly && (
                            <td>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => setDeleteTarget(b)}
                                title="حذف"
                              >
                                🗑️
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {canAdd ? (
              <form className="calendar-add-form" onSubmit={handleSubmit}>
                <h4 className="calendar-add-title">إضافة حجز يدوي</h4>
                <div className="form-group">
                  <label className="form-label">العميل</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="بحث بالاسم أو الهاتف..."
                      value={
                        form.client_id
                          ? clients.find((c) => c.id == form.client_id)?.name || ''
                          : clientSearch
                      }
                      onChange={(e) => {
                        setClientSearch(e.target.value);
                        setForm((p) => ({ ...p, client_id: '' }));
                        setShowClientDropdown(true);
                      }}
                      onFocus={() => {
                        if (!form.client_id) {
                          setClientSearch('');
                          setShowClientDropdown(true);
                        }
                      }}
                      onBlur={() => setTimeout(() => setShowClientDropdown(false), 200)}
                      required
                    />
                    {showClientDropdown && !form.client_id && (
                      <div className="client-dropdown">
                        {filteredClients.length === 0 ? (
                          <div className="client-dropdown-empty">لا نتائج</div>
                        ) : (
                          filteredClients.map((c) => (
                            <div
                              key={c.id}
                              className="client-dropdown-item"
                              onMouseDown={() => {
                                setForm((p) => ({ ...p, client_id: c.id }));
                                setClientSearch('');
                                setShowClientDropdown(false);
                              }}
                            >
                              {c.name}
                              {c.phone ? ` — ${c.phone}` : ''}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">من الساعة</label>
                    <input
                      type="time"
                      className="form-input"
                      value={form.start_time}
                      onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                      dir="ltr"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">إلى الساعة</label>
                    <input
                      type="time"
                      className="form-input"
                      value={form.end_time}
                      onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                      dir="ltr"
                      required
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">هيصور إيه؟</label>
                  <textarea
                    className="form-input"
                    rows={2}
                    placeholder="وصف التصوير..."
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'جاري الحفظ...' : 'إضافة لليوم'}
                </button>
              </form>
            ) : readOnly ? (
              <p className="calendar-past-hint">عرض الحجوزات فقط — لا يمكن الإضافة أو التعديل.</p>
            ) : (
              <p className="calendar-past-hint">الأيام الماضية للعرض فقط — لا يمكن إضافة حجوزات جديدة.</p>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={handleClose}>
              إغلاق
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        title="حذف الحجز"
        message={`هل تريد حذف حجز ${deleteTarget?.client?.name || ''}؟`}
        confirmText="حذف"
        variant="trash"
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  );
}
