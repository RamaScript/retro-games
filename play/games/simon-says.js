/* Retro Games — Simon Says Musical Memory Game */
(() => {
  const GAME_ID = 'simon-says';
  const stage = document.getElementById('game-stage');
  const hud = document.getElementById('game-hud');
  if (!stage || !hud) return;
  const { sfx, getStats, recordResult } = window.ArcadeCore;

  let fast = false;
  let seq = [], userIdx = 0, accepting = false, playing = false;

  hud.innerHTML = `
    <div class="hud-stats">
      <div class="hud-stat"><small>Round</small><span id="sm-round">0</span></div>
      <div class="hud-stat"><small>Best</small><span id="sm-best">${getStats(GAME_ID).best}</span></div>
      <div class="hud-stat"><small>Status</small><span id="sm-status">Ready</span></div>
    </div>
    <div class="hud-controls">
      <div class="seg-group" role="group" aria-label="Tempo">
        <button class="seg-btn active" data-tempo="classic">Classic</button>
        <button class="seg-btn" data-tempo="fast">Fast</button>
      </div>
      <button class="btn btn-play btn-sm" id="sm-start" type="button">Start</button>
    </div>`;

  const board = document.createElement('div');
  board.className = 'simon-board';
  const labels = ['1 · Green', '2 · Red', '3 · Gold', '4 · Blue'];
  board.innerHTML = labels.map((l, i) => `<button class="simon-pad" data-color="${i}" aria-label="${l}" type="button">${i + 1}</button>`).join('');
  stage.innerHTML = '';
  stage.appendChild(board);
  const pads = Array.from(board.querySelectorAll('.simon-pad'));

  const setStatus = (t) => { document.getElementById('sm-status').textContent = t; };

  function flash(idx, ms = 360) {
    const pad = pads[idx];
    pad.classList.add('lit');
    sfx.note(idx);
    setTimeout(() => pad.classList.remove('lit'), ms);
  }

  function nextRound() {
    accepting = false;
    userIdx = 0;
    seq.push(Math.floor(Math.random() * 4));
    document.getElementById('sm-round').textContent = String(seq.length);
    setStatus('Watch…');
    const stepMs = fast ? 380 : 580;
    const litMs = fast ? 240 : 380;
    seq.forEach((c, i) => {
      setTimeout(() => {
        if (!playing) return;
        flash(c, litMs);
      }, 420 + i * stepMs);
    });
    setTimeout(() => {
      if (!playing) return;
      accepting = true;
      setStatus('Your turn!');
    }, 420 + seq.length * stepMs + 80);
  }

  function start() {
    seq = [];
    userIdx = 0;
    playing = true;
    document.getElementById('sm-start').textContent = 'Restart';
    nextRound();
  }

  function press(idx) {
    if (!playing || !accepting) return;
    flash(idx, 210);
    if (idx === seq[userIdx]) {
      userIdx += 1;
      if (userIdx === seq.length) {
        accepting = false;
        setStatus('Nice!');
        setTimeout(() => { if (playing) nextRound(); }, 700);
      }
    } else {
      playing = false;
      accepting = false;
      const reached = Math.max(0, seq.length - 1);
      sfx.fail();
      setStatus(`Ended (${reached})`);
      const s = recordResult(GAME_ID, { score: reached, result: reached >= 5 ? 'win' : 'loss' });
      document.getElementById('sm-best').textContent = String(s.best);
    }
  }

  pads.forEach((pad, i) => pad.addEventListener('click', () => press(i)));
  document.getElementById('sm-start').addEventListener('click', start);

  hud.querySelectorAll('[data-tempo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fast = btn.getAttribute('data-tempo') === 'fast';
      hud.querySelectorAll('[data-tempo]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  document.addEventListener('keydown', (e) => {
    const idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (idx >= 0) press(idx);
  });
})();
