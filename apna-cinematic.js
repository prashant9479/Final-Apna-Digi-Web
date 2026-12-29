(() => {
  const page = document.body;
  const scene = document.querySelector('.cinematic-scene');
  if (!page.classList.contains('cinematic-service') || !scene) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const video = scene.querySelector('video');
  const play = scene.querySelector('.scene-play');
  const sound = scene.querySelector('.scene-sound');

  function updateControls() {
    play.textContent = video.ended ? 'Replay video' : video.paused ? 'Play video' : 'Pause video';
    sound.textContent = video.muted ? 'Turn sound on' : 'Turn sound off';
  }
  function playVideo() {
    const attempt = video.play();
    if (attempt) attempt.catch(updateControls);
  }
  play.addEventListener('click', () => {
    if (video.paused || video.ended) {
      if (video.ended) video.currentTime = 0;
      playVideo();
    } else {
      video.pause();
    }
  });
  sound.addEventListener('click', () => {
    video.muted = !video.muted;
    updateControls();
  });
  ['play', 'pause', 'ended', 'volumechange', 'timeupdate', 'durationchange'].forEach(event => {
    video.addEventListener(event, updateControls);
  });
  video.addEventListener('error', () => {
    video.controls = true;
    scene.classList.remove('is-enhanced');
  }, { once: true });

  video.controls = false;
  video.muted = false;
  scene.classList.add('is-enhanced');
  updateControls();
  const autoplay = video.play();
  if (autoplay) autoplay.catch(error => {
    if (error.name === 'NotAllowedError') {
      video.muted = true;
      playVideo();
    }
    updateControls();
  });

  let frame = 0;
  window.addEventListener('scroll', () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      page.style.setProperty('--hero-shift', Math.min(window.scrollY * 0.12, 32) + 'px');
      frame = 0;
    });
  }, { passive: true });

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('reveal-ready');
        entry.target.classList.remove('reveal-pending');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('main > section:not(.cinematic-scene) h2, main > section:not(.cinematic-scene) p, main .panel, main .related').forEach((item, index) => {
      if (item.getBoundingClientRect().top < window.innerHeight) return;
      item.style.setProperty('--reveal-delay', (index % 3) * 70 + 'ms');
      item.classList.add('reveal-pending');
      observer.observe(item);
    });
  }
})();
