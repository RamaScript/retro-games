/* Retro Games — Cap Sort (100% Offline Bottle-Cap Color Sorting Puzzle) */
(() => {
  const GAME_ID = 'cap-sort';
  const stage = document.getElementById('game-stage');
  const hud = document.getElementById('game-hud');
  if (!stage || !hud) return;
  const { sfx, recordResult, toast } = window.ArcadeCore;

  const CAP_PALETTE = [
    { bg: '#ff4d6d', sym: '▲' },
    { bg: '#4ecdc4', sym: '●' },
    { bg: '#ffd200', sym: '★' },
    { bg: '#6bcb77', sym: '◆' },
    { bg: '#b44cff', sym: '■' },
    { bg: '#ff6b35', sym: '✚' },
    { bg: '#38bdf8', sym: '▼' },
  ];
  const CAP_MAX = 4;

  let level = 1;
  try {
    const saved = Number(localStorage.getItem('rg_capsort_lvl'));
    if (saved >= 1) level = saved;
  } catch (_) {}

  let tubes = [], initialTubes = [], selected = null, moves = 0, history = [], extraAdded = false;

  hud.innerHTML = `
    <div class="hud-stats">
      <div class="hud-stat"><small>Level</small><span id="cs-lvl">${level}</span></div>
      <div class="hud-stat"><small>Moves</small><span id="cs-moves">0</span></div>
    </div>
    <div class="hud-controls">
      <button class="tool-btn" id="cs-undo" type="button" disabled>Undo</button>
      <button class="tool-btn" id="cs-add" type="button">+1 Tube</button>
      <button class="tool-btn" id="cs-reset" type="button">Restart</button>
      <button class="tool-btn" id="cs-skip" type="button">Next Lvl</button>
    </div>`;

  const wrap = document.createElement('div');
  wrap.className = 'capsort-wrap';
  const infoEl = document.createElement('div');
  infoEl.style.cssText = 'color:#b8c0e0;font-size:0.9rem;text-align:center;';
  const tubesEl = document.createElement('div');
  tubesEl.className = 'capsort-tubes';
  wrap.appendChild(infoEl);
  wrap.appendChild(tubesEl);
  stage.innerHTML = '';
  stage.appendChild(wrap);

  function mulberry32(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function generateLevel(lv) {
    const colorsCount = Math.min(CAP_PALETTE.length, 3 + Math.floor((lv - 1) / 3));
    const rand = mulberry32(lv * 3571 + 42);
    const pool = [];
    for (let c = 0; c < colorsCount; c++) {
      for (let k = 0; k < CAP_MAX; k++) pool.push(c);
    }
    // Fisher-Yates shuffle ensuring no tube starts already solved
    for (let attempt = 0; attempt < 20; attempt++) {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const next = [];
      for (let t = 0; t < colorsCount; t++) {
        next.push(pool.slice(t * CAP_MAX, (t + 1) * CAP_MAX));
      }
      next.push([], []); // 2 empty buffer tubes guarantee great solvability
      const anySolved = next.some((t) => t.length === CAP_MAX && t.every((v) => v === t[0]));
      if (!anySolved) {
        tubes = next;
        break;
      }
    }
    initialTubes = tubes.map((t) => t.slice());
    selected = null;
    moves = 0;
    history = [];
    extraAdded = false;
    document.getElementById('cs-lvl').textContent = String(lv);
    document.getElementById('cs-add').disabled = false;
    try { localStorage.setItem('rg_capsort_lvl', String(lv)); } catch (_) {}
    infoEl.textContent = `Group matching colored caps into full stacks of ${CAP_MAX}.`;
    render();
  }

  function isTubeDone(t) {
    return t.length === CAP_MAX && t.every((v) => v === t[0]);
  }

  function checkWin() {
    return tubes.every((t) => t.length === 0 || isTubeDone(t));
  }

  function render() {
    tubesEl.innerHTML = '';
    tubes.forEach((t, idx) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'cap-tube' + (selected === idx ? ' sel' : '') + (isTubeDone(t) ? ' done' : '');
      el.setAttribute('aria-label', `Tube ${idx + 1}, ${t.length} of ${CAP_MAX} caps`);
      t.forEach((c) => {
        const disc = document.createElement('div');
        disc.className = 'cap-disc';
        disc.style.background = CAP_PALETTE[c].bg;
        disc.textContent = CAP_PALETTE[c].sym;
        el.appendChild(disc);
      });
      el.addEventListener('click', () => clickTube(idx));
      tubesEl.appendChild(el);
    });
    document.getElementById('cs-moves').textContent = String(moves);
    document.getElementById('cs-undo').disabled = history.length === 0;
  }

  function clickTube(idx) {
    if (selected === null) {
      if (!tubes[idx].length || isTubeDone(tubes[idx])) return;
      selected = idx;
      sfx.tap();
      return render();
    }
    if (selected === idx) {
      selected = null;
      return render();
    }
    const from = tubes[selected];
    const to = tubes[idx];
    const top = from[from.length - 1];
    if (to.length >= CAP_MAX || (to.length > 0 && to[to.length - 1] !== top)) {
      sfx.fail();
      selected = null;
      toast('Caps can only stack on the same color or an empty tube!');
      return render();
    }
    history.push(tubes.map((t) => t.slice()));
    // Move all contiguous matching top caps that fit
    while (from.length > 0 && from[from.length - 1] === top && to.length < CAP_MAX) {
      to.push(from.pop());
    }
    moves += 1;
    selected = null;
    sfx.pour();
    render();
    if (checkWin()) {
      sfx.win();
      recordResult(GAME_ID, { score: level, result: 'win' });
      infoEl.innerHTML = `<strong style="color:#6bcb77">Level ${level} Sorted in ${moves} moves!</strong>`;
      toast(`Level ${level} complete!`);
      setTimeout(() => { level += 1; generateLevel(level); }, 1050);
    }
  }

  document.getElementById('cs-undo').addEventListener('click', () => {
    if (!history.length) return;
    tubes = history.pop();
    moves = Math.max(0, moves - 1);
    selected = null;
    render();
  });
  document.getElementById('cs-add').addEventListener('click', (e) => {
    if (extraAdded) return;
    tubes.push([]);
    extraAdded = true;
    e.currentTarget.disabled = true;
    sfx.score();
    render();
    toast('Added 1 extra buffer tube!');
  });
  document.getElementById('cs-reset').addEventListener('click', () => {
    tubes = initialTubes.map((t) => t.slice());
    selected = null;
    moves = 0;
    history = [];
    extraAdded = false;
    document.getElementById('cs-add').disabled = false;
    render();
  });
  document.getElementById('cs-skip').addEventListener('click', () => {
    level += 1;
    generateLevel(level);
  });

  generateLevel(level);
})();
