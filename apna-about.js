(() => {
  const cards = [...document.querySelectorAll('#about .about-focus-card')];
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  cards.forEach((card, index) => {
    card.style.setProperty('--delay', index * .12 + 's');
    card.addEventListener('pointermove', event => {
      if (!fine.matches || event.pointerType !== 'mouse') return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mouse-x', (event.clientX - rect.left) + 'px');
      card.style.setProperty('--mouse-y', (event.clientY - rect.top) + 'px');
    }, { passive: true });
  });
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('about-reveal-card');
    observer.unobserve(entry.target);
  }), { threshold: .1 });
  cards.forEach(card => observer.observe(card));
})();
