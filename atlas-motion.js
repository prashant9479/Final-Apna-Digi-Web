(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));

  // 0. Atlas Opening Splash Curtain Controller
  const splashEl = document.getElementById('apna-splash');
  if (splashEl && document.documentElement.classList.contains('splash-active')) {
    let splashDone = false;
    const finishSplash = () => {
      if (splashDone) return;
      splashDone = true;
      document.documentElement.classList.remove('splash-active', 'splash-hold', 'splash-skip');
      document.documentElement.classList.add('hero-shown');
      splashEl.remove();
      try { sessionStorage.setItem('apna_splash_seen', '1'); } catch {}
    };
    const autoTimer = setTimeout(finishSplash, 2500);
    splashEl.addEventListener('click', () => {
      clearTimeout(autoTimer);
      document.documentElement.classList.add('splash-skip');
      setTimeout(finishSplash, 540);
    }, { once: true });
  } else {
    document.documentElement.classList.remove('splash-active', 'splash-hold');
    document.documentElement.classList.add('hero-shown');
    splashEl?.remove();
  }

  // 1. Dynamic copyright year + back-to-top
  const year = String(new Date().getFullYear());
  document.querySelectorAll('#year, #year-bar').forEach(el => { el.textContent = year; });
  document.getElementById('back-to-top')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
  });

  // 2. Gooey Floating Pill Navbar: sliding white pill + active section tracking + footer auto-hide + mobile drawer + studio popover
  const navInner = document.querySelector('.nb-nav-inner');
  const navPill = navInner?.querySelector('.nb-pill');
  const navItems = Array.from(document.querySelectorAll('.nb-item'));
  const navLinks = Array.from(document.querySelectorAll('.nb-link'));
  const drawer = document.getElementById('mobile-nav-drawer');
  const menuBtn = document.querySelector('.nb-mobile-menu-btn');
  const drawerLinks = drawer ? Array.from(drawer.querySelectorAll('a')) : [];
  const locBtn = document.querySelector('.nb-loc-btn');
  const locPop = document.getElementById('nb-lang-pop');
  const mainEl = document.getElementById('main');
  const footer = document.querySelector('footer.ft');
  let activeNavId = null;

  // Atlas Elastic Stretch-and-Snap Pill Controller (leading edge out-expo + 40ms delayed trailing spring)
  let pillL = null;
  let pillR = null;
  let pillAnimRaf = 0;

  function applyPillRect(l, r) {
    if (!navPill) return;
    navPill.style.width = Math.max(0, r - l).toFixed(2) + 'px';
    navPill.style.transform = 'translate3d(' + l.toFixed(2) + 'px, 0, 0)';
  }

  function moveNavPill(link, instant = false) {
    if (!navInner || !navPill || !link) return;
    const innerRect = navInner.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    if (!linkRect.width) return;
    navInner.classList.add('has-pill');

    const targetL = linkRect.left - innerRect.left - navInner.clientLeft;
    const targetR = targetL + linkRect.width;

    if (instant || reduced.matches || pillL === null || pillR === null) {
      cancelAnimationFrame(pillAnimRaf);
      pillAnimRaf = 0;
      pillL = targetL;
      pillR = targetR;
      applyPillRect(pillL, pillR);
      return;
    }

    if (Math.abs(targetL - pillL) < 0.5 && Math.abs(targetR - pillR) < 0.5) return;

    cancelAnimationFrame(pillAnimRaf);
    const startL = pillL;
    const startR = pillR;
    const movingRight = targetL > startL;
    const t0 = performance.now();
    const leadDur = 280;
    const trailDelay = 40;
    const trailDur = 360;

    // Cubic-bezier(0.16, 1, 0.3, 1) approximation (out-expo)
    const easeOutExpo = t => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
    // Underdamped spring with ~0.18 bounce
    const springOut = t => {
      if (t <= 0) return 0;
      if (t >= 1) return 1;
      return 1 - Math.exp(-6.2 * t) * Math.cos(6.6 * t);
    };

    function stepPill(now) {
      const elapsed = now - t0;
      const pLead = easeOutExpo(clamp(elapsed / leadDur, 0, 1));
      const pTrail = springOut(clamp((elapsed - trailDelay) / trailDur, 0, 1));

      if (movingRight) {
        pillR = startR + (targetR - startR) * pLead;
        pillL = startL + (targetL - startL) * pTrail;
      } else {
        pillL = startL + (targetL - startL) * pLead;
        pillR = startR + (targetR - startR) * pTrail;
      }
      applyPillRect(pillL, pillR);

      if (elapsed < trailDelay + trailDur + 20) {
        pillAnimRaf = requestAnimationFrame(stepPill);
      } else {
        pillL = targetL;
        pillR = targetR;
        applyPillRect(pillL, pillR);
        pillAnimRaf = 0;
      }
    }
    pillAnimRaf = requestAnimationFrame(stepPill);
  }

  if (navInner && 'ResizeObserver' in window) {
    new ResizeObserver(() => {
      const activeLink = navInner.querySelector('.nb-item[data-active="true"] .nb-link, .nb-link.is-active');
      if (activeLink) moveNavPill(activeLink, true);
    }).observe(navInner);
  }

  function setActiveNav(id, force = false) {
    if (!force && id === activeNavId) return;
    activeNavId = id;
    let activeLink = null;
    navItems.forEach(item => {
      const link = item.querySelector('.nb-link');
      const match = link?.dataset.navTarget === id;
      item.toggleAttribute('data-active', Boolean(match));
      if (match) {
        item.setAttribute('data-active', 'true');
        link.setAttribute('aria-current', 'page');
        activeLink = link;
      } else {
        item.removeAttribute('data-active');
        link?.removeAttribute('aria-current');
      }
    });
    if (activeLink) moveNavPill(activeLink);
    drawerLinks.forEach(link => {
      link.classList.toggle('is-active', link.getAttribute('href') === '#' + id);
    });
  }

  if (menuBtn && drawer) {
    const toggleDrawer = open => {
      drawer.classList.toggle('is-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    menuBtn.addEventListener('click', () => toggleDrawer(!drawer.classList.contains('is-open')));
    drawerLinks.forEach(link => link.addEventListener('click', () => toggleDrawer(false)));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) {
        toggleDrawer(false);
        menuBtn.focus();
      }
    });
    document.addEventListener('click', e => {
      if (drawer.classList.contains('is-open') && !drawer.contains(e.target) && !menuBtn.contains(e.target)) {
        toggleDrawer(false);
      }
    });
  }

  if (locBtn && locPop) {
    const toggleLoc = open => {
      locPop.hidden = !open;
      locBtn.setAttribute('aria-expanded', String(open));
    };
    locBtn.addEventListener('click', e => {
      e.stopPropagation();
      toggleLoc(locPop.hidden);
    });
    locPop.querySelectorAll('a').forEach(a => a.addEventListener('click', () => toggleLoc(false)));
    document.addEventListener('click', e => {
      if (!locPop.hidden && !locPop.contains(e.target) && !locBtn.contains(e.target)) toggleLoc(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !locPop.hidden) {
        toggleLoc(false);
        locBtn.focus();
      }
    });
  }

  function updateFooterVisibility() {
    if (!footer) return;
    const inFooter = mainEl
      ? mainEl.getBoundingClientRect().bottom <= window.innerHeight * 0.85
      : footer.getBoundingClientRect().top <= window.innerHeight * 0.85;
    document.documentElement.dataset.inFooter = inFooter ? 'true' : 'false';
    if (inFooter && drawer?.classList.contains('is-open')) {
      drawer.classList.remove('is-open');
      menuBtn?.setAttribute('aria-expanded', 'false');
    }
    if (inFooter && locPop && !locPop.hidden) {
      locPop.hidden = true;
      locBtn?.setAttribute('aria-expanded', 'false');
    }
  }

  const navTargets = navLinks
    .map(l => document.getElementById(l.dataset.navTarget))
    .filter(Boolean);

  function updateActiveNav(force = false) {
    if (!navTargets.length) {
      const staticActive = navInner?.querySelector('.nb-item[data-active="true"] .nb-link, .nb-link.is-active');
      if (staticActive) moveNavPill(staticActive);
      return;
    }
    const probe = window.innerHeight * 0.34;
    let current = navTargets[0].id;
    for (const sec of navTargets) {
      if (sec.getBoundingClientRect().top <= probe) current = sec.id;
    }
    setActiveNav(current, force);
  }

  // 2b. Atlas Hero Stepped-Arch Flowing Carousel (hover slow-mo + scroll boost + touch drag)
  const heroStrip = document.querySelector('.hero-strip');
  const heroFlowRow = document.querySelector('.hero-row-flow');
  if (heroFlowRow) {
    const heroCards = Array.from(heroFlowRow.querySelectorAll('.hero-card'));
    const total = heroCards.length;
    const scaleCurve = [1.0, 0.9149, 0.8206, 0.7305, 0.6738, 0.6383, 0.6099];
    const centerIdx = heroCards.findIndex(c => c.classList.contains('hero-card--center'));
    const baseOffset = centerIdx >= 0 ? centerIdx : 5;
    let flowShift = 0;
    let lastTime = 0;
    let speedCur = 1;
    let speedTarget = 1;
    let scrollBoost = 0;
    let prevScrollY = window.scrollY;
    let prevScrollT = performance.now();
    let touchLastX = null;

    if (heroStrip && !reduced.matches) {
      heroStrip.addEventListener('pointerenter', () => { speedTarget = 0.2; });
      heroStrip.addEventListener('pointerleave', () => { speedTarget = 1; });
      heroStrip.addEventListener('touchstart', e => {
        if (e.touches.length) touchLastX = e.touches[0].clientX;
      }, { passive: true });
      heroStrip.addEventListener('touchmove', e => {
        if (!e.touches.length || touchLastX === null) return;
        const x = e.touches[0].clientX;
        const dx = touchLastX - x;
        touchLastX = x;
        const cardW = heroCards[0]?.offsetWidth || 180;
        scrollBoost = clamp(scrollBoost + (dx / Math.max(80, cardW)) * 2.5, -4, 6);
      }, { passive: true });
      heroStrip.addEventListener('touchend', () => { touchLastX = null; }, { passive: true });

      window.addEventListener('scroll', () => {
        const now = performance.now();
        const dt = Math.max(0.008, (now - prevScrollT) / 1000);
        const dy = window.scrollY - prevScrollY;
        prevScrollY = window.scrollY;
        prevScrollT = now;
        const vel = dy / dt;
        const cardW = heroCards[0]?.offsetWidth || 180;
        scrollBoost = clamp(scrollBoost + (vel * 0.35 / Math.max(80, cardW)) * 0.38, -6, 10);
      }, { passive: true });
    }

    function scaleFor(ad) {
      const idx = clamp(Math.floor(ad), 0, scaleCurve.length - 2);
      const frac = ad - idx;
      return scaleCurve[idx] + (scaleCurve[idx + 1] - scaleCurve[idx]) * frac;
    }

    function layoutHeroCarousel(now) {
      if (lastTime && !reduced.matches) {
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        speedCur += (speedTarget - speedCur) * Math.min(1, 4 * dt);
        scrollBoost *= Math.pow(0.04, dt);
        if (Math.abs(scrollBoost) < 0.002) scrollBoost = 0;
        const rate = speedCur * 0.14 + scrollBoost * 0.95;
        flowShift = (((flowShift + dt * rate) % total) + total) % total;
      }
      lastTime = now;
      const half = total / 2;
      heroCards.forEach((card, i) => {
        let d = (i - baseOffset - flowShift) % total;
        if (d < -half) d += total;
        if (d >= half) d -= total;
        const ad = Math.abs(d);
        const s = scaleFor(ad);
        card.style.setProperty('--d', d.toFixed(4));
        card.style.setProperty('--s', s.toFixed(4));
        card.style.zIndex = String(Math.round(20 - ad * 2));
        card.style.setProperty('--fe', ad >= 1.7 ? clamp((ad - 1.7) * 0.9).toFixed(2) : '0');
      });
      if (!reduced.matches && heroFlowRow.isConnected) {
        requestAnimationFrame(layoutHeroCarousel);
      }
    }

    layoutHeroCarousel(performance.now());
  }

  // 3. Rotating highlighter words (.rw)
  document.querySelectorAll('.rw[data-words]').forEach(el => {
    let words;
    try { words = JSON.parse(el.dataset.words); } catch { return; }
    if (!Array.isArray(words) || words.length < 2 || reduced.matches) return;
    let idx = 0;
    setInterval(() => {
      idx = (idx + 1) % words.length;
      el.style.animation = 'none';
      el.textContent = words[idx];
      void el.offsetWidth;
      el.style.animation = '';
    }, 3400);
  });

  // 4. IntersectionObserver reveal ([data-reveal])
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
  if ('IntersectionObserver' in window && !reduced.matches) {
    const revObs = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        revObs.unobserve(entry.target);
      });
    }, { threshold: 0.12 });
    revealEls.forEach(el => revObs.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('is-in'));
  }

  // 5. Service rows floating preview card + lime cursor dot
  const svcList = document.querySelector('.svc-list');
  const pvCard = document.querySelector('.svc-pv-card');
  const pvImg = pvCard?.querySelector('img');
  const cursorDot = document.querySelector('.svc-cursor-dot');
  if (svcList && pvCard && pvImg && cursorDot && finePointer.matches && !reduced.matches) {
    const rows = Array.from(svcList.querySelectorAll('.svc-row'));
    let activeRow = null;
    let px = -999, py = -999, cx = -999, cy = -999, dx = -999, dy = -999;
    let pvFrame = 0;

    function tickPreview() {
      pvFrame = 0;
      if (!activeRow) return;
      cx += (px - cx) * 0.18;
      cy += (py - cy) * 0.18;
      dx += (px - dx) * 0.35;
      dy += (py - dy) * 0.35;
      const tilt = clamp((px - cx) * 0.08, -7, 7);
      pvCard.style.transform = `translate3d(${(cx + 26).toFixed(1)}px, ${(cy - 135).toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
      cursorDot.style.transform = `translate3d(${(dx - 6).toFixed(1)}px, ${(dy - 6).toFixed(1)}px, 0)`;
      if (Math.abs(px - cx) > 0.3 || Math.abs(py - cy) > 0.3) {
        pvFrame = requestAnimationFrame(tickPreview);
      }
    }

    svcList.addEventListener('pointermove', e => {
      px = e.clientX;
      py = e.clientY;
      if (cx < -500) { cx = dx = px; cy = dy = py; }
      if (activeRow && !pvFrame) pvFrame = requestAnimationFrame(tickPreview);
    }, { passive: true });

    rows.forEach(row => {
      row.addEventListener('pointerenter', e => {
        if (window.innerWidth < 901) return;
        activeRow = row;
        px = e.clientX; py = e.clientY;
        if (cx < -500) { cx = dx = px; cy = dy = py; }
        svcList.classList.add('has-hover');
        rows.forEach(r => r.classList.toggle('is-hovered', r === row));
        if (row.dataset.preview && pvImg.getAttribute('src') !== row.dataset.preview) {
          pvImg.src = row.dataset.preview;
        }
        pvCard.classList.add('is-visible');
        cursorDot.classList.add('is-visible');
        if (!pvFrame) pvFrame = requestAnimationFrame(tickPreview);
      });
    });

    svcList.addEventListener('pointerleave', () => {
      activeRow = null;
      svcList.classList.remove('has-hover');
      rows.forEach(r => r.classList.remove('is-hovered'));
      pvCard.classList.remove('is-visible');
      cursorDot.classList.remove('is-visible');
    });
  }

  // 6. Interactive Hanging Lanyard Spring Physics + Typing Founder Switcher
  const fdSec = document.getElementById('about');
  const fdFb = document.querySelector('.fd-fb');
  const fdHang = document.querySelector('.fd-hang');
  const fdHangEl = document.querySelector('.fd-fb-hang');
  const fdSwing = document.querySelector('.fd-fb-swing');
  const fdCard = fdFb?.querySelector('.fd-fb-card');
  const founderBtns = Array.from(document.querySelectorAll('.fd-founder-btn'));
  const founderImg = document.getElementById('fd-founder-img');
  const founderTitleName = document.getElementById('about-founder-name');
  const founderTitleRole = document.getElementById('about-founder-role');
  const founderBadgeName = document.getElementById('fd-founder-badge-name');
  const founderBadgeRole = document.getElementById('fd-founder-badge-role');

  // 6a. Damped Pendulum & Drag Spring Physics
  let springAngZ = 0, springVelZ = 0;
  let springRotY = 0, springVelY = 0;
  let springRotX = 0, springVelX = 0;
  let targetAngZ = 0, targetRotY = 0, targetRotX = 0;
  let isDraggingCard = false;
  let dragStartX = 0, dragStartY = 0;
  let lanyardDropped = false;
  let lastPhysTime = 0;

  function kickLanyard(vz = 140, vy = 95, vx = -28) {
    if (reduced.matches) return;
    springVelZ += vz;
    springVelY += vy;
    springVelX += vx;
  }

  function triggerLanyardDrop() {
    if (!fdFb || lanyardDropped) return;
    lanyardDropped = true;
    fdFb.setAttribute('data-out', 'true');
    kickLanyard(150, 110, -24);
  }

  if (fdFb && fdSwing && !reduced.matches) {
    if (fdCard) {
      fdCard.addEventListener('pointerdown', e => {
        isDraggingCard = true;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        fdCard.classList.add('is-dragging');
        fdCard.setPointerCapture?.(e.pointerId);
      });
      fdCard.addEventListener('pointermove', e => {
        if (isDraggingCard) {
          const dx = clamp((e.clientX - dragStartX) / 140, -1.6, 1.6);
          const dy = clamp((e.clientY - dragStartY) / 140, -1.2, 1.2);
          targetAngZ = -dx * 18;
          targetRotY = dx * 26;
          targetRotX = -dy * 14;
          return;
        }
        if (!finePointer.matches) return;
        const r = fdCard.getBoundingClientRect();
        const nx = clamp(((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2, -1.2, 1.2);
        const ny = clamp(((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2, -1.2, 1.2);
        targetAngZ = nx * -9;
        targetRotY = nx * 16;
        targetRotX = ny * -8;
      }, { passive: true });
      const endDrag = () => {
        if (!isDraggingCard) return;
        isDraggingCard = false;
        fdCard.classList.remove('is-dragging');
        targetAngZ = 0;
        targetRotY = 0;
        targetRotX = 0;
        kickLanyard((Math.random() > 0.5 ? 1 : -1) * 70, 50, 0);
      };
      fdCard.addEventListener('pointerup', endDrag);
      fdCard.addEventListener('pointercancel', endDrag);
      fdCard.addEventListener('pointerleave', () => {
        if (isDraggingCard) return;
        targetAngZ = 0;
        targetRotY = 0;
        targetRotX = 0;
      });
    }

    let lastFdScrollY = window.scrollY;
    window.addEventListener('scroll', () => {
      const dy = window.scrollY - lastFdScrollY;
      lastFdScrollY = window.scrollY;
      if (!fdSec) return;
      const r = fdSec.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) {
        springVelZ = clamp(springVelZ + dy * 0.28, -180, 180);
      }
    }, { passive: true });

    function stepLanyardPhysics(now) {
      if (lastPhysTime) {
        const dt = Math.min(0.032, (now - lastPhysTime) / 1000);
        const k = isDraggingCard ? 180 : 68;
        const d = isDraggingCard ? 18 : 6.2;
        const az = k * (targetAngZ - springAngZ) - d * springVelZ;
        const ay = k * (targetRotY - springRotY) - d * springVelY;
        const ax = k * (targetRotX - springRotX) - d * springVelX;
        springVelZ += az * dt;
        springVelY += ay * dt;
        springVelX += ax * dt;
        springAngZ += springVelZ * dt;
        springRotY += springVelY * dt;
        springRotX += springVelX * dt;
        fdSwing.style.transform = `perspective(900px) rotateZ(${springAngZ.toFixed(2)}deg) rotateY(${springRotY.toFixed(2)}deg) rotateX(${springRotX.toFixed(2)}deg)`;
      }
      lastPhysTime = now;
      if (fdSwing.isConnected) requestAnimationFrame(stepLanyardPhysics);
    }
    requestAnimationFrame(stepLanyardPhysics);
  }

  // 6b. Atlas RotatingWord Typing + Continuous Rotation for #about-founder-name
  const fdRwText = founderTitleName?.querySelector('.rw-text');
  const founderRotationNames = ['Prashant Singh Dangi.', 'Vishesh Pandey.'];
  let founderTypeToken = 0;
  let founderHasTypedOnce = false;
  let founderRotateTimer = 0;
  let founderRotateIdx = 0;
  let fdInView = false;

  function renderTypedChars(text, animateLast = false) {
    if (!fdRwText) return;
    fdRwText.textContent = '';
    for (let i = 0; i < text.length; i++) {
      const sp = document.createElement('span');
      sp.className = 'rw-ch' + (animateLast && i === text.length - 1 ? ' rw-typed' : '');
      sp.setAttribute('data-c', text[i]);
      fdRwText.appendChild(sp);
    }
  }

  function scheduleFounderRotate(delayMs = 2400) {
    clearTimeout(founderRotateTimer);
    if (reduced.matches || !fdInView) return;
    founderRotateTimer = setTimeout(() => {
      if (!fdInView) return;
      founderRotateIdx = (founderRotateIdx + 1) % founderRotationNames.length;
      typeFounderName(founderRotationNames[founderRotateIdx], false, () => scheduleFounderRotate(2400));
    }, delayMs);
  }

  function typeFounderName(targetText, skipDelete = false, onDone = null) {
    if (!founderTitleName || !fdRwText) return;
    clearTimeout(founderRotateTimer);
    const matchIdx = founderRotationNames.indexOf(targetText);
    if (matchIdx >= 0) founderRotateIdx = matchIdx;
    if (reduced.matches) {
      fdRwText.textContent = targetText;
      founderTitleName.setAttribute('data-lit', 'true');
      onDone?.();
      return;
    }
    const token = ++founderTypeToken;
    const currentChars = Array.from(fdRwText.querySelectorAll('.rw-ch'));
    let current = currentChars.length
      ? currentChars.map(c => c.getAttribute('data-c') || '').join('')
      : (fdRwText.textContent || '');

    founderTitleName.removeAttribute('data-lit');

    const startTyping = () => {
      if (token !== founderTypeToken) return;
      let idx = 0;
      const stepType = () => {
        if (token !== founderTypeToken) return;
        idx++;
        renderTypedChars(targetText.slice(0, idx), true);
        if (idx < targetText.length) {
          setTimeout(stepType, 48);
        } else {
          setTimeout(() => {
            if (token === founderTypeToken) {
              founderTitleName.setAttribute('data-lit', 'true');
              onDone?.();
            }
          }, 90);
        }
      };
      stepType();
    };

    if (skipDelete || !current.length) {
      renderTypedChars('');
      setTimeout(startTyping, 120);
      return;
    }

    const stepDelete = () => {
      if (token !== founderTypeToken) return;
      current = current.slice(0, -1);
      renderTypedChars(current, false);
      if (current.length > 0) {
        setTimeout(stepDelete, 24);
      } else {
        setTimeout(startTyping, 150);
      }
    };
    setTimeout(stepDelete, 90);
  }

  if (fdSec && founderTitleName && 'IntersectionObserver' in window) {
    const fdObs = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        fdInView = entry.isIntersecting;
        if (!entry.isIntersecting) {
          clearTimeout(founderRotateTimer);
          return;
        }
        triggerLanyardDrop();
        if (!founderHasTypedOnce) {
          founderHasTypedOnce = true;
          const activeBtn = founderBtns.find(b => b.getAttribute('data-on') === 'true') || founderBtns[0];
          const initName = (activeBtn?.dataset.name || 'Prashant Singh Dangi') + '.';
          typeFounderName(initName, true, () => scheduleFounderRotate(2400));
        } else {
          scheduleFounderRotate(1800);
        }
      });
    }, { threshold: 0.18 });
    fdObs.observe(fdSec);
  } else {
    triggerLanyardDrop();
  }

  if (founderBtns.length && founderImg) {
    const selectFounder = btn => {
      founderBtns.forEach(b => {
        const active = b === btn;
        b.setAttribute('aria-selected', String(active));
        if (active) b.setAttribute('data-on', 'true');
        else b.removeAttribute('data-on');
      });
      if (btn.dataset.img) founderImg.src = btn.dataset.img;
      if (btn.dataset.alt) founderImg.alt = btn.dataset.alt;
      if (btn.dataset.name) {
        founderHasTypedOnce = true;
        fdInView = true;
        typeFounderName(btn.dataset.name + '.', false, () => scheduleFounderRotate(3200));
      }
      if (founderTitleRole && btn.dataset.role) founderTitleRole.textContent = btn.dataset.role;
      if (founderBadgeName && btn.dataset.name) founderBadgeName.textContent = btn.dataset.name;
      if (founderBadgeRole && btn.dataset.role) founderBadgeRole.textContent = btn.dataset.role;
      kickLanyard(165, 130, -32);
      if (fdHangEl && !reduced.matches) {
        fdHangEl.classList.remove('is-swinging');
        void fdHangEl.offsetWidth;
        fdHangEl.classList.add('is-swinging');
      }
    };
    founderBtns.forEach(btn => {
      btn.addEventListener('click', () => selectFounder(btn));
    });
  }

  // 7. Interactive Testimonials Switcher (#testimonials .tm-tabs)
  const tmTabs = Array.from(document.querySelectorAll('.tm-tab'));
  const tmPanel = document.getElementById('tm-panel');
  const tmQuoteText = document.getElementById('tm-quote-text');
  const tmQuoteRole = document.getElementById('tm-quote-role');
  const tmProjLink = document.getElementById('tm-project-link');
  const tmProjText = document.getElementById('tm-project-text');
  if (tmTabs.length && tmPanel && tmQuoteText && tmQuoteRole) {
    let switchTimer = 0;

    function selectTestimonial(index) {
      const tab = tmTabs[index];
      if (!tab) return;
      tmTabs.forEach((btn, i) => {
        const active = i === index;
        btn.setAttribute('aria-selected', String(active));
        if (active) btn.setAttribute('data-on', 'true');
        else btn.removeAttribute('data-on');
      });
      tmPanel.setAttribute('aria-labelledby', tab.id);
      clearTimeout(switchTimer);
      if (reduced.matches) {
        tmQuoteText.textContent = tab.dataset.quote || '';
        tmQuoteRole.textContent = tab.dataset.role || '';
        if (tmProjLink && tab.dataset.href) tmProjLink.href = tab.dataset.href;
        if (tmProjText && tab.dataset.cta) tmProjText.textContent = tab.dataset.cta;
        return;
      }
      tmPanel.classList.add('is-switching');
      switchTimer = setTimeout(() => {
        tmQuoteText.textContent = tab.dataset.quote || '';
        tmQuoteRole.textContent = tab.dataset.role || '';
        if (tmProjLink && tab.dataset.href) tmProjLink.href = tab.dataset.href;
        if (tmProjText && tab.dataset.cta) tmProjText.textContent = tab.dataset.cta;
        tmPanel.classList.remove('is-switching');
      }, 170);
    }

    tmTabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => selectTestimonial(idx));
      tab.addEventListener('keydown', e => {
        let next = null;
        if (e.key === 'ArrowRight') next = (idx + 1) % tmTabs.length;
        else if (e.key === 'ArrowLeft') next = (idx + tmTabs.length - 1) % tmTabs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = tmTabs.length - 1;
        if (next === null) return;
        e.preventDefault();
        selectTestimonial(next);
        tmTabs[next].focus();
      });
    });
  }

  // 7b. Consultation Dialog (#lead-dialog)
  const leadDialog = document.getElementById('lead-dialog');
  const leadDialogClose = leadDialog?.querySelector('.lead-dialog-close');
  if (leadDialog) {
    document.querySelectorAll('[data-open-lead-modal]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault();
        if (!leadDialog.open) leadDialog.showModal();
      });
    });
    leadDialogClose?.addEventListener('click', () => leadDialog.close());
    leadDialog.addEventListener('click', e => {
      if (e.target === leadDialog) leadDialog.close();
    });
    if (new URLSearchParams(location.search).has('service')) {
      setTimeout(() => { if (!leadDialog.open) leadDialog.showModal(); }, 250);
    }
  }

  // 8. Word-by-word scroll-scrubbed statement (.rt[data-rt])
  const rtEl = document.querySelector('[data-rt]');
  let rtWords = [];
  if (rtEl) {
    const raw = rtEl.textContent.trim();
    const parts = raw.split(/\s+/);
    rtEl.textContent = '';
    rtWords = parts.map((word, idx) => {
      const span = document.createElement('span');
      span.className = 'rt-word';
      if (/digital|grow/i.test(word)) span.classList.add('is-accent');
      span.textContent = word;
      rtEl.append(span);
      if (idx < parts.length - 1) rtEl.append(document.createTextNode(' '));
      return span;
    });
  }

  // 9. Atlas Winding Lime Process Path (.story / #story-line-path) + Clip-Path Cards (#why .tg-card & #contact .bc-card)
  const storyEl = document.querySelector('.story');
  const procSec = document.getElementById('process');
  const storyPath = document.getElementById('story-line-path');
  const procTip = document.querySelector('.proc-tip');
  const procSteps = Array.from(document.querySelectorAll('.proc-step'));
  const lanyardBox = document.querySelector('.fd-hang');
  let storyLen = 0;
  let storyMilestones = [];
  let stepLengths = [];

  function buildStoryPath() {
    if (!storyEl || !procSec || !storyPath) return;
    const W = storyEl.clientWidth;
    const H = procSec.offsetHeight;
    if (!W || !H) return;

    const storyRect = storyEl.getBoundingClientRect();
    const isDesktop = window.innerWidth >= 1101;
    let d = '';

    if (isDesktop) {
      const s = W / 1440;
      storyPath.style.strokeWidth = Math.max(8, 10 * s).toFixed(2);
      const parts = [
        `M${(760 * s).toFixed(1)} -12.0`,
        `C${(760 * s).toFixed(1)} ${(170 * s).toFixed(1)} ${(1120 * s).toFixed(1)} ${(150 * s).toFixed(1)} ${(1120 * s).toFixed(1)} ${(330 * s).toFixed(1)}`,
        `C${(1120 * s).toFixed(1)} ${(470 * s).toFixed(1)} ${(420 * s).toFixed(1)} ${(450 * s).toFixed(1)} ${(420 * s).toFixed(1)} ${(610 * s).toFixed(1)}`,
        `C${(420 * s).toFixed(1)} ${(720 * s).toFixed(1)} ${(560 * s).toFixed(1)} ${(770 * s).toFixed(1)} ${(650 * s).toFixed(1)} ${(742 * s).toFixed(1)}`,
        `C${(760 * s).toFixed(1)} ${(708 * s).toFixed(1)} ${(770 * s).toFixed(1)} ${(600 * s).toFixed(1)} ${(696 * s).toFixed(1)} ${(596 * s).toFixed(1)}`,
        `C${(620 * s).toFixed(1)} ${(592 * s).toFixed(1)} ${(610 * s).toFixed(1)} ${(700 * s).toFixed(1)} ${(690 * s).toFixed(1)} ${(760 * s).toFixed(1)}`,
        `C${(780 * s).toFixed(1)} ${(828 * s).toFixed(1)} ${(1040 * s).toFixed(1)} ${(760 * s).toFixed(1)} ${(1040 * s).toFixed(1)} ${(880 * s).toFixed(1)}`,
        `C${(1040 * s).toFixed(1)} ${(1020 * s).toFixed(1)} ${(420 * s).toFixed(1)} ${(980 * s).toFixed(1)} ${(420 * s).toFixed(1)} ${(1120 * s).toFixed(1)}`,
        `C${(420 * s).toFixed(1)} ${(1260 * s).toFixed(1)} ${(1060 * s).toFixed(1)} ${(1180 * s).toFixed(1)} ${(1060 * s).toFixed(1)} ${(1330 * s).toFixed(1)}`,
        `C${(1060 * s).toFixed(1)} ${(1450 * s).toFixed(1)} ${(560 * s).toFixed(1)} ${(1370 * s).toFixed(1)} ${(560 * s).toFixed(1)} ${(1462 * s).toFixed(1)}`,
        `C${(560 * s).toFixed(1)} ${(1520 * s).toFixed(1)} ${(720 * s).toFixed(1)} ${(1500 * s).toFixed(1)} ${(720 * s).toFixed(1)} ${H.toFixed(1)}`
      ];
      if (fdSec && fdFb && lanyardBox) {
        const lRect = lanyardBox.getBoundingClientRect();
        const fdRect = fdSec.getBoundingClientRect();
        const axStory = lRect.left - storyRect.left + lRect.width * 0.5;
        const axFd = lRect.left - fdRect.left + lRect.width * 0.5;
        const ayFd = Math.round(W * 0.19);
        const ayStory = fdRect.top - storyRect.top + ayFd;
        fdFb.style.setProperty('--ax', axFd.toFixed(1) + 'px');
        fdFb.style.setProperty('--ay', ayFd.toFixed(1) + 'px');
        if (ayStory > H + 12) {
          const fdTop = fdRect.top - storyRect.top;
          const wp = [
            [720 * s, H],
            [0.5 * W, fdTop + 0.05 * W],
            [0.47 * W, fdTop + 0.09 * W],
            [0.385 * W, fdTop + 0.147 * W],
            [0.28 * W, fdTop + 0.152 * W],
            [0.215 * W, fdTop + 0.085 * W],
            [0.25 * W, fdTop + 0.028 * W],
            [0.315 * W, fdTop + 0.045 * W],
            [0.385 * W, fdTop + 0.147 * W],
            [0.5 * W, fdTop + 0.186 * W],
            [axStory, ayStory],
            [0.85 * W, ayStory + 0.002 * W],
            [1.04 * W, fdTop + 0.158 * W]
          ];
          for (let i = 0; i < wp.length - 1; i++) {
            const p0 = wp[Math.max(0, i - 1)];
            const p1 = wp[i];
            const p2 = wp[i + 1];
            const p3 = wp[Math.min(wp.length - 1, i + 2)];
            const c1x = p1[0] + (p2[0] - p0[0]) / 6;
            const c1y = p1[1] + (p2[1] - p0[1]) / 6;
            const c2x = p2[0] - (p3[0] - p1[0]) / 6;
            const c2y = p2[1] - (p3[1] - p1[1]) / 6;
            parts.push(`C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`);
          }
        }
      } else if (lanyardBox) {
        const lRect = lanyardBox.getBoundingClientRect();
        const ax = lRect.left - storyRect.left + lRect.width * 0.5;
        const ay = lRect.top - storyRect.top + 6;
        if (ay > H + 12) {
          const midY = H + Math.min(72, Math.max(36, (ay - H) * 0.45));
          parts.push(`C${(720 * s).toFixed(1)} ${midY.toFixed(1)} ${((720 * s + ax) * 0.52).toFixed(1)} ${midY.toFixed(1)} ${ax.toFixed(1)} ${ay.toFixed(1)}`);
        }
      }
      d = parts.join(' ');
    } else {
      storyPath.style.strokeWidth = '8';
      const pts = procSteps.map(step => {
        const ic = step.querySelector('.proc-ic');
        const r = (ic || step).getBoundingClientRect();
        return {
          x: r.left - storyRect.left + r.width * 0.5,
          y: r.top - storyRect.top + r.height * 0.5
        };
      });
      if (pts.length) {
        const first = pts[0];
        const last = pts[pts.length - 1];
        const exitX = Math.min(W - 32, last.x + 110);
        const exitY = Math.min(H - 42, last.y + 84);
        d = [
          `M-40 ${(first.y - 44).toFixed(1)}`,
          `C${(first.x * 0.55).toFixed(1)} ${(first.y - 44).toFixed(1)} ${first.x.toFixed(1)} ${(first.y - 36).toFixed(1)} ${first.x.toFixed(1)} ${first.y.toFixed(1)}`,
          `L${last.x.toFixed(1)} ${last.y.toFixed(1)}`,
          `C${last.x.toFixed(1)} ${exitY.toFixed(1)} ${((last.x + exitX) * 0.5).toFixed(1)} ${exitY.toFixed(1)} ${exitX.toFixed(1)} ${exitY.toFixed(1)}`
        ].join(' ');
      }
    }

    if (!d) return;
    storyPath.setAttribute('d', d);
    storyLen = storyPath.getTotalLength();
    storyPath.style.strokeDasharray = `${storyLen.toFixed(2)}, ${storyLen.toFixed(2)}`;

    // Sample path once to locate exact curve lengths at each step center for monotone interpolation
    const sampleCount = 180;
    const samples = [];
    for (let i = 0; i <= sampleCount; i++) {
      const len = (storyLen * i) / sampleCount;
      const pt = storyPath.getPointAtLength(len);
      samples.push({ len, x: pt.x, y: pt.y });
    }

    const milestones = [{ y: Math.max(0, samples[0].y), len: 0 }];
    stepLengths = procSteps.map((step, i) => {
      const ic = step.querySelector('.proc-ic');
      const r = (ic || step).getBoundingClientRect();
      const tx = r.left - storyRect.left + r.width * 0.5;
      const ty = r.top - storyRect.top + r.height * 0.5;
      let bestLen = (storyLen * (i + 0.5)) / Math.max(1, procSteps.length + 1);
      let bestDist = Infinity;
      for (const sp of samples) {
        const dist = (sp.x - tx) * (sp.x - tx) + (sp.y - ty) * (sp.y - ty);
        if (dist < bestDist) {
          bestDist = dist;
          bestLen = sp.len;
        }
      }
      const prevY = milestones[milestones.length - 1].y;
      milestones.push({ y: Math.max(prevY + 8, ty), len: bestLen });
      return bestLen;
    });
    const endPt = samples[samples.length - 1];
    const prevY = milestones[milestones.length - 1].y;
    milestones.push({ y: Math.max(prevY + 24, endPt.y), len: storyLen });
    storyMilestones = milestones;

    if (reduced.matches) {
      storyPath.style.strokeDashoffset = '0';
      procSteps.forEach(s => s.setAttribute('data-on', ''));
    }
  }

  function lenAtStoryY(targetY) {
    if (storyMilestones.length < 2) return 0;
    if (targetY <= storyMilestones[0].y) return storyMilestones[0].len;
    for (let i = 1; i < storyMilestones.length; i++) {
      const prev = storyMilestones[i - 1];
      const curr = storyMilestones[i];
      if (targetY <= curr.y) {
        const frac = (targetY - prev.y) / Math.max(1, curr.y - prev.y);
        return prev.len + (curr.len - prev.len) * clamp(frac);
      }
    }
    return storyLen;
  }

  const tgSec = document.querySelector('.tg');
  const tgCard = document.querySelector('.tg-card');
  const bcSec = document.querySelector('.bc');
  const bcCard = document.querySelector('.bc-card');

  function updateScrollEffects(forceNav = false) {
    const vh = window.innerHeight;

    // Navbar active pill & footer auto-hide
    updateActiveNav(forceNav);
    updateFooterVisibility();

    if (reduced.matches) return;

    // Scroll-scrubbed winding lime line + sequential step pop-ins
    if (storyEl && procSec && storyPath && storyLen) {
      const sRect = storyEl.getBoundingClientRect();
      const pRect = procSec.getBoundingClientRect();
      const localMidY = vh * 0.56 - sRect.top;
      let drawn = 0;
      if (pRect.bottom <= vh * 0.56) {
        drawn = storyLen;
      } else if (pRect.top < vh * 0.72) {
        const probeY = Math.max(0, localMidY);
        drawn = lenAtStoryY(probeY);
      }
      drawn = clamp(drawn, 0, storyLen);
      storyPath.style.strokeDashoffset = (storyLen - drawn).toFixed(2);

      if (procTip) {
        const activeTip = drawn > 4 && drawn < storyLen - 2 && pRect.top < vh * 0.75 && pRect.bottom > 60;
        procTip.classList.toggle('is-active', activeTip);
        if (activeTip) {
          const tipPt = storyPath.getPointAtLength(drawn);
          procTip.style.transform = `translate(${tipPt.x.toFixed(2)}px, ${tipPt.y.toFixed(2)}px)`;
        }
      }

      procSteps.forEach((step, i) => {
        const stepRect = step.getBoundingClientRect();
        const triggerLen = stepLengths[i] ?? (storyLen * (i + 1)) / (procSteps.length + 1);
        if (drawn >= triggerLen - 24 || stepRect.top <= vh * 0.68) {
          step.setAttribute('data-on', '');
        }
      });

      if (fdSec && !lanyardDropped) {
        const fdRect = fdSec.getBoundingClientRect();
        if (fdRect.top <= vh * 0.78 || drawn >= storyLen * 0.86) {
          triggerLanyardDrop();
        }
      }
    }

    // Testimonials clip-path expansion (.tg)
    if (tgSec && tgCard) {
      const r = tgSec.getBoundingClientRect();
      const span = Math.max(1, r.height - vh);
      const raw = clamp((vh * 0.65 - r.top) / Math.max(160, span * 0.72));
      const c = 1 - Math.pow(1 - clamp(raw), 3);
      const topB = (36 * (1 - c)).toFixed(2);
      const side = (40 * (1 - c)).toFixed(2);
      const radius = Math.round(24 + 16 * c);
      tgCard.style.clipPath = `inset(${topB}% ${side}% ${topB}% ${side}% round ${radius}px)`;
      tgSec.dataset.tgReveal = c >= 0.85 ? 'true' : 'false';
    }

    // Word-by-word reveal (.rt)
    if (rtEl && rtWords.length) {
      const r = rtEl.getBoundingClientRect();
      const p = clamp((vh * 0.86 - r.top) / Math.max(140, vh * 0.44));
      const litCount = Math.round(p * rtWords.length);
      rtWords.forEach((w, i) => w.classList.toggle('is-lit', i < litCount));
    }

    // Contact dark card clip-path expansion (.bc-track -> .bc-card)
    if (bcSec && bcCard) {
      const bcTrack = bcSec.querySelector('.bc-track');
      const bcStage = bcSec.querySelector('.bc-stage');
      const bcHead = bcSec.querySelector('.bc-head');
      const bcRule = bcSec.querySelector('.bc-rule');
      const r = (bcTrack || bcSec).getBoundingClientRect();
      const stageRect = (bcStage || bcSec).getBoundingClientRect();
      const span = Math.max(1, r.height - vh);
      const raw = clamp(-r.top / Math.max(140, span * 0.78));
      const c = 1 - Math.pow(1 - raw, 3);
      const isDesk = window.innerWidth >= 1024;
      const ruleBottom = bcRule ? (bcRule.getBoundingClientRect().bottom - stageRect.top) : (isDesk ? 310 : 220);
      const startTop = clamp(ruleBottom + (isDesk ? 40 : 28), 200, Math.max(240, vh * 0.56));
      const endTop = isDesk ? 96 : 80;
      const startSidePct = isDesk ? 33 : 16;
      const endSidePx = isDesk ? 24 : 16;
      const sidePct = startSidePct * (1 - c);
      const sidePx = endSidePx * c;
      const topPx = startTop + (endTop - startTop) * c;
      const botPx = isDesk ? 84 : 76;
      const roundPx = isDesk ? 40 : 28;
      bcCard.style.clipPath = `inset(${topPx.toFixed(1)}px calc(${sidePct.toFixed(2)}% + ${sidePx.toFixed(1)}px) ${botPx}px calc(${sidePct.toFixed(2)}% + ${sidePx.toFixed(1)}px) round ${roundPx}px)`;
      if (bcRule) {
        bcRule.style.opacity = String(clamp(1 - c * 3.2));
      }
      if (bcHead) {
        bcHead.style.opacity = String(clamp(1 - Math.max(0, c - 0.15) * 1.8));
      }
      const words = bcSec.querySelectorAll('.bc-word');
      if (words.length === 2) {
        const shift = (128 * c).toFixed(1);
        const blur = (6 * c).toFixed(2);
        words[0].style.transform = `translateX(${shift}px)`;
        words[1].style.transform = `translateX(-${shift}px)`;
        words[0].style.filter = `blur(${blur}px)`;
        words[1].style.filter = `blur(${blur}px)`;
      }
      bcSec.dataset.grown = c >= 0.57 ? 'true' : 'false';
    }
  }

  // 9b. 3D Curved Pre-Footer Strip (.ct-strip-track)
  const ctStrip = document.querySelector('.ct-strip');
  const ctTrack = ctStrip?.querySelector('.ct-strip-track');
  if (ctStrip && ctTrack && !reduced.matches) {
    const ctTiles = Array.from(ctTrack.querySelectorAll('.ct-tile'));
    const halfCount = Math.floor(ctTiles.length / 2);
    let ctOffset = 0;
    let ctLast = 0;
    let scrollBoost = 0;
    let lastScrollY = window.scrollY;

    window.addEventListener('scroll', () => {
      const dy = Math.abs(window.scrollY - lastScrollY);
      lastScrollY = window.scrollY;
      scrollBoost = Math.min(0.45, scrollBoost + dy * 0.002);
    }, { passive: true });

    function tickCtStrip(now) {
      if (ctLast && ctTiles.length) {
        const dt = Math.min(0.05, (now - ctLast) / 1000);
        const cs = getComputedStyle(ctStrip);
        const baseSpeed = parseFloat(cs.getPropertyValue('--strip-speed')) || 44;
        const curveDepth = parseFloat(cs.getPropertyValue('--curve-depth')) || 130;
        const curveAngle = parseFloat(cs.getPropertyValue('--curve-angle')) || 46;
        const tileW = ctTiles[0].offsetWidth || 260;
        const pitch = tileW + 12;
        const loopW = pitch * halfCount;
        ctOffset = (ctOffset + dt * baseSpeed * (1 + scrollBoost)) % Math.max(1, loopW);
        scrollBoost *= 0.94;
        ctTrack.style.transform = `translate3d(-${ctOffset.toFixed(2)}px, 0, 0)`;

        const vw = ctStrip.clientWidth || window.innerWidth;
        const centerX = vw * 0.5;
        const flatHalf = vw >= 768 ? pitch * 0.65 : pitch * 0.25;
        const edgeSpan = Math.max(1, vw * 0.52 - flatHalf);
        for (let i = 0; i < ctTiles.length; i++) {
          const tile = ctTiles[i];
          const cx = i * pitch - ctOffset + tileW * 0.5;
          const dist = cx - centerX;
          const absD = Math.abs(dist);
          if (absD <= flatHalf) {
            tile.style.transform = 'translateZ(0px) rotateY(0deg) scale(1, 1)';
          } else {
            const o = clamp((absD - flatHalf) / edgeSpan, 0, 1.15);
            const curve = o * o;
            const sign = dist < 0 ? 1 : -1;
            const ry = (sign * curveAngle * o).toFixed(2);
            const tz = (curveDepth * curve).toFixed(1);
            const sx = (1 + 0.14 * curve).toFixed(3);
            const sy = (1 + 0.24 * curve).toFixed(3);
            tile.style.transformOrigin = dist < 0 ? '100% 50%' : '0% 50%';
            tile.style.transform = `translateZ(${tz}px) rotateY(${ry}deg) scale(${sx}, ${sy})`;
          }
        }
      }
      ctLast = now;
      if (ctStrip.isConnected) requestAnimationFrame(tickCtStrip);
    }
    requestAnimationFrame(tickCtStrip);
  }

  let scrollTick = 0;
  function scheduleScroll() {
    if (!scrollTick) {
      scrollTick = requestAnimationFrame(() => {
        scrollTick = 0;
        updateScrollEffects();
      });
    }
  }

  window.addEventListener('scroll', scheduleScroll, { passive: true });
  window.addEventListener('resize', () => {
    buildStoryPath();
    updateScrollEffects(true);
    drawFooterWordmark();
  }, { passive: true });

  // 10. FAQ Folder-Tab Accordion
  const faqItems = Array.from(document.querySelectorAll('.fq, .fq-item'));
  faqItems.forEach(item => {
    const btn = item.querySelector('.fq-btn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const isCurrentlyOpen = item.classList.contains('is-open') || item.hasAttribute('data-open');
      const willOpen = !isCurrentlyOpen;
      faqItems.forEach(other => {
        const open = other === item && willOpen;
        other.classList.toggle('is-open', open);
        if (open) {
          other.setAttribute('data-open', 'true');
        } else {
          other.removeAttribute('data-open');
        }
        other.querySelector('.fq-btn')?.setAttribute('aria-expanded', String(open));
      });
    });
  });

  // 11. Interactive Dot-Matrix "apna digi" Footer Canvas Wordmark (Atlas DotWordmark physics)
  const ftCanvas = document.getElementById('ft-word-canvas');
  const ftWordWrap = ftCanvas?.closest('.ft-word');
  let ftParticles = [];
  let ftRestCanvas = null;
  let ftStep = 7;
  let ftRadius = 3.15;
  let ftW = 0;
  let ftH = 0;
  let ftDpr = 1;
  let ftRaf = 0;

  const ftPointer = { active: false, x: 0, y: 0, vx: 0, vy: 0 };

  // 17-entry LUT: #f9f9f9 -> #57ad15 (0.2) -> #a5ee10 (0.6) -> #e7ff25 (1.0)
  const ftLut = Array.from({ length: 17 }, (_, idx) => {
    const t = idx / 16;
    let c0, c1, k;
    if (t <= 0.2) {
      c0 = [249, 249, 249]; c1 = [87, 173, 21]; k = t / 0.2;
    } else if (t <= 0.6) {
      c0 = [87, 173, 21]; c1 = [165, 238, 16]; k = (t - 0.2) / 0.4;
    } else {
      c0 = [165, 238, 16]; c1 = [231, 255, 37]; k = (t - 0.6) / 0.4;
    }
    const r = Math.round(c0[0] + (c1[0] - c0[0]) * k);
    const g = Math.round(c0[1] + (c1[1] - c0[1]) * k);
    const b = Math.round(c0[2] + (c1[2] - c0[2]) * k);
    return `rgb(${r}, ${g}, ${b})`;
  });

  function drawFooterWordmark() {
    if (!ftCanvas) return;
    const ctx = ftCanvas.getContext('2d');
    if (!ctx) return;

    const w = ftCanvas.clientWidth;
    if (!w) return;
    const baseOff = document.createElement('canvas');
    const boctx = baseOff.getContext('2d', { willReadFrequently: true });
    if (!boctx) return;
    boctx.font = '800 100px Geist, Inter, system-ui, sans-serif';
    const metrics = boctx.measureText('apna digi');
    const ascent = metrics.actualBoundingBoxAscent || 76;
    const descent = metrics.actualBoundingBoxDescent || 18;
    const textH = ascent + descent;

    if (ftWordWrap && w < 640) {
      ftWordWrap.style.minHeight = Math.ceil(((w * 0.96) / Math.max(1, metrics.width)) * textH + 14) + 'px';
    } else if (ftWordWrap) {
      ftWordWrap.style.minHeight = '';
    }

    const h = ftCanvas.clientHeight;
    if (!h) return;

    ftW = w;
    ftH = h;
    ftDpr = Math.min(1.5, window.devicePixelRatio || 1);
    ftCanvas.width = Math.round(w * ftDpr);
    ftCanvas.height = Math.round(h * ftDpr);

    const scale = Math.min((w * 0.96) / Math.max(1, metrics.width), (h - 12) / Math.max(1, textH));
    const fontSize = 100 * scale;

    baseOff.width = Math.max(240, Math.round(w));
    baseOff.height = Math.max(60, Math.round(h));
    boctx.clearRect(0, 0, baseOff.width, baseOff.height);
    boctx.fillStyle = '#ffffff';
    boctx.font = `800 ${fontSize}px Geist, Inter, system-ui, sans-serif`;
    boctx.textAlign = 'center';
    boctx.textBaseline = 'alphabetic';
    boctx.fillText('apna digi', baseOff.width / 2, baseOff.height - descent * scale);

    const data = boctx.getImageData(0, 0, baseOff.width, baseOff.height).data;
    ftStep = w >= 640 ? 7 : 5;
    ftRadius = 0.45 * ftStep;
    ftParticles = [];

    const xOff = (w % ftStep) * 0.5;
    for (let y = ftStep * 0.5; y < baseOff.height; y += ftStep) {
      const py = Math.floor(y);
      for (let x = ftStep * 0.5 + xOff; x < baseOff.width; x += ftStep) {
        const px = Math.floor(x);
        if (data[(py * baseOff.width + px) * 4 + 3] > 110) {
          ftParticles.push({ bx: x, by: y, ox: 0, oy: 0, vx: 0, vy: 0 });
        }
      }
    }

    ftRestCanvas = document.createElement('canvas');
    ftRestCanvas.width = ftCanvas.width;
    ftRestCanvas.height = ftCanvas.height;
    const rctx = ftRestCanvas.getContext('2d');
    rctx.setTransform(ftDpr, 0, 0, ftDpr, 0, 0);
    rctx.fillStyle = ftLut[0];
    rctx.beginPath();
    for (const p of ftParticles) {
      rctx.moveTo(p.bx + ftRadius, p.by);
      rctx.arc(p.bx, p.by, ftRadius, 0, Math.PI * 2);
    }
    rctx.fill();

    ctx.setTransform(ftDpr, 0, 0, ftDpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(ftRestCanvas, 0, 0, w, h);
  }

  function stepFooterWordmark() {
    ftRaf = 0;
    if (!ftCanvas || !ftRestCanvas || !ftParticles.length) return;
    const ctx = ftCanvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(ftDpr, 0, 0, ftDpr, 0, 0);
    ctx.clearRect(0, 0, ftW, ftH);
    ctx.drawImage(ftRestCanvas, 0, 0, ftW, ftH);

    const R = 140;
    const R2 = R * R;
    const speed = Math.min(40, Math.hypot(ftPointer.vx, ftPointer.vy));
    const buckets = Array.from({ length: 17 }, () => []);
    let moving = false;

    for (const p of ftParticles) {
      let ax = 0;
      let ay = 0;
      if (ftPointer.active) {
        const px = p.bx + p.ox;
        const py = p.by + p.oy;
        const dx = px - ftPointer.x;
        const dy = py - ftPointer.y;
        const distSq = dx * dx + dy * dy;
        if (distSq > 0.001 && distSq < R2) {
          const dist = Math.sqrt(distSq);
          const l = Math.pow(1 - dist / R, 2);
          const c = l * (1.6 + 0.22 * speed);
          const nx = dx / dist;
          const ny = dy / dist;
          ax += nx * c;
          ay += ny * c;
          const swirlSign = ftPointer.vx * dy - ftPointer.vy * dx >= 0 ? 1 : -1;
          const swirl = swirlSign * 0.35 * c;
          ax += -ny * swirl + ftPointer.vx * 0.12 * l;
          ay += nx * swirl + ftPointer.vy * 0.12 * l;
        }
      }

      p.vx = (p.vx + ax - 0.07 * p.ox) * 0.78;
      p.vy = (p.vy + ay - 0.07 * p.oy) * 0.78;
      p.ox += p.vx;
      p.oy += p.vy;

      const disp = Math.hypot(p.ox, p.oy);
      const vel = Math.hypot(p.vx, p.vy);
      if (disp > 0.05 || vel > 0.05) {
        moving = true;
        ctx.clearRect(p.bx - ftStep * 0.52, p.by - ftStep * 0.52, ftStep * 1.04, ftStep * 1.04);
        const bucketIdx = Math.min(16, Math.round(Math.min(1, disp / 36) * 16));
        buckets[bucketIdx].push(p.bx + p.ox, p.by + p.oy);
      }
    }

    for (let i = 0; i < buckets.length; i++) {
      const coords = buckets[i];
      if (!coords.length) continue;
      ctx.fillStyle = ftLut[i];
      ctx.beginPath();
      for (let j = 0; j < coords.length; j += 2) {
        const x = coords[j];
        const y = coords[j + 1];
        ctx.moveTo(x + ftRadius, y);
        ctx.arc(x, y, ftRadius, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    ftPointer.vx *= 0.85;
    ftPointer.vy *= 0.85;

    if (ftPointer.active || moving) {
      ftRaf = requestAnimationFrame(stepFooterWordmark);
    }
  }

  function startFooterLoop() {
    if (!ftRaf && !reduced.matches) {
      ftRaf = requestAnimationFrame(stepFooterWordmark);
    }
  }

  if (footer && ftCanvas && !reduced.matches) {
    const updatePointer = (clientX, clientY) => {
      const r = ftCanvas.getBoundingClientRect();
      const nx = clientX - r.left;
      const ny = clientY - r.top;
      if (ftPointer.active) {
        ftPointer.vx = nx - ftPointer.x;
        ftPointer.vy = ny - ftPointer.y;
      } else {
        ftPointer.vx = 0;
        ftPointer.vy = 0;
      }
      ftPointer.x = nx;
      ftPointer.y = ny;
      ftPointer.active = true;
      startFooterLoop();
    };

    footer.addEventListener('pointermove', e => updatePointer(e.clientX, e.clientY), { passive: true });
    footer.addEventListener('pointerleave', () => {
      ftPointer.active = false;
      startFooterLoop();
    });
    footer.addEventListener('touchstart', e => {
      if (e.touches[0]) updatePointer(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    footer.addEventListener('touchmove', e => {
      if (e.touches[0]) updatePointer(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    footer.addEventListener('touchend', () => { ftPointer.active = false; startFooterLoop(); });
    footer.addEventListener('touchcancel', () => { ftPointer.active = false; startFooterLoop(); });
  }

  document.fonts?.ready.then(() => {
    buildStoryPath();
    updateScrollEffects(true);
    drawFooterWordmark();
  });
  window.addEventListener('load', () => {
    buildStoryPath();
    updateScrollEffects(true);
    drawFooterWordmark();
  }, { once: true });
  buildStoryPath();
  updateScrollEffects(true);
  drawFooterWordmark();
})();
