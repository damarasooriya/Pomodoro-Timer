/* ============================================================
   TASKS.JS — Task management with drag-and-drop sorting
   ============================================================ */

const Tasks = (() => {

  let tasks = [];          // Array of task objects
  let activeTaskId = null; // Currently focused task

  // Drag state
  let dragSrcId   = null;
  let dragOverId  = null;

  // Callbacks
  let onChangeCallback = null;

  // ── Task structure ────────────────────────────────────────
  // { id, name, completed, pomodorosTotal, pomodorosDone, createdAt }

  // ── Init ─────────────────────────────────────────────────
  function init() {
    tasks = Storage.getTasks();
    // Set active task to first incomplete
    const first = tasks.find(t => !t.completed);
    activeTaskId = first ? first.id : null;
  }

  // ── Create task ───────────────────────────────────────────
  function addTask(name, pomodorosTotal = 1) {
    if (!name || !name.trim()) return null;

    const task = {
      id:             Date.now().toString(36) + Math.random().toString(36).slice(2),
      name:           name.trim(),
      completed:      false,
      pomodorosTotal: Math.max(1, parseInt(pomodorosTotal) || 1),
      pomodorosDone:  0,
      createdAt:      Date.now(),
    };

    tasks.push(task);

    // Auto-select if no active task
    if (!activeTaskId) activeTaskId = task.id;

    _save();
    return task;
  }

  // ── Complete / uncomplete task ────────────────────────────
  function toggleComplete(id) {
    const t = _find(id);
    if (!t) return;

    t.completed = !t.completed;

    // If completing the active task, advance to next
    if (t.completed && activeTaskId === id) {
      const next = tasks.find(tt => !tt.completed && tt.id !== id);
      activeTaskId = next ? next.id : null;
    }

    _save();
    return t;
  }

  // ── Delete task ───────────────────────────────────────────
  function deleteTask(id) {
    const idx = tasks.findIndex(t => t.id === id);
    if (idx === -1) return;

    tasks.splice(idx, 1);

    if (activeTaskId === id) {
      const next = tasks.find(t => !t.completed);
      activeTaskId = next ? next.id : null;
    }

    _save();
  }

  // ── Set active task ───────────────────────────────────────
  function setActiveTask(id) {
    const t = _find(id);
    if (!t || t.completed) return;
    activeTaskId = id;
    _save();
  }

  // ── Increment pomodoro count ──────────────────────────────
  function incrementPomodoro(id) {
    const t = _find(id || activeTaskId);
    if (!t) return;
    t.pomodorosDone++;
    _save();
    return t;
  }

  // ── Drag-and-drop reorder ─────────────────────────────────
  function dragStart(id) { dragSrcId = id; }
  function dragOver(id)  { dragOverId = id; }

  function dragEnd() {
    if (!dragSrcId || !dragOverId || dragSrcId === dragOverId) {
      dragSrcId = dragOverId = null;
      return;
    }

    const srcIdx  = tasks.findIndex(t => t.id === dragSrcId);
    const destIdx = tasks.findIndex(t => t.id === dragOverId);

    if (srcIdx === -1 || destIdx === -1) {
      dragSrcId = dragOverId = null;
      return;
    }

    // Reorder
    const [moved] = tasks.splice(srcIdx, 1);
    tasks.splice(destIdx, 0, moved);

    dragSrcId = dragOverId = null;
    _save();
    return true; // signal rerender
  }

  // ── Getters ──────────────────────────────────────────────
  function getAll()         { return [...tasks]; }
  function getActive()      { return tasks.find(t => t.id === activeTaskId) || null; }
  function getActiveId()    { return activeTaskId; }
  function getIncomplete()  { return tasks.filter(t => !t.completed); }
  function getCompleted()   { return tasks.filter(t => t.completed); }

  // ── Internal helpers ─────────────────────────────────────
  function _find(id)  { return tasks.find(t => t.id === id); }
  function _save()    {
    Storage.saveTasks(tasks);
    if (onChangeCallback) onChangeCallback(tasks, activeTaskId);
  }

  function onChange(fn) { onChangeCallback = fn; }

  return {
    init,
    addTask,
    toggleComplete,
    deleteTask,
    setActiveTask,
    incrementPomodoro,
    dragStart,
    dragOver,
    dragEnd,
    getAll,
    getActive,
    getActiveId,
    getIncomplete,
    getCompleted,
    onChange,
  };

})();
