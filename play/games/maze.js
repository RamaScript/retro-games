/* Retro Games — Procedural Maze Escape (200 Seeded Levels + BFS Hint) */
(() => {
  const GAME_ID = 'maze';
  const stage = document.getElementById('game-stage');
  const hud = document.getElementById('game-hud');
  if (!stage || !hud) return;
  const { sfx, recordResult, toast } = window.ArcadeCore;

  let level = 1;
  try {
    const saved = Number(localStorage.getItem('rg_maze_lvl'));
    if (saved >= 1 && saved <= 200) level = saved;
  } catch (_) {}

  hud.innerHTML = `
    <div class="hud-stats">
      <div class="hud-stat"><small>Level</small><span id="mz-lvl">${level}</span></div>
      <div class="hud-stat"><small>Moves</small><span id="mz-moves">0</span></div>
      <div class="hud-stat"><small>Grid</small><span id="mz-grid">8×10</span></div>
    </div>
    <div class="hud-controls">
      <button class="tool-btn" id="mz-prev" type="button">−1</button>
      <button class="tool-btn" id="mz-next" type="button">+1</button>
      <button class="tool-btn" id="mz-hint" type="button">Hint</button>
      <button class="tool-btn" id="mz-reset" type="button">Restart</button>
    </div>`;

  const canvas = document.createElement('canvas');
  canvas.className = 'game-canvas';
  canvas.width = 420;
  canvas.height = 460;
  canvas.style.width = 'min(420px, 100%)';
  canvas.style.height = 'auto';
  stage.innerHTML = '';
  stage.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  // Seeded PRNG (mulberry32) so every level number gives a consistent maze
  function mulberry32(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function levelConfig(lv) {
    const tier = Math.min(9, Math.floor((lv - 1) / 20));
    const cols = 8 + tier;
    const rows = 9 + tier;
    const loops = Math.floor(((lv - 1) % 20) * 0.6 + tier * 1.4);
    return { cols, rows, loops };
  }

  // walls: bitmask 1=N, 2=E, 4=S, 8=W
  let cols, rows, walls, px, py, gx, gy, moves, trail, hintPath = null, won = false;

  function buildMaze(lv) {
    const cfg = levelConfig(lv);
    cols = cfg.cols;
    rows = cfg.rows;
    const rand = mulberry32(lv * 7919 + 13);
    walls = Array.from({ length: rows }, () => Array(cols).fill(15));
    const vis = Array.from({ length: rows }, () => Array(cols).fill(false));
    const dirs = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]];

    const stack = [[0, 0]];
    vis[0][0] = true;
    while (stack.length) {
      const [cx, cy] = stack[stack.length - 1];
      const opts = dirs.filter(([dx, dy]) => {
        const nx = cx + dx, ny = cy + dy;
        return nx >= 0 && nx < cols && ny >= 0 && ny < rows && !vis[ny][nx];
      });
      if (!opts.length) { stack.pop(); continue; }
      const [dx, dy, bitA, bitB] = opts[Math.floor(rand() * opts.length)];
      const nx = cx + dx, ny = cy + dy;
      walls[cy][cx] &= ~bitA;
      walls[ny][nx] &= ~bitB;
      vis[ny][nx] = true;
      stack.push([nx, ny]);
    }

    // Add a few loops for higher levels
    for (let i = 0; i < cfg.loops; i++) {
      const x = Math.floor(rand() * (cols - 1));
      const y = Math.floor(rand() * (rows - 1));
      if (rand() < 0.5) {
        walls[y][x] &= ~2; walls[y][x + 1] &= ~8;
      } else {
        walls[y][x] &= ~4; walls[y + 1][x] &= ~1;
      }
    }

    px = 0; py = 0;
    gx = cols - 1; gy = rows - 1;
    moves = 0;
    trail = new Set(['0,0']);
    hintPath = null;
    won = false;
    document.getElementById('mz-lvl').textContent = String(lv);
    document.getElementById('mz-grid').textContent = `${cols}×${rows}`;
    document.getElementById('mz-moves').textContent = '0';
    try { localStorage.setItem('rg_maze_lvl', String(lv)); } catch (_) {}
    draw();
  }

  function solveBFS() {
    const q = [[px, py]];
    const prev = new Map([[`${px},${py}`, null]]);
    const dirs = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];
    while (q.length) {
      const [cx, cy] = q.shift();
      if (cx === gx && cy === gy) break;
      for (const [dx, dy, bit] of dirs) {
        if ((walls[cy][cx] & bit) === 0) {
          const nx = cx + dx, ny = cy + dy;
          const k = `${nx},${ny}`;
          if (!prev.has(k)) { prev.set(k, [cx, cy]); q.push([nx, ny]); }
        }
      }
    }
    const path = [];
    let cur = [gx, gy];
    while (cur) {
      path.push(cur);
      cur = prev.get(`${cur[0]},${cur[1]}`);
    }
    return path.reverse();
  }

  function move(dx, dy) {
    if (won) return;
    const bit = dx === 1 ? 2 : dx === -1 ? 8 : dy === 1 ? 4 : 1;
    if ((walls[py][px] & bit) !== 0) return;
    px += dx; py += dy;
    moves += 1;
    trail.add(`${px},${py}`);
    document.getElementById('mz-moves').textContent = String(moves);
    sfx.tap();
    if (px === gx && py === gy) {
      won = true;
      sfx.win();
      recordResult(GAME_ID, { score: level, result: 'win' });
      toast(`Level ${level} cleared in ${moves} moves! Advancing…`);
      setTimeout(() => {
        if (level < 200) level += 1;
        buildMaze(level);
      }, 950);
    }
    draw();
  }

  function draw() {
    const pad = 20;
    const cell = Math.min((canvas.width - pad * 2) / cols, (canvas.height - pad * 2) / rows);
    const ox = (canvas.width - cols * cell) / 2;
    const oy = (canvas.height - rows * cell) / 2;

    ctx.fillStyle = '#090c18';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Trail
    trail.forEach((key) => {
      const [x, y] = key.split(',').map(Number);
      ctx.fillStyle = 'rgba(180, 76, 255, 0.22)';
      ctx.fillRect(ox + x * cell + 3, oy + y * cell + 3, cell - 6, cell - 6);
    });

    // Hint shortest path
    if (hintPath && hintPath.length > 1) {
      ctx.strokeStyle = 'rgba(255, 210, 0, 0.72)';
      ctx.lineWidth = Math.max(3, cell * 0.16);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      hintPath.forEach(([x, y], i) => {
        const cx = ox + (x + 0.5) * cell, cy = oy + (y + 0.5) * cell;
        if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
    }

    // Walls
    ctx.strokeStyle = '#6272a4';
    ctx.lineWidth = Math.max(2, cell * 0.09);
    ctx.lineCap = 'square';
    ctx.beginPath();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const x1 = ox + x * cell, y1 = oy + y * cell;
        const w = walls[y][x];
        if (w & 1) { ctx.moveTo(x1, y1); ctx.lineTo(x1 + cell, y1); }
        if (w & 2) { ctx.moveTo(x1 + cell, y1); ctx.lineTo(x1 + cell, y1 + cell); }
        if (w & 4) { ctx.moveTo(x1, y1 + cell); ctx.lineTo(x1 + cell, y1 + cell); }
        if (w & 8) { ctx.moveTo(x1, y1); ctx.lineTo(x1, y1 + cell); }
      }
    }
    ctx.stroke();

    // Goal exit
    const gcx = ox + (gx + 0.5) * cell, gcy = oy + (gy + 0.5) * cell;
    ctx.fillStyle = '#6bcb77';
    ctx.shadowColor = '#6bcb77';
    ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.roundRect(gcx - cell * 0.28, gcy - cell * 0.28, cell * 0.56, cell * 0.56, 6); ctx.fill();
    ctx.shadowBlur = 0;

    // Player
    const pcx = ox + (px + 0.5) * cell, pcy = oy + (py + 0.5) * cell;
    ctx.fillStyle = '#b44cff';
    ctx.shadowColor = '#b44cff';
    ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(pcx, pcy, cell * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }

  document.addEventListener('keydown', (e) => {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    const m = { ArrowUp: [0,-1], KeyW: [0,-1], ArrowDown: [0,1], KeyS: [0,1], ArrowLeft: [-1,0], KeyA: [-1,0], ArrowRight: [1,0], KeyD: [1,0] }[e.code];
    if (m) { e.preventDefault(); move(m[0], m[1]); }
  });

  document.querySelectorAll('[data-dpad]').forEach((b) => {
    b.addEventListener('click', () => {
      const m = { up:[0,-1], down:[0,1], left:[-1,0], right:[1,0] }[b.getAttribute('data-dpad')];
      if (m) move(m[0], m[1]);
    });
  });

  let tx = 0, ty = 0;
  canvas.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  canvas.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - tx;
    const dy = e.changedTouches[0].clientY - ty;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1, 0);
    else move(0, dy > 0 ? 1 : -1);
  }, { passive: true });

  document.getElementById('mz-prev').addEventListener('click', () => { if (level > 1) buildMaze(--level); });
  document.getElementById('mz-next').addEventListener('click', () => { if (level < 200) buildMaze(++level); });
  document.getElementById('mz-hint').addEventListener('click', () => { hintPath = solveBFS(); sfx.score(); draw(); });
  document.getElementById('mz-reset').addEventListener('click', () => buildMaze(level));

  buildMaze(level);
})();
