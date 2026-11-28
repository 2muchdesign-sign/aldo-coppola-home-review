(() => {
  'use strict';

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const format = number => String(number).padStart(2, '0');

  document.querySelectorAll('[data-editorial-rail]').forEach(rail => {
    const track = rail.querySelector('.editorial-track');
    const previous = rail.querySelector('[data-rail-prev]');
    const next = rail.querySelector('[data-rail-next]');
    const count = rail.querySelector('output');
    const cards = Array.from(track.children);
    if (cards.length < 2) return;

    let current = 0;
    let stops = [];
    let maxOffset = 0;
    let frame = 0;
    let requested = null;

    function sync() {
      frame = 0;
      const offset = track.scrollLeft;
      const hitEnd = offset >= maxOffset - 2;
      const active = stops.reduce((nearest, stop, index) =>
        Math.abs(stop - offset) < Math.abs(stops[nearest] - offset) ? index : nearest, 0);
      if (active !== current || !cards[active].hasAttribute('data-current')) {
        cards[current].removeAttribute('data-current');
        cards[active].setAttribute('data-current', '');
        current = active;
      }
      if (requested !== null && Math.abs(offset - stops[requested]) < 3) requested = null;
      previous.setAttribute('aria-disabled', String(offset <= 2));
      next.setAttribute('aria-disabled', String(hitEnd));
      const caption = `${format(hitEnd ? cards.length : current + 1)} / ${format(cards.length)}`;
      if (count.textContent !== caption) count.textContent = caption;
      rail.style.setProperty('--rail-progress', maxOffset ? offset / maxOffset : 1);
    }

    function measure() {
      maxOffset = Math.max(0, track.scrollWidth - track.clientWidth);
      const first = cards[0].offsetLeft;
      stops = cards.map(card => Math.min(card.offsetLeft - first, maxOffset));
      rail.toggleAttribute('data-ready', maxOffset > 2);
      sync();
    }

    function move(direction) {
      if (direction < 0 && track.scrollLeft <= 2) return;
      if (direction > 0 && track.scrollLeft >= maxOffset - 2) return;
      const target = Math.max(0, Math.min(cards.length - 1, (requested ?? current) + direction));
      requested = target;
      track.scrollTo({left: stops[target], behavior: reducedMotion.matches ? 'instant' : 'smooth'});
    }

    previous.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    track.addEventListener('keydown', event => {
      if (event.target !== track || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      move(event.key === 'ArrowRight' ? 1 : -1);
    });
    track.addEventListener('pointerdown', () => { requested = null; }, {passive: true});
    track.addEventListener('scroll', () => {
      if (!frame) frame = requestAnimationFrame(sync);
    }, {passive: true});
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(track);
    measure();
  });

  // Restart the editorial transition only when a panel enters the viewport.
  if (!reducedMotion.matches && 'IntersectionObserver' in window) {
    const appears = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('editorial-entered');
        appears.unobserve(entry.target);
      });
    }, {threshold: .16});
    document.querySelectorAll('[data-editorial-reveal]').forEach(element => appears.observe(element));
  }
})();
