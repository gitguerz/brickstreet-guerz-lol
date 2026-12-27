/* Editorial Scroll Choreography — Native scroll untouched, GPU scaleX hairline,
   clip-path masked reveals, fast-flick safety sweep, instant Pause-motion unlock */
(function () {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const progressBar = document.querySelector('.scroll-progress');
  const targets = Array.from(document.querySelectorAll('[data-reveal]'));

  let paused = reduced.matches;

  function unlockAll() {
    targets.forEach((el) => el.classList.add('is-visible'));
  }

  function updateProgress() {
    if (!progressBar || paused) return;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(1, Math.max(0, window.scrollY / max));
    progressBar.style.transform = `scaleX(${pct.toFixed(4)}) translateZ(0)`;
    window.dispatchEvent(new CustomEvent('brick:scroll-progress', { detail: { progress: pct } }));
  }

  if (!paused && 'IntersectionObserver' in window) {
    root.classList.add('js-reveal');
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const delay = Number(entry.target.getAttribute('data-stagger') || 0);
            if (delay > 0) entry.target.style.transitionDelay = `${delay}ms`;
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: '0px 0px -3% 0px' }
    );

    targets.forEach((el) => io.observe(el));

    let sweepTimer = null;
    window.addEventListener(
      'scroll',
      () => {
        updateProgress();
        if (sweepTimer) clearTimeout(sweepTimer);
        sweepTimer = setTimeout(() => {
          const vh = window.innerHeight;
          targets.forEach((el) => {
            if (!el.classList.contains('is-visible')) {
              const rect = el.getBoundingClientRect();
              if (rect.top < vh * 1.05) {
                el.classList.add('is-visible');
                io.unobserve(el);
              }
            }
          });
        }, 120);
      },
      { passive: true }
    );
  } else {
    unlockAll();
  }

  window.addEventListener('brick:motion-toggle', (e) => {
    paused = Boolean(e.detail && e.detail.paused);
    root.classList.toggle('motion-paused', paused);
    if (paused) {
      unlockAll();
    } else {
      updateProgress();
    }
  });

  if (typeof reduced.addEventListener === 'function') {
    reduced.addEventListener('change', (e) => {
      paused = e.matches;
      root.classList.toggle('motion-paused', paused);
      if (paused) unlockAll();
    });
  }

  updateProgress();
})();
