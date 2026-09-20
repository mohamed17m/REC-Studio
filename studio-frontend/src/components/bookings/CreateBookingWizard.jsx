import { useState, useEffect } from 'react';
import CryptoJS from 'crypto-js';
import api from '../../services/api';
import ConfirmDialog from '../ConfirmDialog';
import { buildBookingDateTimes, formatTimeRange, getOverlappingBookings } from './bookingUtils';

const STATUS_LABELS = { pending: 'معلق', confirmed: 'مؤكد', completed: 'مكتمل', cancelled: 'ملغي' };

export default function CreateBookingWizard({ open, onClose, clients, onSuccess, toast }) {
  const [step, setStep] = useState(1);
  const [isNewClient, setIsNewClient] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dayBookings, setDayBookings] = useState([]);
  const [loadingDay, setLoadingDay] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [form, setForm] = useState({ client_id: '', client_name: '', client_phone: '', booking_date: '', start_time: '', end_time: '', notes: '' });

  useEffect(() => {
    if (!open) {
      setStep(1);
      setIsNewClient(false);
      setForm({ client_id: '', client_name: '', client_phone: '', booking_date: '', start_time: '', end_time: '', notes: '' });
      setDayBookings([]);
      setConfirmOpen(false);
    }
  }, [open]);

  const loadDayBookings = async (date) => {
    setLoadingDay(true);
    try {
      const res = await api.get('/bookings', { params: { date, all: 1 } });
      setDayBookings(res.data.data || []);
    } catch { setDayBookings([]); } finally { setLoadingDay(false); }
  };

  const goToReview = async (e) => {
    e.preventDefault();
    if (!form.booking_date || !form.start_time || !form.end_time) { toast.error('التاريخ والوقت مطلوبان'); return; }
    if (!isNewClient && !form.client_id) { toast.error('اختر عميلاً'); return; }
    if (isNewClient && (!form.client_name || !form.client_phone)) { toast.error('اسم ورقم العميل مطلوبان'); return; }
    await loadDayBookings(form.booking_date);
    setStep(2);
  };

  const submitBooking = async () => {
    setSaving(true);
    try {
      let clientId = form.client_id;
      if (isNewClient) {
        const clientRes = await api.post('/clients', { name: form.client_name, phone: form.client_phone, phone_hash: CryptoJS.SHA256(form.client_phone).toString() });
        clientId = clientRes.data.client.id;
      }
      const { start_time, end_time } = buildBookingDateTimes(form.booking_date, form.start_time, form.end_time);
      const res = await api.post('/bookings', { client_id: clientId, booking_date: form.booking_date, start_time, end_time, notes: form.notes || null });
      toast.success('تم تسجيل الحجز بنجاح');
      if (res.data?.has_time_overlap) {
        toast.info('تنبيه: يوجد حجز آخر في نفس المعاد');
      }
      onSuccess();
      onClose();
    } catch (err) { toast.error(err.response?.data?.message || 'حدث خطأ'); }
    finally { setSaving(false); setConfirmOpen(false); }
  };

  if (!open) return null;
  const clientName = isNewClient ? form.client_name : clients.find((c) => c.id == form.client_id)?.name;
  const slotTimes = form.booking_date && form.start_time && form.end_time
    ? buildBookingDateTimes(form.booking_date, form.start_time, form.end_time)
    : null;
  const overlapping = slotTimes
    ? getOverlappingBookings(dayBookings, slotTimes.start_time, slotTimes.end_time)
    : [];
  const filteredClients = clients.filter((c) => {
    const q = clientSearch.toLowerCase();
    return c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q));
  });

  return (
    <>
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal" style={{ maxWidth: '640px' }} onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h3 className="modal-title">{step === 1 ? 'حجز جديد' : 'مراجعة حجوزات اليوم'}</h3>
            <button type="button" className="modal-close" onClick={onClose}>✕</button>
          </div>
          {step === 1 ? (
            <form onSubmit={goToReview}>
              <div className="modal-body">
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>العميل</label>
                    <label style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', color: 'var(--color-primary)' }}>
                      <input type="checkbox" checked={isNewClient} onChange={(e) => setIsNewClient(e.target.checked)} /> عميل جديد؟
                    </label>
                  </div>
                  {isNewClient ? (
                    <div className="form-row">
                      <input type="text" className="form-input" placeholder="اسم العميل" value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} required />
                      <input type="tel" className="form-input" placeholder="رقم الهاتف" value={form.client_phone} onChange={(e) => setForm({ ...form, client_phone: e.target.value })} dir="ltr" required />
                    </div>
                  ) : (
                    <div style={{ position: 'relative' }}>
                      <input type="text" className="form-input" placeholder="بحث..." value={form.client_id ? (clients.find((c) => c.id == form.client_id)?.name || '') : clientSearch}
                        onChange={(e) => { setClientSearch(e.target.value); setForm((p) => ({ ...p, client_id: '' })); setShowClientDropdown(true); }}
                        onFocus={() => { if (!form.client_id) { setClientSearch(''); setShowClientDropdown(true); } }}
                        onBlur={() => setTimeout(() => setShowClientDropdown(false), 200)} required />
                      {showClientDropdown && !form.client_id && (
                        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 1000, background: 'var(--color-bg-card)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', maxHeight: '220px', overflowY: 'auto' }}>
                          {filteredClients.map((c) => (
                            <div key={c.id} onMouseDown={() => { setForm((p) => ({ ...p, client_id: c.id })); setClientSearch(''); setShowClientDropdown(false); }} style={{ padding: '10px', cursor: 'pointer' }}>{c.name}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="form-group"><label className="form-label">التاريخ</label><input type="date" className="form-input" value={form.booking_date} onChange={(e) => setForm({ ...form, booking_date: e.target.value })} dir="ltr" required /></div>
                <div className="form-row">
                  <div className="form-group"><label className="form-label">وقت البداية</label><input type="time" className="form-input" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} dir="ltr" required /></div>
                  <div className="form-group"><label className="form-label">وقت النهاية</label><input type="time" className="form-input" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} dir="ltr" required /></div>
                </div>
                <div className="form-group"><label className="form-label">ملاحظات</label><textarea className="form-input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
              </div>
              <div className="modal-footer">
                <button type="submit" className="btn btn-primary">التالي — مراجعة اليوم</button>
                <button type="button" className="btn btn-secondary" onClick={onClose}>إلغاء</button>
              </div>
            </form>
          ) : (
            <>
              <div className="modal-body">
                <div style={{ padding: 'var(--space-md)', background: 'var(--color-background-soft)', borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-md)' }}>
                  <strong>{clientName}</strong> — {form.booking_date} {form.start_time}–{form.end_time}
                </div>
                {overlapping.length > 0 && (
                  <div
                    style={{
                      padding: 'var(--space-md)',
                      marginBottom: 'var(--space-md)',
                      background: '#FEF3C7',
                      border: '1px solid #F59E0B',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '13px',
                      color: '#92400E',
                    }}
                  >
                    ⚠ يوجد حجز آخر في نفس المعاد ({overlapping.length}) — يمكنك المتابعة والحجز على أي حال
                  </div>
                )}
                <h4>حجوزات هذا اليوم</h4>
                {loadingDay ? <p>جاري التحميل...</p> : dayBookings.length === 0 ? <p style={{ color: 'var(--color-text-muted)' }}>لا حجوزات أخرى</p> : (
                  <table className="table"><thead><tr><th>العميل</th><th>الوقت</th><th>الحالة</th></tr></thead>
                  <tbody>{dayBookings.map((b) => {
                    const isOverlap = overlapping.some((o) => o.id === b.id);
                    return (
                      <tr key={b.id} style={isOverlap ? { background: '#FEF3C7' } : undefined}>
                        <td>{b.client?.name}{isOverlap ? ' ⚠' : ''}</td>
                        <td dir="ltr">{formatTimeRange(b.start_time, b.end_time)}</td>
                        <td>{STATUS_LABELS[b.status]}</td>
                      </tr>
                    );
                  })}</tbody></table>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-primary" disabled={saving} onClick={() => setConfirmOpen(true)}>هل أنت متأكد من الحجز؟</button>
                <button type="button" className="btn btn-secondary" onClick={() => setStep(1)}>رجوع</button>
              </div>
            </>
          )}
        </div>
      </div>
      {confirmOpen && (
        <ConfirmDialog open title="تأكيد الحجز" message={`تسجيل حجز ${clientName}؟`} confirmText="نعم، متأكد" variant="warning" onClose={() => setConfirmOpen(false)} onConfirm={submitBooking} />
      )}
    </>
  );
}
