(() => {
  'use strict';

  const stage = document.querySelector('[data-brand-stage]');
  const frames = Array.from(stage.querySelectorAll('img'));
  const events = Array.from(document.querySelectorAll('.beat'));
  const caption = stage.querySelector('#artCap');
  const counter = stage.querySelector('#artN');
  const header = document.querySelector('.ach');
  const wide = matchMedia('(min-width: 861px)');
  let current = 0;
  let pending = false;

  function update() {
    pending = false;
    if (!wide.matches) return;
    const line = innerHeight * .52;
    let active = 0;
    events.forEach((event, index) => {
      if (event.getBoundingClientRect().top <= line) active = index;
    });
    if (active === current) return;
    frames[current].classList.remove('on');
    frames[active].classList.add('on');
    caption.textContent = frames[active].dataset.cap;
    counter.textContent = `${String(active + 1).padStart(2, '0')} / ${String(frames.length).padStart(2, '0')}`;
    current = active;
  }

  function queueUpdate() {
    if (pending || !wide.matches) return;
    pending = true;
    requestAnimationFrame(update);
  }

  function alignStage() {
    if (header) stage.style.setProperty('--brand-header-height', `${header.offsetHeight}px`);
    queueUpdate();
  }

  stage.setAttribute('data-stage-ready', '');
  if (header && 'ResizeObserver' in window) new ResizeObserver(alignStage).observe(header);
  addEventListener('scroll', queueUpdate, {passive: true});
  addEventListener('resize', alignStage);
  alignStage();
})();
