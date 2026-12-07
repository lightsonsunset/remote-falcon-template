// Appearance only: never read, store or alter viewer HTML, CSV or badge selections.
(() => {
  const key = 'los-new-badge-tool:theme';
  const system = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  let preference = null;
  try {
    const saved = localStorage.getItem(key);
    if (saved === 'light' || saved === 'dark') preference = saved;
  } catch { /* Storage may be disabled. The toggle still works in this page. */ }

  const current = () => preference || (system?.matches ? 'dark' : 'light');
  const apply = () => {
    const theme = current();
    document.documentElement.dataset.theme = theme;
    const colour = document.querySelector('meta[name="theme-color"]');
    if (colour) colour.content = theme === 'dark' ? '#121a16' : '#f6f5ef';
    const button = document.getElementById('theme-toggle');
    if (button) {
      button.setAttribute('aria-pressed', String(theme === 'dark'));
      button.hidden = false;
    }
  };

  // Apply before the stylesheet loads, so the saved palette is used immediately.
  apply();
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    const button = document.getElementById('theme-toggle');
    if (!button) return;
    button.addEventListener('click', () => {
      preference = current() === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, preference); } catch { /* Session-only choice. */ }
      apply();
    });
  }, { once: true });
  const systemChanged = () => { if (!preference) apply(); };
  if (system?.addEventListener) system.addEventListener('change', systemChanged);
  else if (system?.addListener) system.addListener(systemChanged);
})();
