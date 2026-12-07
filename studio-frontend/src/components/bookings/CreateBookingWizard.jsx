import { useState, useEffect, useMemo } from 'react';
import CryptoJS from 'crypto-js';
import api from '../../services/api';
import ConfirmDialog from '../ConfirmDialog';
import {
  buildBookingDateTimes,
  computeDurationHours,
  formatDurationArabic,
  formatHours,
  formatTimeRange,
  getOverlappingBookings,
  fmt,
  isCountBasedCategory,
  countUnitLabel,
} from './bookingUtils';
import DurationTimeSelector from './DurationTimeSelector';
import { toCairoDateString } from '../../utils/dateUtils';
import TaskAssignmentsSelector, { createDefaultTaskAssignments, validateTaskAssignments } from '../tasks/TaskAssignmentsSelector';

const STATUS_LABELS = { pending: 'معلق', confirmed: 'مؤكد', completed: 'مكتمل', cancelled: 'ملغي' };

const BOOKING_STEPS = [
  { num: 1, label: 'العميل والموعد' },
  { num: 2, label: 'التصوير والحساب' },
  { num: 3, label: 'تكليف المهام' },
  { num: 4, label: 'مراجعة اليوم' },
];

export default function CreateBookingWizard({
  open,
  onClose,
  clients,
  categories = [],
  clientPackages = [],
  assignableUsers = [],
  onSuccess,
  toast,
}) {
  const [step, setStep] = useState(1);
  const [isNewClient, setIsNewClient] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dayBookings, setDayBookings] = useState([]);
  const [loadingDay, setLoadingDay] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [form, setForm] = useState({
    client_id: '',
    client_name: '',
    client_phone: '',
    booking_date: '',
    start_time: '',
    end_time: '',
    packageMode: 'normal',
    client_package_id: '',
    package_deducted_hours: '',
    category_id: '',
    reels_count: 1,
    discount: '',
    amount_paid: '',
    notes: '',
    task_assignments: createDefaultTaskAssignments('booking'),
  });

  useEffect(() => {
    if (!open) {
      setStep(1);
      setIsNewClient(false);
      setForm({
        client_id: '',
        client_name: '',
        client_phone: '',
        booking_date: '',
        start_time: '',
        end_time: '',
        packageMode: 'normal',
        client_package_id: '',
        package_deducted_hours: '',
        category_id: '',
        reels_count: 1,
        discount: '',
        amount_paid: '',
        notes: '',
        task_assignments: createDefaultTaskAssignments('booking'),
      });
      setDayBookings([]);
      setConfirmOpen(false);
    }
  }, [open]);

  const selectedClient = clients.find((c) => c.id == form.client_id);
  const activeClientPackages = useMemo(
    () => (!isNewClient && form.client_id ? clientPackages.filter((p) => p.client_id == form.client_id && !p.is_completed) : []),
    [clientPackages, form.client_id, isNewClient],
  );

  useEffect(() => {
    if (isNewClient) {
      setForm((prev) => ({ ...prev, packageMode: 'normal', client_package_id: '' }));
      return;
    }
    if (!form.client_id) return;
    if (activeClientPackages.length > 0) {
      setForm((prev) => ({
        ...prev,
        packageMode: 'existing',
        client_package_id: String(activeClientPackages[0].id),
        category_id: '',
      }));
    } else {
      setForm((prev) => ({ ...prev, packageMode: 'normal', client_package_id: '' }));
    }
  }, [form.client_id, isNewClient, activeClientPackages]);

  const durationHours = useMemo(
    () => computeDurationHours(form.start_time, form.end_time),
    [form.start_time, form.end_time],
  );

  useEffect(() => {
    if (form.packageMode === 'existing' && durationHours > 0) {
      setForm((prev) => ({ ...prev, package_deducted_hours: formatHours(durationHours) }));
    }
  }, [form.packageMode, durationHours]);

  const usePackage = form.packageMode === 'existing' && activeClientPackages.length > 0;
  const selectedCategory = categories.find((c) => c.id == form.category_id);
  const isCountBased = !usePackage && selectedCategory && isCountBasedCategory(selectedCategory);
  const selectedPkg = activeClientPackages.find((p) => p.id == form.client_package_id);
  const pkgRemainingHours = selectedPkg
    ? Math.max(0, Number(selectedPkg.total_hours) - Number(selectedPkg.used_hours))
    : 0;

  const estimatedTotal = useMemo(() => {
    if (usePackage || !selectedCategory) return 0;
    const rate = Number(selectedCategory.price_per_hour || 0);
    if (isCountBased) {
      return rate * Math.max(1, Number(form.reels_count) || 1);
    }
    return durationHours > 0 ? Number((rate * durationHours).toFixed(2)) : 0;
  }, [usePackage, selectedCategory, isCountBased, form.reels_count, durationHours]);

  const netTotal = Math.max(0, estimatedTotal - Number(form.discount || 0));
  const remainingAmount = Math.max(0, netTotal - Number(form.amount_paid || 0));

  const loadDayBookings = async (date) => {
    setLoadingDay(true);
    try {
      const res = await api.get('/bookings', { params: { date, all: 1 } });
      setDayBookings(res.data.data || []);
    } catch { setDayBookings([]); } finally { setLoadingDay(false); }
  };

  const goNext = async (e) => {
    if (e) e.preventDefault();
    if (step === 1) {
      if (!form.booking_date || !form.start_time || !form.end_time) { toast.error('التاريخ والوقت مطلوبان'); return; }
      if (!isNewClient && !form.client_id) { toast.error('اختر عميلاً'); return; }
      if (isNewClient && (!form.client_name.trim() || !form.client_phone.trim())) { toast.error('اسم ورقم العميل مطلوبان'); return; }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (usePackage && !form.client_package_id) { toast.error('اختر الباقة'); return; }
      if (!usePackage && !form.category_id) { toast.error('اختر نوع التصوير (هيصور إيه)'); return; }
      setStep(3);
      return;
    }
    if (step === 3) {
      const assignErr = validateTaskAssignments(form.task_assignments);
      if (assignErr) { toast.error(assignErr); return; }
      await loadDayBookings(form.booking_date);
      setStep(4);
    }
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
      const payload = {
        client_id: clientId,
        booking_date: form.booking_date,
        start_time,
        end_time,
        notes: form.notes || null,
        task_assignments: form.task_assignments,
      };
      if (usePackage) {
        payload.client_package_id = Number(form.client_package_id);
        payload.package_deducted_hours = Number(form.package_deducted_hours || durationHours);
      } else if (form.category_id) {
        payload.category_id = Number(form.category_id);
        if (isCountBased) payload.reels_count = Math.max(1, Number(form.reels_count) || 1);
        payload.discount = form.discount ? Number(form.discount) : 0;
        payload.amount_paid = form.amount_paid ? Number(form.amount_paid) : 0;
      }

      const res = await api.post('/bookings', payload);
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
        <div className="modal session-modal" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div>
                <h3 className="modal-title">📅 حجز جديد</h3>
                <div className="session-modal-subtitle">
                  الخطوة {step} من 4 — {BOOKING_STEPS[step - 1].label}
                </div>
              </div>
              {form.booking_date && form.booking_date < toCairoDateString() && (
                <span className="badge badge-pending">📅 تاريخ قديم</span>
              )}
            </div>
            <button type="button" className="modal-close" onClick={onClose}>✕</button>
          </div>

          <div className="wizard-stepper">
            {BOOKING_STEPS.map((st) => {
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

          <form className="session-modal-form" onSubmit={(e) => { e.preventDefault(); if (step < 4) goNext(); else setConfirmOpen(true); }}>
            <div className="modal-body">
              {step === 1 && (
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
                      <input type="text" className="form-input" placeholder="اسم العميل" value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} />
                      <input type="tel" className="form-input" placeholder="رقم الهاتف" value={form.client_phone} onChange={(e) => setForm({ ...form, client_phone: e.target.value })} dir="ltr" style={{ textAlign: 'right' }} />
                    </div>
                  ) : (
                    <div style={{ position: 'relative' }}>
                      <input type="text" className="form-input" placeholder="بحث بالاسم أو الهاتف..." value={form.client_id ? (clients.find((c) => c.id == form.client_id)?.name || '') : clientSearch}
                        onChange={(e) => { setClientSearch(e.target.value); setForm((p) => ({ ...p, client_id: '' })); setShowClientDropdown(true); }}
                        onFocus={() => { if (!form.client_id) { setClientSearch(''); setShowClientDropdown(true); } }}
                        onBlur={() => setTimeout(() => setShowClientDropdown(false), 200)} />
                      {showClientDropdown && !form.client_id && (
                        <div style={{ background: 'var(--color-bg-card)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', maxHeight: '220px', overflowY: 'auto', marginTop: '6px', boxShadow: 'var(--shadow-md)' }}>
                          {filteredClients.length === 0 ? (
                            <div style={{ padding: '12px', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '14px' }}>
                              لا توجد نتائج
                            </div>
                          ) : (
                            filteredClients.map((c) => (
                              <div key={c.id} onMouseDown={() => { setForm((p) => ({ ...p, client_id: c.id })); setClientSearch(''); setShowClientDropdown(false); }} style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <span style={{ fontWeight: 600 }}>{c.name}</span>
                                {c.phone && <span style={{ color: 'var(--color-text-muted)', fontSize: '13px', direction: 'ltr' }}>{c.phone}</span>}
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="form-group">
                    <label className="form-label">📅 التاريخ</label>
                    <input type="date" className="form-input" value={form.booking_date} onChange={(e) => setForm({ ...form, booking_date: e.target.value })} dir="ltr" />
                  </div>
                  {form.booking_date && form.booking_date < toCairoDateString() && (
                    <div className="past-date-banner">
                      <span>📅</span>
                      <span>يتم تسجيل حجز بتاريخ قديم</span>
                    </div>
                  )}

                  <DurationTimeSelector
                    startTime={form.start_time}
                    endTime={form.end_time}
                    onChangeTimes={(nextStart, nextEnd) => setForm((prev) => ({ ...prev, start_time: nextStart, end_time: nextEnd }))}
                  />
                  <div className="form-group"><label className="form-label">📝 ملاحظات (اختياري)</label><textarea className="form-input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
                </div>
              )}

              {step === 2 && (
                <div className="session-section-card">
                  <div className="wizard-summary-grid">
                    <div className="wizard-summary-item">
                      <div className="wizard-summary-label">👤 العميل</div>
                      <div className="wizard-summary-val">{clientName || '—'}</div>
                    </div>
                    <div className="wizard-summary-item">
                      <div className="wizard-summary-label">⏱️ الوقت والمدة</div>
                      <div className="wizard-summary-val" dir="ltr">
                        {form.start_time}–{form.end_time} · {formatDurationArabic(durationHours)}
                      </div>
                    </div>
                  </div>
                  {selectedClient && Number(selectedClient.balance || 0) > 0 && (
                    <div className="session-card-status-banner debt" style={{ fontSize: '12.5px' }}>
                      <span>⚠️ مديونية سابقة على العميل</span>
                      <strong>{fmt(selectedClient.balance)} ج.م</strong>
                    </div>
                  )}

                  {activeClientPackages.length > 0 ? (
                    <>
                      <div className="session-card-status-banner pkg" style={{ fontSize: '12.5px' }}>
                        <span>📦 العميل مشترك في باقة نشطة ({activeClientPackages.length})</span>
                      </div>
                      <div className="payment-mode-pills">
                        <button
                          type="button"
                          className={`payment-mode-pill ${form.packageMode === 'existing' ? 'active' : ''}`}
                          onClick={() => setForm({ ...form, packageMode: 'existing', client_package_id: String(activeClientPackages[0].id), category_id: '' })}
                        >
                          📦 خصم من باقة العميل
                        </button>
                        <button
                          type="button"
                          className={`payment-mode-pill ${form.packageMode === 'normal' ? 'active' : ''}`}
                          onClick={() => setForm({ ...form, packageMode: 'normal', client_package_id: '' })}
                        >
                          🏷️ حجز عادي (اختيار فئة)
                        </button>
                      </div>
                    </>
                  ) : (
                    <div
                      className="session-card-status-banner"
                      style={{
                        background: 'var(--color-background-soft)',
                        border: '1px solid var(--color-border)',
                        color: 'var(--color-text-secondary)',
                        fontSize: '12.5px',
                      }}
                    >
                      <span>ℹ️ هذا العميل غير مشترك في أي باقة نشطة — اختر نوع التصوير من الفئات</span>
                    </div>
                  )}

                  {usePackage ? (
                    <div className="form-row">
                      <div className="form-group">
                        <label className="form-label">اختر الباقة</label>
                        <select className="form-select" value={form.client_package_id} onChange={(e) => setForm({ ...form, client_package_id: e.target.value })}>
                          {activeClientPackages.map((cp) => (
                            <option key={cp.id} value={cp.id}>
                              {cp.package?.name} (متبقي: {Number(cp.total_hours) - Number(cp.used_hours)} س)
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">ساعات الخصم</label>
                        <input type="number" step="0.25" min="0.25" className="form-input" value={form.package_deducted_hours} onChange={(e) => setForm({ ...form, package_deducted_hours: e.target.value })} dir="ltr" />
                      </div>
                      {selectedPkg && (
                        <div style={{ gridColumn: '1 / -1', fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                          المتبقي بعد الحجز: <strong>{fmt(Math.max(0, pkgRemainingHours - Number(form.package_deducted_hours || 0)))} ساعة</strong>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="form-group">
                        <label className="form-label">🏷️ هيصور إيه؟ (الفئة)</label>
                        <select className="form-select" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
                          <option value="">-- اختر نوع التصوير --</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} — {c.price_per_hour} ج.م/{isCountBasedCategory(c) ? 'وحدة' : 'ساعة'}
                            </option>
                          ))}
                        </select>
                      </div>

                      {isCountBased && (
                        <div className="form-group">
                          <label className="form-label">{countUnitLabel(selectedCategory)}</label>
                          <input type="number" min={1} className="form-input" value={form.reels_count} onChange={(e) => setForm({ ...form, reels_count: Math.max(1, Number(e.target.value)) })} dir="ltr" />
                        </div>
                      )}

                      <div className="form-row">
                        <div className="form-group">
                          <label className="form-label">🎁 خصم (ج.م)</label>
                          <input type="number" min={0} step="0.01" className="form-input" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} dir="ltr" placeholder="0" />
                        </div>
                        <div className="form-group">
                          <label className="form-label">💰 المدفوع / العربون (ج.م)</label>
                          <input type="number" min={0} step="0.01" className="form-input" value={form.amount_paid} onChange={(e) => setForm({ ...form, amount_paid: e.target.value })} dir="ltr" placeholder="0" />
                        </div>
                      </div>

                      {selectedCategory && (
                        <div className="wizard-summary-grid-3">
                          <div className="wizard-summary-item">
                            <div className="wizard-summary-label">السعر الأساسي</div>
                            <div className="wizard-summary-val">{fmt(estimatedTotal)} ج.م</div>
                          </div>
                          <div className="wizard-summary-item" style={{ background: 'var(--color-primary-soft)', borderColor: 'rgba(204, 0, 0, 0.2)' }}>
                            <div className="wizard-summary-label">الصافي بعد الخصم</div>
                            <div className="wizard-summary-val" style={{ color: 'var(--color-primary)' }}>{fmt(netTotal)} ج.م</div>
                          </div>
                          <div
                            className="wizard-summary-item"
                            style={{
                              background: remainingAmount > 0 ? 'rgba(239, 68, 68, 0.08)' : 'rgba(16, 185, 129, 0.08)',
                              borderColor: remainingAmount > 0 ? 'rgba(239, 68, 68, 0.28)' : 'rgba(16, 185, 129, 0.28)',
                            }}
                          >
                            <div className="wizard-summary-label">الفلوس اللي عليه</div>
                            <div className="wizard-summary-val" style={{ color: remainingAmount > 0 ? 'var(--color-error)' : 'var(--color-success)' }}>
                              {fmt(remainingAmount)} ج.م
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {step === 3 && (
                <div className="session-section-card">
                  <div className="wizard-summary-grid">
                    <div className="wizard-summary-item">
                      <div className="wizard-summary-label">العميل</div>
                      <div className="wizard-summary-val">{clientName}</div>
                    </div>
                    <div className="wizard-summary-item">
                      <div className="wizard-summary-label">التصوير / الباقة</div>
                      <div className="wizard-summary-val">{usePackage ? (selectedPkg?.package?.name || 'باقة') : (selectedCategory?.name || '—')}</div>
                    </div>
                  </div>
                  <label className="form-label" style={{ marginBottom: 0 }}>🎞️ تكليف الموظفين بالمهام (اختياري)</label>
                  <TaskAssignmentsSelector
                    users={assignableUsers}
                    value={form.task_assignments}
                    onChange={(val) => setForm({ ...form, task_assignments: val })}
                    context="booking"
                  />
                </div>
              )}

              {step === 4 && (
                <div className="session-section-card">
                  <div className="wizard-summary-grid">
                    <div className="wizard-summary-item">
                      <div className="wizard-summary-label">العميل والتصوير</div>
                      <div className="wizard-summary-val">{clientName} — {usePackage ? (selectedPkg?.package?.name || 'باقة') : (selectedCategory?.name || '—')}</div>
                    </div>
                    <div className="wizard-summary-item">
                      <div className="wizard-summary-label">الموعد والمدة</div>
                      <div className="wizard-summary-val" dir="ltr">{form.booking_date} {form.start_time}–{form.end_time} ({formatDurationArabic(durationHours)})</div>
                    </div>
                  </div>
                  {overlapping.length > 0 && (
                    <div className="past-date-banner">
                      <span>⚠️</span>
                      <span>يوجد حجز آخر في نفس المعاد ({overlapping.length}) — يمكنك المتابعة والحجز على أي حال</span>
                    </div>
                  )}
                  <h4 style={{ fontSize: '14px', margin: '4px 0' }}>حجوزات هذا اليوم</h4>
                  {loadingDay ? <p>جاري التحميل...</p> : dayBookings.length === 0 ? <p style={{ color: 'var(--color-text-muted)', fontSize: '13px' }}>لا حجوزات أخرى في هذا اليوم</p> : (
                    <div className="table-container">
                      <table className="table"><thead><tr><th>العميل</th><th>الوقت</th><th>الحالة</th></tr></thead>
                      <tbody>{dayBookings.map((b) => {
                        const isOverlap = overlapping.some((o) => o.id === b.id);
                        return (
                          <tr key={b.id} style={isOverlap ? { background: 'rgba(245, 158, 11, 0.12)' } : undefined}>
                            <td>{b.client?.name}{isOverlap ? ' ⚠' : ''}</td>
                            <td dir="ltr">{formatTimeRange(b.start_time, b.end_time)}</td>
                            <td>{STATUS_LABELS[b.status]}</td>
                          </tr>
                        );
                      })}</tbody></table>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="modal-footer wizard-footer-between">
              <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
                {step < 4 ? (
                  <button type="submit" className="btn btn-primary">التالي ←</button>
                ) : (
                  <button type="button" className="btn btn-primary" disabled={saving} onClick={() => setConfirmOpen(true)}>✅ تأكيد الحجز</button>
                )}
                {step > 1 && (
                  <button type="button" className="btn btn-secondary" onClick={() => setStep((s) => Math.max(1, s - 1))}>→ السابق</button>
                )}
              </div>
              <button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button>
            </div>
          </form>
        </div>
      </div>
      {confirmOpen && (
        <ConfirmDialog open title="تأكيد الحجز" message={`تسجيل حجز ${clientName}؟`} confirmText="نعم، متأكد" variant="warning" onClose={() => setConfirmOpen(false)} onConfirm={submitBooking} />
      )}
    </>
  );
}
