/* Retro Games — Flappy Bird (HTML5 Canvas) */
(() => {
  const GAME_ID = 'flappy-bird';
  const stage = document.getElementById('game-stage');
  const hud = document.getElementById('game-hud');
  if (!stage || !hud) return;
  const { sfx, getStats, recordResult } = window.ArcadeCore;

  const DIFFS = {
    easy: { label: 'Easy', gap: 158, speed: 150, gravity: 980, jump: -345 },
    normal: { label: 'Normal', gap: 132, speed: 185, gravity: 1120, jump: -365 },
    hard: { label: 'Hard', gap: 110, speed: 225, gravity: 1280, jump: -390 },
  };
  let diff = 'normal';
  const W = 400, H = 540, GROUND_H = 68;
  const BIRD_X = 112, BIRD_R = 16;

  // Load sprites from local optimized assets
  const bird1 = new Image(), bird2 = new Image();
  bird1.src = '../../assets/sprites/fb_bird1.webp';
  bird2.src = '../../assets/sprites/fb_bird2.webp';

  hud.innerHTML = `
    <div class="hud-stats">
      <div class="hud-stat"><small>Score</small><span id="fb-score">0</span></div>
      <div class="hud-stat"><small>Best</small><span id="fb-best">${getStats(GAME_ID).best}</span></div>
    </div>
    <div class="hud-controls">
      <div class="seg-group" role="group" aria-label="Difficulty">
        ${Object.entries(DIFFS).map(([k, v]) => `<button class="seg-btn ${k === diff ? 'active' : ''}" data-diff="${k}">${v.label}</button>`).join('')}
      </div>
      <button class="tool-btn" id="fb-reset" type="button">Restart</button>
    </div>`;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.className = 'game-canvas';
  canvas.setAttribute('aria-label', 'Flappy Bird game canvas');
  canvas.style.width = 'min(400px, 100%)';
  canvas.style.height = 'auto';
  stage.innerHTML = '';
  stage.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const overlay = document.createElement('div');
  overlay.className = 'stage-overlay';
  stage.appendChild(overlay);

  let state = 'ready'; // ready | playing | over
  let y = H / 2 - 40, vy = 0, score = 0, best = getStats(GAME_ID).best;
  let pipes = [], spawnTimer = 0, groundX = 0, animT = 0, lastTs = 0, rafId = 0;

  function showReady() {
    overlay.style.display = 'flex';
    overlay.innerHTML = `
      <h2>Tap to Fly</h2>
      <p>Press <span class="kbd">Space</span>, <span class="kbd">↑</span>, or tap the canvas to flap through the neon pipes.</p>
      <button class="btn btn-play" id="fb-start" type="button">Start Flying</button>`;
    overlay.querySelector('#fb-start').addEventListener('click', (e) => {
      e.stopPropagation();
      startGame(true);
    });
  }

  function showOver() {
    const medal = score >= 40 ? 'Platinum' : score >= 25 ? 'Gold' : score >= 12 ? 'Silver' : score >= 5 ? 'Bronze' : 'Try Again';
    overlay.style.display = 'flex';
    overlay.innerHTML = `
      <h2>Game Over</h2>
      <div class="overlay-score">${score} PTS</div>
      <p>Medal: <strong>${medal}</strong> · Best: <strong>${best}</strong></p>
      <button class="btn btn-play" id="fb-retry" type="button">Play Again</button>`;
    overlay.querySelector('#fb-retry').addEventListener('click', (e) => {
      e.stopPropagation();
      startGame(true);
    });
  }

  function resetWorld() {
    y = H / 2 - 40;
    vy = 0;
    score = 0;
    pipes = [];
    spawnTimer = 0.25;
    document.getElementById('fb-score').textContent = '0';
  }

  function startGame(withFlap = false) {
    resetWorld();
    state = 'playing';
    overlay.style.display = 'none';
    if (withFlap) flap();
    lastTs = performance.now();
  }

  function flap() {
    if (state === 'ready') {
      startGame(true);
      return;
    }
    if (state === 'over') return;
    vy = DIFFS[diff].jump;
    sfx.flap();
  }

  function spawnPipe() {
    const gap = DIFFS[diff].gap;
    const minTop = 58;
    const maxTop = H - GROUND_H - gap - 58;
    const topH = Math.floor(minTop + Math.random() * Math.max(40, maxTop - minTop));
    pipes.push({ x: W + 20, w: 62, topH, gap, passed: false });
  }

  function endGame() {
    if (state === 'over') return;
    state = 'over';
    sfx.fail();
    const updated = recordResult(GAME_ID, { score, result: score > 0 ? 'played' : 'loss' });
    best = updated.best;
    document.getElementById('fb-best').textContent = String(best);
    showOver();
  }

  function update(dt) {
    const cfg = DIFFS[diff];
    animT += dt;
    if (state === 'ready') {
      y = H / 2 - 40 + Math.sin(animT * 3.4) * 10;
      groundX = (groundX - cfg.speed * 0.45 * dt) % 36;
      return;
    }
    if (state !== 'playing') return;

    groundX = (groundX - cfg.speed * dt) % 36;
    vy += cfg.gravity * dt;
    y += vy * dt;

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnPipe();
      spawnTimer = Math.max(1.25, 290 / cfg.speed);
    }

    for (const p of pipes) {
      p.x -= cfg.speed * dt;
      if (!p.passed && p.x + p.w < BIRD_X) {
        p.passed = true;
        score += 1;
        document.getElementById('fb-score').textContent = String(score);
        sfx.score();
      }
      // Hit check with slight forgiving hitbox
      const hitX = BIRD_X + BIRD_R - 4 > p.x && BIRD_X - BIRD_R + 4 < p.x + p.w;
      const hitY = y - BIRD_R + 4 < p.topH || y + BIRD_R - 4 > p.topH + p.gap;
      if (hitX && hitY) endGame();
    }
    pipes = pipes.filter((p) => p.x + p.w > -20);

    if (y + BIRD_R >= H - GROUND_H) {
      y = H - GROUND_H - BIRD_R;
      endGame();
    }
    if (y - BIRD_R < 0) {
      y = BIRD_R;
      vy = 0;
    }
  }

  function draw() {
    // Deep arcade night sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H - GROUND_H);
    sky.addColorStop(0, '#09112b');
    sky.addColorStop(0.65, '#13244f');
    sky.addColorStop(1, '#1a3a64');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Subtle stars & pixel grid
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 73) % W);
      const sy = ((i * 41) % 240) + 18;
      ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.5, i % 3 === 0 ? 2 : 1.5);
    }
    ctx.strokeStyle = 'rgba(78,205,196,0.06)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < W; gx += 32) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H - GROUND_H); ctx.stroke();
    }

    // Parallax city skyline
    ctx.fillStyle = '#0d1a38';
    const bld = [46, 82, 58, 96, 68, 110, 52, 74, 88, 60];
    bld.forEach((bh, i) => {
      const bx = i * 44;
      ctx.fillRect(bx, H - GROUND_H - bh, 40, bh);
    });

    // Neon Pipes
    for (const p of pipes) {
      const grad = ctx.createLinearGradient(p.x, 0, p.x + p.w, 0);
      grad.addColorStop(0, '#1e8449');
      grad.addColorStop(0.35, '#6bcb77');
      grad.addColorStop(1, '#145a32');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#072215';
      ctx.lineWidth = 2;

      // Top pipe
      ctx.fillRect(p.x, 0, p.w, p.topH);
      ctx.strokeRect(p.x, -2, p.w, p.topH + 2);
      ctx.fillRect(p.x - 5, p.topH - 22, p.w + 10, 22);
      ctx.strokeRect(p.x - 5, p.topH - 22, p.w + 10, 22);

      // Bottom pipe
      const by = p.topH + p.gap;
      const bh = H - GROUND_H - by;
      ctx.fillRect(p.x, by, p.w, bh);
      ctx.strokeRect(p.x, by, p.w, bh + 2);
      ctx.fillRect(p.x - 5, by, p.w + 10, 22);
      ctx.strokeRect(p.x - 5, by, p.w + 10, 22);
    }

    // Ground
    ctx.fillStyle = '#181c36';
    ctx.fillRect(0, H - GROUND_H, W, GROUND_H);
    ctx.fillStyle = '#4ecdc4';
    ctx.fillRect(0, H - GROUND_H, W, 5);
    ctx.fillStyle = '#252b4d';
    for (let x = groundX - 36; x < W + 36; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, H - GROUND_H + 5);
      ctx.lineTo(x + 18, H - GROUND_H + 5);
      ctx.lineTo(x + 6, H);
      ctx.lineTo(x - 12, H);
      ctx.closePath();
      ctx.fill();
    }

    // Bird
    ctx.save();
    ctx.translate(BIRD_X, y);
    const angle = Math.max(-0.52, Math.min(1.15, vy / 520));
    ctx.rotate(angle);
    const sprite = (Math.floor(animT * 9) % 2 === 0 || vy < -80) ? bird1 : bird2;
    if (sprite.complete && sprite.naturalWidth > 0) {
      ctx.drawImage(sprite, -22, -18, 44, 36);
    } else {
      ctx.fillStyle = '#ffd200';
      ctx.beginPath(); ctx.arc(0, 0, BIRD_R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff6b35';
      ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(22, 3); ctx.lineTo(10, 8); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(6, -5, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.arc(8, -5, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Live floating score
    if (state === 'playing') {
      ctx.font = 'bold 34px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillText(String(score), W / 2 + 2, 54);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(String(score), W / 2, 52);
    }
  }

  function loop(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000 || 0.016));
    lastTs = ts;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    flap();
  });

  document.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) {
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      e.preventDefault();
      if (state === 'over') startGame(true);
      else flap();
    }
  });

  hud.querySelectorAll('[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      diff = btn.getAttribute('data-diff');
      hud.querySelectorAll('[data-diff]').forEach((b) => b.classList.toggle('active', b === btn));
      state = 'ready';
      resetWorld();
      showReady();
    });
  });

  document.getElementById('fb-reset').addEventListener('click', () => {
    state = 'ready';
    resetWorld();
    showReady();
  });

  showReady();
  lastTs = performance.now();
  rafId = requestAnimationFrame(loop);
})();
