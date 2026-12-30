/* Retro Games — Shared Web Arcade Core (Audio Synth, Stats, Toast, Help, Fullscreen) */
(() => {
  const STATS_KEY = 'rg_arcade_stats_v1';
  const SOUND_KEY = 'rg_sound_enabled';

  let audioCtx = null;
  let soundEnabled = true;
  try {
    const saved = localStorage.getItem(SOUND_KEY);
    if (saved === '0') soundEnabled = false;
  } catch (_) {}

  function ensureCtx() {
    if (!soundEnabled) return null;
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function tone(freq, dur = 0.08, type = 'square', gainVal = 0.06, slideTo = null) {
    const ctx = ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  const sfx = {
    tap: () => tone(520, 0.045, 'triangle', 0.05),
    flap: () => tone(360, 0.085, 'sine', 0.07, 620),
    eat: () => {
      tone(520, 0.06, 'square', 0.045);
      setTimeout(() => tone(780, 0.08, 'square', 0.045), 45);
    },
    score: () => tone(660, 0.09, 'triangle', 0.06, 990),
    merge: () => tone(420, 0.08, 'triangle', 0.06, 620),
    dice: () => {
      [0, 55, 110].forEach((d, i) => setTimeout(() => tone(260 + i * 110, 0.045, 'square', 0.04), d));
    },
    note: (idx) => {
      const freqs = [329.63, 261.63, 392.0, 523.25];
      tone(freqs[idx % 4], 0.24, 'sine', 0.09);
    },
    win: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        setTimeout(() => tone(f, 0.16, 'triangle', 0.075), i * 85)
      );
    },
    fail: () => {
      tone(280, 0.15, 'sawtooth', 0.055, 150);
      setTimeout(() => tone(190, 0.24, 'sawtooth', 0.05, 95), 110);
    },
    pour: () => tone(380, 0.11, 'sine', 0.06, 560),
    isEnabled: () => soundEnabled,
    toggle: () => {
      soundEnabled = !soundEnabled;
      try { localStorage.setItem(SOUND_KEY, soundEnabled ? '1' : '0'); } catch (_) {}
      if (soundEnabled) sfx.tap();
      return soundEnabled;
    }
  };

  function readAllStats() {
    try {
      return JSON.parse(localStorage.getItem(STATS_KEY) || '{}') || {};
    } catch (_) {
      return {};
    }
  }

  function writeAllStats(data) {
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function getStats(gameId) {
    const all = readAllStats();
    return Object.assign({ best: 0, played: 0, wins: 0, losses: 0, draws: 0 }, all[gameId] || {});
  }

  function recordResult(gameId, { score = 0, result = 'played', lowerIsBetter = false } = {}) {
    const all = readAllStats();
    const cur = Object.assign({ best: 0, played: 0, wins: 0, losses: 0, draws: 0 }, all[gameId] || {});
    cur.played += 1;
    if (result === 'win') cur.wins += 1;
    if (result === 'loss') cur.losses += 1;
    if (result === 'draw') cur.draws += 1;
    if (score > 0) {
      if (lowerIsBetter) {
        if (cur.best === 0 || score < cur.best) cur.best = score;
      } else {
        if (score > cur.best) cur.best = score;
      }
    }
    cur.lastPlayed = Date.now();
    all[gameId] = cur;
    writeAllStats(all);
    updateStatsDom(gameId, cur);
    return cur;
  }

  function getTotals() {
    const all = readAllStats();
    let played = 0, wins = 0, gamesTried = 0;
    Object.values(all).forEach((s) => {
      if (s && s.played > 0) {
        gamesTried += 1;
        played += s.played;
        wins += s.wins || 0;
      }
    });
    return { played, wins, gamesTried, all };
  }

  function updateStatsDom(gameId, s) {
    const set = (sel, val) => {
      document.querySelectorAll(sel).forEach((el) => { el.textContent = String(val); });
    };
    set(`[data-stat-best="${gameId}"]`, s.best);
    set(`[data-stat-played="${gameId}"]`, s.played);
    set(`[data-stat-wins="${gameId}"]`, s.wins);
    set(`[data-stat-losses="${gameId}"]`, s.losses);
  }

  let toastTimer = null;
  function toast(msg) {
    let el = document.getElementById('arcade-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'arcade-toast';
      el.className = 'arcade-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function speak(text) {
    if (!('speechSynthesis' in window)) {
      toast('Read-aloud is not supported in this browser.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.96;
      u.pitch = 1.05;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function wireCabinetTools() {
    document.querySelectorAll('[data-sound-toggle]').forEach((btn) => {
      const sync = () => {
        const on = sfx.isEnabled();
        btn.setAttribute('aria-pressed', String(on));
        const label = btn.querySelector('[data-sound-label]');
        if (label) label.textContent = on ? 'Sound On' : 'Muted';
      };
      sync();
      btn.addEventListener('click', () => {
        const on = sfx.toggle();
        sync();
        toast(on ? 'Arcade SFX enabled' : 'Sound muted');
      });
    });

    document.querySelectorAll('[data-fs-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const shell = document.querySelector('.cabinet-shell');
        if (!shell) return;
        const on = shell.classList.toggle('is-fullscreen');
        btn.setAttribute('aria-pressed', String(on));
        const label = btn.querySelector('[data-fs-label]');
        if (label) label.textContent = on ? 'Exit Full' : 'Fullscreen';
        document.body.style.overflow = on ? 'hidden' : '';
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const modal = document.getElementById('help-modal');
        if (modal && modal.classList.contains('open')) {
          modal.classList.remove('open');
          return;
        }
        const shell = document.querySelector('.cabinet-shell.is-fullscreen');
        if (shell) {
          shell.classList.remove('is-fullscreen');
          document.body.style.overflow = '';
          const fsBtn = document.querySelector('[data-fs-toggle]');
          if (fsBtn) {
            fsBtn.setAttribute('aria-pressed', 'false');
            const label = fsBtn.querySelector('[data-fs-label]');
            if (label) label.textContent = 'Fullscreen';
          }
        }
      }
    });

    document.querySelectorAll('[data-help-open]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modal = document.getElementById('help-modal');
        if (modal) modal.classList.add('open');
      });
    });

    document.querySelectorAll('[data-help-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modal = document.getElementById('help-modal');
        if (modal) modal.classList.remove('open');
      });
    });

    const modal = document.getElementById('help-modal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('open');
      });
    }

    document.querySelectorAll('[data-read-aloud]').forEach((btn) => {
      btn.addEventListener('click', () => speak(btn.getAttribute('data-read-aloud') || ''));
    });

    // Hydrate Arcade Hub totals and card best scores
    const totals = getTotals();
    document.querySelectorAll('[data-total-played]').forEach((el) => { el.textContent = String(totals.played); });
    document.querySelectorAll('[data-total-wins]').forEach((el) => { el.textContent = String(totals.wins); });
    document.querySelectorAll('[data-games-tried]').forEach((el) => {
      const cardCount = document.querySelectorAll('[data-filter-item="games"]').length;
      el.textContent = cardCount > 0 ? `${totals.gamesTried}/${cardCount}` : String(totals.gamesTried);
    });

    Object.keys(totals.all).forEach((gid) => updateStatsDom(gid, getStats(gid)));
  }

  window.ArcadeCore = { sfx, getStats, recordResult, getTotals, toast, speak, updateStatsDom };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wireCabinetTools);
  } else {
    wireCabinetTools();
  }
})();
