export const ROLE_LABELS_AR = {
  super_admin: 'مدير',
  receptionist: 'استقبال',
  montir: 'مونتير',
};

export function createDefaultTaskAssignments(context = 'session') {
  return {
    mode: context === 'booking' ? 'unassigned' : 'single',
    single_user_id: '',
    single_user_ids: [],
    single_deadlines: {},
    shooting_user_id: 'none',
    editing_user_id: 'none',
    uploading_user_id: 'none',
    shooting_user_ids: [],
    editing_user_ids: [],
    uploading_user_ids: [],
    shooting_deadlines: {},
    editing_deadlines: {},
    uploading_deadlines: {},
  };
}

export function validateTaskAssignments(assignments) {
  if (!assignments || assignments.mode === 'unassigned') return null;

  if (assignments.mode === 'single') {
    const ids = assignments.single_user_ids || [];
    if (ids.length === 0 && !assignments.single_user_id) {
      return 'يجب اختيار موظف واحد على الأقل';
    }
  }

  if (assignments.mode === 'split') {
    const hasStage = ['shooting', 'editing', 'uploading'].some((stage) => {
      const multi = assignments[`${stage}_user_ids`] || [];
      const single = assignments[`${stage}_user_id`];
      return multi.length > 0 || (single && single !== 'none' && single !== 'any');
    });

    if (!hasStage) {
      return 'اختر موظفاً واحداً على الأقل في مرحلة (تصوير / مونتاج / رفع)';
    }
  }

  return null;
}

const STAGES = [
  { key: 'shooting', icon: '📸', label: 'التصوير' },
  { key: 'editing', icon: '🎬', label: 'المونتاج' },
  { key: 'uploading', icon: '☁️', label: 'الرفع' },
];

export default function TaskAssignmentsSelector({
  users = [],
  value,
  onChange,
  context = 'session',
}) {
  const current = value || createDefaultTaskAssignments(context);
  const effectiveMode = context === 'session' && current.mode === 'unassigned' ? 'single' : current.mode;
  const setField = (patch) => onChange({ ...current, ...patch });

  const singleIds = current.single_user_ids?.length
    ? current.single_user_ids.map(Number)
    : (current.single_user_id ? [Number(current.single_user_id)] : []);

  const toggleSingleUser = (uid) => {
    const idNum = Number(uid);
    const next = singleIds.includes(idNum)
      ? singleIds.filter((id) => id !== idNum)
      : [...singleIds, idNum];
    const nextDeadlines = { ...(current.single_deadlines || {}) };
    if (!next.includes(idNum)) {
      delete nextDeadlines[String(idNum)];
    }
    setField({
      mode: 'single',
      single_user_ids: next,
      single_user_id: next[0] ? String(next[0]) : '',
      single_deadlines: nextDeadlines,
    });
  };

  const setSingleDeadline = (uid, dt) => {
    setField({
      single_deadlines: {
        ...(current.single_deadlines || {}),
        [String(uid)]: dt,
      },
    });
  };

  const getStageSelectedIds = (stageKey) => {
    const multi = current[`${stageKey}_user_ids`] || [];
    if (multi.length > 0) return multi.map(Number);
    const single = current[`${stageKey}_user_id`];
    return single && single !== 'none' && single !== 'any' ? [Number(single)] : [];
  };

  const clearStage = (stageKey) => {
    setField({
      [`${stageKey}_user_id`]: 'none',
      [`${stageKey}_user_ids`]: [],
      [`${stageKey}_deadlines`]: {},
    });
  };

  const toggleStageUser = (stageKey, uid) => {
    const idNum = Number(uid);
    const prevIds = getStageSelectedIds(stageKey);
    const next = prevIds.includes(idNum)
      ? prevIds.filter((id) => id !== idNum)
      : [...prevIds, idNum];
    const nextDeadlines = { ...(current[`${stageKey}_deadlines`] || {}) };
    if (!next.includes(idNum)) {
      delete nextDeadlines[String(idNum)];
    }
    setField({
      [`${stageKey}_user_ids`]: next,
      [`${stageKey}_user_id`]: next[0] ? String(next[0]) : 'none',
      [`${stageKey}_deadlines`]: nextDeadlines,
    });
  };

  const setStageDeadline = (stageKey, uid, dt) => {
    setField({
      [`${stageKey}_deadlines`]: {
        ...(current[`${stageKey}_deadlines`] || {}),
        [String(uid)]: dt,
      },
    });
  };

  return (
    <div className="task-assign-box">
      <div className="payment-mode-pills">
        {context === 'booking' && (
          <button
            type="button"
            className={`payment-mode-pill ${effectiveMode === 'unassigned' ? 'active' : ''}`}
            onClick={() => setField({ mode: 'unassigned' })}
          >
            ⏳ تحدد عند الإكمال
          </button>
        )}
        <button
          type="button"
          className={`payment-mode-pill ${effectiveMode === 'single' ? 'active' : ''}`}
          onClick={() => setField({ mode: 'single' })}
        >
          👤 تكليف بكل المهام
        </button>
        <button
          type="button"
          className={`payment-mode-pill ${effectiveMode === 'split' ? 'active' : ''}`}
          onClick={() => setField({ mode: 'split' })}
        >
          🔀 توزيع حسب المرحلة
        </button>
      </div>

      {effectiveMode === 'single' && (
        <div className="form-group" style={{ marginTop: 'var(--space-sm)', marginBottom: 0 }}>
          <label className="form-label" style={{ fontSize: '12.5px' }}>
            اختر الموظف أو الموظفين المكلفين (إلزامي)
          </label>
          <div className="employee-chips-grid">
            {users.map((u) => {
              const selected = singleIds.includes(Number(u.id));
              return (
                <button
                  key={u.id}
                  type="button"
                  className={`employee-chip ${selected ? 'selected' : ''}`}
                  onClick={() => toggleSingleUser(u.id)}
                >
                  <span>{selected ? '✓' : '+'}</span>
                  <span>{u.name}</span>
                  <span className="employee-chip-role">{ROLE_LABELS_AR[u.role] || u.role}</span>
                </button>
              );
            })}
          </div>

          {singleIds.length > 0 && (
            <div className="deadline-rows-list">
              <div style={{ fontSize: '11.5px', color: 'var(--color-text-muted)', fontWeight: 600 }}>
                ⏰ الديدلاين لكل موظف (اختياري):
              </div>
              {singleIds.map((uid) => {
                const u = users.find((usr) => Number(usr.id) === uid);
                if (!u) return null;
                return (
                  <div key={uid} className="deadline-row">
                    <span className="deadline-user-name">{u.name}</span>
                    <input
                      type="datetime-local"
                      className="form-input deadline-input"
                      value={(current.single_deadlines || {})[String(uid)] || ''}
                      onChange={(e) => setSingleDeadline(uid, e.target.value)}
                      dir="ltr"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {effectiveMode === 'split' && (
        <div className="split-stages-list">
          {STAGES.map((stage) => {
            const selectedIds = getStageSelectedIds(stage.key);
            const stageDeadlines = current[`${stage.key}_deadlines`] || {};
            return (
              <div key={stage.key} className="split-stage-card">
                <div className="split-stage-head">
                  <span className="split-stage-label">
                    <span>{stage.icon}</span>
                    <span>{stage.label}</span>
                  </span>
                  <button
                    type="button"
                    className={`segmented-toggle-btn ${selectedIds.length === 0 ? 'active' : ''}`}
                    style={{ border: '1px solid var(--color-border)' }}
                    onClick={() => clearStage(stage.key)}
                  >
                    لا يلزم
                  </button>
                </div>
                <div className="employee-chips-grid">
                  {users.map((u) => {
                    const selected = selectedIds.includes(Number(u.id));
                    return (
                      <button
                        key={u.id}
                        type="button"
                        className={`employee-chip ${selected ? 'selected' : ''}`}
                        onClick={() => toggleStageUser(stage.key, u.id)}
                      >
                        <span>{selected ? '✓' : '+'}</span>
                        <span>{u.name}</span>
                        <span className="employee-chip-role">{ROLE_LABELS_AR[u.role] || u.role}</span>
                      </button>
                    );
                  })}
                </div>
                {selectedIds.length > 0 && (
                  <div className="deadline-rows-list">
                    {selectedIds.map((uid) => {
                      const u = users.find((usr) => Number(usr.id) === uid);
                      if (!u) return null;
                      return (
                        <div key={uid} className="deadline-row">
                          <span className="deadline-user-name">⏰ {u.name}</span>
                          <input
                            type="datetime-local"
                            className="form-input deadline-input"
                            value={stageDeadlines[String(uid)] || ''}
                            onChange={(e) => setStageDeadline(stage.key, uid, e.target.value)}
                            dir="ltr"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
