(() => {
  const scene = document.querySelector('.why-cinema');
  if (!scene) return;
  const stage = scene.querySelector('.why-cinema-stage');
  const video = scene.querySelector('video');
  const header = document.querySelector('.site-header');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches) return;

  let enabled = true, target = 0, position = 0, frame = 0, previous = 0;
  let near = false, useFrames = false, frameFailed = false, lastIndex = -1, width = 0, height = 0;
  let needsMeasure = true;
  const canvas = document.createElement('canvas');
  canvas.className = 'why-frame-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const context = canvas.getContext('2d', { alpha: false });
  if (context) stage.insertBefore(canvas, stage.querySelector('.why-cinema-caption'));
  const sheets = new Map();
  const decoded = new WeakSet();
  const frameCount = 240, perSheet = 8, sheetCount = 30;

  function loadSheet(index) {
    if (index < 0 || index >= sheetCount) return null;
    if (sheets.has(index)) return sheets.get(index);
    const image = new Image();
    image.decoding = 'async';
    image.onload = async () => {
      try { if (image.decode) await image.decode(); }
      catch { frameFailed = true; useFrames = false; canvas.classList.remove('is-ready'); }
      decoded.add(image);
      if (enabled && near) schedule();
    };
    image.onerror = () => {
      frameFailed = true; useFrames = false;
      canvas.classList.remove('is-ready');
      if (enabled && near) schedule();
    };
    sheets.set(index, image);
    image.src = 'public/videos/why-frames/sheet-' + String(index + 1).padStart(2, '0') + '.jpg';
    return image;
  }
  function resizeCanvas() {
    if (!context) return;
    const ratio = Math.min(devicePixelRatio || 1, 1.5, 1920 / Math.max(1, stage.clientWidth));
    const w = Math.max(1, Math.round(stage.clientWidth * ratio));
    const h = Math.max(1, Math.round(stage.clientHeight * ratio));
    if (w !== width || h !== height) {
      width = canvas.width = w;
      height = canvas.height = h;
      lastIndex = -1;
    }
  }
  function draw(index) {
    const sheetIndex = Math.floor(index / perSheet);
    const image = loadSheet(sheetIndex);
    // Keep the previous decoded frame visible while the next sheet loads.
    if (!image || !decoded.has(image) || !image.naturalWidth) return;
    if (index !== lastIndex || !canvas.classList.contains('is-ready')) {
      const tile = index % perSheet, sw = image.naturalWidth / 4, sh = image.naturalHeight / 2;
      const scale = Math.max(width / sw, height / sh);
      const dw = sw * scale, dh = sh * scale;
      context.drawImage(image, (tile % 4) * sw, Math.floor(tile / 4) * sh, sw, sh,
        (width - dw) / 2, (height - dh) / 2, dw, dh);
      canvas.classList.add('is-ready');
      useFrames = true;
      lastIndex = index;
    }
    const direction = target >= position ? 1 : -1;
    loadSheet(sheetIndex + direction);
    // Bound decoded image memory to the current sheet and its neighbors.
    for (const key of sheets.keys()) if (Math.abs(key - sheetIndex) > 1) sheets.delete(key);
  }
  function seekFallback() {
    if ((!frameFailed && context) || useFrames || video.seeking || video.readyState < 1 || !Number.isFinite(video.duration)) return;
    const time = Math.min(video.duration - .04, position * video.duration);
    if (Math.abs(video.currentTime - time) > .04) video.currentTime = Math.max(0, time);
  }
  function animate(now) {
    frame = 0;
    if (!enabled) return;
    if (needsMeasure) updateGeometry();
    if (!near) { previous = 0; return; }
    const dt = previous ? Math.min(50, now - previous) : 16;
    previous = now;
    position += (target - position) * (1 - Math.exp(-dt / 65));
    if (Math.abs(target - position) < .0005) position = target;
    scene.style.setProperty('--why-caption-shift', (8 * (1 - position)).toFixed(2) + 'px');
    if (context && !frameFailed) draw(Math.min(frameCount - 1, Math.floor(position * (frameCount - 1))));
    seekFallback();
    if (position !== target) schedule();
    else previous = 0;
  }
  function schedule() { if (enabled && !frame) frame = requestAnimationFrame(animate); }
  function measure() {
    needsMeasure = true;
    schedule();
  }
  function updateGeometry() {
    if (!enabled) return;
    needsMeasure = false;
    const rect = scene.getBoundingClientRect();
    const headerHeight = header.getBoundingClientRect().height;
    const distance = Math.max(1, rect.height - stage.offsetHeight);
    target = Math.min(1, Math.max(0, (headerHeight - rect.top) / distance));
    near = rect.bottom > -innerHeight && rect.top < innerHeight * 1.8;
    if (near) resizeCanvas();
    else { position = target; previous = 0; }
  }
  function restoreNative() {
    enabled = false;
    cancelAnimationFrame(frame);
    video.pause(); video.controls = true;
    video.removeAttribute('aria-hidden');
    scene.classList.remove('is-enhanced');
    scene.removeAttribute('style');
    canvas.remove(); sheets.clear();
    window.removeEventListener('scroll', measure);
    window.removeEventListener('resize', measure);
    observer?.disconnect();
  }
  video.pause(); video.muted = true; video.controls = false; video.preload = 'auto';
  video.setAttribute('aria-hidden', 'true');
  scene.classList.add('is-enhanced');
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) { loadSheet(0); loadSheet(1); }
  }, { rootMargin: '1200px' }) : null;
  observer?.observe(scene);
  if (!observer && context) { loadSheet(0); loadSheet(1); }
  video.addEventListener('loadedmetadata', measure);
  video.addEventListener('seeked', () => { if (enabled && near && !useFrames) seekFallback(); });
  video.addEventListener('error', () => { if (frameFailed || !context) restoreNative(); }, { once: true });
  motion.addEventListener('change', event => { if (event.matches) restoreNative(); });
  window.addEventListener('scroll', measure, { passive: true });
  window.addEventListener('resize', measure);
  measure();
})();
