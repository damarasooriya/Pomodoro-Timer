/* ============================================================
   DRAGDROP.JS — Drag-and-drop task reordering
   Supports both mouse and touch events for mobile.
   ============================================================ */

const DragDrop = (() => {

  let dragEl     = null;   // The element being dragged
  let placeholder = null;  // Visual placeholder
  let listEl     = null;   // Container ul

  // Touch drag state
  let touchStartY  = 0;
  let touchOffsetY = 0;
  let touchClone   = null;

  // ── Attach listeners to a task list container ─────────────
  function attach(containerEl) {
    listEl = containerEl;

    // Mouse events (delegated)
    containerEl.addEventListener('dragstart', _onDragStart);
    containerEl.addEventListener('dragover',  _onDragOver);
    containerEl.addEventListener('dragleave', _onDragLeave);
    containerEl.addEventListener('drop',      _onDrop);
    containerEl.addEventListener('dragend',   _onDragEnd);

    // Touch events (delegated)
    containerEl.addEventListener('touchstart', _onTouchStart, { passive: true });
    containerEl.addEventListener('touchmove',  _onTouchMove,  { passive: false });
    containerEl.addEventListener('touchend',   _onTouchEnd);
  }

  // ── Mouse drag ────────────────────────────────────────────

  function _onDragStart(e) {
    const item = e.target.closest('.task-item[draggable]');
    if (!item) return;

    dragEl = item;
    const id = item.dataset.id;

    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);

    Tasks.dragStart(id);

    // Slight delay so browser renders ghost before we style
    requestAnimationFrame(() => {
      item.classList.add('dragging');
    });
  }

  function _onDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    const item = e.target.closest('.task-item[draggable]');
    if (!item || item === dragEl) return;

    // Remove drag-over from all others
    listEl.querySelectorAll('.drag-over').forEach(el => {
      if (el !== item) el.classList.remove('drag-over');
    });
    item.classList.add('drag-over');
    Tasks.dragOver(item.dataset.id);
  }

  function _onDragLeave(e) {
    const item = e.target.closest('.task-item');
    if (item) item.classList.remove('drag-over');
  }

  function _onDrop(e) {
    e.preventDefault();
    listEl.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    const reordered = Tasks.dragEnd();
    if (reordered) {
      // TasksUI re-renders the list
      TasksUI.render();
    }
  }

  function _onDragEnd() {
    listEl.querySelectorAll('.dragging, .drag-over').forEach(el => {
      el.classList.remove('dragging', 'drag-over');
    });
    dragEl = null;
    Tasks.dragEnd();
  }

  // ── Touch drag ────────────────────────────────────────────

  function _onTouchStart(e) {
    const item = e.target.closest('.task-item[draggable]');
    if (!item) return;

    dragEl = item;
    const touch = e.touches[0];
    touchStartY  = touch.clientY;
    touchOffsetY = touch.clientY - item.getBoundingClientRect().top;

    Tasks.dragStart(item.dataset.id);

    // Clone for visual ghost
    touchClone = item.cloneNode(true);
    touchClone.style.cssText = `
      position: fixed;
      pointer-events: none;
      z-index: 9999;
      opacity: 0.85;
      width: ${item.offsetWidth}px;
      left: ${item.getBoundingClientRect().left}px;
      top: ${touch.clientY - touchOffsetY}px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.4);
      border-radius: 8px;
      transform: scale(1.02);
    `;
    document.body.appendChild(touchClone);
    item.classList.add('dragging');
  }

  function _onTouchMove(e) {
    if (!dragEl || !touchClone) return;
    e.preventDefault();

    const touch = e.touches[0];
    touchClone.style.top = `${touch.clientY - touchOffsetY}px`;

    // Find item under touch point
    touchClone.style.display = 'none';
    const elUnder = document.elementFromPoint(touch.clientX, touch.clientY);
    touchClone.style.display = '';

    const overItem = elUnder?.closest('.task-item[draggable]');
    if (overItem && overItem !== dragEl) {
      listEl.querySelectorAll('.drag-over').forEach(e => e.classList.remove('drag-over'));
      overItem.classList.add('drag-over');
      Tasks.dragOver(overItem.dataset.id);
    }
  }

  function _onTouchEnd() {
    if (!dragEl) return;

    // Clean up ghost
    if (touchClone) {
      touchClone.remove();
      touchClone = null;
    }

    dragEl.classList.remove('dragging');
    listEl.querySelectorAll('.drag-over').forEach(e => e.classList.remove('drag-over'));

    const reordered = Tasks.dragEnd();
    if (reordered) {
      TasksUI.render();
    }

    dragEl = null;
  }

  return { attach };

})();
