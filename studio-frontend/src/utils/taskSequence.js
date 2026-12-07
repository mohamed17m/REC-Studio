export const STAGE_ORDER = {
  shooting: 1,
  editing: 2,
  uploading: 3,
};

export const STAGE_LABELS = {
  shooting: '📸 تصوير',
  editing: '🎬 مونتاج',
  uploading: '☁️ رفع',
  all: '⭐ متكاملة',
};

export const STAGE_PLAIN_LABELS = {
  shooting: 'التصوير',
  editing: 'المونتاج',
  uploading: 'الرفع',
};

export function getTaskAssigneesList(task) {
  if (!task) return [];
  if (Array.isArray(task.assignees) && task.assignees.length > 0) {
    return task.assignees;
  }
  return task.assigned_to && typeof task.assigned_to === 'object' ? [task.assigned_to] : [];
}

/**
 * Return sibling tasks for the same session/taskable ordered sequentially
 * (shooting -> editing -> uploading).
 */
export function getOrderedSiblingStages(task) {
  const siblings = task?.taskable?.tasks;
  if (!Array.isArray(siblings) || siblings.length === 0) return [];

  return [...siblings].sort((a, b) => {
    const rankA = STAGE_ORDER[a.task_role] ?? 99;
    const rankB = STAGE_ORDER[b.task_role] ?? 99;
    if (rankA !== rankB) return rankA - rankB;
    return (a.id || 0) - (b.id || 0);
  });
}

/**
 * If the given task is a later stage (editing/uploading) and a preceding stage
 * on the same session has not been completed (or cancelled) yet, return details
 * about the first blocking stage; otherwise return null.
 */
export function getBlockingPrecedingStage(task) {
  const currentRank = STAGE_ORDER[task?.task_role];
  if (!currentRank || currentRank <= 1) return null;

  const ordered = getOrderedSiblingStages(task);
  const blockingTask = ordered.find((st) => {
    if (Number(st.id) === Number(task.id)) return false;
    const rank = STAGE_ORDER[st.task_role];
    if (!rank || rank >= currentRank) return false;
    return st.status !== 'completed' && st.status !== 'cancelled';
  });

  if (!blockingTask) return null;

  const people = getTaskAssigneesList(blockingTask);
  const assigneeNames = people.map((p) => p.name).filter(Boolean).join('، ');

  return {
    blockingTask,
    roleLabel: STAGE_PLAIN_LABELS[blockingTask.task_role] || blockingTask.task_role,
    assigneeNames,
  };
}
