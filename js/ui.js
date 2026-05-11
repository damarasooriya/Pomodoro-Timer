/* ============================================================
   UI.JS — UI rendering layer
   Manages timer ring, panel open/close, toasts, settings form
   ============================================================ */

const UI = (() => {

  // ── DOM cache ─────────────────────────────────────────────
  const $ = id => document.getElementById(id);
  const el = (tag, cls) => { const e = document.createElement(tag); if(cls) e.className = cls; return e; };

  // Timer SVG constants
  const RADIUS = 120;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS; // ≈ 753.98

  // Timer ring element references (set on init)
  let progressRing = null;
  let glowRing     = null;
  let timerDisplay = null;
  let sessionLabel = null;
  let playBtn      = null;
  let sessionDots  = null;

  // Panel state
  let openPanel = null; // 'tasks' | 'analytics' | 'settings' | null

  // ── Init ──────────────────────────────────────────────────
  function init() {
    progressRing  = document.querySelector('.timer-progress');
    glowRing      = document.querySelector('.timer-glow');
    timerDisplay  = $('timer-display');
    sessionLabel  = $('timer-session-label');
    playBtn       = $('play-btn');
    sessionDots   = $('session-dots');

    _initModeButtons();
    _initPanelButtons();
    _initBackdrop();
  }

  // ── Timer ring update ─────────────────────────────────────
  function updateTimer(remaining, total, mode) {
    // Time display
    const m = Math.floor(remaining / 60);
    const s = remaining % 60;
    const display = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    if (timerDisplay) timerDisplay.textContent = display;

    // Page title
    document.title = `${display} · ${modeLabel(mode)} — Pomo`;

    // Progress arc
    const progress  = total > 0 ? remaining / total : 1;
    const dashOffset = CIRCUMFERENCE * (1 - progress);
    if (progressRing) progressRing.style.strokeDashoffset = dashOffset;

    // Session label
    if (sessionLabel) sessionLabel.textContent = modeLabel(mode).toUpperCase();
  }

  // ── Tick animation (small scale nudge on the display) ─────
  function animateTick() {
    if (!timerDisplay) return;
    timerDisplay.classList.remove('timer-tick-anim');
    void timerDisplay.offsetWidth; // reflow to restart
    timerDisplay.classList.add('timer-tick-anim');
    timerDisplay.addEventListener('animationend', () => {
      timerDisplay.classList.remove('timer-tick-anim');
    }, { once: true });
  }

  // ── Session complete flash ────────────────────────────────
  function flashSessionComplete() {
    const wrapper = document.querySelector('.timer-ring-wrapper');
    if (!wrapper) return;
    wrapper.classList.add('session-flash');
    wrapper.addEventListener('animationend', () => {
      wrapper.classList.remove('session-flash');
    }, { once: true });
  }

  // ── Play button icon ──────────────────────────────────────
  function setPlayState(status) {
    if (!playBtn) return;
    playBtn.textContent = status === 'running' ? '⏸' : '▶';
    playBtn.setAttribute('aria-label', status === 'running' ? 'Pause' : 'Start');
    document.body.classList.toggle('timer-running', status === 'running');
  }

  // ── Mode buttons ─────────────────────────────────────────
  function _initModeButtons() {
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode;
        Timer.switchMode(mode);
      });
    });
  }

  function setActiveMode(mode) {
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    // Body class for CSS mode-specific styling
    document.body.className = document.body.className
      .replace(/mode-\S+/g, '')
      .trim();
    document.body.classList.add(`mode-${mode}`);
  }

  // ── Session dots ──────────────────────────────────────────
  function updateSessionDots(sessionCount, total) {
    if (!sessionDots) return;
    sessionDots.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const dot = el('div', 'session-dot');
      if (i < sessionCount) dot.classList.add('completed');
      else if (i === sessionCount) dot.classList.add('current');
      sessionDots.appendChild(dot);
    }
  }

  // ── Current task strip ────────────────────────────────────
  function updateCurrentTask(task) {
    const strip = document.querySelector('.current-task-strip');
    if (!strip) return;
    if (!task) {
      strip.querySelector('.current-task-text').textContent = 'No task selected — click to add';
      return;
    }
    strip.querySelector('.current-task-text').textContent =
      `${task.name} · ${task.pomodorosDone}/${task.pomodorosTotal} 🍅`;
  }

  // ── Panel open/close ──────────────────────────────────────
  function _initPanelButtons() {
    $('btn-tasks')?.addEventListener('click', () => togglePanel('tasks'));
    $('btn-analytics')?.addEventListener('click', () => togglePanel('analytics'));
    $('btn-settings')?.addEventListener('click', () => togglePanel('settings'));

    // Close buttons inside panels
    document.querySelectorAll('.panel-close').forEach(btn => {
      btn.addEventListener('click', closePanel);
    });
  }

  function _initBackdrop() {
    $('panel-backdrop')?.addEventListener('click', closePanel);
  }

  function togglePanel(name) {
    if (openPanel === name) closePanel();
    else openPanel_(name);
  }

  function openPanel_(name) {
    // Close any open panel first
    if (openPanel) {
      $(`panel-${openPanel}`)?.classList.remove('open');
    }

    openPanel = name;
    const panel = $(`panel-${name}`);
    if (!panel) return;

    panel.classList.add('open');
    $('panel-backdrop').classList.add('visible');

    // Mark toolbar button active
    document.querySelectorAll('.icon-btn[data-panel]').forEach(b => {
      b.classList.toggle('active', b.dataset.panel === name);
    });

    // Populate analytics on open
    if (name === 'analytics') {
      Analytics.render($('analytics-content'));
    }

    // Populate settings on open
    if (name === 'settings') {
      Settings.populate();
    }
  }

  function closePanel() {
    if (!openPanel) return;
    $(`panel-${openPanel}`)?.classList.remove('open');
    $('panel-backdrop').classList.remove('visible');
    document.querySelectorAll('.icon-btn[data-panel]').forEach(b => b.classList.remove('active'));
    openPanel = null;
  }

  function getOpenPanel() { return openPanel; }

  // ── Toast ─────────────────────────────────────────────────
  function toast(message, duration = 2500) {
    const container = $('toast-container');
    if (!container) return;

    const t = el('div', 'toast');
    t.textContent = message;
    container.appendChild(t);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => t.classList.add('show'));
    });

    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 400);
    }, duration);
  }

  // ── Notification (browser) ────────────────────────────────
  function requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }

  function showNotification(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body, icon: '' });
      } catch(e) { /* ignore */ }
    }
  }

  // ── Timer SVG init (called from index.html after render) ──
  function initTimerSVG() {
    if (!progressRing) return;
    progressRing.style.strokeDasharray  = CIRCUMFERENCE;
    progressRing.style.strokeDashoffset = 0;
    if (glowRing) {
      glowRing.style.strokeDasharray  = CIRCUMFERENCE;
      glowRing.style.strokeDashoffset = 0;
    }
  }

  // ── Helpers ──────────────────────────────────────────────
  function modeLabel(mode) {
    if (mode === 'focus')       return 'Focus';
    if (mode === 'short-break') return 'Short Break';
    if (mode === 'long-break')  return 'Long Break';
    return mode;
  }

  return {
    init,
    initTimerSVG,
    updateTimer,
    animateTick,
    flashSessionComplete,
    setPlayState,
    setActiveMode,
    updateSessionDots,
    updateCurrentTask,
    togglePanel,
    closePanel,
    getOpenPanel,
    toast,
    requestNotificationPermission,
    showNotification,
    modeLabel,
  };

})();
