/* ============================================================
   TIMER.JS — Pomodoro timer engine
   Manages state machine: focus → short break → long break
   Fires events consumed by UI and analytics modules.
   ============================================================ */

const Timer = (() => {

  // ── State ─────────────────────────────────────────────────
  const state = {
    mode:          'focus',      // 'focus' | 'short-break' | 'long-break'
    status:        'idle',       // 'idle' | 'running' | 'paused'
    remaining:     0,            // seconds remaining
    total:         0,            // total seconds for current session
    sessionCount:  0,            // completed focus sessions this cycle
    cycleCount:    0,            // total completed focus sessions
  };

  let _interval   = null;
  let _settings   = {};

  // Event callbacks
  const listeners = {
    tick:          [],  // (remaining, total, mode)
    sessionEnd:    [],  // (mode, sessionCount)
    modeChange:    [],  // (newMode)
    statusChange:  [],  // (status)
  };

  // ── Init ──────────────────────────────────────────────────
  function init() {
    _settings = Storage.getSettings();
    _resetForMode('focus');
  }

  // ── Internal: reset timer for a given mode ────────────────
  function _resetForMode(mode) {
    state.mode   = mode;
    state.status = 'idle';
    const mins = _durationFor(mode);
    state.remaining = mins * 60;
    state.total     = mins * 60;
    _emit('modeChange', mode);
    _emit('tick', state.remaining, state.total, mode);
  }

  // ── Get duration in minutes for a mode ───────────────────
  function _durationFor(mode) {
    _settings = Storage.getSettings(); // always fresh
    if (mode === 'focus')       return _settings.focusDuration      || 25;
    if (mode === 'short-break') return _settings.shortBreakDuration ||  5;
    if (mode === 'long-break')  return _settings.longBreakDuration  || 15;
    return 25;
  }

  // ── Tick ─────────────────────────────────────────────────
  function _tick() {
    if (state.status !== 'running') return;

    state.remaining--;
    _emit('tick', state.remaining, state.total, state.mode);

    if (state.remaining <= 0) {
      _onSessionComplete();
    }
  }

  // ── Session complete logic ────────────────────────────────
  function _onSessionComplete() {
    _clearInterval();
    state.status = 'idle';

    const completedMode = state.mode;
    _emit('sessionEnd', completedMode, state.sessionCount);

    // Record analytics for focus sessions
    if (completedMode === 'focus') {
      state.sessionCount++;
      state.cycleCount++;
      Storage.recordFocusSession(_durationFor('focus'));
    }

    // Determine next mode
    let nextMode;
    if (completedMode === 'focus') {
      const sessionsUntilLong = _settings.sessionsUntilLong || 4;
      nextMode = (state.sessionCount % sessionsUntilLong === 0)
        ? 'long-break'
        : 'short-break';
    } else {
      nextMode = 'focus';
    }

    _resetForMode(nextMode);
    _emit('statusChange', 'idle');

    // Auto-advance if enabled
    const s = Storage.getSettings();
    if (completedMode === 'focus' && s.autoStartBreaks) {
      setTimeout(() => start(), 500);
    } else if (completedMode !== 'focus' && s.autoStartFocus) {
      setTimeout(() => start(), 500);
    }
  }

  // ── Clear interval safely ─────────────────────────────────
  function _clearInterval() {
    if (_interval) {
      clearInterval(_interval);
      _interval = null;
    }
  }

  // ── Public: start / resume ────────────────────────────────
  function start() {
    if (state.status === 'running') return;
    state.status = 'running';
    _interval = setInterval(_tick, 1000);
    _emit('statusChange', 'running');
  }

  // ── Public: pause ─────────────────────────────────────────
  function pause() {
    if (state.status !== 'running') return;
    _clearInterval();
    state.status = 'paused';
    _emit('statusChange', 'paused');
  }

  // ── Public: toggle start/pause ────────────────────────────
  function toggle() {
    if (state.status === 'running') pause();
    else start();
  }

  // ── Public: reset current session ────────────────────────
  function reset() {
    _clearInterval();
    _resetForMode(state.mode);
    _emit('statusChange', 'idle');
  }

  // ── Public: switch mode manually ─────────────────────────
  function switchMode(mode) {
    _clearInterval();
    _resetForMode(mode);
    _emit('statusChange', 'idle');
  }

  // ── Public: skip to next session ─────────────────────────
  function skip() {
    _clearInterval();
    const completedMode = state.mode;

    if (completedMode === 'focus') {
      state.sessionCount++;
      const sessionsUntilLong = (_settings.sessionsUntilLong || 4);
      const nextMode = (state.sessionCount % sessionsUntilLong === 0)
        ? 'long-break' : 'short-break';
      _resetForMode(nextMode);
    } else {
      _resetForMode('focus');
    }

    _emit('statusChange', 'idle');
  }

  // ── Public: update settings (e.g. duration changed) ──────
  function updateSettings() {
    _settings = Storage.getSettings();
    if (state.status === 'idle') {
      // Only update remaining if not actively running
      const mins = _durationFor(state.mode);
      state.remaining = mins * 60;
      state.total     = mins * 60;
      _emit('tick', state.remaining, state.total, state.mode);
    }
  }

  // ── Event system ─────────────────────────────────────────
  function on(event, fn) {
    if (listeners[event]) listeners[event].push(fn);
  }

  function off(event, fn) {
    if (listeners[event]) {
      listeners[event] = listeners[event].filter(f => f !== fn);
    }
  }

  function _emit(event, ...args) {
    (listeners[event] || []).forEach(fn => {
      try { fn(...args); } catch(e) { console.warn('[Timer] listener error', e); }
    });
  }

  // ── Getters ──────────────────────────────────────────────
  function getState()        { return { ...state }; }
  function isRunning()       { return state.status === 'running'; }
  function getMode()         { return state.mode; }
  function getSessionCount() { return state.sessionCount; }

  return {
    init,
    start,
    pause,
    toggle,
    reset,
    skip,
    switchMode,
    updateSettings,
    on,
    off,
    getState,
    isRunning,
    getMode,
    getSessionCount,
  };

})();
