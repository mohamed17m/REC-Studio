import { useState, useEffect, useMemo } from 'react';
import api from '../../services/api';
import { bookingDateKey } from '../../utils/dateUtils';
import {
  buildBookingDateTimes,
  buildTimesFromHours,
  fmt,
  isoToTimeInput,
  isCountBasedCategory,
  countUnitLabel,
} from './bookingUtils';

export default function CompleteBookingModal({ open, booking, onClose, onSuccess, toast }) {
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState({
    duration_mode: 'time_range',
    actual_start_time: '',
    actual_end_time: '',
    actual_hours: '',
    unit_count: 1,
    amount_paid: '',
    discount: '',
  });

  useEffect(() => {
    if (!open || !booking) return;
    setForm({
      duration_mode: 'time_range',
      actual_start_time: isoToTimeInput(booking.start_time),
      actual_end_time: isoToTimeInput(booking.end_time),
      actual_hours: booking.duration_hours || '',
      unit_count: booking.reels_count || 1,
      amount_paid: '',
      discount: booking.discount || '',
    });
    api.get(`/bookings/${booking.id}`)
      .then((res) => setDetail(res.data))
      .catch(() => setDetail(booking));
  }, [open, booking]);

  const b = detail || booking;
  const bookingDate = bookingDateKey(b?.booking_date);
  const category = b?.category;
  const countBased = category && isCountBasedCategory(category);
  const usePackage = !!b?.client_package_id && !b?.category_id;
  const hourlyCategory = category && !countBased && !usePackage;
  const pricePerUnit = Number(category?.price_per_hour || 0);

  const estimatedTotal = useMemo(() => {
    if (!open || !b) return 0;
    if (usePackage || !category) return 0;
    if (countBased) {
      return pricePerUnit * Math.max(1, Number(form.unit_count) || 1);
    }
    if (form.duration_mode === 'hours') {
      const h = Number(form.actual_hours);
      if (h > 0) return pricePerUnit * h;
    } else if (form.actual_start_time && form.actual_end_time && bookingDate) {
      const { start_time, end_time } = buildBookingDateTimes(
        bookingDate,
        form.actual_start_time,
        form.actual_end_time,
      );
      const ms = new Date(end_time) - new Date(start_time);
      const h = ms / (1000 * 60 * 60);
      if (h > 0) return pricePerUnit * h;
    }
    return 0;
  }, [open, b, form, countBased, usePackage, category, pricePerUnit, bookingDate]);

  if (!open || !booking) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();

    const payload = {
      amount_paid: form.amount_paid ? Number(form.amount_paid) : 0,
      discount: form.discount ? Number(form.discount) : 0,
    };

    if (countBased) {
      if (!form.unit_count || Number(form.unit_count) < 1) {
        toast.error(`أدخل ${countUnitLabel(category)}`);
        return;
      }
      payload.unit_count = Number(form.unit_count);
      const { start_time, end_time } = buildTimesFromHours(bookingDate, b.start_time, 1);
      payload.actual_start_time = start_time;
      payload.actual_end_time = end_time;
    } else if (hourlyCategory || usePackage) {
      if (form.duration_mode === 'hours') {
        const hours = Number(form.actual_hours);
        if (!hours || hours <= 0) {
          toast.error('أدخل عدد الساعات');
          return;
        }
        payload.duration_mode = 'hours';
        payload.actual_hours = hours;
        const { start_time, end_time } = buildTimesFromHours(bookingDate, b.start_time, hours);
        payload.actual_start_time = start_time;
        payload.actual_end_time = end_time;
      } else {
        if (!form.actual_start_time || !form.actual_end_time) {
          toast.error('أوقات البداية والنهاية مطلوبة');
          return;
        }
        const { start_time, end_time } = buildBookingDateTimes(
          bookingDate,
          form.actual_start_time,
          form.actual_end_time,
        );
        payload.duration_mode = 'time_range';
        payload.actual_start_time = start_time;
        payload.actual_end_time = end_time;
      }
    }

    setSaving(true);
    try {
      const res = await api.post(`/bookings/${booking.id}/complete`, payload);
      toast.success('تم إكمال الحجز وإنشاء مهمة المونتير');
      onSuccess(res.data);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'حدث خطأ');
    } finally {
      setSaving(false);
    }
  };

  const unitLabel = category ? countUnitLabel(category) : 'العدد';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">إكمال الحجز</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: 'var(--space-md)' }}>
              <p><strong>العميل:</strong> {b.client?.name}</p>
              <p style={{ marginTop: '6px' }}><strong>هيصور:</strong> {b.shooting_description || b.category?.name || '—'}</p>
              {b.client_package_id && (
                <p style={{ marginTop: '6px' }}><strong>الباقة:</strong> {b.clientPackage?.package?.name || '—'}</p>
              )}
            </div>

            {countBased && (
              <div className="form-group">
                <label className="form-label">{unitLabel}</label>
                <input
                  type="number"
                  min={1}
                  className="form-input"
                  value={form.unit_count}
                  onChange={(e) => setForm({ ...form, unit_count: Math.max(1, Number(e.target.value)) })}
                  dir="ltr"
                  required
                />
                <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '6px' }}>
                  السعر: {fmt(pricePerUnit)} ج.م لكل وحدة — الإجمالي التقريبي: {fmt(estimatedTotal)} ج.م
                </p>
              </div>
            )}

            {(hourlyCategory || usePackage) && (
              <>
                <div className="form-group">
                  <label className="form-label">طريقة حساب المدة</label>
                  <label style={{ display: 'flex', gap: '8px', marginBottom: '8px', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      checked={form.duration_mode === 'time_range'}
                      onChange={() => setForm({ ...form, duration_mode: 'time_range' })}
                    />
                    من الساعة كام إلى الساعة كام
                  </label>
                  <label style={{ display: 'flex', gap: '8px', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      checked={form.duration_mode === 'hours'}
                      onChange={() => setForm({ ...form, duration_mode: 'hours' })}
                    />
                    عدد الساعات المصورة
                  </label>
                </div>

                {form.duration_mode === 'time_range' ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-sm)' }}>
                    <div className="form-group">
                      <label className="form-label">بداية التصوير</label>
                      <input
                        type="time"
                        className="form-input"
                        value={form.actual_start_time}
                        onChange={(e) => setForm({ ...form, actual_start_time: e.target.value })}
                        dir="ltr"
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">نهاية التصوير</label>
                      <input
                        type="time"
                        className="form-input"
                        value={form.actual_end_time}
                        onChange={(e) => setForm({ ...form, actual_end_time: e.target.value })}
                        dir="ltr"
                        required
                      />
                    </div>
                  </div>
                ) : (
                  <div className="form-group">
                    <label className="form-label">عدد الساعات</label>
                    <input
                      type="number"
                      step="0.25"
                      min={0.25}
                      className="form-input"
                      value={form.actual_hours}
                      onChange={(e) => setForm({ ...form, actual_hours: e.target.value })}
                      dir="ltr"
                      required
                    />
                  </div>
                )}

                {hourlyCategory && estimatedTotal > 0 && (
                  <p style={{ fontSize: '13px', color: 'var(--color-primary)', marginBottom: 'var(--space-md)' }}>
                    الإجمالي التقريبي: <strong>{fmt(estimatedTotal)} ج.م</strong>
                  </p>
                )}
              </>
            )}

            <div className="form-group">
              <label className="form-label">المبلغ المدفوع (ج.م)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                className="form-input"
                value={form.amount_paid}
                onChange={(e) => setForm({ ...form, amount_paid: e.target.value })}
                dir="ltr"
                placeholder="0"
              />
            </div>

            {!usePackage && (
              <div className="form-group">
                <label className="form-label">خصم (ج.م)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className="form-input"
                  value={form.discount}
                  onChange={(e) => setForm({ ...form, discount: e.target.value })}
                  dir="ltr"
                />
              </div>
            )}

            {b.client?.balance > 0 && (
              <p style={{ fontSize: '13px', color: 'var(--color-danger)' }}>
                مديونية العميل الحالية: {fmt(b.client.balance)} ج.م
              </p>
            )}
          </div>
          <div className="modal-footer">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'جاري...' : 'إكمال الحجز'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          </div>
        </form>
      </div>
    </div>
  );
}
