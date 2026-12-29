(() => {
  const source = document.querySelector('.services-action-label');
  const heading = document.getElementById('services-title');
  const destination = heading?.querySelector('.services-heading-label');
  if (!source || !destination) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let geometry;
  let flight;
  let frame = 0;
  let measureFrame = 0;
  let previousTime = 0;
  let position = 0;
  let target = 0;
  const clamp = value => Math.max(0, Math.min(1, value));
  const progressAt = value => value < .002 ? 0 : value > .998 ? 1 : clamp(value);

  function clearFlight() {
    document.body.classList.remove('services-title-transition');
    document.body.style.removeProperty('--services-button-opacity');
    flight?.remove();
    flight = null;
  }
  function measure() {
    clearFlight();
    if (motion.matches) { geometry = null; return; }
    const from = source.getBoundingClientRect();
    const to = destination.getBoundingClientRect();
    const titleStyle = getComputedStyle(heading);
    if (!from.width || !to.width || to.height > parseFloat(titleStyle.lineHeight) * 1.5) {
      geometry = null;
      return;
    }
    const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const margin = parseFloat(titleStyle.scrollMarginTop) || 0;
    const start = Math.max(0, from.top + scrollY - innerHeight * .72);
    const end = Math.min(document.documentElement.scrollHeight - innerHeight, to.top + scrollY - padding - margin);
    geometry = end > start + 20 ? {
      start, end,
      x1: from.left, y1: from.top + scrollY - start,
      x2: to.left, y2: to.top + scrollY - end,
      scaleX: to.width / from.width, scaleY: to.height / from.height,
      style: getComputedStyle(source)
    } : null;
    target = geometry ? progressAt((scrollY - geometry.start) / (geometry.end - geometry.start)) : 0;
    position = target;
    schedule();
  }
  function createFlight() {
    if (flight) return;
    const style = geometry.style;
    flight = document.createElement('span');
    flight.className = 'services-title-flight';
    flight.textContent = source.textContent;
    flight.setAttribute('aria-hidden', 'true');
    Object.assign(flight.style, {
      left: '0', top: '0', fontFamily: style.fontFamily,
      fontSize: style.fontSize, fontWeight: style.fontWeight,
      lineHeight: source.getBoundingClientRect().height + 'px',
      letterSpacing: style.letterSpacing
    });
    document.body.append(flight);
    document.body.classList.add('services-title-transition');
  }
  function paint(time) {
    frame = 0;
    if (!geometry || motion.matches) { clearFlight(); return; }
    const elapsed = previousTime ? Math.min(50, time - previousTime) : 16;
    previousTime = time;
    if (target === 0 || target === 1) position = target;
    else position += (target - position) * (1 - Math.exp(-elapsed / 75));
    if (Math.abs(target - position) < .001) position = target;
    if (position <= 0 || position >= 1) clearFlight();
    else {
      createFlight();
      const p = position * position * (3 - 2 * position);
      const x = geometry.x1 + (geometry.x2 - geometry.x1) * p;
      const y = geometry.y1 + (geometry.y2 - geometry.y1) * p;
      const sx = 1 + (geometry.scaleX - 1) * p;
      const sy = 1 + (geometry.scaleY - 1) * p;
      flight.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + sx + ',' + sy + ')';
      document.body.style.setProperty('--services-button-opacity', String(Math.max(0, 1 - position * 7)));
    }
    if (position !== target) frame = requestAnimationFrame(paint);
    else previousTime = 0;
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function onScroll() {
    if (!geometry || motion.matches) return;
    target = progressAt((scrollY - geometry.start) / (geometry.end - geometry.start));
    schedule();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', measure);
  window.addEventListener('pageshow', measure);
  if ('ResizeObserver' in window) {
    const layoutObserver = new ResizeObserver(() => {
      cancelAnimationFrame(measureFrame);
      measureFrame = requestAnimationFrame(measure);
    });
    layoutObserver.observe(document.querySelector('.site-header'));
    layoutObserver.observe(document.getElementById('home'));
    layoutObserver.observe(heading);
  }
  motion.addEventListener?.('change', measure);
  measure();
  document.fonts?.ready.then(measure);
})();
