/* ============================================================
   WALLPAPER.JS — Optimized live wallpaper system
   Uses object URL to avoid re-encoding large video files.
   Pauses rendering when tab hidden. Minimal DOM updates.
   ============================================================ */

const Wallpaper = (() => {

  // DOM references (set on init)
  let videoEl    = null;
  let overlayEl  = null;
  let layerEl    = null;

  let objectURL  = null;   // Current blob object URL
  let isEnabled  = false;
  let settings   = {};     // Mirror of relevant storage settings

  // ── Init ─────────────────────────────────────────────────
  function init() {
    videoEl   = document.getElementById('wallpaper-video');
    overlayEl = document.getElementById('wallpaper-overlay');
    layerEl   = document.getElementById('wallpaper-layer');

    if (!videoEl) return;

    // Pause video when tab is hidden → save CPU
    document.addEventListener('visibilitychange', () => {
      if (!isEnabled || !videoEl.src) return;
      if (document.hidden) {
        videoEl.pause();
      } else {
        videoEl.play().catch(() => {});
      }
    });

    // Apply persisted settings on load
    const s = Storage.getSettings();
    settings = s;
    applyAllSettings(s);

    // If wallpaper was enabled last session, show status
    if (s.wallpaperEnabled) {
      // Can't restore the actual video (File API restriction), show notice
      isEnabled = false;
      Storage.saveSettings({ wallpaperEnabled: false });
    }
  }

  // ── Load a video File object ─────────────────────────────
  function load(file) {
    return new Promise((resolve, reject) => {
      // Revoke old URL to free memory
      if (objectURL) {
        URL.revokeObjectURL(objectURL);
        objectURL = null;
      }

      if (!file || !file.type.startsWith('video/')) {
        reject(new Error('Invalid file type. Please use MP4, WebM, or MOV.'));
        return;
      }

      // Size guard: warn but allow (browser handles decoding)
      if (file.size > 200 * 1024 * 1024) {
        console.warn('[Wallpaper] Large file (>200MB) may affect performance on low-end devices.');
      }

      objectURL = URL.createObjectURL(file);

      // Set video attributes for performance
      videoEl.muted     = true;   // Required for autoplay
      videoEl.loop      = settings.wallpaperLoop !== false;
      videoEl.playsInline = true;
      videoEl.preload   = 'auto';

      // Apply saved playback rate
      videoEl.playbackRate = settings.wallpaperSpeed || 1.0;

      videoEl.src = objectURL;

      videoEl.onloadeddata = () => {
        enable();
        resolve(file.name);
      };

      videoEl.onerror = () => {
        reject(new Error('Failed to load video. Try a different format.'));
      };

      videoEl.load();
    });
  }

  // ── Enable wallpaper display ─────────────────────────────
  function enable() {
    if (!videoEl.src) return;
    isEnabled = true;
    layerEl.style.display = 'block';
    videoEl.play().catch(e => console.warn('[Wallpaper] Autoplay blocked:', e));
    applyOverlayOpacity(settings.wallpaperOpacity ?? 0.15);
    Storage.saveSettings({ wallpaperEnabled: true });
    videoEl.classList.add('wallpaper-fadein');
    setTimeout(() => videoEl.classList.remove('wallpaper-fadein'), 1200);
  }

  // ── Disable / hide wallpaper ─────────────────────────────
  function disable() {
    isEnabled = false;
    if (videoEl) {
      videoEl.pause();
      videoEl.src = '';
    }
    if (objectURL) {
      URL.revokeObjectURL(objectURL);
      objectURL = null;
    }
    if (layerEl) layerEl.style.display = 'none';
    Storage.saveSettings({ wallpaperEnabled: false });
  }

  // ── Remove wallpaper entirely ─────────────────────────────
  function remove() {
    disable();
    Storage.clearWallpaperMeta();
  }

  // ── Overlay opacity (0 = fully visible video, 1 = hidden) ─
  // wallpaperOpacity is how much VIDEO shows (0–1)
  // so overlay opacity = 1 - wallpaperOpacity
  function applyOverlayOpacity(wallpaperOpacity) {
    settings.wallpaperOpacity = wallpaperOpacity;
    const overlayVal = 1 - Math.max(0, Math.min(1, wallpaperOpacity));
    // Use CSS custom property for smooth transition
    document.documentElement.style.setProperty(
      '--wallpaper-overlay-opacity', overlayVal.toFixed(3)
    );
    Storage.saveSettings({ wallpaperOpacity: wallpaperOpacity });
  }

  // ── Blur ─────────────────────────────────────────────────
  function applyBlur(px) {
    settings.wallpaperBlur = px;
    videoEl.style.filter = buildFilter();
    Storage.saveSettings({ wallpaperBlur: px });
  }

  // ── Playback speed ────────────────────────────────────────
  function applySpeed(rate) {
    // Clamp to reasonable range (0.1x – 4x)
    const clamped = Math.max(0.1, Math.min(4.0, rate));
    settings.wallpaperSpeed = clamped;
    if (videoEl) videoEl.playbackRate = clamped;
    Storage.saveSettings({ wallpaperSpeed: clamped });
  }

  // ── Brightness ───────────────────────────────────────────
  function applyBrightness(pct) {
    settings.wallpaperBrightness = pct;
    videoEl.style.filter = buildFilter();
    Storage.saveSettings({ wallpaperBrightness: pct });
  }

  // ── Saturation ───────────────────────────────────────────
  function applySaturation(pct) {
    settings.wallpaperSaturation = pct;
    videoEl.style.filter = buildFilter();
    Storage.saveSettings({ wallpaperSaturation: pct });
  }

  // ── Contrast ─────────────────────────────────────────────
  function applyContrast(pct) {
    settings.wallpaperContrast = pct;
    videoEl.style.filter = buildFilter();
    Storage.saveSettings({ wallpaperContrast: pct });
  }

  // ── Grayscale ─────────────────────────────────────────────
  function applyGrayscale(pct) {
    settings.wallpaperGrayscale = pct;
    videoEl.style.filter = buildFilter();
    Storage.saveSettings({ wallpaperGrayscale: pct });
  }

  // ── Loop ──────────────────────────────────────────────────
  function applyLoop(bool) {
    settings.wallpaperLoop = bool;
    if (videoEl) videoEl.loop = bool;
    Storage.saveSettings({ wallpaperLoop: bool });
  }

  // ── Mute ──────────────────────────────────────────────────
  function applyMute(bool) {
    settings.wallpaperMuted = bool;
    if (videoEl) videoEl.muted = bool;
    Storage.saveSettings({ wallpaperMuted: bool });
  }

  // ── Build CSS filter string from current settings ─────────
  function buildFilter() {
    const b  = settings.wallpaperBrightness  ?? 100;
    const s  = settings.wallpaperSaturation  ?? 100;
    const c  = settings.wallpaperContrast    ?? 100;
    const g  = settings.wallpaperGrayscale   ?? 0;
    const bl = settings.wallpaperBlur        ?? 0;
    let f = `brightness(${b}%) saturate(${s}%) contrast(${c}%) grayscale(${g}%)`;
    if (bl > 0) f += ` blur(${bl}px)`;
    return f;
  }

  // ── Apply all settings at once (on init) ─────────────────
  function applyAllSettings(s) {
    settings = { ...settings, ...s };
    if (!videoEl) return;
    videoEl.style.filter    = buildFilter();
    videoEl.playbackRate    = s.wallpaperSpeed    || 1.0;
    videoEl.loop            = s.wallpaperLoop     !== false;
    videoEl.muted           = s.wallpaperMuted    !== false;
    applyOverlayOpacity(s.wallpaperOpacity ?? 0.15);
  }

  // ── Getters ──────────────────────────────────────────────
  function getIsEnabled() { return isEnabled; }
  function getSettings()  { return { ...settings }; }
  function hasVideo()     { return !!(videoEl && videoEl.src && videoEl.src !== window.location.href); }

  return {
    init,
    load,
    enable,
    disable,
    remove,
    applyOverlayOpacity,
    applyBlur,
    applySpeed,
    applyBrightness,
    applySaturation,
    applyContrast,
    applyGrayscale,
    applyLoop,
    applyMute,
    applyAllSettings,
    getIsEnabled,
    getSettings,
    hasVideo,
  };

})();
