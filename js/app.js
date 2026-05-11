/* ============================================================
   APP.JS — Main application orchestrator
   Wires all modules together. Handles keyboard shortcuts.
   ============================================================ */

const App = (() => {

  // ── Boot sequence ─────────────────────────────────────────
  function init() {
    // 1. Apply saved theme before anything renders
    const settings = Storage.getSettings();
    document.documentElement.setAttribute('data-theme', settings.theme || 'graphite');

    // 2. Init modules
    Wallpaper.init();
    Tasks.init();
    TasksUI.init();
    Timer.init();
    UI.init();
    UI.initTimerSVG();
    UI.requestNotificationPermission();

    // Set audio volume
    Audio.setVolume(settings.notifVolume ?? 0.7);

    // 3. Wire timer events
    Timer.on('tick',         _onTick);
    Timer.on('sessionEnd',   _onSessionEnd);
    Timer.on('modeChange',   _onModeChange);
    Timer.on('statusChange', _onStatusChange);

    // 4. Keyboard shortcuts
    document.addEventListener('keydown', _onKeyDown);

    // 5. Unlock AudioContext on first interaction
    document.addEventListener('click', Audio.unlock, { once: true });
    document.addEventListener('keydown', Audio.unlock, { once: true });

    // 6. Initial UI state
    const st = Timer.getState();
    UI.updateTimer(st.remaining, st.total, st.mode);
    UI.setActiveMode(st.mode);
    UI.updateSessionDots(st.sessionCount, settings.sessionsUntilLong || 4);
    // task strip removed

    // 7. Play/Pause button
    document.getElementById('play-btn')?.addEventListener('click', () => {
      Timer.toggle();
    });

    // 8. Reset button
    document.getElementById('reset-btn')?.addEventListener('click', () => {
      Timer.reset();
      UI.toast('Timer reset');
    });

    // 9. Skip button
    document.getElementById('skip-btn')?.addEventListener('click', () => {
      Timer.skip();
      UI.toast('Session skipped');
    });

    console.log('[App] Pomodoro Focus initialized ✓');
  }

  // ── Timer event handlers ──────────────────────────────────

  function _onTick(remaining, total, mode) {
    UI.updateTimer(remaining, total, mode);

    // Subtle tick animation every second when running
    if (Timer.isRunning()) {
      UI.animateTick();
    }
  }

  function _onSessionEnd(mode, sessionCount) {
    const settings = Storage.getSettings();

    // Play notification sound
    Audio.play(settings.notifSound || 'bell');

    // Flash ring
    UI.flashSessionComplete();

    // Browser notification
    if (mode === 'focus') {
      UI.showNotification('Focus session complete 🍅', 'Time for a break!');
      UI.toast('Focus complete! Take a break 🎉', 3000);

      // Increment pomodoro on active task
      const activeTask = Tasks.getActive();
      if (activeTask) {
        Tasks.incrementPomodoro(activeTask.id);
        TasksUI.render();
      }
    } else if (mode === 'short-break') {
      UI.showNotification('Break over', 'Ready to focus again?');
      UI.toast('Break complete! Back to work 💪', 3000);
    } else if (mode === 'long-break') {
      UI.showNotification('Long break over', "You're fully recharged!");
      UI.toast('Long break complete! Great work today 🌟', 3000);
    }

    // Update dots
    const s = Storage.getSettings();
    UI.updateSessionDots(
      mode === 'focus' ? sessionCount + 1 : sessionCount,
      s.sessionsUntilLong || 4
    );
  }

  function _onModeChange(mode) {
    UI.setActiveMode(mode);
    const st = Timer.getState();
    UI.updateTimer(st.remaining, st.total, mode);
  }

  function _onStatusChange(status) {
    UI.setPlayState(status);
  }

  // ── Keyboard shortcuts ────────────────────────────────────
  // Space      → toggle timer
  // R          → reset
  // S          → skip
  // T          → tasks panel
  // A          → analytics panel
  // ,          → settings panel
  // Escape     → close panel

  function _onKeyDown(e) {
    // Ignore when typing in inputs
    if (e.target.matches('input, textarea, select')) return;

    switch (e.key) {
      case ' ':
      case 'Space':
        e.preventDefault();
        Timer.toggle();
        break;

      case 'r':
      case 'R':
        e.preventDefault();
        Timer.reset();
        UI.toast('Timer reset');
        break;

      case 's':
      case 'S':
        e.preventDefault();
        Timer.skip();
        UI.toast('Session skipped');
        break;

      case 't':
      case 'T':
        e.preventDefault();
        UI.togglePanel('tasks');
        break;

      case 'a':
      case 'A':
        e.preventDefault();
        UI.togglePanel('analytics');
        break;

      case ',':
        e.preventDefault();
        UI.togglePanel('settings');
        break;

      case 'Escape':
        UI.closePanel();
        break;

      // Number keys: switch mode
      case '1':
        Timer.switchMode('focus');
        break;
      case '2':
        Timer.switchMode('short-break');
        break;
      case '3':
        Timer.switchMode('long-break');
        break;
    }
  }

  return { init };

})();

// ── Boot on DOM ready ──────────────────────────────────────
document.addEventListener('DOMContentLoaded', App.init);
