(() => {
  const header = document.querySelector('.site-header');
  const toggle = header?.querySelector('.nav-toggle');
  const nav = header?.querySelector('.main-nav');
  if (!toggle || !nav) return;
  const inner = header.querySelector('.header-inner');
  inner.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const rect = inner.getBoundingClientRect();
    inner.style.setProperty('--nav-x', (event.clientX - rect.left) + 'px');
    inner.style.setProperty('--nav-y', (event.clientY - rect.top) + 'px');
  }, { passive: true });
  function setOpen(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    window.dispatchEvent(new Event('resize'));
  }
  header.classList.add('nav-enhanced');
  toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!header.contains(event.target) && nav.classList.contains('is-open')) setOpen(false);
  });
})();
