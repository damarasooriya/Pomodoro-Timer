/* ============================================================
   STORAGE.JS — localStorage persistence layer
   All reads/writes go through this module.
   ============================================================ */

const Storage = (() => {

  const KEYS = {
    SETTINGS:  'pomo_settings',
    TASKS:     'pomo_tasks',
    ANALYTICS: 'pomo_analytics',
    HISTORY:   'pomo_history',
    WALLPAPER: 'pomo_wallpaper_meta',
  };

  // ── Default settings ──────────────────────────────────────
  const DEFAULT_SETTINGS = {
    theme: 'graphite',

    // Durations in minutes
    focusDuration:      25,
    shortBreakDuration:  5,
    longBreakDuration:  15,
    sessionsUntilLong:   4,

    // Auto-advance
    autoStartBreaks:   false,
    autoStartFocus:    false,

    // Notification sound
    notifSound:        'bell',   // key from AUDIO sounds map
    notifVolume:       0.7,

    // Wallpaper settings
    wallpaperEnabled:  false,
    wallpaperOpacity:  0.15,    // how much wallpaper shows (1 - overlay)
    wallpaperBlur:     0,       // px
    wallpaperSpeed:    1.0,     // playback rate
    wallpaperBrightness: 100,   // %
    wallpaperSaturation: 100,   // %
    wallpaperContrast:   100,   // %
    wallpaperGrayscale:    0,   // %
    wallpaperMuted:    true,
    wallpaperLoop:     true,
  };

  // ── Helpers ──────────────────────────────────────────────
  function get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.warn('[Storage] get error', key, e);
      return fallback;
    }
  }

  function set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn('[Storage] set error', key, e);
    }
  }

  // ── Settings ─────────────────────────────────────────────
  function getSettings() {
    const saved = get(KEYS.SETTINGS, {});
    // Merge with defaults so new keys are always present
    return Object.assign({}, DEFAULT_SETTINGS, saved);
  }

  function saveSettings(partial) {
    const current = getSettings();
    set(KEYS.SETTINGS, Object.assign(current, partial));
  }

  // ── Tasks ─────────────────────────────────────────────────
  function getTasks() {
    return get(KEYS.TASKS, []);
  }

  function saveTasks(tasks) {
    set(KEYS.TASKS, tasks);
  }

  // ── Analytics ─────────────────────────────────────────────
  function getAnalytics() {
    return get(KEYS.ANALYTICS, {
      totalFocusSessions: 0,
      totalFocusMinutes:  0,
      totalTasks:         0,
      currentStreak:      0,
      bestStreak:         0,
      lastActiveDate:     null,
      dailyData:          {},   // { 'YYYY-MM-DD': { sessions, minutes } }
    });
  }

  function saveAnalytics(data) {
    set(KEYS.ANALYTICS, data);
  }

  // ── Session history (last 50 entries) ────────────────────
  function getHistory() {
    return get(KEYS.HISTORY, []);
  }

  function addHistoryEntry(entry) {
    // entry: { type, duration, completedAt, taskName }
    const history = getHistory();
    history.unshift(entry);
    if (history.length > 50) history.pop();
    set(KEYS.HISTORY, history);
  }

  // ── Wallpaper metadata (not the blob itself) ─────────────
  function getWallpaperMeta() {
    return get(KEYS.WALLPAPER, null);
  }

  function saveWallpaperMeta(meta) {
    set(KEYS.WALLPAPER, meta);
  }

  function clearWallpaperMeta() {
    localStorage.removeItem(KEYS.WALLPAPER);
  }

  // ── Record completed focus session to analytics ──────────
  function recordFocusSession(durationMinutes) {
    const today = new Date().toISOString().slice(0, 10);
    const analytics = getAnalytics();

    analytics.totalFocusSessions++;
    analytics.totalFocusMinutes += durationMinutes;

    // Daily data
    if (!analytics.dailyData[today]) {
      analytics.dailyData[today] = { sessions: 0, minutes: 0 };
    }
    analytics.dailyData[today].sessions++;
    analytics.dailyData[today].minutes += durationMinutes;

    // Streak calculation
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (analytics.lastActiveDate === today) {
      // Same day, no streak change
    } else if (analytics.lastActiveDate === yesterday) {
      analytics.currentStreak++;
    } else {
      analytics.currentStreak = 1;
    }
    analytics.lastActiveDate = today;
    if (analytics.currentStreak > analytics.bestStreak) {
      analytics.bestStreak = analytics.currentStreak;
    }

    saveAnalytics(analytics);

    addHistoryEntry({
      type: 'focus',
      duration: durationMinutes,
      completedAt: new Date().toISOString(),
    });
  }

  return {
    getSettings,
    saveSettings,
    getTasks,
    saveTasks,
    getAnalytics,
    saveAnalytics,
    getHistory,
    addHistoryEntry,
    getWallpaperMeta,
    saveWallpaperMeta,
    clearWallpaperMeta,
    recordFocusSession,
    DEFAULT_SETTINGS,
  };

})();
