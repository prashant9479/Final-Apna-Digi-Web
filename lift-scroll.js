(() => {
  const journey = document.querySelector('#lift-journey');
  const footer = document.querySelector('.site-footer');
  const page = document.querySelector('main');
  const background = document.querySelector('#lift-background');
  if (!journey || !background || !window.gsap || !window.ScrollTrigger) return;
  const video = background.querySelector('video');
  const stage = background.querySelector('.lift-stage');
  const scrim = background.querySelector('.lift-scrim');
  const home = journey.querySelector('#home');
  const services = journey.querySelector('#services');
  const about = journey.querySelector('#about');
  const cards = [...services.querySelectorAll('.service-card')];
  cards.forEach(card => {
    card.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse') return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mouse-x', (event.clientX - rect.left) + 'px');
      card.style.setProperty('--mouse-y', (event.clientY - rect.top) + 'px');
    }, { passive: true });
  });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) return;
  gsap.registerPlugin(ScrollTrigger);
  const headerHeight = () => document.querySelector('.site-header').getBoundingClientRect().height;
  document.body.classList.add('lift-ready');
  background.classList.add('is-visible');
  video.muted = true;
  video.pause();
  // Preserve the last decoded frame while the browser seeks the video.
  const canvas = document.createElement('canvas');
  canvas.className = 'lift-frame-canvas';
  const ctx = canvas.getContext('2d');
  let sequence = null, lastSequenceTime = 0;
  if (ctx) {
    stage.append(canvas);
    stage.classList.add('has-frame-canvas');
  }
  function paintFrame() {
    if (sequence && !sequence.failed) return;
    if (!ctx || video.readyState < 2 || !video.videoWidth) return;
    try {
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.classList.add('has-frame');
    } catch { /* Keep the section still visible until decoding finishes. */ }
  }
  video.addEventListener('seeked', paintFrame);
  video.addEventListener('loadeddata', paintFrame);
  if (video.readyState >= 2) paintFrame();
  const stills = ['lift-poster.jpg', 'lift-services.jpg', 'lift-about.jpg', 'lift-finale.jpg'];
  const stillImages = stills.map(name => {
    const image = new Image();
    image.src = 'public/videos/' + name;
    return image;
  });
  let stillIndex = -1;
  const clock = { time: 0 };
  let smooth = 0, previous = 0, renderFrame = 0;
  if (ctx && window.createApnaFrameSequence) {
    sequence = window.createApnaFrameSequence({
      folder: 'public/videos/lift-frames', context: ctx, onReady: scheduleRender
    });
  }
  const timeline = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  timeline.to(clock, { time: 4.6, duration: 4.6 }, 0)
    .to(clock, { time: 8, duration: 3.4 }, 4.6)
    .to(clock, { time: 9.95, duration: 1.95 }, 8)
    .to(home.querySelector('.screen-inner'), { opacity: 0, y: -18, duration: .9 }, .15)
    .to(stage, { scale: 1, borderRadius: 0, filter: 'brightness(1) blur(0px)', duration: .7, ease: 'sine.inOut' }, 4.6)
    .to(scrim, { opacity: .06, duration: .7 }, 4.6)
    .to(stage, { scale: 1, borderRadius: 0, filter: 'brightness(1) blur(0px)', duration: 1.3, ease: 'sine.inOut' }, 6.7)
    .to(scrim, { opacity: .25, duration: 1.3 }, 6.7)
    .to(scrim, { opacity: .55, duration: 1.2, ease: 'sine.inOut' }, 8);

  const aboutReveal = about.querySelector('.about-reveal');
  const canPinAbout = aboutReveal && aboutReveal.offsetHeight <= innerHeight - headerHeight();
  const pin = ScrollTrigger.create({
    trigger: about, start: () => 'top top+=' + headerHeight(),
    end: () => '+=' + Math.round(innerHeight * .65),
    pin: canPinAbout ? aboutReveal : false, pinSpacing: true, invalidateOnRefresh: true
  });
  let serviceStart = 0;
  function refreshGeometry(self) {
    serviceStart = services.getBoundingClientRect().top + window.scrollY - headerHeight();
    sync(self);
  }
  function sync(self) {
    const y = self.scroll();
    const start = self.start;
    const aboutStart = pin.start;
    const mix = (a,b) => Math.max(0, Math.min(1, (y-a) / Math.max(1,b-a)));
    let time;
    if (y < serviceStart) time = 4.6 * mix(start, serviceStart);
    else if (y < aboutStart) time = 4.6 + 3.4 * mix(serviceStart, aboutStart);
    else time = 8 + 1.95 * mix(aboutStart, self.end);
    timeline.time(time, false);
    const index = time >= 9.65 ? 3 : time >= 8 ? 2 : time >= 4.6 ? 1 : 0;
    if (index !== stillIndex) {
      stillIndex = index;
      stage.style.backgroundImage = 'url("public/videos/' + stills[index] + '")';
    }
    scheduleRender();
  }
  const master = ScrollTrigger.create({
    trigger: home, start: () => 'top top+=' + headerHeight(),
    end: () => {
      const end = footer || page;
      return end.getBoundingClientRect().bottom + window.scrollY - innerHeight;
    }, invalidateOnRefresh: true, refreshPriority: -1,
    onUpdate: sync, onRefresh: refreshGeometry, onToggle: sync
  });
  function scheduleRender() {
    if (!renderFrame) renderFrame = requestAnimationFrame(render);
  }
  function render(now) {
    renderFrame = 0;
    const dt = previous ? Math.min(50, now - previous) : 16;
    previous = now;
    smooth += (clock.time - smooth) * (1 - Math.exp(-dt / 90));
    if (Math.abs(clock.time - smooth) < .008) smooth = clock.time;
    if (sequence && !sequence.failed) {
      if (sequence.draw(smooth, smooth >= lastSequenceTime)) canvas.classList.add('has-frame');
      lastSequenceTime = smooth;
    } else if (video.readyState >= 2 && !video.seeking && Math.abs(video.currentTime - smooth) > .015) {
      video.currentTime = Math.max(0, Math.min(smooth, (video.duration || 10) - .04));
    }
    if (smooth !== clock.time) scheduleRender();
    else previous = 0;
  }
  video.addEventListener('seeked', scheduleRender);
  video.addEventListener('loadeddata', scheduleRender, { once: true });
  video.addEventListener('error', () => { video.style.visibility = 'hidden'; });
  scheduleRender();
  ScrollTrigger.refresh();
  sync(master);
})();
