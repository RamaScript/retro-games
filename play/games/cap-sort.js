/* Retro Games — Original Cap Sort (Embedded from https://cap-sort.vercel.app/) */
(() => {
  const GAME_ID = 'cap-sort';
  const CAP_SORT_URL = 'https://cap-sort.vercel.app/';
  const stage = document.getElementById('game-stage');
  const hud = document.getElementById('game-hud');
  if (!stage || !hud) return;
  const { recordResult } = window.ArcadeCore;

  hud.innerHTML = `
    <div class="hud-stats">
      <div class="hud-stat"><small>Game</small><span>Original Cap Sort</span></div>
      <div class="hud-stat"><small>Status</small><span id="cs-status" style="color:#ffd200">Loading…</span></div>
    </div>
    <div class="hud-controls">
      <button class="tool-btn" id="cs-reload" type="button">Reload</button>
      <a class="tool-btn" href="${CAP_SORT_URL}" target="_blank" rel="noopener">Open Tab ↗</a>
    </div>`;

  stage.style.padding = '0';
  stage.style.minHeight = '640px';
  stage.style.position = 'relative';
  stage.innerHTML = '';

  const loader = document.createElement('div');
  loader.className = 'stage-overlay';
  loader.innerHTML = `
    <h2>Loading Cap Sort…</h2>
    <p>Opening the original Cap Sort game inside Retro Games.</p>`;

  const iframe = document.createElement('iframe');
  iframe.src = CAP_SORT_URL;
  iframe.title = 'Cap Sort — Original Bottle Cap Sorting Game';
  iframe.setAttribute('allow', 'fullscreen; autoplay');
  iframe.setAttribute('loading', 'eager');
  iframe.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');
  iframe.style.cssText = 'width:100%;height:640px;border:0;display:block;border-radius:16px;background:#000;';

  stage.appendChild(iframe);
  stage.appendChild(loader);

  let loaded = false;
  const statusEl = document.getElementById('cs-status');

  iframe.addEventListener('load', () => {
    loaded = true;
    loader.style.display = 'none';
    statusEl.textContent = 'Ready';
    statusEl.style.color = '#6bcb77';
    recordResult(GAME_ID, { score: 0, result: 'played' });
  });

  // Fallback timeout hint if a browser extension or network blocks the iframe
  setTimeout(() => {
    if (!loaded) {
      statusEl.textContent = 'Slow?';
      loader.innerHTML = `
        <h2>Still Loading…</h2>
        <p>If your connection or browser extension blocks embedded frames, open Cap Sort directly below.</p>
        <a class="btn btn-play" href="${CAP_SORT_URL}" target="_blank" rel="noopener">Open Cap Sort ↗</a>`;
    }
  }, 8000);

  document.getElementById('cs-reload').addEventListener('click', () => {
    loaded = false;
    statusEl.textContent = 'Reloading…';
    statusEl.style.color = '#ffd200';
    loader.style.display = 'flex';
    loader.innerHTML = `<h2>Reloading Cap Sort…</h2>`;
    iframe.src = CAP_SORT_URL;
  });
})();
