/* Retro Games — Tower of Hanoi (3 to 7 Disks + Undo + Auto-Solve) */
(() => {
  const GAME_ID = 'tower-of-hanoi';
  const stage = document.getElementById('game-stage');
  const hud = document.getElementById('game-hud');
  if (!stage || !hud) return;
  const { sfx, recordResult, toast } = window.ArcadeCore;

  const COLORS = ['#ff4d6d', '#ff6b35', '#ffd200', '#6bcb77', '#4ecdc4', '#38bdf8', '#b44cff'];
  let nDisks = 4, pegs, selected = null, moves = 0, history = [], solveTimer = null, won = false;

  hud.innerHTML = `
    <div class="hud-stats">
      <div class="hud-stat"><small>Moves</small><span id="hn-moves">0</span></div>
      <div class="hud-stat"><small>Optimal</small><span id="hn-opt">15</span></div>
      <div class="hud-stat"><small>Disks</small><span id="hn-n">${nDisks}</span></div>
    </div>
    <div class="hud-controls">
      <div class="seg-group" role="group" aria-label="Disk count">
        ${[3,4,5,6,7].map((n) => `<button class="seg-btn ${n === nDisks ? 'active' : ''}" data-n="${n}">${n}</button>`).join('')}
      </div>
      <button class="tool-btn" id="hn-undo" type="button" disabled>Undo</button>
      <button class="tool-btn" id="hn-solve" type="button">Auto Solve</button>
      <button class="tool-btn" id="hn-reset" type="button">Reset</button>
    </div>`;

  const wrap = document.createElement('div');
  wrap.className = 'hanoi-stage';
  const pegsEl = document.createElement('div');
  pegsEl.className = 'hanoi-pegs';
  const msgEl = document.createElement('div');
  msgEl.style.cssText = 'text-align:center;color:#b8c0e0;font-size:0.9rem;min-height:22px;';
  wrap.appendChild(pegsEl);
  wrap.appendChild(msgEl);
  stage.innerHTML = '';
  stage.appendChild(wrap);

  function stopSolve() {
    if (solveTimer) {
      clearInterval(solveTimer);
      solveTimer = null;
      document.getElementById('hn-solve').textContent = 'Auto Solve';
    }
  }

  function reset() {
    stopSolve();
    pegs = [Array.from({ length: nDisks }, (_, i) => nDisks - i), [], []];
    selected = null;
    moves = 0;
    history = [];
    won = false;
    msgEl.textContent = 'Tap a tower to lift the top disk, then tap another tower to place it.';
    render();
  }

  function render() {
    pegsEl.innerHTML = '';
    ['A', 'B', 'C'].forEach((lbl, idx) => {
      const pEl = document.createElement('div');
      pEl.className = 'hanoi-peg' + (selected === idx ? ' selected' : '');
      pEl.setAttribute('data-label', lbl);
      pEl.setAttribute('role', 'button');
      pEl.setAttribute('tabindex', '0');
      pEl.setAttribute('aria-label', `Tower ${lbl}, ${pegs[idx].length} disks`);
      pegs[idx].forEach((d, di) => {
        const disk = document.createElement('div');
        disk.className = 'hanoi-disk' + (selected === idx && di === pegs[idx].length - 1 ? ' lift' : '');
        const pct = 28 + (d / nDisks) * 66;
        disk.style.width = `${pct}%`;
        disk.style.background = `linear-gradient(180deg, ${COLORS[(d - 1) % COLORS.length]}, ${COLORS[(d - 1) % COLORS.length]}bb)`;
        pEl.appendChild(disk);
      });
      pEl.addEventListener('click', () => clickPeg(idx));
      pEl.addEventListener('keydown', (e) => {
        if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); clickPeg(idx); }
      });
      pegsEl.appendChild(pEl);
    });
    document.getElementById('hn-moves').textContent = String(moves);
    document.getElementById('hn-opt').textContent = String((1 << nDisks) - 1);
    document.getElementById('hn-n').textContent = String(nDisks);
    document.getElementById('hn-undo').disabled = history.length === 0 || Boolean(solveTimer);
  }

  function tryMove(from, to, isAuto = false) {
    if (from === to || !pegs[from].length) return false;
    const d = pegs[from][pegs[from].length - 1];
    const topTo = pegs[to][pegs[to].length - 1];
    if (topTo !== undefined && topTo < d) {
      if (!isAuto) { sfx.fail(); toast('Cannot place a larger disk on a smaller one!'); }
      return false;
    }
    if (!isAuto) history.push([from, to]);
    pegs[from].pop();
    pegs[to].push(d);
    moves += 1;
    sfx.tap();
    if (pegs[2].length === nDisks || pegs[1].length === nDisks) {
      won = true;
      stopSolve();
      sfx.win();
      const opt = (1 << nDisks) - 1;
      msgEl.innerHTML = `<strong style="color:#ffd200">Solved in ${moves} moves!</strong> Optimal is ${opt}.`;
      if (!isAuto) recordResult(GAME_ID, { score: moves, result: 'win', lowerIsBetter: true });
    }
    return true;
  }

  function clickPeg(idx) {
    if (solveTimer || won) return;
    if (selected === null) {
      if (!pegs[idx].length) return;
      selected = idx;
      sfx.tap();
    } else if (selected === idx) {
      selected = null;
    } else {
      tryMove(selected, idx, false);
      selected = null;
    }
    render();
  }

  function autoSolve() {
    if (solveTimer) return stopSolve();
    reset();
    const queue = [];
    const build = (n, a, c, b) => {
      if (n === 0) return;
      build(n - 1, a, b, c);
      queue.push([a, c]);
      build(n - 1, b, c, a);
    };
    build(nDisks, 0, 2, 1);
    document.getElementById('hn-solve').textContent = 'Stop';
    msgEl.textContent = `Showing optimal ${queue.length}-move solution…`;
    let i = 0;
    solveTimer = setInterval(() => {
      if (i >= queue.length) return stopSolve();
      const [f, t] = queue[i++];
      tryMove(f, t, true);
      render();
    }, nDisks >= 6 ? 130 : 280);
  }

  hud.querySelectorAll('[data-n]').forEach((btn) => {
    btn.addEventListener('click', () => {
      nDisks = Number(btn.getAttribute('data-n'));
      hud.querySelectorAll('[data-n]').forEach((b) => b.classList.toggle('active', b === btn));
      reset();
    });
  });
  document.getElementById('hn-undo').addEventListener('click', () => {
    if (!history.length) return;
    const [from, to] = history.pop();
    pegs[from].push(pegs[to].pop());
    moves = Math.max(0, moves - 1);
    won = false;
    render();
  });
  document.getElementById('hn-reset').addEventListener('click', reset);
  document.getElementById('hn-solve').addEventListener('click', autoSolve);

  reset();
})();
