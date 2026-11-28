(() => {
  'use strict';

  const deck = document.querySelector('[data-trend-parallax]');
  const cover = deck.closest('header');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = true;
  let frame = 0;

  function draw() {
    frame = 0;
    const {top, height} = cover.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, -top / height));
    const distance = innerWidth <= 720 ? 12 : 29;
    deck.style.setProperty('--cover-offset', `${progress * distance}px`);
  }

  function queue() {
    if (visible && !preference.matches && !frame) frame = requestAnimationFrame(draw);
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      queue();
    }).observe(cover);
  }
  addEventListener('scroll', queue, {passive: true});
  preference.addEventListener('change', queue);
  queue();
})();
