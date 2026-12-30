/* Retro Games — Classic Ludo Board Game (vs AI, 2 Players, 4 Players) */
(() => {
  const GAME_ID = 'ludo';
  const stage = document.getElementById('game-stage');
  const hud = document.getElementById('game-hud');
  if (!stage || !hud) return;
  const { sfx, recordResult, toast } = window.ArcadeCore;

  // Classic 15x15 outer ring path (52 cells, clockwise starting at Red entry (6,1))
  const PATH = [
    [1,6],[2,6],[3,6],[4,6],[5,6],
    [6,5],[6,4],[6,3],[6,2],[6,1],[6,0],
    [7,0],[8,0],
    [8,1],[8,2],[8,3],[8,4],[8,5],
    [9,6],[10,6],[11,6],[12,6],[13,6],[14,6],
    [14,7],[14,8],
    [13,8],[12,8],[11,8],[10,8],[9,8],
    [8,9],[8,10],[8,11],[8,12],[8,13],[8,14],
    [7,14],[6,14],
    [6,13],[6,12],[6,11],[6,10],[6,9],
    [5,8],[4,8],[3,8],[2,8],[1,8],[0,8],
    [0,7],[0,6]
  ];
  // Safe star cells on main track
  const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

  const PLAYERS = [
    { id: 0, name: 'Red', color: '#ff4d6d', startIdx: 0, home: [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]], yard: [[1.5,1.5],[3.5,1.5],[1.5,3.5],[3.5,3.5]] },
    { id: 1, name: 'Green', color: '#6bcb77', startIdx: 13, home: [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]], yard: [[10.5,1.5],[12.5,1.5],[10.5,3.5],[12.5,3.5]] },
    { id: 2, name: 'Yellow', color: '#ffd200', startIdx: 26, home: [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]], yard: [[10.5,10.5],[12.5,10.5],[10.5,12.5],[12.5,12.5]] },
    { id: 3, name: 'Blue', color: '#38bdf8', startIdx: 39, home: [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]], yard: [[1.5,10.5],[3.5,10.5],[1.5,12.5],[3.5,12.5]] },
  ];

  // Modes: 'ai' (Red human vs Yellow AI), '2p' (Red vs Yellow), '4p' (all 4 human)
  let mode = 'ai';
  let activePlayers = [0, 2];
  let tokens = []; // tokens[playerId] = [progress x4], -1=yard, 0..50=track steps, 51..56=home lane, 57=finished
  let turnIdx = 0, diceVal = 0, awaitingMove = false, rolling = false, sixStreak = 0, gameOver = false;

  hud.innerHTML = `
    <div class="hud-stats">
      <div class="hud-stat"><small>Mode</small><span id="ld-mode-lbl">vs AI</span></div>
      <div class="hud-stat"><small>Dice</small><span id="ld-dice">—</span></div>
    </div>
    <div class="hud-controls">
      <div class="seg-group" role="group" aria-label="Players">
        <button class="seg-btn active" data-mode="ai">vs AI</button>
        <button class="seg-btn" data-mode="2p">2P</button>
        <button class="seg-btn" data-mode="4p">4P</button>
      </div>
      <button class="tool-btn" id="ld-reset" type="button">New Match</button>
    </div>`;

  const wrap = document.createElement('div');
  wrap.className = 'ludo-wrap';
  const bar = document.createElement('div');
  bar.className = 'ludo-bar';
  bar.innerHTML = `<div class="ludo-turn"><span class="ludo-dot" id="ld-dot"></span><span id="ld-status">Red's turn — roll the dice!</span></div><button class="dice-btn" id="ld-roll" type="button">Roll Dice</button>`;
  const SIZE = 450, CELL = SIZE / 15;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.className = 'game-canvas';
  canvas.style.width = 'min(450px, 100%)';
  canvas.style.height = 'auto';
  wrap.appendChild(bar);
  wrap.appendChild(canvas);
  stage.innerHTML = '';
  stage.appendChild(wrap);
  const ctx = canvas.getContext('2d');

  const curPlayer = () => activePlayers[turnIdx];
  const isAI = (pid) => mode === 'ai' && pid === 2;

  function tokenGridPos(pid, tid) {
    const p = tokens[pid][tid];
    if (p === -1) return PLAYERS[pid].yard[tid];
    if (p <= 50) return PATH[(PLAYERS[pid].startIdx + p) % 52];
    if (p <= 56) return PLAYERS[pid].home[p - 51];
    return [7, 7];
  }

  function validTokens(pid, roll) {
    const out = [];
    for (let i = 0; i < 4; i++) {
      const p = tokens[pid][i];
      if (p === -1 && roll === 6) out.push(i);
      else if (p >= 0 && p < 57 && p + roll <= 57) out.push(i);
    }
    return out;
  }

  function init() {
    activePlayers = mode === '4p' ? [0, 1, 2, 3] : [0, 2];
    tokens = PLAYERS.map(() => [-1, -1, -1, -1]);
    turnIdx = 0; diceVal = 0; awaitingMove = false; rolling = false; sixStreak = 0; gameOver = false;
    document.getElementById('ld-mode-lbl').textContent = mode === 'ai' ? 'vs AI' : mode.toUpperCase();
    document.getElementById('ld-dice').textContent = '—';
    updateBar();
    draw();
  }

  function updateBar(customMsg = null) {
    const pid = curPlayer();
    document.getElementById('ld-dot').style.background = PLAYERS[pid].color;
    const rollBtn = document.getElementById('ld-roll');
    rollBtn.disabled = gameOver || awaitingMove || rolling || isAI(pid);
    document.getElementById('ld-status').textContent = customMsg || (
      gameOver ? `${PLAYERS[pid].name} wins the match!`
      : awaitingMove ? `${PLAYERS[pid].name} rolled ${diceVal} — tap a glowing token`
      : isAI(pid) ? `${PLAYERS[pid].name} (AI) thinking…`
      : `${PLAYERS[pid].name}'s turn — roll the dice`
    );
  }

  function advanceTurn(keepTurn = false) {
    if (!keepTurn) {
      sixStreak = 0;
      turnIdx = (turnIdx + 1) % activePlayers.length;
    }
    awaitingMove = false;
    updateBar();
    draw();
    if (!gameOver && isAI(curPlayer())) {
      setTimeout(rollDice, 520);
    }
  }

  function rollDice() {
    if (gameOver || awaitingMove || rolling) return;
    rolling = true;
    sfx.dice();
    let ticks = 0;
    const anim = setInterval(() => {
      diceVal = 1 + Math.floor(Math.random() * 6);
      document.getElementById('ld-dice').textContent = String(diceVal);
      ticks++;
      if (ticks >= 7) {
        clearInterval(anim);
        rolling = false;
        afterRoll();
      }
    }, 55);
  }

  function afterRoll() {
    const pid = curPlayer();
    if (diceVal === 6) sixStreak += 1; else sixStreak = 0;
    if (sixStreak >= 3) {
      toast(`${PLAYERS[pid].name} rolled three 6s — turn skipped!`);
      return setTimeout(() => advanceTurn(false), 600);
    }
    const moves = validTokens(pid, diceVal);
    if (!moves.length) {
      updateBar(`${PLAYERS[pid].name} rolled ${diceVal} — no legal moves`);
      return setTimeout(() => advanceTurn(false), 750);
    }
    awaitingMove = true;
    updateBar();
    draw();
    if (isAI(pid)) {
      setTimeout(() => moveToken(pid, aiPickToken(pid, moves)), 450);
    } else if (moves.length === 1) {
      setTimeout(() => moveToken(pid, moves[0]), 320);
    }
  }

  function aiPickToken(pid, moves) {
    let bestId = moves[0], bestScore = -999;
    for (const tid of moves) {
      const p = tokens[pid][tid];
      const nextP = p === -1 ? 0 : p + diceVal;
      let sc = nextP * 0.25;
      if (p === -1) sc += 40; // get out of yard
      if (nextP === 57) sc += 80; // finish!
      if (nextP <= 50) {
        const gIdx = (PLAYERS[pid].startIdx + nextP) % 52;
        if (SAFE.has(gIdx)) sc += 22;
        for (const opp of activePlayers) {
          if (opp === pid) continue;
          tokens[opp].forEach((op) => {
            if (op >= 0 && op <= 50 && (PLAYERS[opp].startIdx + op) % 52 === gIdx && !SAFE.has(gIdx)) sc += 60;
          });
        }
      }
      if (sc > bestScore) { bestScore = sc; bestId = tid; }
    }
    return bestId;
  }

  function moveToken(pid, tid) {
    if (!awaitingMove || pid !== curPlayer()) return;
    const p = tokens[pid][tid];
    const nextP = p === -1 ? 0 : p + diceVal;
    tokens[pid][tid] = nextP;
    sfx.tap();

    let captured = false;
    if (nextP <= 50) {
      const gIdx = (PLAYERS[pid].startIdx + nextP) % 52;
      if (!SAFE.has(gIdx)) {
        for (const opp of activePlayers) {
          if (opp === pid) continue;
          tokens[opp].forEach((op, oid) => {
            if (op >= 0 && op <= 50 && (PLAYERS[opp].startIdx + op) % 52 === gIdx) {
              tokens[opp][oid] = -1;
              captured = true;
            }
          });
        }
      }
    }
    if (captured) {
      sfx.score();
      toast(`${PLAYERS[pid].name} captured a token! Bonus turn!`);
    }
    if (nextP === 57) {
      sfx.score();
      toast(`${PLAYERS[pid].name} brought a token home!`);
    }

    if (tokens[pid].every((v) => v === 57)) {
      gameOver = true;
      sfx.win();
      updateBar(`${PLAYERS[pid].name} wins!`);
      draw();
      recordResult(GAME_ID, { score: 1, result: pid === 0 ? 'win' : 'loss' });
      return;
    }

    const bonus = diceVal === 6 || captured || nextP === 57;
    advanceTurn(bonus);
  }

  function draw() {
    ctx.fillStyle = '#0c1020';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Draw path cells
    PATH.forEach(([x, y], i) => {
      ctx.fillStyle = SAFE.has(i) ? '#232c52' : '#181e38';
      ctx.strokeStyle = '#090c18';
      ctx.lineWidth = 1.5;
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      ctx.strokeRect(x * CELL, y * CELL, CELL, CELL);
      if (i === 0) { ctx.fillStyle = 'rgba(255,77,109,0.5)'; ctx.fillRect(x * CELL, y * CELL, CELL, CELL); }
      if (i === 13) { ctx.fillStyle = 'rgba(107,203,119,0.5)'; ctx.fillRect(x * CELL, y * CELL, CELL, CELL); }
      if (i === 26) { ctx.fillStyle = 'rgba(255,210,0,0.45)'; ctx.fillRect(x * CELL, y * CELL, CELL, CELL); }
      if (i === 39) { ctx.fillStyle = 'rgba(56,189,248,0.5)'; ctx.fillRect(x * CELL, y * CELL, CELL, CELL); }
      if (SAFE.has(i)) {
        ctx.fillStyle = '#ffffff99';
        ctx.font = `${CELL * 0.45}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★', (x + 0.5) * CELL, (y + 0.52) * CELL);
      }
    });

    // Home lanes
    PLAYERS.forEach((pl) => {
      pl.home.slice(0, 5).forEach(([x, y]) => {
        ctx.fillStyle = pl.color + '55';
        ctx.strokeStyle = '#090c18';
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        ctx.strokeRect(x * CELL, y * CELL, CELL, CELL);
      });
    });

    // Yards
    const yardRects = [[0,0],[9,0],[9,9],[0,9]];
    PLAYERS.forEach((pl, i) => {
      const [rx, ry] = yardRects[i];
      ctx.fillStyle = pl.color + '30';
      ctx.strokeStyle = pl.color;
      ctx.lineWidth = 2.5;
      ctx.fillRect(rx * CELL + 3, ry * CELL + 3, 6 * CELL - 6, 6 * CELL - 6);
      ctx.strokeRect(rx * CELL + 3, ry * CELL + 3, 6 * CELL - 6, 6 * CELL - 6);
      pl.yard.forEach(([yx, yy]) => {
        ctx.fillStyle = '#0e1226';
        ctx.beginPath(); ctx.arc((yx + 0.5) * CELL, (yy + 0.5) * CELL, CELL * 0.56, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = pl.color + '88'; ctx.lineWidth = 1.5; ctx.stroke();
      });
    });

    // Center home triangles
    const cx = 7.5 * CELL, cy = 7.5 * CELL;
    const tris = [
      [PLAYERS[0].color, 6 * CELL, 6 * CELL, 6 * CELL, 9 * CELL],
      [PLAYERS[1].color, 6 * CELL, 6 * CELL, 9 * CELL, 6 * CELL],
      [PLAYERS[2].color, 9 * CELL, 6 * CELL, 9 * CELL, 9 * CELL],
      [PLAYERS[3].color, 6 * CELL, 9 * CELL, 9 * CELL, 9 * CELL],
    ];
    tris.forEach(([col, x1, y1, x2, y2]) => {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath(); ctx.fill();
    });

    // Tokens
    const movable = awaitingMove && !isAI(curPlayer()) ? new Set(validTokens(curPlayer(), diceVal)) : new Set();
    activePlayers.forEach((pid) => {
      const pl = PLAYERS[pid];
      tokens[pid].forEach((prog, tid) => {
        if (prog === 57) return;
        const [gx, gy] = tokenGridPos(pid, tid);
        const tx = (gx + 0.5) * CELL, ty = (gy + 0.5) * CELL;
        const glow = pid === curPlayer() && movable.has(tid);
        ctx.save();
        if (glow) {
          ctx.shadowColor = '#ffffff';
          ctx.shadowBlur = 16;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.5;
        } else {
          ctx.strokeStyle = '#090c18';
          ctx.lineWidth = 2;
        }
        ctx.fillStyle = pl.color;
        ctx.beginPath(); ctx.arc(tx, ty, CELL * (glow ? 0.4 : 0.34), 0, Math.PI * 2); ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(tx, ty, CELL * 0.13, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
    });
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!awaitingMove || isAI(curPlayer())) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * SIZE;
    const y = ((e.clientY - rect.top) / rect.height) * SIZE;
    const pid = curPlayer();
    const moves = validTokens(pid, diceVal);
    for (const tid of moves) {
      const [gx, gy] = tokenGridPos(pid, tid);
      const tx = (gx + 0.5) * CELL, ty = (gy + 0.5) * CELL;
      if (Math.hypot(x - tx, y - ty) <= CELL * 0.65) {
        moveToken(pid, tid);
        return;
      }
    }
  });

  document.getElementById('ld-roll').addEventListener('click', rollDice);
  document.getElementById('ld-reset').addEventListener('click', init);
  hud.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mode = btn.getAttribute('data-mode');
      hud.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b === btn));
      init();
    });
  });

  init();
})();
