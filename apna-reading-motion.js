(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches) return;
  const about = document.querySelector('#about');
  const whyScene = document.querySelector('.why-cinema');
  const elements = [...document.querySelectorAll(
    '#about .about-opening h2, #about .about-opening > p, ' +
    '#about .about-focus-card h3, #about .about-focus-card p, ' +
    '#process .process-chaos-copy h2, #process .process-chaos-copy > p, ' +
    '#process .process-card p, #why .why-cinema-caption p, ' +
    '#why .why-heading-intro, #why .why-heading-brand, ' +
    '#why .why-slide-copy p, #contact .section-intro p'
  )].filter(element => !element.childElementCount && element.textContent.trim());
  const clamp = n => Math.max(0, Math.min(1, n));
  const records = elements.map(element => {
    const text = element.textContent;
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    let index = 0;
    const count = Array.from(text.replace(/\s/g, '')).length;
    const byCharacter = /^H[1-6]$/.test(element.tagName) || element.classList.contains('why-heading-brand');
    for (const part of text.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) { visual.append(document.createTextNode(part)); continue; }
      const word = document.createElement('span');
      word.className = 'reading-word';
      if (!byCharacter) {
        word.classList.add('is-whole');
        word.style.setProperty('--letter-delay', (.35 * index / count).toFixed(4));
        index += Array.from(part).length;
        word.textContent = part;
        visual.append(word);
        continue;
      }
      for (const character of Array.from(part)) {
        const letter = document.createElement('span');
        letter.className = 'reading-letter';
        letter.style.setProperty('--letter-delay', (.35 * index++ / count).toFixed(4));
        letter.textContent = character;
        word.append(letter);
      }
      visual.append(word);
    }
    const accessible = document.createElement('span');
    accessible.className = 'reading-accessible';
    accessible.textContent = text;
    element.replaceChildren(accessible, visual);
    return { element, text, progress: 1, target: 1, painted: -1,
      inAbout: !!element.closest('#about'), inWhyScene: !!element.closest('.why-cinema') };
  });
  const visible = new Set();
  const byElement = new Map(records.map(record => [record.element, record]));
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      const record = byElement.get(entry.target);
      if (entry.isIntersecting) visible.add(record);
      else {
        visible.delete(record);
        record.progress = record.target = entry.boundingClientRect.bottom <= 0 ? 1 : 0;
        record.painted = record.progress.toFixed(3);
        record.element.style.setProperty('--reading-progress', record.painted);
      }
    }
    schedule();
  }, { rootMargin: '35% 0px' }) : null;
  if (observer) records.forEach(record => observer.observe(record.element));
  let frame = 0, dirty = true, previous = 0;
  function schedule() { dirty = true; if (!frame) frame = requestAnimationFrame(render); }
  function onScroll() { if (!observer || visible.size) schedule(); }
  function render(now) {
    frame = 0;
    const dt = previous ? Math.min(50, now - previous) : 16;
    previous = now;
    if (dirty) {
      dirty = false;
      const viewport = innerHeight;
      const aboutRect = about?.getBoundingClientRect();
      const pinned = !!about?.querySelector('.pin-spacer');
      const aboutProgress = pinned ? clamp((viewport * .95 - aboutRect.top) /
        (viewport * .95 + Math.max(0, aboutRect.height - viewport * .65))) : 0;
      const whyRect = whyScene?.classList.contains('is-enhanced') ? whyScene.getBoundingClientRect() : null;
      const whyProgress = whyRect ? clamp((viewport * .95 - whyRect.top) /
        (viewport * .95 + Math.max(0, whyRect.height - viewport * .9))) : null;
      // Read geometry together before changing styles.
      for (const record of observer ? visible : records) {
        const rect = record.element.getBoundingClientRect();
        if (!rect.height) continue;
        record.target = record.inAbout && pinned ? aboutProgress :
          record.inWhyScene && whyProgress !== null ? whyProgress : clamp((viewport * .98 - rect.top) / (viewport * .32));
      }
    }
    let moving = false;
    const blend = 1 - Math.exp(-dt / 65);
    for (const record of observer ? visible : records) {
      const difference = record.target - record.progress;
      record.progress = Math.abs(difference) < .003 ? record.target : record.progress + difference * blend;
      if (record.progress !== record.target) moving = true;
      const value = record.progress.toFixed(3);
      if (record.painted !== value) {
        record.element.style.setProperty('--reading-progress', value);
        record.painted = value;
      }
    }
    if (moving && !frame) frame = requestAnimationFrame(render);
    else if (!moving) previous = 0;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('load', schedule, { once: true });
  document.addEventListener('click', schedule);
  motion.addEventListener('change', event => {
    if (!event.matches) return;
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', schedule);
    document.removeEventListener('click', schedule);
    cancelAnimationFrame(frame);
    observer?.disconnect();
    for (const record of records) record.element.textContent = record.text;
  });
  schedule();
})();
