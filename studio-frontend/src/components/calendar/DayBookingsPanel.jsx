import { useState, useMemo, useEffect } from 'react';
import api from '../../services/api';
import { formatDate, toCairoDateString } from '../../utils/dateUtils';
import {
  buildBookingDateTimes,
  formatTimeRange,
  fmt,
  isCountBasedCategory,
  countUnitLabel,
} from '../bookings/bookingUtils';
import ConfirmDialog from '../ConfirmDialog';
import TaskAssignmentsSelector, { createDefaultTaskAssignments, validateTaskAssignments } from '../tasks/TaskAssignmentsSelector';

const STATUS_CFG = {
  pending: { label: 'معلق', color: '#F59E0B' },
  confirmed: { label: 'مؤكد', color: '#3B82F6' },
  completed: { label: 'مكتمل', color: '#10B981' },
  cancelled: { label: 'ملغي', color: '#EF4444' },
};

const DAY_WIZARD_STEPS = [
  { num: 1, label: 'العميل والوقت' },
  { num: 2, label: 'التصوير والحساب' },
  { num: 3, label: 'المهام والتأكيد' },
];

function bookingDescription(b) {
  return b.shooting_description || b.category?.name || b.notes || '—';
}

export default function DayBookingsPanel({
  open,
  date,
  bookings,
  clients,
  categories = [],
  clientPackages = [],
  assignableUsers = [],
  onClose,
  onBookingAdded,
  onBookingDeleted,
  toast,
  readOnly = false,
}) {
  const [activeTab, setActiveTab] = useState('list'); // 'list' | 'add'
  const [step, setStep] = useState(1);
  const [clientSearch, setClientSearch] = useState('');
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const [form, setForm] = useState({
    client_id: '',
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
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const today = toCairoDateString();
  const isPastDate = !!date && date < today;
  const canAdd = !readOnly && !!date;

  // Reset tab & step whenever modal opens for a new date
  useEffect(() => {
    if (!open) return;
    setStep(1);
    setActiveTab(!readOnly && bookings.length === 0 ? 'add' : 'list');
  }, [open, date, readOnly]);

  const selectedClient = clients.find((c) => c.id == form.client_id);
  const activeClientPackages = useMemo(
    () => (form.client_id ? clientPackages.filter((p) => p.client_id == form.client_id && !p.is_completed) : []),
    [clientPackages, form.client_id],
  );

  // Sync packageMode when client changes
  useEffect(() => {
    if (!form.client_id) return;
    if (activeClientPackages.length > 0) {
      setForm((prev) => ({
        ...prev,
        packageMode: 'existing',
        client_package_id: String(activeClientPackages[0].id),
        category_id: '',
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        packageMode: 'normal',
        client_package_id: '',
      }));
    }
  }, [form.client_id, activeClientPackages]);

  const durationHours = useMemo(() => {
    if (!date || !form.start_time || !form.end_time) return 0;
    const { start_time, end_time } = buildBookingDateTimes(date, form.start_time, form.end_time);
    const ms = new Date(end_time) - new Date(start_time);
    return ms > 0 ? Number((ms / (1000 * 60 * 60)).toFixed(2)) : 0;
  }, [date, form.start_time, form.end_time]);

  useEffect(() => {
    if (form.packageMode === 'existing' && durationHours > 0) {
      setForm((prev) => ({ ...prev, package_deducted_hours: String(durationHours) }));
    }
  }, [form.packageMode, durationHours]);

  const usePackage = form.packageMode === 'existing' && activeClientPackages.length > 0;
  const selectedCategory = categories.find((c) => c.id == form.category_id);
  const isCountBased = !usePackage && selectedCategory && isCountBasedCategory(selectedCategory);
  const selectedPkg = activeClientPackages.find((p) => p.id == form.client_package_id);
  const pkgRemainingHours = selectedPkg
    ? Math.max(0, Number(selectedPkg.total_hours) - Number(selectedPkg.used_hours))
    : 0;
  const pkgRemainingDebt = selectedPkg
    ? Math.max(0, Number(selectedPkg.total_price || 0) - Number(selectedPkg.discount || 0) - Number(selectedPkg.amount_paid || 0))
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

  const sortedBookings = useMemo(
    () => [...bookings].sort((a, b) => new Date(a.start_time) - new Date(b.start_time)),
    [bookings],
  );

  const filteredClients = clients.filter((c) => {
    const q = clientSearch.toLowerCase();
    return c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q));
  });

  const resetForm = () => {
    setForm({
      client_id: '',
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
    setClientSearch('');
    setShowClientDropdown(false);
    setStep(1);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const validateStep = (targetStep) => {
    if (targetStep === 1) {
      if (!form.client_id) {
        toast.error('اختر عميلاً');
        return false;
      }
      if (!form.start_time || !form.end_time) {
        toast.error('وقت البداية والنهاية مطلوبان');
        return false;
      }
      if (durationHours <= 0) {
        toast.error('وقت النهاية يجب أن يكون بعد وقت البداية');
        return false;
      }
    }
    if (targetStep === 2) {
      if (usePackage && !form.client_package_id) {
        toast.error('اختر الباقة');
        return false;
      }
      if (!usePackage && !form.category_id) {
        toast.error('اختر نوع التصوير (هيصور إيه)');
        return false;
      }
    }
    return true;
  };

  const goNext = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(3, s + 1));
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!canAdd) {
      toast.error('عرض فقط — لا يمكن التعديل');
      return;
    }
    if (!validateStep(1) || !validateStep(2)) return;

    const assignErr = validateTaskAssignments(form.task_assignments);
    if (assignErr) {
      toast.error(assignErr);
      return;
    }

    setSaving(true);
    try {
      const { start_time, end_time } = buildBookingDateTimes(date, form.start_time, form.end_time);
      const payload = {
        client_id: form.client_id,
        booking_date: date,
        start_time,
        end_time,
        notes: form.notes || null,
        task_assignments: form.task_assignments,
      };

      if (usePackage) {
        payload.client_package_id = Number(form.client_package_id);
        payload.package_deducted_hours = Number(form.package_deducted_hours || durationHours);
      } else {
        payload.category_id = Number(form.category_id);
        if (isCountBased) {
          payload.reels_count = Math.max(1, Number(form.reels_count) || 1);
        }
        payload.discount = form.discount ? Number(form.discount) : 0;
        payload.amount_paid = form.amount_paid ? Number(form.amount_paid) : 0;
      }

      const res = await api.post('/bookings', payload);
      toast.success('تمت إضافة الحجز');
      if (res.data?.has_time_overlap) {
        toast.info('تنبيه: يوجد حجز آخر في نفس المعاد');
      }
      const booking = res.data.booking || res.data;
      onBookingAdded(booking);
      resetForm();
      setActiveTab('list');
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
        <div className="modal session-modal" style={{ maxWidth: '640px' }} onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div>
                <h3 className="modal-title">📅 {formatDate(date)}</h3>
                <div className="session-modal-subtitle">
                  {activeTab === 'add' && canAdd
                    ? `إضافة حجز جديد — الخطوة ${step} من 3 (${DAY_WIZARD_STEPS[step - 1].label})`
                    : `حجوزات اليوم (${sortedBookings.length})`}
                </div>
              </div>
              {isPastDate && <span className="badge badge-pending">📅 تاريخ قديم</span>}
            </div>
            <button type="button" className="modal-close" onClick={handleClose}>✕</button>
          </div>

          {canAdd && (
            <div style={{ padding: 'var(--space-sm) var(--space-xl)', borderBottom: '1px solid var(--color-border)', background: 'var(--color-bg-elevated)', display: 'flex', gap: 'var(--space-sm)', flexShrink: 0 }}>
              <button
                type="button"
                className={`payment-mode-pill ${activeTab === 'list' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setActiveTab('list')}
              >
                📋 حجوزات اليوم ({sortedBookings.length})
              </button>
              <button
                type="button"
                className={`payment-mode-pill ${activeTab === 'add' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setActiveTab('add')}
              >
                ➕ إضافة حجز جديد
              </button>
            </div>
          )}

          {activeTab === 'add' && canAdd && (
            <div className="wizard-stepper">
              {DAY_WIZARD_STEPS.map((st) => {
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
          )}

          {activeTab === 'list' || !canAdd ? (
            <>
              <div className="modal-body">
                {sortedBookings.length === 0 ? (
                  <div className="empty-state" style={{ padding: 'var(--space-xl)' }}>
                    <div className="empty-state-icon">📅</div>
                    <div className="empty-state-text">لا توجد حجوزات في هذا اليوم</div>
                    {canAdd && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ marginTop: 'var(--space-md)' }}
                        onClick={() => setActiveTab('add')}
                      >
                        ➕ إضافة حجز لهذا اليوم
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="table-container">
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
                              <td style={{ fontWeight: 600 }}>{b.client?.name || '—'}</td>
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
              </div>
              <div className="modal-footer wizard-footer-between">
                {canAdd ? (
                  <button type="button" className="btn btn-primary" onClick={() => setActiveTab('add')}>
                    ➕ إضافة حجز جديد
                  </button>
                ) : <span />}
                <button type="button" className="btn btn-secondary" onClick={handleClose}>
                  إغلاق
                </button>
              </div>
            </>
          ) : (
            <form className="session-modal-form" onSubmit={(e) => { e.preventDefault(); if (step < 3) goNext(); }}>
              <div className="modal-body">
                {step === 1 && (
                  <div className="session-section-card">
                    <div className="form-group">
                      <label className="form-label">👤 العميل</label>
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
                        />
                        {form.client_id && (
                          <button
                            type="button"
                            onClick={() => {
                              setForm((p) => ({ ...p, client_id: '' }));
                              setClientSearch('');
                              setShowClientDropdown(true);
                            }}
                            style={{
                              position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)',
                              background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer',
                              fontSize: '15px', padding: '4px',
                            }}
                          >
                            ✕
                          </button>
                        )}
                        {showClientDropdown && !form.client_id && (
                          <div className="client-dropdown">
                            {filteredClients.length === 0 ? (
                              <div className="client-dropdown-empty">لا توجد نتائج</div>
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
                                  <span style={{ fontWeight: 600 }}>{c.name}</span>
                                  {c.phone && <span style={{ color: 'var(--color-text-muted)', fontSize: '12.5px', marginRight: '8px' }} dir="ltr">{c.phone}</span>}
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {selectedClient && Number(selectedClient.balance || 0) > 0 && (
                      <div className="session-card-status-banner debt" style={{ fontSize: '12.5px' }}>
                        <span>⚠️ مديونية سابقة على العميل</span>
                        <strong>{fmt(selectedClient.balance)} ج.م</strong>
                      </div>
                    )}

                    <div className="form-row">
                      <div className="form-group">
                        <label className="form-label">⏰ من الساعة</label>
                        <input
                          type="time"
                          className="form-input"
                          value={form.start_time}
                          onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                          dir="ltr"
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">⏱️ إلى الساعة</label>
                        <input
                          type="time"
                          className="form-input"
                          value={form.end_time}
                          onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                          dir="ltr"
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">📝 ملاحظات إضافية (اختياري)</label>
                      <textarea
                        className="form-input"
                        rows={2}
                        placeholder="تفاصيل إضافية..."
                        value={form.notes}
                        onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      />
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="session-section-card">
                    <div className="wizard-summary-grid">
                      <div className="wizard-summary-item">
                        <div className="wizard-summary-label">👤 العميل</div>
                        <div className="wizard-summary-val">{selectedClient?.name || '—'}</div>
                      </div>
                      <div className="wizard-summary-item">
                        <div className="wizard-summary-label">⏱️ الوقت والمدة</div>
                        <div className="wizard-summary-val" dir="ltr">
                          {form.start_time}–{form.end_time} ({durationHours} س)
                        </div>
                      </div>
                    </div>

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
                          <select
                            className="form-select"
                            value={form.client_package_id}
                            onChange={(e) => setForm({ ...form, client_package_id: e.target.value })}
                          >
                            {activeClientPackages.map((cp) => (
                              <option key={cp.id} value={cp.id}>
                                {cp.package?.name} (متبقي: {Number(cp.total_hours) - Number(cp.used_hours)} س)
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="form-group">
                          <label className="form-label">ساعات الخصم</label>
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
                        {selectedPkg && (
                          <div style={{ gridColumn: '1 / -1', fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
                            المتبقي بعد الحجز: <strong>{fmt(Math.max(0, pkgRemainingHours - Number(form.package_deducted_hours || 0)))} ساعة</strong>
                            {pkgRemainingDebt > 0 && (
                              <span style={{ color: 'var(--color-error)', marginRight: '10px' }}>
                                • دين على الباقة: <strong>{fmt(pkgRemainingDebt)} ج.م</strong>
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="form-group">
                          <label className="form-label">🏷️ هيصور إيه؟ (الفئة)</label>
                          <select
                            className="form-select"
                            value={form.category_id}
                            onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                          >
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
                            <input
                              type="number"
                              min={1}
                              className="form-input"
                              value={form.reels_count}
                              onChange={(e) => setForm({ ...form, reels_count: Math.max(1, Number(e.target.value)) })}
                              dir="ltr"
                            />
                          </div>
                        )}

                        <div className="form-row">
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
                          <div className="form-group">
                            <label className="form-label">💰 المدفوع / العربون (ج.م)</label>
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
                        <div className="wizard-summary-label">العميل والتصوير</div>
                        <div className="wizard-summary-val">
                          {selectedClient?.name} — {usePackage ? (selectedPkg?.package?.name || 'باقة') : (selectedCategory?.name || '—')}
                        </div>
                      </div>
                      <div className="wizard-summary-item">
                        <div className="wizard-summary-label">الحساب</div>
                        <div className="wizard-summary-val">
                          {usePackage ? `خصم ${form.package_deducted_hours} س` : `الصافي ${fmt(netTotal)} ج.م (متبقي ${fmt(remainingAmount)})`}
                        </div>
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
              </div>

              <div className="modal-footer wizard-footer-between">
                <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
                  {step < 3 ? (
                    <button key="day-next" type="button" className="btn btn-primary" onClick={goNext}>التالي ←</button>
                  ) : (
                    <button key="day-submit" type="button" className="btn btn-primary" disabled={saving} onClick={handleSubmit}>
                      {saving ? 'جاري الحفظ...' : '✅ إضافة الحجز'}
                    </button>
                  )}
                  {step > 1 && (
                    <button key="day-prev" type="button" className="btn btn-secondary" onClick={() => setStep((s) => Math.max(1, s - 1))}>→ السابق</button>
                  )}
                </div>
                <button type="button" className="btn btn-ghost" onClick={handleClose}>إغلاق</button>
              </div>
            </form>
          )}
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
