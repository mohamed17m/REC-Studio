import { useState, useEffect, useMemo } from 'react';
import api from '../../services/api';
import { bookingDateKey, toCairoDateString } from '../../utils/dateUtils';
import TaskAssignmentsSelector, { createDefaultTaskAssignments, validateTaskAssignments } from '../tasks/TaskAssignmentsSelector';
import {
  DURATION_PRESETS,
  buildBookingDateTimes,
  buildTimesFromHours,
  computeDurationHours,
  fmt,
  formatDurationArabic,
  formatHours,
  isoToTimeInput,
  isCountBasedCategory,
  countUnitLabel,
} from './bookingUtils';

const COMPLETE_STEPS = [
  { num: 1, label: 'المدة والحساب المالي' },
  { num: 2, label: 'المهام والتأكيد' },
];

export default function CompleteBookingModal({ open, booking, assignableUsers = [], onClose, onSuccess, toast }) {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState({
    duration_mode: 'time_range',
    actual_start_time: '',
    actual_end_time: '',
    actual_hours: '',
    package_deducted_hours: '',
    unit_count: 1,
    amount_paid: '',
    discount: '',
    create_montir_task: true,
    task_assignments: createDefaultTaskAssignments('session'),
  });

  useEffect(() => {
    if (!open || !booking) return;
    setStep(1);
    setForm({
      duration_mode: 'time_range',
      actual_start_time: isoToTimeInput(booking.start_time),
      actual_end_time: isoToTimeInput(booking.end_time),
      actual_hours: booking.duration_hours ? formatHours(booking.duration_hours) : '',
      package_deducted_hours: (booking.package_deducted_hours || booking.duration_hours) ? formatHours(booking.package_deducted_hours || booking.duration_hours) : '',
      unit_count: booking.reels_count || 1,
      amount_paid: booking.amount_paid ? String(booking.amount_paid) : '',
      discount: booking.discount || '',
      create_montir_task: true,
      task_assignments: booking.task_assignments || createDefaultTaskAssignments('session'),
    });
    api.get(`/bookings/${booking.id}`)
      .then((res) => {
        setDetail(res.data);
        if (res.data?.task_assignments) {
          setForm((prev) => ({ ...prev, task_assignments: res.data.task_assignments }));
        }
      })
      .catch(() => setDetail(booking));
  }, [open, booking]);

  const b = detail || booking;
  const bookingDate = bookingDateKey(b?.booking_date);
  const category = b?.category;
  const countBased = category && isCountBasedCategory(category);
  const usePackage = !!b?.client_package_id && !b?.category_id;
  const hourlyCategory = category && !countBased && !usePackage;
  const pricePerUnit = Number(category?.price_per_hour || 0);

  const activeDurationHours = useMemo(() => {
    if (countBased) return Math.max(1, Number(form.unit_count) || 1);
    if (form.duration_mode === 'hours') {
      const h = Number(form.actual_hours);
      return h > 0 ? Number(h.toFixed(2)) : 0;
    }
    return computeDurationHours(form.actual_start_time, form.actual_end_time);
  }, [countBased, form.unit_count, form.duration_mode, form.actual_hours, form.actual_start_time, form.actual_end_time]);

  const estimatedTotal = useMemo(() => {
    if (!open || !b) return 0;
    if (usePackage || !category) return 0;
    if (countBased) {
      return pricePerUnit * Math.max(1, Number(form.unit_count) || 1);
    }
    return activeDurationHours > 0 ? Number((pricePerUnit * activeDurationHours).toFixed(2)) : 0;
  }, [open, b, form.unit_count, countBased, usePackage, category, pricePerUnit, activeDurationHours]);

  if (!open || !booking) return null;

  const validateStep1 = () => {
    if (countBased && (!form.unit_count || Number(form.unit_count) < 1)) {
      toast.error(`أدخل ${countUnitLabel(category)}`);
      return false;
    }
    if ((hourlyCategory || usePackage) && form.duration_mode === 'hours') {
      const hours = Number(form.actual_hours);
      if (!hours || hours <= 0) {
        toast.error('أدخل عدد الساعات');
        return false;
      }
    } else if ((hourlyCategory || usePackage) && (!form.actual_start_time || !form.actual_end_time)) {
      toast.error('أوقات البداية والنهاية مطلوبة');
      return false;
    }
    return true;
  };

  const goNext = () => {
    if (!validateStep1()) return;
    setStep(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (step < 2) {
      goNext();
      return;
    }

    if (!validateStep1()) return;

    if (form.create_montir_task) {
      const assignErr = validateTaskAssignments(form.task_assignments);
      if (assignErr) {
        toast.error(assignErr);
        return;
      }
    }

    const payload = {
      amount_paid: form.amount_paid ? Number(form.amount_paid) : 0,
      discount: form.discount ? Number(form.discount) : 0,
      create_montir_task: form.create_montir_task,
      task_assignments: form.create_montir_task ? form.task_assignments : null,
    };

    if (countBased) {
      payload.unit_count = Number(form.unit_count);
      const { start_time, end_time } = buildTimesFromHours(bookingDate, b.start_time, 1);
      payload.actual_start_time = start_time;
      payload.actual_end_time = end_time;
    } else if (hourlyCategory || usePackage) {
      if (usePackage && form.package_deducted_hours) {
        payload.package_deducted_hours = Number(form.package_deducted_hours);
      }
      if (form.duration_mode === 'hours') {
        const hours = Number(form.actual_hours);
        payload.duration_mode = 'hours';
        payload.actual_hours = hours;
        const { start_time, end_time } = buildTimesFromHours(bookingDate, b.start_time, hours);
        payload.actual_start_time = start_time;
        payload.actual_end_time = end_time;
      } else {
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
      toast.success(
        form.create_montir_task
          ? 'تم إكمال الحجز وإنشاء المهام بنجاح'
          : 'تم إكمال الحجز وتسجيل الجلسة بدون مهام',
      );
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
      <div className="modal session-modal" style={{ maxWidth: '600px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">✅ إكمال الحجز</h3>
            <div className="session-modal-subtitle">
              الخطوة {step} من 2 — {COMPLETE_STEPS[step - 1].label}
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="wizard-stepper">
          {COMPLETE_STEPS.map((st) => {
            const isActive = step === st.num;
            const isDone = step > st.num;
            return (
              <button
                key={st.num}
                type="button"
                className={`wizard-step-item ${isActive ? 'active' : ''} ${isDone ? 'done clickable' : ''}`}
                onClick={() => { if (isDone) setStep(st.num); }}
              >
                <span className="wizard-step-num">{isDone ? '✓' : st.num}</span>
                <span className="wizard-step-label">{st.label}</span>
              </button>
            );
          })}
        </div>

        <form className="session-modal-form" onSubmit={(e) => { e.preventDefault(); if (step < 2) goNext(); }}>
          <div className="modal-body">
            {step === 1 && (
              <div className="session-section-card">
                <div className="wizard-summary-grid">
                  <div className="wizard-summary-item">
                    <div className="wizard-summary-label">العميل</div>
                    <div className="wizard-summary-val">{b.client?.name}</div>
                  </div>
                  <div className="wizard-summary-item">
                    <div className="wizard-summary-label">التصوير / الباقة</div>
                    <div className="wizard-summary-val">{b.shooting_description || b.category?.name || b.clientPackage?.package?.name || '—'}</div>
                  </div>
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
                    />
                    <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                      السعر: {fmt(pricePerUnit)} ج.م لكل وحدة — الإجمالي: {fmt(estimatedTotal)} ج.م
                    </p>
                  </div>
                )}

                {(hourlyCategory || usePackage) && (
                  <>
                    <div className="payment-mode-pills">
                      <button
                        type="button"
                        className={`payment-mode-pill ${form.duration_mode === 'time_range' ? 'active' : ''}`}
                        onClick={() => setForm({ ...form, duration_mode: 'time_range' })}
                      >
                        ⏱️ من ساعة إلى ساعة
                      </button>
                      <button
                        type="button"
                        className={`payment-mode-pill ${form.duration_mode === 'hours' ? 'active' : ''}`}
                        onClick={() => setForm({ ...form, duration_mode: 'hours' })}
                      >
                        🔢 عدد الساعات المصورة
                      </button>
                    </div>

                    {form.duration_mode === 'time_range' ? (
                      <div className="form-row">
                        <div className="form-group">
                          <label className="form-label">بداية التصوير</label>
                          <input
                            type="time"
                            className="form-input"
                            value={form.actual_start_time}
                            onChange={(e) => {
                              const nextStart = e.target.value;
                              const nextDur = computeDurationHours(nextStart, form.actual_end_time);
                              setForm((prev) => ({
                                ...prev,
                                actual_start_time: nextStart,
                                ...(usePackage && nextDur > 0 ? { package_deducted_hours: formatHours(nextDur) } : {}),
                              }));
                            }}
                            dir="ltr"
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label">نهاية التصوير</label>
                          <input
                            type="time"
                            className="form-input"
                            value={form.actual_end_time}
                            onChange={(e) => {
                              const nextEnd = e.target.value;
                              const nextDur = computeDurationHours(form.actual_start_time, nextEnd);
                              setForm((prev) => ({
                                ...prev,
                                actual_end_time: nextEnd,
                                ...(usePackage && nextDur > 0 ? { package_deducted_hours: formatHours(nextDur) } : {}),
                              }));
                            }}
                            dir="ltr"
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
                          placeholder="0.25 / 0.5 / 0.75 / 1"
                          value={form.actual_hours}
                          onChange={(e) => {
                            const val = e.target.value;
                            setForm((prev) => ({
                              ...prev,
                              actual_hours: val,
                              ...(usePackage && Number(val) > 0 ? { package_deducted_hours: formatHours(val) } : {}),
                            }));
                          }}
                          dir="ltr"
                        />
                      </div>
                    )}

                    <div className="duration-presets-row">
                      {DURATION_PRESETS.map((preset) => {
                        const isSelected = activeDurationHours > 0 && Math.abs(activeDurationHours - preset.hours) < 0.01;
                        return (
                          <button
                            key={preset.hours}
                            type="button"
                            className={`duration-preset-chip ${isSelected ? 'active' : ''}`}
                            onClick={() => {
                              const baseStart = form.actual_start_time || isoToTimeInput(b.start_time) || '10:00';
                              const nextEnd = addHoursToTimeInput(baseStart, preset.hours);
                              setForm((prev) => ({
                                ...prev,
                                duration_mode: 'hours',
                                actual_hours: formatHours(preset.hours),
                                actual_start_time: baseStart,
                                actual_end_time: nextEnd,
                                ...(usePackage ? { package_deducted_hours: formatHours(preset.hours) } : {}),
                              }));
                            }}
                          >
                            <span>{preset.label}</span>
                            <span className="duration-preset-hours" dir="ltr">({preset.hours} س)</span>
                          </button>
                        );
                      })}
                    </div>

                    {activeDurationHours > 0 && (
                      <div className="duration-live-badge">
                        <span>⏱️ المدة الفعلية:</span>
                        <strong>{formatDurationArabic(activeDurationHours)}</strong>
                      </div>
                    )}

                    {usePackage && (
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label">📦 ساعات الخصم من الباقة</label>
                        <input
                          type="number"
                          step="0.25"
                          min={0.25}
                          className="form-input"
                          value={form.package_deducted_hours}
                          onChange={(e) => setForm({ ...form, package_deducted_hours: e.target.value })}
                          dir="ltr"
                        />
                      </div>
                    )}
                  </>
                )}

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">💰 المبلغ المدفوع (ج.م)</label>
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
                      <label className="form-label">🎁 خصم (ج.م)</label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        className="form-input"
                        value={form.discount}
                        onChange={(e) => setForm({ ...form, discount: e.target.value })}
                        dir="ltr"
                        placeholder="0"
                      />
                    </div>
                  )}
                </div>

                {hourlyCategory && estimatedTotal > 0 && (
                  <div className="financial-summary-strip">
                    <div className="financial-summary-pill" style={{ background: 'var(--color-primary-soft)', color: 'var(--color-text)' }}>
                      <span>💵 الإجمالي التقريبي</span>
                      <strong style={{ color: 'var(--color-primary-light)' }}>{fmt(estimatedTotal)} ج.م</strong>
                    </div>
                  </div>
                )}

                {b.client?.balance > 0 && (
                  <p style={{ fontSize: '13px', color: 'var(--color-error)' }}>
                    مديونية العميل الحالية: {fmt(b.client.balance)} ج.م
                  </p>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="session-section-card">
                {bookingDate && bookingDate < toCairoDateString() && (
                  <div className="past-date-banner">
                    <span>📅</span>
                    <span>حجز بتاريخ قديم ({bookingDate})</span>
                  </div>
                )}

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
              {step < 2 ? (
                <button key="complete-next" type="button" className="btn btn-primary" onClick={goNext}>التالي ←</button>
              ) : (
                <button key="complete-submit" type="button" className="btn btn-primary" disabled={saving} onClick={handleSubmit}>
                  {saving ? 'جاري...' : '✅ إكمال الحجز'}
                </button>
              )}
              {step > 1 && (
                <button key="complete-prev" type="button" className="btn btn-secondary" onClick={() => setStep(1)}>→ السابق</button>
              )}
            </div>
            <button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button>
          </div>
        </form>
      </div>
    </div>
  );
}
