/* Retro Games — Classic Sudoku (Generator, Notes, Hint, Undo, Timer) */
(() => {
  const GAME_ID = 'sudoku';
  const stage = document.getElementById('game-stage');
  const hud = document.getElementById('game-hud');
  if (!stage || !hud) return;
  const { sfx, recordResult, toast } = window.ArcadeCore;

  const CLUES = { easy: 38, medium: 31, hard: 25 };
  let diff = 'easy', puzzle, solution, board, notes, selected = null, noteMode = false;
  let mistakes = 0, history = [], seconds = 0, timerId = null, won = false;

  hud.innerHTML = `
    <div class="hud-stats">
      <div class="hud-stat"><small>Time</small><span id="sk-time">00:00</span></div>
      <div class="hud-stat"><small>Mistakes</small><span id="sk-err">0</span></div>
    </div>
    <div class="hud-controls">
      <div class="seg-group" role="group" aria-label="Difficulty">
        <button class="seg-btn active" data-diff="easy">Easy</button>
        <button class="seg-btn" data-diff="medium">Medium</button>
        <button class="seg-btn" data-diff="hard">Hard</button>
      </div>
      <button class="tool-btn" id="sk-notes" type="button" aria-pressed="false">Notes</button>
      <button class="tool-btn" id="sk-hint" type="button">Hint</button>
      <button class="tool-btn" id="sk-undo" type="button">Undo</button>
      <button class="tool-btn" id="sk-new" type="button">New</button>
    </div>`;

  const wrap = document.createElement('div');
  wrap.className = 'sudoku-wrap';
  const boardEl = document.createElement('div');
  boardEl.className = 'sudoku-board';
  const padEl = document.createElement('div');
  padEl.className = 'sdk-pad';
  for (let n = 1; n <= 9; n++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = String(n);
    b.addEventListener('click', () => enterNum(n));
    padEl.appendChild(b);
  }
  const eraseRow = document.createElement('div');
  eraseRow.style.cssText = 'display:flex;gap:10px;';
  const eraseBtn = document.createElement('button');
  eraseBtn.type = 'button';
  eraseBtn.className = 'tool-btn';
  eraseBtn.textContent = 'Erase Cell';
  eraseBtn.addEventListener('click', () => enterNum(0));
  eraseRow.appendChild(eraseBtn);
  wrap.appendChild(boardEl);
  wrap.appendChild(padEl);
  wrap.appendChild(eraseRow);
  stage.innerHTML = '';
  stage.appendChild(wrap);

  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  function valid(b, r, c, num) {
    for (let i = 0; i < 9; i++) if (b[r][i] === num || b[i][c] === num) return false;
    const br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
    for (let rr = br; rr < br + 3; rr++) for (let cc = bc; cc < bc + 3; cc++) if (b[rr][cc] === num) return false;
    return true;
  }

  function fill(b) {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (b[r][c] === 0) {
          for (const n of shuffle([1,2,3,4,5,6,7,8,9])) {
            if (valid(b, r, c, n)) {
              b[r][c] = n;
              if (fill(b)) return true;
              b[r][c] = 0;
            }
          }
          return false;
        }
      }
    }
    return true;
  }

  function newPuzzle() {
    const full = Array.from({ length: 9 }, () => Array(9).fill(0));
    fill(full);
    solution = full.map((r) => r.slice());
    puzzle = full.map((r) => r.slice());
    const coords = shuffle(Array.from({ length: 81 }, (_, i) => [Math.floor(i / 9), i % 9]));
    const removeCount = 81 - CLUES[diff];
    for (let i = 0; i < removeCount; i++) puzzle[coords[i][0]][coords[i][1]] = 0;
    board = puzzle.map((r) => r.slice());
    notes = Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => new Set()));
    history = [];
    mistakes = 0;
    selected = null;
    seconds = 0;
    won = false;
    clearInterval(timerId);
    timerId = setInterval(() => {
      if (won) return;
      seconds += 1;
      const m = String(Math.floor(seconds / 60)).padStart(2, '0');
      const s = String(seconds % 60).padStart(2, '0');
      document.getElementById('sk-time').textContent = `${m}:${s}`;
    }, 1000);
    document.getElementById('sk-time').textContent = '00:00';
    document.getElementById('sk-err').textContent = '0';
    render();
  }

  function render() {
    boardEl.innerHTML = '';
    const selVal = selected ? board[selected[0]][selected[1]] : 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = document.createElement('button');
        cell.type = 'button';
        const val = board[r][c];
        const isGiven = puzzle[r][c] !== 0;
        const isSel = selected && selected[0] === r && selected[1] === c;
        const isPeer = selected && !isSel && (selected[0] === r || selected[1] === c || (Math.floor(selected[0]/3) === Math.floor(r/3) && Math.floor(selected[1]/3) === Math.floor(c/3)));
        const isSame = selVal > 0 && val === selVal && !isSel;
        const isErr = val > 0 && !isGiven && val !== solution[r][c];
        let cls = 'sdk-cell';
        if (c === 2 || c === 5) cls += ' br';
        if (r === 2 || r === 5) cls += ' bb';
        if (isGiven) cls += ' given';
        if (isPeer) cls += ' peer';
        if (isSame) cls += ' same';
        if (isSel) cls += ' sel';
        if (isErr) cls += ' err';
        cell.className = cls;
        cell.setAttribute('aria-label', `Row ${r+1} Col ${c+1}, ${val || 'empty'}`);
        if (val > 0) {
          cell.textContent = String(val);
        } else if (notes[r][c].size > 0) {
          const nd = document.createElement('div');
          nd.className = 'sdk-notes';
          for (let k = 1; k <= 9; k++) {
            const sp = document.createElement('span');
            sp.textContent = notes[r][c].has(k) ? String(k) : '';
            nd.appendChild(sp);
          }
          cell.appendChild(nd);
        }
        cell.addEventListener('click', () => { selected = [r, c]; render(); });
        boardEl.appendChild(cell);
      }
    }
    document.getElementById('sk-err').textContent = String(mistakes);
  }

  function enterNum(n) {
    if (!selected || won) return;
    const [r, c] = selected;
    if (puzzle[r][c] !== 0) return;
    if (noteMode && n > 0) {
      if (board[r][c] !== 0) return;
      if (notes[r][c].has(n)) notes[r][c].delete(n); else notes[r][c].add(n);
      sfx.tap();
      return render();
    }
    history.push({ r, c, prev: board[r][c] });
    board[r][c] = n;
    if (n > 0) {
      notes[r][c].clear();
      if (n !== solution[r][c]) {
        mistakes += 1;
        sfx.fail();
      } else {
        sfx.tap();
      }
    }
    render();
    // Check win
    if (board.every((row, ri) => row.every((v, ci) => v === solution[ri][ci]))) {
      won = true;
      clearInterval(timerId);
      sfx.win();
      recordResult(GAME_ID, { score: seconds, result: 'win', lowerIsBetter: true });
      toast(`Sudoku solved in ${document.getElementById('sk-time').textContent}!`);
    }
  }

  document.addEventListener('keydown', (e) => {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    if (e.key >= '1' && e.key <= '9') enterNum(Number(e.key));
    else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') enterNum(0);
    else if (selected) {
      let [r, c] = selected;
      if (e.code === 'ArrowUp') { r = (r + 8) % 9; e.preventDefault(); }
      else if (e.code === 'ArrowDown') { r = (r + 1) % 9; e.preventDefault(); }
      else if (e.code === 'ArrowLeft') { c = (c + 8) % 9; e.preventDefault(); }
      else if (e.code === 'ArrowRight') { c = (c + 1) % 9; e.preventDefault(); }
      else return;
      selected = [r, c];
      render();
    }
  });

  hud.querySelectorAll('[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      diff = btn.getAttribute('data-diff');
      hud.querySelectorAll('[data-diff]').forEach((b) => b.classList.toggle('active', b === btn));
      newPuzzle();
    });
  });
  document.getElementById('sk-notes').addEventListener('click', (e) => {
    noteMode = !noteMode;
    e.currentTarget.setAttribute('aria-pressed', String(noteMode));
    toast(noteMode ? 'Pencil notes ON' : 'Pencil notes OFF');
  });
  document.getElementById('sk-hint').addEventListener('click', () => {
    if (won) return;
    const target = selected && board[selected[0]][selected[1]] !== solution[selected[0]][selected[1]]
      ? selected
      : (() => {
          for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (board[r][c] !== solution[r][c]) return [r, c];
          return null;
        })();
    if (!target) return;
    const [r, c] = target;
    board[r][c] = solution[r][c];
    notes[r][c].clear();
    selected = [r, c];
    sfx.score();
    render();
  });
  document.getElementById('sk-undo').addEventListener('click', () => {
    const h = history.pop();
    if (!h) return;
    board[h.r][h.c] = h.prev;
    render();
  });
  document.getElementById('sk-new').addEventListener('click', newPuzzle);

  newPuzzle();
})();
