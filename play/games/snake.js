/* Retro Games — Classic Snake (HTML5 Canvas) */
(() => {
  const GAME_ID = 'snake';
  const stage = document.getElementById('game-stage');
  const hud = document.getElementById('game-hud');
  if (!stage || !hud) return;
  const { sfx, getStats, recordResult } = window.ArcadeCore;

  const COLS = 20, ROWS = 20, CELL = 22;
  const SPEEDS = { easy: 155, normal: 112, hard: 76 };
  let speedKey = 'normal';
  let wrapWalls = false;

  hud.innerHTML = `
    <div class="hud-stats">
      <div class="hud-stat"><small>Score</small><span id="sn-score">0</span></div>
      <div class="hud-stat"><small>Best</small><span id="sn-best">${getStats(GAME_ID).best}</span></div>
      <div class="hud-stat"><small>Length</small><span id="sn-len">3</span></div>
    </div>
    <div class="hud-controls">
      <div class="seg-group" role="group" aria-label="Speed">
        <button class="seg-btn" data-spd="easy">Slow</button>
        <button class="seg-btn active" data-spd="normal">Classic</button>
        <button class="seg-btn" data-spd="hard">Turbo</button>
      </div>
      <button class="tool-btn" id="sn-wrap" type="button" aria-pressed="false">Walls: Solid</button>
      <button class="tool-btn" id="sn-pause" type="button">Pause</button>
    </div>`;

  const canvas = document.createElement('canvas');
  canvas.width = COLS * CELL;
  canvas.height = ROWS * CELL;
  canvas.className = 'game-canvas';
  canvas.setAttribute('aria-label', 'Snake game canvas');
  canvas.style.width = 'min(440px, 100%)';
  canvas.style.height = 'auto';
  stage.innerHTML = '';
  stage.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const overlay = document.createElement('div');
  overlay.className = 'stage-overlay';
  stage.appendChild(overlay);

  let snake, dir, nextDir, food, bonusFood, score, eatenCount, particles, state = 'ready', timerId = null, pulse = 0;

  function randEmpty() {
    while (true) {
      const p = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
      if (!snake.some((s) => s.x === p.x && s.y === p.y) && (!food || p.x !== food.x || p.y !== food.y)) return p;
    }
  }

  function reset() {
    snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    dir = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    score = 0;
    eatenCount = 0;
    bonusFood = null;
    particles = [];
    food = randEmpty();
    document.getElementById('sn-score').textContent = '0';
    document.getElementById('sn-len').textContent = '3';
    draw();
  }

  function spawnParticles(gx, gy, color) {
    const cx = gx * CELL + CELL / 2, cy = gy * CELL + CELL / 2;
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10;
      particles.push({ x: cx, y: cy, vx: Math.cos(a) * (2 + Math.random() * 2.5), vy: Math.sin(a) * (2 + Math.random() * 2.5), life: 1, color });
    }
  }

  function showOverlay(title, desc, btnText) {
    overlay.style.display = 'flex';
    overlay.innerHTML = `<h2>${title}</h2>${state === 'over' ? `<div class="overlay-score">${score} PTS</div>` : ''}<p>${desc}</p><button class="btn btn-play" id="sn-go" type="button">${btnText}</button>`;
    overlay.querySelector('#sn-go').addEventListener('click', start);
  }

  function startLoop() {
    clearInterval(timerId);
    timerId = setInterval(step, SPEEDS[speedKey]);
  }

  function start() {
    reset();
    state = 'playing';
    overlay.style.display = 'none';
    document.getElementById('sn-pause').textContent = 'Pause';
    sfx.tap();
    startLoop();
  }

  function gameOver() {
    clearInterval(timerId);
    state = 'over';
    sfx.fail();
    const s = recordResult(GAME_ID, { score, result: score >= 10 ? 'win' : 'loss' });
    document.getElementById('sn-best').textContent = String(s.best);
    showOverlay('Game Over', `Length reached: <strong>${snake.length}</strong> · Best: <strong>${s.best}</strong>`, 'Play Again');
  }

  function step() {
    if (state !== 'playing') return;
    dir = nextDir;
    let hx = snake[0].x + dir.x;
    let hy = snake[0].y + dir.y;
    if (wrapWalls) {
      hx = (hx + COLS) % COLS;
      hy = (hy + ROWS) % ROWS;
    } else if (hx < 0 || hx >= COLS || hy < 0 || hy >= ROWS) {
      return gameOver();
    }
    if (snake.some((s) => s.x === hx && s.y === hy)) return gameOver();

    snake.unshift({ x: hx, y: hy });
    let ate = false;
    if (hx === food.x && hy === food.y) {
      ate = true;
      eatenCount += 1;
      score += 10;
      spawnParticles(hx, hy, '#ff4d6d');
      sfx.eat();
      food = randEmpty();
      if (eatenCount % 5 === 0) bonusFood = Object.assign(randEmpty(), { ttl: 38 });
    } else if (bonusFood && hx === bonusFood.x && hy === bonusFood.y) {
      ate = true;
      score += 30;
      spawnParticles(hx, hy, '#ffd200');
      sfx.score();
      bonusFood = null;
    }
    if (!ate) snake.pop();

    if (bonusFood) {
      bonusFood.ttl -= 1;
      if (bonusFood.ttl <= 0) bonusFood = null;
    }
    document.getElementById('sn-score').textContent = String(score);
    document.getElementById('sn-len').textContent = String(snake.length);
  }

  function draw() {
    pulse += 0.12;
    ctx.fillStyle = '#090c18';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Checker subtle arcade board
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#0d1122' : '#0a0e1d';
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }

    // Apple
    const fx = food.x * CELL + CELL / 2, fy = food.y * CELL + CELL / 2;
    const ar = (CELL * 0.36) + Math.sin(pulse) * 1.4;
    ctx.shadowColor = '#ff4d6d';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.arc(fx, fy, ar, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#6bcb77';
    ctx.fillRect(fx, fy - ar - 3, 4, 5);

    // Golden bonus berry
    if (bonusFood) {
      const bx = bonusFood.x * CELL + CELL / 2, by = bonusFood.y * CELL + CELL / 2;
      ctx.shadowColor = '#ffd200';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#ffd200';
      ctx.beginPath(); ctx.arc(bx, by, CELL * 0.38, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Snake segments
    snake.forEach((seg, i) => {
      const px = seg.x * CELL + 1.5, py = seg.y * CELL + 1.5, sz = CELL - 3;
      const ratio = 1 - i / (snake.length + 6);
      ctx.fillStyle = i === 0 ? '#4ecdc4' : `rgba(107, 203, 119, ${Math.max(0.42, ratio)})`;
      if (i === 0) {
        ctx.shadowColor = '#4ecdc4';
        ctx.shadowBlur = 10;
      }
      ctx.beginPath();
      ctx.roundRect(px, py, sz, sz, i === 0 ? 7 : 5);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (i === 0) {
        ctx.fillStyle = '#080a12';
        const ex1 = dir.x === 1 ? px + 12 : dir.x === -1 ? px + 4 : px + 5;
        const ey1 = dir.y === 1 ? py + 12 : dir.y === -1 ? py + 4 : py + 5;
        ctx.beginPath(); ctx.arc(ex1, ey1, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(dir.x !== 0 ? ex1 : ex1 + 9, dir.y !== 0 ? ey1 : ey1 + 9, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    });

    // Particles
    particles.forEach((p) => {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.08;
    });
    ctx.globalAlpha = 1;
    particles = particles.filter((p) => p.life > 0);
    requestAnimationFrame(draw);
  }

  function setDir(dx, dy) {
    if (dx === -dir.x && dy === -dir.y) return;
    nextDir = { x: dx, y: dy };
    if (state === 'ready') start();
  }

  document.addEventListener('keydown', (e) => {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    const map = {
      ArrowUp: [0, -1], KeyW: [0, -1],
      ArrowDown: [0, 1], KeyS: [0, 1],
      ArrowLeft: [-1, 0], KeyA: [-1, 0],
      ArrowRight: [1, 0], KeyD: [1, 0],
    };
    if (map[e.code]) {
      e.preventDefault();
      setDir(map[e.code][0], map[e.code][1]);
    } else if (e.code === 'Space' && state !== 'playing') {
      e.preventDefault();
      start();
    }
  });

  // Swipe support
  let tx = 0, ty = 0;
  canvas.addEventListener('touchstart', (e) => {
    tx = e.touches[0].clientX;
    ty = e.touches[0].clientY;
  }, { passive: true });
  canvas.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - tx;
    const dy = e.changedTouches[0].clientY - ty;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? 1 : -1, 0);
    else setDir(0, dy > 0 ? 1 : -1);
  }, { passive: true });

  // D-Pad hook
  document.querySelectorAll('[data-dpad]').forEach((b) => {
    b.addEventListener('click', () => {
      const m = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[b.getAttribute('data-dpad')];
      if (m) setDir(m[0], m[1]);
    });
  });

  hud.querySelectorAll('[data-spd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      speedKey = btn.getAttribute('data-spd');
      hud.querySelectorAll('[data-spd]').forEach((b) => b.classList.toggle('active', b === btn));
      if (state === 'playing') startLoop();
    });
  });

  document.getElementById('sn-wrap').addEventListener('click', (e) => {
    wrapWalls = !wrapWalls;
    e.currentTarget.setAttribute('aria-pressed', String(wrapWalls));
    e.currentTarget.textContent = wrapWalls ? 'Walls: Wrap' : 'Walls: Solid';
  });

  document.getElementById('sn-pause').addEventListener('click', (e) => {
    if (state === 'playing') {
      state = 'paused';
      e.currentTarget.textContent = 'Resume';
      showOverlay('Paused', 'Take a breath. Resume when ready.', 'Resume');
      overlay.querySelector('#sn-go').onclick = () => {
        state = 'playing';
        overlay.style.display = 'none';
        e.target.textContent = 'Pause';
      };
    } else if (state === 'paused') {
      state = 'playing';
      overlay.style.display = 'none';
      e.currentTarget.textContent = 'Pause';
    }
  });

  reset();
  showOverlay('Ready to Slither?', 'Use <span class="kbd">Arrow Keys</span>, <span class="kbd">WASD</span>, swipe, or the D-pad below. Golden berries grant <strong>+30 bonus</strong>!', 'Start Snake');
})();
