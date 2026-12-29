(() => {
  const section = document.getElementById('services');
  const grid = section?.querySelector('.cards');
  if (!section || !grid) return;

  const cards = Array.from(grid.querySelectorAll('.service-card'));
  const pillSlot = section.querySelector('.services-intro-pill');
  const header = document.querySelector('.site-header');
  if (cards.length < 3) return;

  const centerCard = cards[1];
  const centerArt = centerCard.querySelector('.card-art');
  const centerArtSvg = centerArt?.querySelector('svg');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches) return;

  centerCard.setAttribute('data-services-center', '');

  let proxy = null;
  let proxySvg = null;
  if (pillSlot && centerArtSvg) {
    proxy = document.createElement('div');
    proxy.className = 'services-pill-proxy';
    proxy.setAttribute('aria-hidden', 'true');
    proxySvg = centerArtSvg.cloneNode(true);
    proxy.append(proxySvg);
    document.body.append(proxy);
  }

  const clamp = v => Math.max(0, Math.min(1, v));
  const seg = (u, a, b) => clamp((u - a) / Math.max(0.0001, b - a));
  const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeInOutQuad = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  let active = true;
  let mode3Col = false;
  let frame = 0;
  let measureFrame = 0;
  let lastTime = 0;
  let needsMeasure = true;

  // 3-col global scrub state
  let startY = 0;
  let endY = 1;
  let slotDoc = null;
  let artDoc = null;
  let smoothU = 0;
  let targetU = 0;

  // Fallback mobile/tablet per-card scrub state
  let cardGeo = [];
  const cardSmooth = cards.map(() => 0);
  let cardTargets = cards.map(() => 0);

  function clearTransforms() {
    cards.forEach(card => {
      card.style.removeProperty('--service-y');
      card.style.removeProperty('--service-scale');
      card.style.removeProperty('--service-opacity');
    });
    centerCard.style.removeProperty('--center-art-opacity');
    centerCard.style.removeProperty('--center-copy-opacity');
    centerCard.style.removeProperty('--center-copy-y');
    pillSlot?.classList.remove('is-flying');
    proxy?.classList.remove('is-active');
  }

  function measure() {
    needsMeasure = false;
    if (!active || motion.matches) return;

    const cols = getComputedStyle(grid).gridTemplateColumns.trim().split(/\s+/).length;
    mode3Col = cols === 3 && window.innerWidth >= 851 && !!pillSlot && !!centerArt;

    // Reset inline motion vars briefly so document coordinates are true resting coordinates.
    clearTransforms();
    section.classList.toggle('services-wave-3col', mode3Col);

    const vh = window.innerHeight;
    const scroll = window.scrollY;
    const headerH = header ? header.getBoundingClientRect().height : 0;
    const secRect = section.getBoundingClientRect();
    const secDocTop = secRect.top + scroll;

    if (mode3Col) {
      const slotRect = pillSlot.getBoundingClientRect();
      const artRect = centerArt.getBoundingClientRect();
      slotDoc = {
        left: slotRect.left,
        top: slotRect.top + scroll,
        width: slotRect.width,
        height: slotRect.height
      };
      artDoc = {
        left: artRect.left,
        top: artRect.top + scroll,
        width: artRect.width,
        height: artRect.height
      };
      startY = Math.max(0, secDocTop - vh * 0.90);
      endY = Math.max(startY + 180, secDocTop - headerH - 8);
      targetU = clamp((scroll - startY) / (endY - startY));
      smoothU = targetU;
    } else {
      cardGeo = cards.map((card, index) => {
        const rect = card.getBoundingClientRect();
        const col = index % Math.max(1, cols);
        const order = cols === 2 ? [0, 1] : [0];
        return {
          docTop: rect.top + scroll,
          stagger: order[col] * 0.08
        };
      });
      updateFallbackTargets(scroll, vh);
      cardTargets.forEach((v, i) => { cardSmooth[i] = v; });
    }
  }

  function updateFallbackTargets(scroll, vh) {
    cardTargets = cardGeo.map(geo => {
      const viewTop = geo.docTop - scroll;
      const raw = (vh * 0.96 - viewTop) / (vh * 0.38) - geo.stagger;
      return clamp(raw);
    });
  }

  function paint3Col(u) {
    const settled = u >= 0.996;
    if (settled) {
      cards.forEach(card => {
        card.style.setProperty('--service-y', '0px');
        card.style.setProperty('--service-scale', '1');
        card.style.setProperty('--service-opacity', '1');
      });
      centerCard.style.setProperty('--center-art-opacity', '1');
      centerCard.style.setProperty('--center-copy-opacity', '1');
      centerCard.style.setProperty('--center-copy-y', '0px');
      pillSlot.classList.add('is-flying');
      if (proxy) {
        proxy.classList.remove('is-active');
        proxy.style.opacity = '0';
      }
      return;
    }

    // Card 02 (center, row 1): rises into a proud center apex (-24px) before easing down flush.
    const riseCenter = easeInOutQuad(seg(u, 0.00, 0.68));
    const settleCenter = easeInOutCubic(seg(u, 0.68, 0.94));
    const card2Y = 130 * (1 - riseCenter) - 24 * riseCenter + 24 * settleCenter;
    const card2Scale = 0.95 + 0.05 * easeOutCubic(seg(u, 0.00, 0.72));
    const card2Opacity = 0.12 + 0.88 * easeOutCubic(seg(u, 0.02, 0.36));

    // Outer row 1 cards sweep up beneath card 02, locking flush as card 02 settles.
    const card1Y = 225 * (1 - easeInOutQuad(seg(u, 0.12, 0.95)));
    const card1Scale = 0.94 + 0.06 * easeOutCubic(seg(u, 0.12, 0.85));
    const card1Opacity = 0.08 + 0.92 * easeOutCubic(seg(u, 0.08, 0.44));

    const card3Y = 240 * (1 - easeInOutQuad(seg(u, 0.14, 0.97)));
    const card3Scale = 0.94 + 0.06 * easeOutCubic(seg(u, 0.14, 0.88));
    const card3Opacity = 0.08 + 0.92 * easeOutCubic(seg(u, 0.10, 0.46));

    // Row 2 continues the center-lead staggered column wave.
    const card5Y = 260 * (1 - easeInOutQuad(seg(u, 0.18, 0.95)));
    const card5Scale = 0.93 + 0.07 * easeOutCubic(seg(u, 0.18, 0.90));
    const card5Opacity = 0.05 + 0.95 * easeOutCubic(seg(u, 0.16, 0.54));

    const card4Y = 305 * (1 - easeInOutQuad(seg(u, 0.22, 0.98)));
    const card4Scale = 0.93 + 0.07 * easeOutCubic(seg(u, 0.22, 0.94));
    const card4Opacity = 0.05 + 0.95 * easeOutCubic(seg(u, 0.20, 0.58));

    const card6Y = 320 * (1 - easeInOutQuad(seg(u, 0.24, 1.00)));
    const card6Scale = 0.93 + 0.07 * easeOutCubic(seg(u, 0.24, 0.96));
    const card6Opacity = 0.05 + 0.95 * easeOutCubic(seg(u, 0.22, 0.60));

    const specs = [
      [card1Y, card1Scale, card1Opacity],
      [card2Y, card2Scale, card2Opacity],
      [card3Y, card3Scale, card3Opacity],
      [card4Y, card4Scale, card4Opacity],
      [card5Y, card5Scale, card5Opacity],
      [card6Y, card6Scale, card6Opacity]
    ];

    cards.forEach((card, i) => {
      const [y, s, o] = specs[i] || [0, 1, 1];
      card.style.setProperty('--service-y', y.toFixed(2) + 'px');
      card.style.setProperty('--service-scale', s.toFixed(4));
      card.style.setProperty('--service-opacity', o.toFixed(3));
    });

    // Center card copy unfolds gently beneath the descending visual.
    const copyP = easeOutCubic(seg(u, 0.34, 0.78));
    centerCard.style.setProperty('--center-copy-opacity', (0.12 + 0.88 * copyP).toFixed(3));
    centerCard.style.setProperty('--center-copy-y', (16 * (1 - copyP)).toFixed(2) + 'px');

    // Morph proxy: detaches from Column 2 header pill and docks cleanly into Card 02's art frame.
    if (proxy && slotDoc && artDoc) {
      if (u <= 0.005) {
        pillSlot.classList.remove('is-flying');
        proxy.classList.remove('is-active');
        proxy.style.opacity = '0';
        centerCard.style.setProperty('--center-art-opacity', '0');
        return;
      }

      const handoff = seg(u, 0.83, 0.91);
      centerCard.style.setProperty('--center-art-opacity', handoff.toFixed(3));

      if (u >= 0.915) {
        pillSlot.classList.add('is-flying');
        proxy.classList.remove('is-active');
        proxy.style.opacity = '0';
        return;
      }

      pillSlot.classList.add('is-flying');
      proxy.classList.add('is-active');

      const scroll = window.scrollY;
      const startTop = slotDoc.top - scroll;
      const targetWidth = artDoc.width * card2Scale;
      const targetHeight = artDoc.height * card2Scale;
      const targetLeft = artDoc.left + (artDoc.width - targetWidth) * 0.5;
      const targetTop = artDoc.top - scroll + card2Y;

      const m = easeInOutCubic(seg(u, 0.03, 0.86));
      const x = slotDoc.left + (targetLeft - slotDoc.left) * m;
      const y = startTop + (targetTop - startTop) * m;
      const w = slotDoc.width + (targetWidth - slotDoc.width) * m;
      const h = slotDoc.height + (targetHeight - slotDoc.height) * m;
      const rTop = 22 + (16 * card2Scale - 22) * m;
      const rBottom = 22 * (1 - m);
      const svgScale = (0.85 + 0.15 * m) * card2Scale;

      proxy.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
      proxy.style.width = w.toFixed(2) + 'px';
      proxy.style.height = h.toFixed(2) + 'px';
      proxy.style.borderRadius =
        rTop.toFixed(1) + 'px ' + rTop.toFixed(1) + 'px ' + rBottom.toFixed(1) + 'px ' + rBottom.toFixed(1) + 'px';

      // Blend proxy surface seamlessly into Card 02's .card-art tint as it overlaps Card 02.
      const dockBlend = easeInOutQuad(seg(m, 0.42, 0.92));
      const r = Math.round(28 + (241 - 28) * dockBlend);
      const g = Math.round(28 + (241 - 28) * dockBlend);
      const b = Math.round(27 + (238 - 27) * dockBlend);
      const bgAlpha = 0.78 + (0.035 - 0.78) * dockBlend;
      const sideBorderAlpha = 0.2 * (1 - dockBlend);
      const bottomBorderAlpha = 0.2 + (0.18 - 0.2) * dockBlend;
      const blurPx = (11 * (1 - dockBlend)).toFixed(1);
      proxy.style.background = `rgba(${r},${g},${b},${bgAlpha.toFixed(3)})`;
      proxy.style.borderColor = `rgba(241,241,238,${sideBorderAlpha.toFixed(3)})`;
      proxy.style.borderBottomColor = `rgba(50,50,49,${(0.95 * dockBlend + 0.35 * (1 - dockBlend)).toFixed(3)})`;
      proxy.style.boxShadow = dockBlend > 0.85
        ? 'none'
        : `inset 0 1px 0 rgba(241,241,238,${(0.12 * (1 - dockBlend)).toFixed(3)}), 0 14px 34px rgba(0,0,0,${(0.38 * (1 - dockBlend)).toFixed(3)})`;
      proxy.style.backdropFilter = dockBlend > 0.85 ? 'none' : `blur(${blurPx}px) saturate(1.15)`;
      proxy.style.webkitBackdropFilter = proxy.style.backdropFilter;

      proxy.style.opacity = (1 - handoff).toFixed(3);
      if (proxySvg) {
        proxySvg.style.transform = 'scale(' + svgScale.toFixed(4) + ')';
      }
    }
  }

  function paintFallback() {
    cards.forEach((card, i) => {
      const e = easeInOutQuad(cardSmooth[i]);
      card.style.setProperty('--service-y', (54 * (1 - e)).toFixed(2) + 'px');
      card.style.setProperty('--service-scale', (0.95 + 0.05 * e).toFixed(4));
      card.style.setProperty('--service-opacity', (0.25 + 0.75 * e).toFixed(3));
    });
  }

  function paint(now) {
    frame = 0;
    if (!active || motion.matches) return;
    if (needsMeasure) measure();

    const dt = lastTime ? Math.min(50, now - lastTime) : 16;
    lastTime = now;
    const blend = 1 - Math.exp(-dt / 85);

    if (mode3Col) {
      targetU = clamp((window.scrollY - startY) / (endY - startY));
      const diff = targetU - smoothU;
      smoothU = Math.abs(diff) < 0.0008 ? targetU : smoothU + diff * blend;
      paint3Col(smoothU);
      if (smoothU !== targetU) {
        frame = requestAnimationFrame(paint);
      } else {
        lastTime = 0;
      }
    } else {
      updateFallbackTargets(window.scrollY, window.innerHeight);
      let moving = false;
      for (let i = 0; i < cards.length; i++) {
        const diff = cardTargets[i] - cardSmooth[i];
        if (Math.abs(diff) < 0.001) cardSmooth[i] = cardTargets[i];
        else {
          cardSmooth[i] += diff * blend;
          moving = true;
        }
      }
      paintFallback();
      if (moving) frame = requestAnimationFrame(paint);
      else lastTime = 0;
    }
  }

  function schedule() {
    if (!active || motion.matches) return;
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function scheduleMeasure() {
    if (!active || motion.matches) return;
    needsMeasure = true;
    cancelAnimationFrame(measureFrame);
    measureFrame = requestAnimationFrame(() => {
      measure();
      schedule();
    });
  }

  section.classList.add('services-motion-ready');
  measure();
  if (mode3Col) paint3Col(smoothU);
  else paintFallback();

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', scheduleMeasure, { passive: true });
  window.addEventListener('pageshow', scheduleMeasure);
  document.fonts?.ready.then(scheduleMeasure);

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(scheduleMeasure);
    if (header) ro.observe(header);
    const home = document.getElementById('home');
    if (home) ro.observe(home);
    ro.observe(grid);
  }

  motion.addEventListener?.('change', event => {
    if (!event.matches) {
      active = true;
      section.classList.add('services-motion-ready');
      scheduleMeasure();
      return;
    }
    active = false;
    cancelAnimationFrame(frame);
    cancelAnimationFrame(measureFrame);
    section.classList.remove('services-motion-ready', 'services-wave-3col');
    clearTransforms();
  });
})();
