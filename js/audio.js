/* ============================================================
   AUDIO.JS — Session notification sounds via Web Audio API
   Generates tones procedurally — no audio files required.
   Users can also upload a custom sound.
   ============================================================ */

const Audio = (() => {

  let ctx = null;          // AudioContext (lazy-created)
  let customBuffer = null; // Decoded buffer for user-uploaded sound
  let customFileName = ''; // Display name
  let masterVolume = 0.7;

  // ── Sound definitions: name + synthesizer function ───────
  const SOUNDS = {
    bell: {
      label: 'Bell',
      emoji: '🔔',
      play: (ctx, vol) => playBell(ctx, vol),
    },
    chime: {
      label: 'Chime',
      emoji: '🎵',
      play: (ctx, vol) => playChime(ctx, vol),
    },
    gong: {
      label: 'Gong',
      emoji: '🥁',
      play: (ctx, vol) => playGong(ctx, vol),
    },
    soft: {
      label: 'Soft Ping',
      emoji: '✨',
      play: (ctx, vol) => playSoftPing(ctx, vol),
    },
    digital: {
      label: 'Digital',
      emoji: '📟',
      play: (ctx, vol) => playDigital(ctx, vol),
    },
    custom: {
      label: 'Custom',
      emoji: '📂',
      play: (ctx, vol) => playCustom(ctx, vol),
    },
  };

  // ── Lazy AudioContext init ────────────────────────────────
  function getCtx() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    // Resume if suspended (browser autoplay policy)
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // ── Envelope helper ───────────────────────────────────────
  function envelope(gainNode, ctx, atk, sus, rel, vol) {
    const t = ctx.currentTime;
    gainNode.gain.setValueAtTime(0, t);
    gainNode.gain.linearRampToValueAtTime(vol, t + atk);
    gainNode.gain.setValueAtTime(vol, t + atk + sus);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t + atk + sus + rel);
  }

  // ── Oscillator tone helper ────────────────────────────────
  function tone(ctx, freq, type, start, duration, gain) {
    const osc = ctx.createOscillator();
    const gn  = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.connect(gn);
    gn.connect(ctx.destination);
    gn.gain.setValueAtTime(0, ctx.currentTime);
    gn.gain.linearRampToValueAtTime(gain, ctx.currentTime + 0.01);
    gn.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.start(ctx.currentTime + start);
    osc.stop(ctx.currentTime + start + duration + 0.1);
  }

  // ── BELL: warm single struck bell ─────────────────────────
  function playBell(ctx, vol) {
    [523.25, 1046.5, 1568.0].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gn  = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.connect(gn);
      gn.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.01;
      const v = vol * [1, 0.4, 0.2][i];
      gn.gain.setValueAtTime(0, t);
      gn.gain.linearRampToValueAtTime(v, t + 0.01);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + 2.0);
      osc.start(t);
      osc.stop(t + 2.1);
    });
  }

  // ── CHIME: ascending 3-note chime ─────────────────────────
  function playChime(ctx, vol) {
    const notes = [523.25, 659.25, 783.99]; // C5 E5 G5
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gn  = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.connect(gn);
      gn.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.22;
      gn.gain.setValueAtTime(0, t);
      gn.gain.linearRampToValueAtTime(vol * 0.6, t + 0.015);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      osc.start(t);
      osc.stop(t + 1.5);
    });
  }

  // ── GONG: deep resonant hit ───────────────────────────────
  function playGong(ctx, vol) {
    // Low fundamental
    const osc1 = ctx.createOscillator();
    const gn1  = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(80, ctx.currentTime);
    osc1.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 2);
    osc1.connect(gn1); gn1.connect(ctx.destination);
    envelope(gn1, ctx, 0.01, 0.05, 2.5, vol * 0.8);
    osc1.start(ctx.currentTime); osc1.stop(ctx.currentTime + 3);

    // Higher shimmer
    const osc2 = ctx.createOscillator();
    const gn2  = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(320, ctx.currentTime);
    osc2.connect(gn2); gn2.connect(ctx.destination);
    envelope(gn2, ctx, 0.005, 0.02, 1.2, vol * 0.3);
    osc2.start(ctx.currentTime); osc2.stop(ctx.currentTime + 1.5);
  }

  // ── SOFT PING: gentle high ping ───────────────────────────
  function playSoftPing(ctx, vol) {
    const osc = ctx.createOscillator();
    const gn  = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1047, ctx.currentTime);
    osc.connect(gn); gn.connect(ctx.destination);
    envelope(gn, ctx, 0.005, 0.02, 0.8, vol * 0.5);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 1);

    // Soft overtone
    const osc2 = ctx.createOscillator();
    const gn2  = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(2093, ctx.currentTime);
    osc2.connect(gn2); gn2.connect(ctx.destination);
    envelope(gn2, ctx, 0.005, 0.01, 0.5, vol * 0.15);
    osc2.start(ctx.currentTime); osc2.stop(ctx.currentTime + 0.6);
  }

  // ── DIGITAL: retro two-beep ───────────────────────────────
  function playDigital(ctx, vol) {
    [0, 0.18].forEach(offset => {
      const osc = ctx.createOscillator();
      const gn  = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(880, ctx.currentTime + offset);
      osc.connect(gn); gn.connect(ctx.destination);
      const t = ctx.currentTime + offset;
      gn.gain.setValueAtTime(0, t);
      gn.gain.linearRampToValueAtTime(vol * 0.25, t + 0.005);
      gn.gain.setValueAtTime(vol * 0.25, t + 0.12);
      gn.gain.linearRampToValueAtTime(0, t + 0.15);
      osc.start(t); osc.stop(t + 0.2);
    });
  }

  // ── CUSTOM: play user-uploaded buffer ────────────────────
  function playCustom(ctx, vol) {
    if (!customBuffer) {
      console.warn('[Audio] No custom buffer loaded');
      playBell(ctx, vol); // fallback
      return;
    }
    const source = ctx.createBufferSource();
    const gn     = ctx.createGain();
    source.buffer = customBuffer;
    source.connect(gn);
    gn.connect(ctx.destination);
    gn.gain.setValueAtTime(vol, ctx.currentTime);
    source.start(ctx.currentTime);
  }

  // ── Public API ────────────────────────────────────────────

  // Play named sound (or 'custom')
  function play(soundKey) {
    try {
      const c   = getCtx();
      const def = SOUNDS[soundKey] || SOUNDS.bell;
      def.play(c, masterVolume);
    } catch (e) {
      console.warn('[Audio] play error:', e);
    }
  }

  // Preview a sound (same as play)
  function preview(soundKey) { play(soundKey); }

  // Set master volume (0–1)
  function setVolume(v) {
    masterVolume = Math.max(0, Math.min(1, v));
  }

  // Load a user-provided audio File as custom sound
  function loadCustomFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const c = getCtx();
          customBuffer   = await c.decodeAudioData(e.target.result);
          customFileName = file.name;
          resolve(file.name);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }

  function getCustomFileName() { return customFileName; }
  function hasCustomSound()    { return !!customBuffer; }
  function getSoundList()      { return SOUNDS; }

  // Wake up AudioContext on first user interaction
  function unlock() {
    try { getCtx(); } catch (e) { /* ignore */ }
  }

  return {
    play,
    preview,
    setVolume,
    loadCustomFile,
    getCustomFileName,
    hasCustomSound,
    getSoundList,
    unlock,
  };

})();
