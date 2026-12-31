(() => {
  const statsEl = document.getElementById('stats');
  if (!statsEl) return;

  const SELECTOR = '.profile-header, .stat-row, .ps-breakdown, .notice';

  function reveal() {
    const items = statsEl.querySelectorAll(SELECTOR);
    if (!items.length) return;

    items.forEach((el, index) => {
      el.classList.remove('reveal-in');
      el.style.setProperty('--reveal-index', index);
    });

    // Force a reflow so re-rendering the stats restarts the animation.
    void statsEl.offsetWidth;

    items.forEach((el) => el.classList.add('reveal-in'));
  }

  const observer = new MutationObserver(() => {
    if (statsEl.querySelector(SELECTOR)) reveal();
  });

  observer.observe(statsEl, { childList: true });
  reveal();
})();
