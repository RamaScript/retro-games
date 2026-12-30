/* Retro Games — 2048 Number Merge Puzzle */
(() => {
  const GAME_ID = '2048';
  const stage = document.getElementById('game-stage');
  const hud = document.getElementById('game-hud');
  if (!stage || !hud) return;
  const { sfx, getStats, recordResult, toast } = window.ArcadeCore;

  hud.innerHTML = `
    <div class="hud-stats">
      <div class="hud-stat"><small>Score</small><span id="g2-score">0</span></div>
      <div class="hud-stat"><small>Best</small><span id="g2-best">${getStats(GAME_ID).best}</span></div>
    </div>
    <div class="hud-controls">
      <button class="tool-btn" id="g2-undo" type="button" disabled>Undo</button>
      <button class="tool-btn" id="g2-new" type="button">New Game</button>
    </div>`;

  const boardEl = document.createElement('div');
  boardEl.className = 'board-2048';
  boardEl.setAttribute('aria-label', '2048 puzzle grid');
  stage.innerHTML = '';
  stage.appendChild(boardEl);

  const overlay = document.createElement('div');
  overlay.className = 'stage-overlay';
  overlay.style.display = 'none';
  stage.appendChild(overlay);

  let grid, score, prevState = null, wonShown = false, over = false;
  let best = getStats(GAME_ID).best;

  function emptyGrid() {
    return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  }

  function cloneGrid(g) {
    return g.map((r) => r.slice());
  }

  function addTile() {
    const empties = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (grid[r][c] === 0) empties.push([r, c]);
      }
    }
    if (!empties.length) return false;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    grid[r][c] = Math.random() < 0.9 ? 2 : 4;
    return [r, c];
  }

  function slideLine(line) {
    const nz = line.filter((v) => v !== 0);
    const out = [];
    let gained = 0;
    for (let i = 0; i < nz.length; i++) {
      if (i + 1 < nz.length && nz[i] === nz[i + 1]) {
        const val = nz[i] * 2;
        out.push(val);
        gained += val;
        i++;
      } else {
        out.push(nz[i]);
      }
    }
    while (out.length < 4) out.push(0);
    return { out, gained };
  }

  function canMove() {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (grid[r][c] === 0) return true;
        if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
        if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
      }
    }
    return false;
  }

  function render(popPos = null) {
    boardEl.innerHTML = '';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const v = grid[r][c];
        const tile = document.createElement('div');
        tile.className = 'tile-2048' + (popPos && popPos[0] === r && popPos[1] === c ? ' pop' : '');
        if (v > 0) {
          tile.setAttribute('data-v', v >= 4096 ? '4096' : String(v));
          tile.textContent = String(v);
        }
        boardEl.appendChild(tile);
      }
    }
    document.getElementById('g2-score').textContent = String(score);
    if (score > best) {
      best = score;
      document.getElementById('g2-best').textContent = String(best);
    }
    document.getElementById('g2-undo').disabled = !prevState;
  }

  function move(dir) {
    if (over) return;
    const before = cloneGrid(grid);
    const beforeScore = score;
    let moved = false;
    let totalGain = 0;

    for (let i = 0; i < 4; i++) {
      let line;
      if (dir === 'left') line = grid[i].slice();
      if (dir === 'right') line = grid[i].slice().reverse();
      if (dir === 'up') line = [0, 1, 2, 3].map((r) => grid[r][i]);
      if (dir === 'down') line = [3, 2, 1, 0].map((r) => grid[r][i]);

      const { out, gained } = slideLine(line);
      totalGain += gained;
      if (dir === 'right') out.reverse();
      if (dir === 'down') out.reverse();

      for (let j = 0; j < 4; j++) {
        if (dir === 'left' || dir === 'right') {
          if (grid[i][j] !== out[j]) moved = true;
          grid[i][j] = out[j];
        } else {
          if (grid[j][i] !== out[j]) moved = true;
          grid[j][i] = out[j];
        }
      }
    }

    if (!moved) return;
    prevState = { grid: before, score: beforeScore };
    score += totalGain;
    if (totalGain > 0) sfx.merge(); else sfx.tap();
    const pos = addTile();
    render(pos);

    if (!wonShown && grid.flat().includes(2048)) {
      wonShown = true;
      sfx.win();
      recordResult(GAME_ID, { score, result: 'win' });
      overlay.style.display = 'flex';
      overlay.innerHTML = `<h2>You Hit 2048!</h2><div class="overlay-score">${score} PTS</div><p>Amazing merge run! Keep going for 4096 or start fresh.</p><div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><button class="btn btn-play" id="g2-keep" type="button">Keep Playing</button><button class="btn btn-secondary" id="g2-restart" type="button">New Game</button></div>`;
      overlay.querySelector('#g2-keep').onclick = () => { overlay.style.display = 'none'; };
      overlay.querySelector('#g2-restart').onclick = newGame;
      return;
    }

    if (!canMove()) {
      over = true;
      sfx.fail();
      const s = recordResult(GAME_ID, { score, result: wonShown ? 'win' : 'loss' });
      document.getElementById('g2-best').textContent = String(s.best);
      overlay.style.display = 'flex';
      overlay.innerHTML = `<h2>No Moves Left</h2><div class="overlay-score">${score} PTS</div><p>Highest tile: <strong>${Math.max(...grid.flat())}</strong> · Best: <strong>${s.best}</strong></p><button class="btn btn-play" id="g2-retry" type="button">Try Again</button>`;
      overlay.querySelector('#g2-retry').onclick = newGame;
    }
  }

  function newGame() {
    grid = emptyGrid();
    score = 0;
    prevState = null;
    wonShown = false;
    over = false;
    overlay.style.display = 'none';
    addTile();
    addTile();
    render();
  }

  document.getElementById('g2-new').addEventListener('click', newGame);
  document.getElementById('g2-undo').addEventListener('click', () => {
    if (!prevState) return;
    grid = prevState.grid;
    score = prevState.score;
    prevState = null;
    over = false;
    overlay.style.display = 'none';
    render();
    toast('Undid last move');
  });

  document.addEventListener('keydown', (e) => {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    const map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
    if (map[e.code]) {
      e.preventDefault();
      move(map[e.code]);
    }
  });

  let tx = 0, ty = 0;
  boardEl.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  boardEl.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - tx;
    const dy = e.changedTouches[0].clientY - ty;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  }, { passive: true });

  document.querySelectorAll('[data-dpad]').forEach((b) => {
    b.addEventListener('click', () => move(b.getAttribute('data-dpad')));
  });

  newGame();
})();
