/* Retro Games — Dots & Boxes (Local 2-Player + Smart AI) */
(() => {
  const GAME_ID = 'dots-and-boxes';
  const stage = document.getElementById('game-stage');
  const hud = document.getElementById('game-hud');
  if (!stage || !hud) return;
  const { sfx, recordResult } = window.ArcadeCore;

  let gridBoxes = 4; // 4x4 boxes => 5x5 dots
  let vsAI = true;
  let hLines, vLines, boxes, turn, scores, hoverEdge = null, gameOver = false;

  hud.innerHTML = `
    <div class="hud-stats">
      <div class="hud-stat"><small>P1 (Cyan)</small><span id="db-s1" style="color:#4ecdc4">0</span></div>
      <div class="hud-stat"><small id="db-p2-lbl">AI (Pink)</small><span id="db-s2" style="color:#ff4d6d">0</span></div>
      <div class="hud-stat"><small>Turn</small><span id="db-turn">P1</span></div>
    </div>
    <div class="hud-controls">
      <div class="seg-group" role="group" aria-label="Grid">
        ${[3, 4, 5].map((n) => `<button class="seg-btn ${n === gridBoxes ? 'active' : ''}" data-sz="${n}">${n}×${n}</button>`).join('')}
      </div>
      <button class="tool-btn" id="db-mode" type="button">vs AI</button>
      <button class="tool-btn" id="db-reset" type="button">New Grid</button>
    </div>`;

  const SIZE = 420;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.className = 'game-canvas';
  canvas.style.width = 'min(420px, 100%)';
  canvas.style.height = 'auto';
  stage.innerHTML = '';
  stage.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const pad = 42;
  const step = () => (SIZE - pad * 2) / gridBoxes;

  function init() {
    hLines = Array.from({ length: gridBoxes + 1 }, () => Array(gridBoxes).fill(0));
    vLines = Array.from({ length: gridBoxes }, () => Array(gridBoxes + 1).fill(0));
    boxes = Array.from({ length: gridBoxes }, () => Array(gridBoxes).fill(0));
    turn = 1;
    scores = { 1: 0, 2: 0 };
    gameOver = false;
    updateHud();
    draw();
  }

  function updateHud() {
    document.getElementById('db-s1').textContent = String(scores[1]);
    document.getElementById('db-s2').textContent = String(scores[2]);
    document.getElementById('db-turn').textContent = gameOver ? 'Done' : (turn === 1 ? 'P1' : (vsAI ? 'AI…' : 'P2'));
    document.getElementById('db-p2-lbl').textContent = vsAI ? 'AI (Pink)' : 'P2 (Pink)';
  }

  function edgeSides(type, r, c) {
    let s = 0;
    if (hLines[r][c]) s++;
    if (hLines[r + 1][c]) s++;
    if (vLines[r][c]) s++;
    if (vLines[r][c + 1]) s++;
    return s;
  }

  function claimEdge(type, r, c, player) {
    if (type === 'h') {
      if (hLines[r][c]) return -1;
      hLines[r][c] = player;
    } else {
      if (vLines[r][c]) return -1;
      vLines[r][c] = player;
    }
    let gained = 0;
    for (let br = 0; br < gridBoxes; br++) {
      for (let bc = 0; bc < gridBoxes; bc++) {
        if (boxes[br][bc] === 0 && edgeSides('b', br, bc) === 4) {
          boxes[br][bc] = player;
          scores[player] += 1;
          gained += 1;
        }
      }
    }
    return gained;
  }

  function allEdges() {
    const list = [];
    for (let r = 0; r <= gridBoxes; r++) for (let c = 0; c < gridBoxes; c++) if (!hLines[r][c]) list.push(['h', r, c]);
    for (let r = 0; r < gridBoxes; r++) for (let c = 0; c <= gridBoxes; c++) if (!vLines[r][c]) list.push(['v', r, c]);
    return list;
  }

  function aiChoose() {
    const moves = allEdges();
    if (!moves.length) return null;
    // Score moves: prioritize closing boxes, strongly avoid giving away a 3rd side!
    let bestScore = -999, bestMoves = [];
    for (const [t, r, c] of moves) {
      if (t === 'h') hLines[r][c] = 2; else vLines[r][c] = 2;
      let closes = 0, gifts = 0;
      const adj = t === 'h'
        ? [[r - 1, c], [r, c]]
        : [[r, c - 1], [r, c]];
      for (const [br, bc] of adj) {
        if (br >= 0 && br < gridBoxes && bc >= 0 && bc < gridBoxes) {
          const cnt = edgeSides('b', br, bc);
          if (cnt === 4) closes += 1;
          else if (cnt === 3) gifts += 1;
        }
      }
      if (t === 'h') hLines[r][c] = 0; else vLines[r][c] = 0;
      const sc = closes * 20 - gifts * 10 + Math.random() * 0.5;
      if (sc > bestScore) { bestScore = sc; bestMoves = [[t, r, c]]; }
    }
    return bestMoves[0];
  }

  function checkFinish() {
    const total = gridBoxes * gridBoxes;
    if (scores[1] + scores[2] === total) {
      gameOver = true;
      const res = scores[1] > scores[2] ? 'win' : scores[1] < scores[2] ? 'loss' : 'draw';
      if (res === 'win') sfx.win(); else if (res === 'loss') sfx.fail(); else sfx.tap();
      recordResult(GAME_ID, { score: scores[1], result: res });
      document.getElementById('db-turn').textContent = res === 'win' ? 'P1 Wins!' : res === 'loss' ? (vsAI ? 'AI Wins' : 'P2 Wins!') : 'Draw!';
      return true;
    }
    return false;
  }

  function handleMove(t, r, c) {
    if (gameOver) return;
    const gained = claimEdge(t, r, c, turn);
    if (gained < 0) return;
    if (gained > 0) sfx.score(); else sfx.tap();
    draw();
    if (checkFinish()) return updateHud();
    if (gained === 0) turn = turn === 1 ? 2 : 1;
    updateHud();
    if (vsAI && turn === 2 && !gameOver) {
      setTimeout(() => {
        if (gameOver || turn !== 2) return;
        const m = aiChoose();
        if (m) handleMove(m[0], m[1], m[2]);
      }, 320);
    }
  }

  function draw() {
    const s = step();
    ctx.fillStyle = '#090c18';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Boxes
    for (let r = 0; r < gridBoxes; r++) {
      for (let c = 0; c < gridBoxes; c++) {
        if (boxes[r][c]) {
          ctx.fillStyle = boxes[r][c] === 1 ? 'rgba(78,205,196,0.28)' : 'rgba(255,77,109,0.28)';
          ctx.beginPath();
          ctx.roundRect(pad + c * s + 6, pad + r * s + 6, s - 12, s - 12, 10);
          ctx.fill();
          ctx.fillStyle = boxes[r][c] === 1 ? '#4ecdc4' : '#ff4d6d';
          ctx.font = `bold ${Math.floor(s * 0.34)}px "Space Grotesk", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(boxes[r][c] === 1 ? 'P1' : (vsAI ? 'AI' : 'P2'), pad + c * s + s / 2, pad + r * s + s / 2);
        }
      }
    }

    // Guide lines
    ctx.lineCap = 'round';
    for (let r = 0; r <= gridBoxes; r++) {
      for (let c = 0; c < gridBoxes; c++) {
        const owner = hLines[r][c];
        const isHov = hoverEdge && hoverEdge[0] === 'h' && hoverEdge[1] === r && hoverEdge[2] === c;
        ctx.strokeStyle = owner === 1 ? '#4ecdc4' : owner === 2 ? '#ff4d6d' : isHov ? 'rgba(255,210,0,0.8)' : '#23294a';
        ctx.lineWidth = owner ? 8 : isHov ? 7 : 4;
        ctx.beginPath();
        ctx.moveTo(pad + c * s, pad + r * s);
        ctx.lineTo(pad + (c + 1) * s, pad + r * s);
        ctx.stroke();
      }
    }
    for (let r = 0; r < gridBoxes; r++) {
      for (let c = 0; c <= gridBoxes; c++) {
        const owner = vLines[r][c];
        const isHov = hoverEdge && hoverEdge[0] === 'v' && hoverEdge[1] === r && hoverEdge[2] === c;
        ctx.strokeStyle = owner === 1 ? '#4ecdc4' : owner === 2 ? '#ff4d6d' : isHov ? 'rgba(255,210,0,0.8)' : '#23294a';
        ctx.lineWidth = owner ? 8 : isHov ? 7 : 4;
        ctx.beginPath();
        ctx.moveTo(pad + c * s, pad + r * s);
        ctx.lineTo(pad + c * s, pad + (r + 1) * s);
        ctx.stroke();
      }
    }

    // Dots
    for (let r = 0; r <= gridBoxes; r++) {
      for (let c = 0; c <= gridBoxes; c++) {
        ctx.fillStyle = '#f4f6ff';
        ctx.beginPath();
        ctx.arc(pad + c * s, pad + r * s, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function findEdge(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * SIZE;
    const y = ((clientY - rect.top) / rect.height) * SIZE;
    const s = step();
    let best = null, bestDist = 20;
    for (let r = 0; r <= gridBoxes; r++) {
      for (let c = 0; c < gridBoxes; c++) {
        if (hLines[r][c]) continue;
        const ex = pad + (c + 0.5) * s, ey = pad + r * s;
        if (x >= pad + c * s + 6 && x <= pad + (c + 1) * s - 6) {
          const d = Math.abs(y - ey);
          if (d < bestDist) { bestDist = d; best = ['h', r, c]; }
        }
      }
    }
    for (let r = 0; r < gridBoxes; r++) {
      for (let c = 0; c <= gridBoxes; c++) {
        if (vLines[r][c]) continue;
        const ex = pad + c * s;
        if (y >= pad + r * s + 6 && y <= pad + (r + 1) * s - 6) {
          const d = Math.abs(x - ex);
          if (d < bestDist) { bestDist = d; best = ['v', r, c]; }
        }
      }
    }
    return best;
  }

  canvas.addEventListener('pointermove', (e) => {
    if (vsAI && turn === 2) return;
    hoverEdge = findEdge(e.clientX, e.clientY);
    draw();
  });
  canvas.addEventListener('pointerleave', () => { hoverEdge = null; draw(); });
  canvas.addEventListener('pointerdown', (e) => {
    if (vsAI && turn === 2) return;
    const edge = findEdge(e.clientX, e.clientY);
    if (edge) handleMove(edge[0], edge[1], edge[2]);
  });

  hud.querySelectorAll('[data-sz]').forEach((btn) => {
    btn.addEventListener('click', () => {
      gridBoxes = Number(btn.getAttribute('data-sz'));
      hud.querySelectorAll('[data-sz]').forEach((b) => b.classList.toggle('active', b === btn));
      init();
    });
  });
  document.getElementById('db-mode').addEventListener('click', (e) => {
    vsAI = !vsAI;
    e.currentTarget.textContent = vsAI ? 'vs AI' : '2 Players';
    init();
  });
  document.getElementById('db-reset').addEventListener('click', init);
  init();
})();
