import { useState, useEffect } from 'react';
import api from '../../services/api';
import { fmt, isCountBasedCategory, countUnitLabel } from './bookingUtils';

export default function ConfirmBookingModal({
  open, booking, categories, clientPackages, onClose, onSuccess, toast,
}) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    category_id: '',
    packageMode: 'normal',
    client_package_id: '',
    package_deducted_hours: '',
    reels_count: 1,
  });

  useEffect(() => {
    if (!open || !booking) return;
    const active = clientPackages.filter(
      (p) => p.client_id == booking.client_id && !p.is_completed,
    );
    const useExisting = !!booking.client_package_id;
    setForm({
      category_id: useExisting ? '' : (booking.category_id || ''),
      packageMode: useExisting ? 'existing' : 'normal',
      client_package_id: booking.client_package_id || active[0]?.id || '',
      package_deducted_hours: booking.package_deducted_hours || booking.duration_hours || '',
      reels_count: booking.reels_count || 1,
    });
  }, [open, booking, clientPackages]);

  if (!open || !booking) return null;

  const usePackage = form.packageMode === 'existing';
  const selectedCategory = categories.find((c) => c.id == form.category_id);
  const isCountBased = !usePackage && selectedCategory && isCountBasedCategory(selectedCategory);
  const clientPkgs = clientPackages.filter(
    (p) => p.client_id == booking.client_id && !p.is_completed,
  );
  const selectedPkg = clientPkgs.find((p) => p.id == form.client_package_id);
  const pkgRemaining = selectedPkg
    ? Number(selectedPkg.total_hours) - Number(selectedPkg.used_hours)
    : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!usePackage && !form.category_id) {
      toast.error('اختر هيصور إيه');
      return;
    }
    if (usePackage && !form.client_package_id) {
      toast.error('اختر الباقة');
      return;
    }
    if (!usePackage && isCountBased && form.reels_count < 1) {
      toast.error(`${countUnitLabel(selectedCategory)} مطلوب`);
      return;
    }

    setSaving(true);
    try {
      const payload = {};
      if (usePackage) {
        payload.client_package_id = form.client_package_id;
        payload.package_deducted_hours = Number(form.package_deducted_hours || booking.duration_hours);
      } else {
        payload.category_id = form.category_id;
        if (isCountBased) payload.reels_count = form.reels_count;
      }
      await api.post(`/bookings/${booking.id}/confirm`, payload);
      toast.success('تم تأكيد الحجز');
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'حدث خطأ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>

      <div className="modal" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">تأكيد الحجز</h3>
          <button type="button" className="modal-close" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <p style={{ fontSize: '13px', color: 'var(--color-text-muted)', marginBottom: 'var(--space-md)' }}>
              العميل: <strong>{booking.client?.name}</strong>
            </p>

            {clientPkgs.length > 0 && (
              <div className="form-group" style={{ background: 'var(--color-primary-soft)', padding: 'var(--space-md)', borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-md)' }}>
                <label className="form-label">طريقة الدفع</label>
                <label style={{ display: 'flex', gap: '8px', marginBottom: '8px', cursor: 'pointer' }}>
                  <input type="radio" checked={form.packageMode === 'normal'} onChange={() => setForm({ ...form, packageMode: 'normal', client_package_id: '' })} />
                  حجز عادي (دفع عند الإكمال)
                </label>
                <label style={{ display: 'flex', gap: '8px', cursor: 'pointer' }}>
                  <input type="radio" checked={form.packageMode === 'existing'} onChange={() => setForm({ ...form, packageMode: 'existing', client_package_id: clientPkgs[0]?.id || '', category_id: '' })} />
                  خصم من باقة موجودة
                </label>
                {usePackage && (
                  <div style={{ marginTop: 'var(--space-sm)' }}>
                    <select className="form-select" value={form.client_package_id} onChange={(e) => setForm({ ...form, client_package_id: e.target.value })}>
                      {clientPkgs.map((cp) => (
                        <option key={cp.id} value={cp.id}>
                          {cp.package?.name} (متبقي: {Number(cp.total_hours) - Number(cp.used_hours)} ساعة)
                        </option>
                      ))}
                    </select>
                    <div style={{ marginTop: '8px' }}>
                      <label className="form-label">ساعات الخصم من الباقة</label>
                      <input type="number" step="0.01" className="form-input" value={form.package_deducted_hours} onChange={(e) => setForm({ ...form, package_deducted_hours: e.target.value })} dir="ltr" />
                    </div>
                    <p style={{ marginTop: '8px', fontSize: '13px', color: 'var(--color-primary)' }}>
                      المتبقي بعد الخصم: <strong>{fmt(Math.max(0, pkgRemaining - Number(form.package_deducted_hours || 0)))} ساعة</strong>
                    </p>
                    <p style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                      هيصور من الباقة: <strong>{selectedPkg?.package?.name || '—'}</strong>
                    </p>
                  </div>
                )}
              </div>
            )}

            {!usePackage && (
              <>
                <div className="form-group">
                  <label className="form-label">هيصور إيه؟</label>
                  <select className="form-select" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} required>
                    <option value="">اختر نوع التصوير</option>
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
              </>
            )}

            {booking.client?.balance > 0 && (
              <p style={{ fontSize: '13px', color: 'var(--color-danger)' }}>
                مديونية العميل الحالية: {fmt(booking.client.balance)} ج.م
              </p>
            )}
          </div>
          <div className="modal-footer">
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'جاري...' : 'تأكيد الحجز'}</button>
            <button type="button" className="btn btn-secondary" onClick={onClose}>إلغاء</button>
          </div>
        </form>
      </div>
    </div>
  );
}
