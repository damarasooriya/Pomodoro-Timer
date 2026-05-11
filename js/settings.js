/* ============================================================
   SETTINGS.JS — Settings panel: populate and save all controls
   ============================================================ */

const Settings = (() => {

  const $ = id => document.getElementById(id);

  // ── Populate all controls from storage ───────────────────
  function populate() {
    const s = Storage.getSettings();

    // ── Timer durations ─────────────────────────────────────
    _val('set-focus-dur',     s.focusDuration);
    _val('set-short-dur',     s.shortBreakDuration);
    _val('set-long-dur',      s.longBreakDuration);
    _val('set-sessions-long', s.sessionsUntilLong);

    // ── Auto-advance ─────────────────────────────────────────
    _checked('set-auto-breaks', s.autoStartBreaks);
    _checked('set-auto-focus',  s.autoStartFocus);

    // ── Sound ────────────────────────────────────────────────
    _renderSoundOptions(s.notifSound);
    _rangeAndLabel('set-notif-vol', 'set-notif-vol-label', s.notifVolume, v => Math.round(v * 100) + '%');

    // ── Theme ────────────────────────────────────────────────
    _renderThemeSwatches(s.theme);

    // ── Wallpaper ────────────────────────────────────────────
    _renderWallpaperStatus();
    _rangeAndLabel('set-wp-opacity',    'set-wp-opacity-label',    s.wallpaperOpacity,    v => Math.round(v * 100) + '%');
    _rangeAndLabel('set-wp-blur',       'set-wp-blur-label',       s.wallpaperBlur,       v => v + 'px');
    _rangeAndLabel('set-wp-speed',      'set-wp-speed-label',      s.wallpaperSpeed,      v => v + 'x');
    _rangeAndLabel('set-wp-brightness', 'set-wp-brightness-label', s.wallpaperBrightness, v => v + '%');
    _rangeAndLabel('set-wp-saturation', 'set-wp-saturation-label', s.wallpaperSaturation, v => v + '%');
    _rangeAndLabel('set-wp-contrast',   'set-wp-contrast-label',   s.wallpaperContrast,   v => v + '%');
    _rangeAndLabel('set-wp-grayscale',  'set-wp-grayscale-label',  s.wallpaperGrayscale,  v => v + '%');
    _checked('set-wp-loop',  s.wallpaperLoop  !== false);
    _checked('set-wp-muted', s.wallpaperMuted !== false);

    _attachListeners();
  }

  // ── Attach all change/input listeners ────────────────────
  function _attachListeners() {
    // Durations
    _onInput('set-focus-dur',     v => { Storage.saveSettings({ focusDuration: +v });      Timer.updateSettings(); });
    _onInput('set-short-dur',     v => { Storage.saveSettings({ shortBreakDuration: +v }); Timer.updateSettings(); });
    _onInput('set-long-dur',      v => { Storage.saveSettings({ longBreakDuration: +v });  Timer.updateSettings(); });
    _onInput('set-sessions-long', v => { Storage.saveSettings({ sessionsUntilLong: +v });  Timer.updateSettings(); });

    // Auto-advance
    _onCheck('set-auto-breaks', v => Storage.saveSettings({ autoStartBreaks: v }));
    _onCheck('set-auto-focus',  v => Storage.saveSettings({ autoStartFocus: v }));

    // Notification volume
    _onInput('set-notif-vol', v => {
      const vol = parseFloat(v);
      Storage.saveSettings({ notifVolume: vol });
      Audio.setVolume(vol);
      _label('set-notif-vol-label', Math.round(vol * 100) + '%');
    });

    // Wallpaper sliders
    _onInput('set-wp-opacity', v => {
      Wallpaper.applyOverlayOpacity(parseFloat(v));
      _label('set-wp-opacity-label', Math.round(v * 100) + '%');
    });
    _onInput('set-wp-blur', v => {
      Wallpaper.applyBlur(parseFloat(v));
      _label('set-wp-blur-label', v + 'px');
    });
    _onInput('set-wp-speed', v => {
      Wallpaper.applySpeed(parseFloat(v));
      _label('set-wp-speed-label', v + 'x');
    });
    _onInput('set-wp-brightness', v => {
      Wallpaper.applyBrightness(parseFloat(v));
      _label('set-wp-brightness-label', v + '%');
    });
    _onInput('set-wp-saturation', v => {
      Wallpaper.applySaturation(parseFloat(v));
      _label('set-wp-saturation-label', v + '%');
    });
    _onInput('set-wp-contrast', v => {
      Wallpaper.applyContrast(parseFloat(v));
      _label('set-wp-contrast-label', v + '%');
    });
    _onInput('set-wp-grayscale', v => {
      Wallpaper.applyGrayscale(parseFloat(v));
      _label('set-wp-grayscale-label', v + '%');
    });
    _onCheck('set-wp-loop',  v => Wallpaper.applyLoop(v));
    _onCheck('set-wp-muted', v => Wallpaper.applyMute(v));

    // Wallpaper upload
    $('wp-file-input')?.addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        UI.toast('Loading wallpaper…');
        await Wallpaper.load(file);
        Storage.saveSettings({ wallpaperEnabled: true });
        _renderWallpaperStatus();
        UI.toast('Wallpaper loaded ✓');
      } catch (err) {
        UI.toast('Error: ' + err.message);
      }
      e.target.value = '';
    });

    // Upload area click
    $('wp-upload-area')?.addEventListener('click', () => {
      $('wp-file-input')?.click();
    });

    // Custom sound upload
    $('sound-file-input')?.addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const name = await Audio.loadCustomFile(file);
        Storage.saveSettings({ notifSound: 'custom' });
        _renderSoundOptions('custom');
        UI.toast(`Sound loaded: ${name}`);
      } catch (err) {
        UI.toast('Could not load audio file');
      }
      e.target.value = '';
    });
  }

  // ── Theme swatches ────────────────────────────────────────
  const THEMES = [
    { key: 'graphite', label: 'Graphite' },
    { key: 'ember',    label: 'Ember'    },
    { key: 'obsidian', label: 'Obsidian' },
    { key: 'slate',    label: 'Slate'    },
    { key: 'forest',   label: 'Forest'   },
  ];

  function _renderThemeSwatches(currentTheme) {
    const container = $('theme-swatches');
    if (!container) return;
    container.innerHTML = '';

    THEMES.forEach(t => {
      const swatch = document.createElement('div');
      swatch.className = 'theme-swatch' + (t.key === currentTheme ? ' active' : '');
      swatch.dataset.theme = t.key;
      swatch.innerHTML = `
        <div class="theme-swatch-dot swatch-${t.key}"></div>
        <span class="theme-swatch-name">${t.label}</span>
      `;
      swatch.addEventListener('click', () => {
        _applyTheme(t.key);
        _renderThemeSwatches(t.key);
      });
      container.appendChild(swatch);
    });
  }

  function _applyTheme(themeKey) {
    document.documentElement.setAttribute('data-theme', themeKey);
    Storage.saveSettings({ theme: themeKey });
    UI.toast(`Theme: ${themeKey.charAt(0).toUpperCase() + themeKey.slice(1)}`);
  }

  // ── Sound options ─────────────────────────────────────────
  function _renderSoundOptions(currentSound) {
    const container = $('sound-options');
    if (!container) return;
    container.innerHTML = '';

    const soundList = Audio.getSoundList();

    Object.entries(soundList).forEach(([key, def]) => {
      // Hide custom if no custom loaded and not selected
      if (key === 'custom' && !Audio.hasCustomSound() && currentSound !== 'custom') return;

      const opt = document.createElement('div');
      opt.className = 'sound-option' + (key === currentSound ? ' selected' : '');

      const nameEl = document.createElement('span');
      nameEl.className = 'sound-option-name';
      nameEl.textContent = `${def.emoji} ${key === 'custom' && Audio.hasCustomSound()
        ? 'Custom: ' + Audio.getCustomFileName()
        : def.label}`;

      const previewBtn = document.createElement('button');
      previewBtn.className = 'sound-option-preview';
      previewBtn.textContent = key === currentSound ? '♪' : '▶';
      previewBtn.title = 'Preview';
      previewBtn.addEventListener('click', e => {
        e.stopPropagation();
        Audio.preview(key);
      });

      opt.appendChild(nameEl);
      opt.appendChild(previewBtn);

      opt.addEventListener('click', () => {
        Storage.saveSettings({ notifSound: key });
        _renderSoundOptions(key);
      });

      container.appendChild(opt);
    });

    // Upload custom sound button
    const uploadOpt = document.createElement('div');
    uploadOpt.className = 'sound-option';
    uploadOpt.style.opacity = '0.6';
    uploadOpt.innerHTML = `<span class="sound-option-name">📂 Upload custom sound…</span>`;
    uploadOpt.addEventListener('click', () => $('sound-file-input')?.click());
    container.appendChild(uploadOpt);
  }

  // ── Wallpaper status ──────────────────────────────────────
  function _renderWallpaperStatus() {
    const statusEl = $('wp-status');
    if (!statusEl) return;

    if (Wallpaper.hasVideo()) {
      statusEl.style.display = 'flex';
      const dot  = statusEl.querySelector('.wallpaper-status-dot');
      const text = statusEl.querySelector('.wallpaper-status-text');
      if (dot)  dot.style.background = 'var(--color-accent)';
      if (text) text.textContent = 'Wallpaper active';
    } else {
      statusEl.style.display = 'none';
    }
  }

  // ── Tiny DOM helpers ──────────────────────────────────────
  function _val(id, v)       { const e = $(id); if (e) e.value   = v; }
  function _checked(id, v)   { const e = $(id); if (e) e.checked = v; }
  function _label(id, txt)   { const e = $(id); if (e) e.textContent = txt; }

  function _rangeAndLabel(rangeId, labelId, value, fmt) {
    _val(rangeId, value);
    _label(labelId, fmt(value));
  }

  function _onInput(id, fn) {
    const e = $(id);
    if (!e) return;
    // Remove old listener by cloning
    const clone = e.cloneNode(true);
    e.parentNode.replaceChild(clone, e);
    clone.addEventListener('input', ev => fn(ev.target.value));
  }

  function _onCheck(id, fn) {
    const e = $(id);
    if (!e) return;
    const clone = e.cloneNode(true);
    e.parentNode.replaceChild(clone, e);
    clone.addEventListener('change', ev => fn(ev.target.checked));
  }

  return { populate };

})();
