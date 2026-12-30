/* Retro Games — Shared Site UI Script */
(() => {
  const THEME_KEY = 'rg_theme';
  const root = document.documentElement;

  function applyTheme(theme) {
    const t = theme === 'light' ? 'light' : 'dark';
    root.setAttribute('data-theme', t);
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      btn.setAttribute('title', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      const sun = btn.querySelector('.icon-sun');
      const moon = btn.querySelector('.icon-moon');
      if (sun && moon) {
        sun.style.display = t === 'dark' ? 'block' : 'none';
        moon.style.display = t === 'light' ? 'block' : 'none';
      }
    });
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', t === 'dark' ? '#080912' : '#f1f3fa');
  }

  let savedTheme = null;
  try { savedTheme = localStorage.getItem(THEME_KEY); } catch (_) {}
  applyTheme(savedTheme || 'dark');

  document.addEventListener('click', (e) => {
    const toggle = e.target.closest('[data-theme-toggle]');
    if (toggle) {
      const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      try { localStorage.setItem(THEME_KEY, next); } catch (_) {}
      applyTheme(next);
      return;
    }

    const menuBtn = e.target.closest('[data-menu-toggle]');
    if (menuBtn) {
      const drawer = document.getElementById('mobile-nav');
      if (!drawer) return;
      const open = drawer.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
      return;
    }

    if (e.target.closest('#mobile-nav a')) {
      const drawer = document.getElementById('mobile-nav');
      const btn = document.querySelector('[data-menu-toggle]');
      if (drawer) drawer.classList.remove('open');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  });

  // Scroll reveal
  const reveals = document.querySelectorAll('.reveal');
  if (reveals.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          io.unobserve(entry.target);
        }
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('visible'));
  }

  // Category & search filtering (used on /play/ and /blog/)
  document.querySelectorAll('[data-filter-group]').forEach((container) => {
    const group = container.getAttribute('data-filter-group');
    const items = Array.from(document.querySelectorAll(`[data-filter-item="${group}"]`));
    const searchEl = document.querySelector(`[data-filter-search="${group}"]`);
    const countEl = document.querySelector(`[data-filter-count="${group}"]`);
    let activeCat = 'all';

    function update() {
      const q = (searchEl ? searchEl.value : '').trim().toLowerCase();
      let shown = 0;
      for (const el of items) {
        const cats = (el.getAttribute('data-cat') || '').toLowerCase().split(/\s+/);
        const text = (el.getAttribute('data-search') || el.textContent || '').toLowerCase();
        const catOk = activeCat === 'all' || cats.includes(activeCat);
        const qOk = !q || text.includes(q);
        const show = catOk && qOk;
        el.style.display = show ? '' : 'none';
        if (show) shown++;
      }
      if (countEl) {
        countEl.textContent = shown === items.length ? `Showing all ${shown}` : `Showing ${shown} of ${items.length}`;
      }
    }

    container.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-cat-btn]');
      if (!chip) return;
      activeCat = chip.getAttribute('data-cat-btn');
      container.querySelectorAll('[data-cat-btn]').forEach((c) => {
        c.classList.toggle('active', c === chip);
        c.setAttribute('aria-pressed', String(c === chip));
      });
      update();
    });

    if (searchEl) searchEl.addEventListener('input', update);
  });

  // Register offline Service Worker (caches shell + 10 local games)
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/retro-games/sw.js').catch(() => {});
    });
  }
})();
