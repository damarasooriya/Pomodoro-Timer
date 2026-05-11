/* ============================================================
   TASKS-UI.JS — Tasks panel rendering and interaction
   ============================================================ */

const TasksUI = (() => {

  let listEl     = null;
  let inputEl    = null;
  let pomoInput  = null;

  // ── Init ─────────────────────────────────────────────────
  function init() {
    listEl    = document.getElementById('task-list');
    inputEl   = document.getElementById('task-input');
    pomoInput = document.getElementById('task-pomodoros');

    if (!listEl) return;

    // Add task on Enter key
    inputEl?.addEventListener('keydown', e => {
      if (e.key === 'Enter') _addTaskFromInput();
    });

    document.getElementById('add-task-btn')
      ?.addEventListener('click', _addTaskFromInput);

    // Delegate list interactions
    listEl.addEventListener('click', _onListClick);

    // Attach drag/drop
    DragDrop.attach(listEl);

    // Listen for external task changes
    Tasks.onChange(() => render());

    render();
  }

  // ── Render task list ──────────────────────────────────────
  function render() {
    if (!listEl) return;

    const all         = Tasks.getAll();
    const activeId    = Tasks.getActiveId();
    const incomplete  = all.filter(t => !t.completed);
    const completed   = all.filter(t => t.completed);

    listEl.innerHTML = '';

    if (incomplete.length === 0 && completed.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'text-align:center; padding:32px 0; color:var(--color-text-tertiary); font-size:12px;';
      empty.textContent = 'No tasks yet. Add one above.';
      listEl.appendChild(empty);
      return;
    }

    // Incomplete tasks
    if (incomplete.length > 0) {
      const label = document.createElement('div');
      label.className = 'task-section-label';
      label.textContent = `Tasks · ${incomplete.length}`;
      listEl.appendChild(label);

      incomplete.forEach(task => {
        listEl.appendChild(_buildTaskItem(task, activeId));
      });
    }

    // Completed tasks
    if (completed.length > 0) {
      const label = document.createElement('div');
      label.className = 'task-section-label';
      label.style.marginTop = '20px';
      label.textContent = `Completed · ${completed.length}`;
      listEl.appendChild(label);

      completed.forEach(task => {
        listEl.appendChild(_buildTaskItem(task, activeId));
      });
    }

    // Update current task strip in timer view
    UI.updateCurrentTask(Tasks.getActive());
  }

  // ── Build a single task item element ─────────────────────
  function _buildTaskItem(task, activeId) {
    const item = document.createElement('div');
    item.className = 'task-item task-enter';
    item.dataset.id = task.id;
    item.draggable  = !task.completed;

    if (task.id === activeId && !task.completed) {
      item.classList.add('active-task');
    }
    if (task.completed) {
      item.classList.add('completed-task');
    }

    // Check circle
    const check = document.createElement('div');
    check.className = 'task-check' + (task.completed ? ' checked' : '');
    check.dataset.action = 'complete';

    // Task name
    const name = document.createElement('div');
    name.className = 'task-name';
    name.textContent = task.name;

    // Pomodoro counter badge
    const pomo = document.createElement('div');
    pomo.className = 'task-pomodoros';
    pomo.textContent = `🍅 ${task.pomodorosDone}/${task.pomodorosTotal}`;

    // Delete button
    const del = document.createElement('button');
    del.className = 'task-del-btn';
    del.dataset.action = 'delete';
    del.setAttribute('aria-label', 'Delete task');
    del.textContent = '×';

    item.appendChild(check);
    item.appendChild(name);
    item.appendChild(pomo);
    item.appendChild(del);

    return item;
  }

  // ── Delegate list click handler ───────────────────────────
  function _onListClick(e) {
    const item   = e.target.closest('.task-item');
    if (!item) return;

    const id     = item.dataset.id;
    const action = e.target.dataset.action;

    if (action === 'complete') {
      Tasks.toggleComplete(id);
      // Analytics: count task completions
      const analytics = Storage.getAnalytics();
      analytics.totalTasks = Tasks.getCompleted().length;
      Storage.saveAnalytics(analytics);
      render();
      return;
    }

    if (action === 'delete') {
      // Animate out
      item.classList.add('task-exit');
      item.addEventListener('animationend', () => {
        Tasks.deleteTask(id);
        render();
      }, { once: true });
      return;
    }

    // Click anywhere else → set as active task
    if (!item.classList.contains('completed-task')) {
      Tasks.setActiveTask(id);
      render();
    }
  }

  // ── Add task from input ───────────────────────────────────
  function _addTaskFromInput() {
    const name  = (inputEl?.value || '').trim();
    const pomos = parseInt(pomoInput?.value) || 1;

    if (!name) {
      inputEl?.focus();
      return;
    }

    Tasks.addTask(name, pomos);
    if (inputEl)    inputEl.value = '';
    if (pomoInput)  pomoInput.value = '1';
    inputEl?.focus();
    render();
    UI.toast(`Task added: ${name}`);
  }

  return { init, render };

})();
