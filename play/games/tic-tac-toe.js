/* Retro Games — Tic Tac Toe (Unbeatable Minimax AI + Local 2-Player) */
(() => {
  const GAME_ID = 'tic-tac-toe';
  const stage = document.getElementById('game-stage');
  const hud = document.getElementById('game-hud');
  if (!stage || !hud) return;
  const { sfx, recordResult } = window.ArcadeCore;

  const WINS = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  let mode = 'hard'; // 2p | easy | hard
  let board = Array(9).fill(''), turn = 'X', active = true;
  let score = { X: 0, D: 0, O: 0 };

  hud.innerHTML = `
    <div class="hud-stats">
      <div class="hud-stat"><small>X Wins</small><span id="tt-x">0</span></div>
      <div class="hud-stat"><small>Draws</small><span id="tt-d">0</span></div>
      <div class="hud-stat"><small id="tt-o-lbl">AI (O)</small><span id="tt-o">0</span></div>
    </div>
    <div class="hud-controls">
      <div class="seg-group" role="group" aria-label="Mode">
        <button class="seg-btn active" data-mode="hard">Unbeatable AI</button>
        <button class="seg-btn" data-mode="easy">Easy AI</button>
        <button class="seg-btn" data-mode="2p">2 Players</button>
      </div>
      <button class="tool-btn" id="tt-reset" type="button">New Round</button>
    </div>`;

  const statusEl = document.createElement('div');
  statusEl.style.cssText = 'font-weight:700;font-size:1rem;color:#f4f6ff;margin-bottom:14px;font-family:"Space Grotesk",sans-serif;';
  const boardEl = document.createElement('div');
  boardEl.className = 'ttt-board';
  stage.innerHTML = '';
  stage.appendChild(statusEl);
  stage.appendChild(boardEl);

  function checkWinner(b) {
    for (const line of WINS) {
      const [a, c, d] = line;
      if (b[a] && b[a] === b[c] && b[a] === b[d]) return { winner: b[a], line };
    }
    return b.every(Boolean) ? { winner: 'D', line: [] } : null;
  }

  function minimax(b, isMax, depth) {
    const res = checkWinner(b);
    if (res) {
      if (res.winner === 'O') return 10 - depth;
      if (res.winner === 'X') return depth - 10;
      return 0;
    }
    let best = isMax ? -Infinity : Infinity;
    for (let i = 0; i < 9; i++) {
      if (!b[i]) {
        b[i] = isMax ? 'O' : 'X';
        const val = minimax(b, !isMax, depth + 1);
        b[i] = '';
        best = isMax ? Math.max(best, val) : Math.min(best, val);
      }
    }
    return best;
  }

  function aiPick() {
    const empties = board.map((v, i) => v ? -1 : i).filter((i) => i >= 0);
    if (!empties.length) return -1;
    if (mode === 'easy') return empties[Math.floor(Math.random() * empties.length)];
    let bestScore = -Infinity, move = empties[0];
    for (const i of empties) {
      board[i] = 'O';
      const val = minimax(board, false, 0);
      board[i] = '';
      if (val > bestScore) { bestScore = val; move = i; }
    }
    return move;
  }

  function render(winLine = []) {
    boardEl.innerHTML = '';
    board.forEach((v, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ttt-cell' + (v ? ` ${v.toLowerCase()}` : '') + (winLine.includes(i) ? ' win' : '');
      btn.textContent = v;
      btn.disabled = Boolean(v) || !active;
      btn.setAttribute('aria-label', `Cell ${i + 1}${v ? ', ' + v : ''}`);
      btn.addEventListener('click', () => play(i));
      boardEl.appendChild(btn);
    });
    document.getElementById('tt-x').textContent = String(score.X);
    document.getElementById('tt-d').textContent = String(score.D);
    document.getElementById('tt-o').textContent = String(score.O);
  }

  function finish(res) {
    active = false;
    score[res.winner] += 1;
    render(res.line);
    if (res.winner === 'D') {
      statusEl.textContent = "It's a Draw!";
      sfx.tap();
      recordResult(GAME_ID, { score: 0, result: 'draw' });
    } else {
      const isHumanWin = res.winner === 'X' || mode === '2p';
      statusEl.textContent = mode === '2p' ? `Player ${res.winner} wins!` : (res.winner === 'X' ? 'You beat the AI!' : 'AI wins this round!');
      if (isHumanWin) sfx.win(); else sfx.fail();
      recordResult(GAME_ID, { score: res.winner === 'X' ? 1 : 0, result: res.winner === 'X' ? 'win' : 'loss' });
    }
  }

  function play(i) {
    if (!active || board[i]) return;
    board[i] = turn;
    sfx.tap();
    const res = checkWinner(board);
    if (res) return finish(res);
    turn = turn === 'X' ? 'O' : 'X';
    statusEl.textContent = mode === '2p' ? `Player ${turn}'s turn` : (turn === 'X' ? 'Your turn (X)' : 'AI thinking…');
    render();
    if (mode !== '2p' && turn === 'O' && active) {
      setTimeout(() => {
        if (!active) return;
        const m = aiPick();
        if (m >= 0) {
          board[m] = 'O';
          sfx.tap();
          const r2 = checkWinner(board);
          if (r2) return finish(r2);
          turn = 'X';
          statusEl.textContent = 'Your turn (X)';
          render();
        }
      }, 260);
    }
  }

  function resetRound() {
    board = Array(9).fill('');
    turn = 'X';
    active = true;
    statusEl.textContent = mode === '2p' ? "Player X's turn" : 'Your turn (X)';
    render();
  }

  hud.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mode = btn.getAttribute('data-mode');
      hud.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b === btn));
      document.getElementById('tt-o-lbl').textContent = mode === '2p' ? 'O Wins' : 'AI (O)';
      score = { X: 0, D: 0, O: 0 };
      resetRound();
    });
  });
  document.getElementById('tt-reset').addEventListener('click', resetRound);
  resetRound();
})();
