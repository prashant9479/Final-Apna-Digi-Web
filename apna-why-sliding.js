(() => {
  const root = document.querySelector('#why-details');
  if (!root) return;
  const cards = [...root.querySelectorAll('.why-slide')];
  const buttons = cards.map(card => card.querySelector('.why-slide-toggle'));
  buttons.forEach(button => {
    const vertical = document.createElement('span');
    vertical.className = 'why-slide-title-vertical';
    vertical.setAttribute('aria-hidden', 'true');
    vertical.textContent = button.querySelector('.why-slide-title').textContent;
    button.append(vertical);
  });
  function select(index) {
    root.style.setProperty('--why-columns', cards.map((_, i) =>
      'minmax(58px, ' + (i === index ? '6fr' : '1fr') + ')').join(' '));
    cards.forEach((card, i) => {
      const active = i === index;
      card.classList.toggle('is-active', active);
      buttons[i].setAttribute('aria-expanded', String(active));
      card.querySelector('.why-slide-copy').setAttribute('aria-hidden', String(!active));
    });
  }
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => select(index));
    button.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % buttons.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index + buttons.length - 1) % buttons.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = buttons.length - 1;
      else return;
      event.preventDefault();
      select(next);
      buttons[next].focus();
    });
  });
  if (cards.length) {
    select(Math.max(0, cards.findIndex(card => card.classList.contains('is-active'))));
    root.classList.add('why-slides-ready');
  }
})();
