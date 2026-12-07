import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getBlockingPrecedingStage, getOrderedSiblingStages, STAGE_LABELS } from '../utils/taskSequence';

const PRIORITY_META = {
  very_urgent: { label: 'عاجل جداً', bg: 'rgba(220, 38, 38, 0.14)', color: '#DC2626', border: 'rgba(220, 38, 38, 0.3)' },
  urgent: { label: 'عاجل', bg: 'rgba(239, 68, 68, 0.12)', color: '#EF4444', border: 'rgba(239, 68, 68, 0.25)' },
  high: { label: 'عالي', bg: 'rgba(245, 158, 11, 0.12)', color: '#D97706', border: 'rgba(245, 158, 11, 0.25)' },
  medium: { label: 'متوسط', bg: 'rgba(59, 130, 246, 0.12)', color: '#3B82F6', border: 'rgba(59, 130, 246, 0.25)' },
  low: { label: 'منخفض', bg: 'rgba(107, 114, 128, 0.12)', color: '#6B7280', border: 'rgba(107, 114, 128, 0.25)' },
};

const ROLE_LABELS = {
  shooting: 'تصوير',
  editing: 'مونتاج',
  uploading: 'رفع',
  all: 'متكاملة',
};

function getTaskForUser(task, userId) {
  const myAssignee = task.assignees?.find((u) => Number(u.id) === Number(userId));
  return {
    myStatus: myAssignee?.pivot?.status || task.status || 'pending',
    myDueDate: myAssignee?.pivot?.due_date || task.due_date || null,
  };
}

function getDeadlineMeta(dueDateStr, nowMs) {
  if (!dueDateStr) {
    return {
      countdown: 'بدون موعد محدد',
      formatted: 'لم يتم تحديد ديدلاين',
      tone: 'neutral',
      isOverdue: false,
      barColor: 'rgba(148, 163, 184, 0.45)',
      barPct: 20,
      sortKey: Number.MAX_SAFE_INTEGER,
    };
  }

  const due = new Date(dueDateStr);
  if (Number.isNaN(due.getTime())) {
    return {
      countdown: 'بدون موعد محدد',
      formatted: 'لم يتم تحديد ديدلاين',
      tone: 'neutral',
      isOverdue: false,
      barColor: 'rgba(148, 163, 184, 0.45)',
      barPct: 20,
      sortKey: Number.MAX_SAFE_INTEGER,
    };
  }

  const formatted = due.toLocaleString('ar-EG', {
    timeZone: 'Africa/Cairo',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const diffMs = due.getTime() - nowMs;
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffMs < 0) {
    const absHours = Math.abs(diffHours);
    const absDays = Math.floor(absHours / 24);
    const countdown = absDays >= 1
      ? `متأخر بـ ${absDays.toLocaleString('ar-EG')} يوم`
      : absHours >= 1
        ? `متأخر بـ ${Math.floor(absHours).toLocaleString('ar-EG')} ساعة`
        : 'انتهى الموعد الآن';

    return {
      countdown,
      formatted,
      tone: 'danger',
      isOverdue: true,
      barColor: 'linear-gradient(90deg, #EF4444, #DC2626)',
      barPct: 100,
      sortKey: due.getTime(),
    };
  }

  if (diffHours <= 24) {
    const hrs = Math.max(1, Math.ceil(diffHours));
    return {
      countdown: `باقي ${hrs.toLocaleString('ar-EG')} ساعة`,
      formatted,
      tone: 'warning',
      isOverdue: false,
      barColor: 'linear-gradient(90deg, #F59E0B, #EA580C)',
      barPct: 80,
      sortKey: due.getTime(),
    };
  }

  const days = Math.ceil(diffHours / 24);
  return {
    countdown: `باقي ${days.toLocaleString('ar-EG')} يوم`,
    formatted,
    tone: 'calm',
    isOverdue: false,
    barColor: 'linear-gradient(90deg, #10B981, #3B82F6)',
    barPct: Math.max(25, Math.min(65, 75 - days * 5)),
    sortKey: due.getTime(),
  };
}

const TONE_STYLES = {
  danger: { bg: 'rgba(239, 68, 68, 0.12)', color: '#EF4444', border: 'rgba(239, 68, 68, 0.3)' },
  warning: { bg: 'rgba(245, 158, 11, 0.12)', color: '#D97706', border: 'rgba(245, 158, 11, 0.3)' },
  calm: { bg: 'rgba(16, 185, 129, 0.12)', color: '#10B981', border: 'rgba(16, 185, 129, 0.25)' },
  neutral: { bg: 'rgba(107, 114, 128, 0.1)', color: 'var(--color-text-muted)', border: 'var(--color-border)' },
};

export default function MontirTasksDeadlineCard({ tasks = [], totalCount = 0, loading = false, userId }) {
  const navigate = useNavigate();
  const [displayCount, setDisplayCount] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Refresh countdowns every minute
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Smooth count-up animation for total tasks
  useEffect(() => {
    const target = Number(totalCount) || 0;
    let frameId;
    const duration = 550;
    const startTime = performance.now();

    const tick = (now) => {
      if (target === 0) {
        setDisplayCount(0);
        return;
      }
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayCount(Math.round(eased * target));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [totalCount]);

  const enrichedTasks = useMemo(() => {
    return tasks
      .map((task) => {
        const { myStatus, myDueDate } = getTaskForUser(task, userId);
        const deadline = getDeadlineMeta(myDueDate, nowMs);
        return { task, myStatus, myDueDate, deadline };
      })
      .sort((a, b) => {
        if (a.deadline.sortKey !== b.deadline.sortKey) {
          return a.deadline.sortKey - b.deadline.sortKey;
        }
        if (a.myStatus === 'in_progress' && b.myStatus !== 'in_progress') return -1;
        if (b.myStatus === 'in_progress' && a.myStatus !== 'in_progress') return 1;
        return 0;
      });
  }, [tasks, userId, nowMs]);

  const inProgressCount = enrichedTasks.filter((t) => t.myStatus === 'in_progress').length;
  const pendingCount = enrichedTasks.filter((t) => t.myStatus !== 'in_progress').length;

  return (
    <div className="montir-tasks-hero">
      <div className="montir-tasks-hero-glow" />
      <div className="montir-tasks-hero-glow-2" />

      {/* Header */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 'var(--space-md)',
          marginBottom: 'var(--space-lg)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
          <div
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '16px',
              background: 'linear-gradient(135deg, #6366F1, #8B5CF6)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '24px',
              boxShadow: '0 8px 20px rgba(99, 102, 241, 0.3)',
              flexShrink: 0,
            }}
          >
            ⏰
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-text)' }}>
              مهامي الحالية ومواعيد التسليم
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
              ملخص سريع لعدد مهامك النشطة والديدلاين الخاص بكل مهمة
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)', flexWrap: 'wrap' }}>
          {/* Big Animated Counter Badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              background: 'var(--color-bg-card)',
              border: '1px solid rgba(99, 102, 241, 0.25)',
              borderRadius: 'var(--radius-lg)',
              padding: '8px 16px',
              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.04)',
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.75rem', fontWeight: 900, lineHeight: 1, color: '#6366F1' }}>
                {displayCount.toLocaleString('ar-EG')}
              </div>
              <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-muted)', marginTop: '2px' }}>
                مهام معي
              </div>
            </div>
            <div style={{ width: '1px', height: '30px', background: 'var(--color-border)' }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '11px', fontWeight: 700 }}>
              <span style={{ color: '#8B5CF6' }}>🔄 قيد التنفيذ: {inProgressCount.toLocaleString('ar-EG')}</span>
              <span style={{ color: '#F59E0B' }}>🆕 جديدة: {pendingCount.toLocaleString('ar-EG')}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => navigate('/montir/tasks')}
            style={{ borderRadius: 'var(--radius-md)', fontWeight: 700 }}
          >
            عرض كل المهام ←
          </button>
        </div>
      </div>

      {/* Body */}
      {loading ? (
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            padding: 'var(--space-xl)',
            textAlign: 'center',
            color: 'var(--color-text-muted)',
            fontSize: 'var(--font-size-sm)',
          }}
        >
          جاري تحميل المهام ومواعيد التسليم...
        </div>
      ) : enrichedTasks.length === 0 ? (
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            background: 'var(--color-bg-card)',
            border: '1px dashed rgba(16, 185, 129, 0.35)',
            borderRadius: 'var(--radius-lg)',
            padding: 'var(--space-xl)',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '2.2rem', marginBottom: '8px' }}>🎉</div>
          <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--color-text)' }}>
            لا توجد مهام نشطة حالياً
          </div>
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: '4px' }}>
            أنت متفرغ الآن! ستظهر أي مهام جديدة يتم إسنادها إليك هنا مع الديدلاين الخاص بها.
          </div>
        </div>
      ) : (
        <div className="montir-tasks-grid">
          {enrichedTasks.map(({ task, myStatus, deadline }, idx) => {
            const prio = PRIORITY_META[task.priority] || PRIORITY_META.medium;
            const toneStyle = TONE_STYLES[deadline.tone];
            const isInProgress = myStatus === 'in_progress';
            const categoryName = task.taskable?.category?.name;
            const roleLabel = ROLE_LABELS[task.task_role];
            const orderedStages = getOrderedSiblingStages(task).filter((st) => st.status !== 'cancelled');
            const blockingStage = getBlockingPrecedingStage(task);

            return (
              <div
                key={task.id}
                className={`montir-task-deadline-card ${deadline.isOverdue ? 'is-overdue' : ''}`}
                style={{ animationDelay: `${idx * 70}ms` }}
                onClick={() => navigate(isInProgress ? '/montir/tasks/in-progress' : '/montir/tasks')}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(isInProgress ? '/montir/tasks/in-progress' : '/montir/tasks');
                  }
                }}
              >
                {/* Top Row: Title + Priority */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div style={{ fontWeight: 800, fontSize: '0.98rem', color: 'var(--color-text)', lineHeight: 1.35 }}>
                    {task.title}
                  </div>
                  <span
                    style={{
                      flexShrink: 0,
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '3px 9px',
                      borderRadius: 'var(--radius-full)',
                      background: prio.bg,
                      color: prio.color,
                      border: `1px solid ${prio.border}`,
                    }}
                  >
                    {prio.label}
                  </span>
                </div>

                {/* Status + Category/Role chips */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: 'var(--radius-full)',
                      background: isInProgress ? 'rgba(139, 92, 246, 0.12)' : 'rgba(59, 130, 246, 0.1)',
                      color: isInProgress ? '#8B5CF6' : '#3B82F6',
                    }}
                  >
                    <span
                      className="montir-live-dot"
                      style={{ background: isInProgress ? '#8B5CF6' : '#3B82F6' }}
                    />
                    {isInProgress ? 'قيد التنفيذ' : 'مهمة جديدة'}
                  </span>

                  {roleLabel && (
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 'var(--radius-full)',
                        background: 'var(--color-background-soft)',
                        color: 'var(--color-text-secondary)',
                      }}
                    >
                      🎬 {roleLabel}
                    </span>
                  )}

                  {categoryName && (
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 'var(--radius-full)',
                        background: 'var(--color-background-soft)',
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      {categoryName}
                    </span>
                  )}

                  {blockingStage && (
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '3px 8px',
                        borderRadius: 'var(--radius-full)',
                        background: 'rgba(245, 158, 11, 0.14)',
                        color: '#D97706',
                        border: '1px solid rgba(245, 158, 11, 0.25)',
                      }}
                    >
                      🔒 بانتظار تسليم {blockingStage.roleLabel}{blockingStage.assigneeNames ? ` (${blockingStage.assigneeNames})` : ''}
                    </span>
                  )}
                </div>

                {/* Compact Stage Sequence Tracker */}
                {orderedStages.length > 1 && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '5px',
                      fontSize: '11px',
                      padding: '6px 8px',
                      borderRadius: 'var(--radius-md)',
                      background: 'var(--color-background-soft)',
                      border: '1px solid var(--color-border)',
                    }}
                  >
                    {orderedStages.map((st, sIdx) => {
                      const isDone = st.status === 'completed';
                      const isCurrent = Number(st.id) === Number(task.id);
                      const icon = isDone ? '✅' : st.status === 'in_progress' ? '🔄' : isCurrent && blockingStage ? '🔒' : '⏳';
                      return (
                        <span key={st.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <span
                            style={{
                              fontWeight: isCurrent ? 800 : 600,
                              color: isDone ? '#10B981' : isCurrent ? '#6366F1' : 'var(--color-text-secondary)',
                            }}
                          >
                            {icon} {STAGE_LABELS[st.task_role] || st.task_role}
                          </span>
                          {sIdx < orderedStages.length - 1 && (
                            <span style={{ color: 'var(--color-text-muted)' }}>←</span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Deadline Box */}
                <div
                  style={{
                    marginTop: 'auto',
                    background: toneStyle.bg,
                    border: `1px solid ${toneStyle.border}`,
                    borderRadius: 'var(--radius-md)',
                    padding: '10px 12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
                    <span>📅</span>
                    <span>{deadline.formatted}</span>
                  </div>

                  <span
                    className={deadline.isOverdue ? 'montir-deadline-pulse' : ''}
                    style={{
                      fontSize: '11.5px',
                      fontWeight: 800,
                      color: toneStyle.color,
                      padding: '2px 8px',
                      borderRadius: 'var(--radius-full)',
                      background: 'var(--color-bg-card)',
                    }}
                  >
                    {deadline.isOverdue ? '⚠️ ' : '⏳ '}
                    {deadline.countdown}
                  </span>
                </div>

                {/* Bottom Urgency Progress Bar */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    height: '3px',
                    background: 'var(--color-border)',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${deadline.barPct}%`,
                      background: deadline.barColor,
                      transition: 'width 0.7s ease',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
