/* =========================================================
   ALDO COPPOLA — MOTION, AUTOPLAY ENGINE & GALLERIES
========================================================= */
(function () {
  'use strict';

  var editorial = document.getElementById('careerEditorial').shadowRoot;

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  var autoVideos = editorial.querySelectorAll('.js-autovideo');
  autoVideos.forEach(function (vid) {
    if (reducedMotion.matches) {
      vid.autoplay = false;
      vid.pause();
    }
    if (!vid.closest('.hero')) {
      vid.preload = 'none';
    }
  });
  var videoObs = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var vid = entry.target;
      if (entry.isIntersecting && !reducedMotion.matches) {
        if (vid.preload === 'none') vid.preload = 'metadata';
        vid.play().catch(function () {});
      } else if (!vid.paused) {
        vid.pause();
      }
    });
  }, { threshold: 0.22 });

  autoVideos.forEach(function (vid) { videoObs.observe(vid); });

  var motionPreviews = editorial.querySelectorAll('[data-motion-preview]');
  var visiblePreviews = new Set();
  var previewsUsingImages = new WeakSet();

  function syncMotionPreview(video) {
    var image = video.parentElement.querySelector('.motion-preview__fallback');
    var visible = visiblePreviews.has(video) && !document.hidden && !reducedMotion.matches;
    if (visible && !previewsUsingImages.has(video)) {
      video.play().catch(function (error) {
        if (error.name === 'NotAllowedError' || error.name === 'NotSupportedError') {
          previewsUsingImages.add(video);
          syncMotionPreview(video);
        }
      });
      return;
    }

    if (!video.paused) video.pause();
    if (visible && !image.hasAttribute('src')) image.src = image.dataset.src;
    image.hidden = !visible || !image.naturalWidth;
  }

  var motionPreviewViewport = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) visiblePreviews.add(entry.target);
      else visiblePreviews.delete(entry.target);
      syncMotionPreview(entry.target);
    });
  }, { threshold: 0.15 });

  var motionPreviewPreload = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting || reducedMotion.matches) return;
      entry.target.preload = 'auto';
      motionPreviewPreload.unobserve(entry.target);
    });
  }, { rootMargin: '260px 0px' });

  motionPreviews.forEach(function (video) {
    video.parentElement.querySelector('.motion-preview__fallback').addEventListener('load', function () {
      syncMotionPreview(video);
    });
    video.addEventListener('error', function () {
      previewsUsingImages.add(video);
      syncMotionPreview(video);
    });
    motionPreviewPreload.observe(video);
    motionPreviewViewport.observe(video);
  });

  function refreshMotionPreviews() {
    visiblePreviews.forEach(syncMotionPreview);
  }

  document.addEventListener('visibilitychange', refreshMotionPreviews);
  window.addEventListener('pageshow', refreshMotionPreviews);
  reducedMotion.addEventListener('change', refreshMotionPreviews);

  // 6. Horizontal Galleries (Drag, Buttons, Progress Bar, Counter)
  function updateGalleryUI(rail) {
    var id = rail.id;
    var maxScroll = Math.max(1, rail.scrollWidth - rail.clientWidth);
    var ratio = Math.min(1, Math.max(0, rail.scrollLeft / maxScroll));
    var prog = editorial.querySelector('[data-progress-for="' + id + '"]');
    if (prog) {
      var minW = Math.max(15, (rail.clientWidth / Math.max(rail.scrollWidth, 1)) * 100);
      prog.style.width = (minW + ratio * (100 - minW)).toFixed(1) + '%';
    }
    var counter = editorial.querySelector('[data-counter-for="' + id + '"]');
    if (counter) {
      var visibleItems = Array.from(rail.children).filter(function (item) { return !item.hidden; });
      var total = visibleItems.length || 1;
      var currentIdx = 1;
      if (rail.scrollLeft > 1) {
        var railLeft = rail.getBoundingClientRect().left;
        for (var i = 0; i < visibleItems.length; i++) {
          if (visibleItems[i].getBoundingClientRect().left <= railLeft + 48) {
            currentIdx = i + 1;
          }
        }
      }
      counter.textContent = String(currentIdx).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
    }
  }

  editorial.querySelectorAll('[data-gallery]').forEach(function (rail) {
    updateGalleryUI(rail);
    rail.addEventListener('scroll', function () { updateGalleryUI(rail); }, { passive: true });
    rail.addEventListener('scrollend', function () { updateGalleryUI(rail); }, { passive: true });

    // Drag to scroll
    var isDown = false;
    var startX = 0;
    var startScroll = 0;
    var moved = false;

    rail.addEventListener('mousedown', function (e) {
      if (e.target.closest('button:not(.work-card__open, .media-card--video, .reel-card--preview)')) return;
      isDown = true;
      moved = false;
      startX = e.pageX;
      startScroll = rail.scrollLeft;
      rail.classList.add('is-dragging');
    });

    window.addEventListener('mousemove', function (e) {
      if (!isDown) return;
      var dx = e.pageX - startX;
      if (Math.abs(dx) > 5) moved = true;
      rail.scrollLeft = startScroll - dx * 1.25;
    });

    window.addEventListener('mouseup', function () {
      if (!isDown) return;
      isDown = false;
      rail.classList.remove('is-dragging');
      if (moved) {
        rail.dataset.suppressClick = '1';
        setTimeout(function () { delete rail.dataset.suppressClick; }, 60);
      }
    });
  });

  editorial.querySelectorAll('[data-next], [data-prev]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-next') || btn.getAttribute('data-prev');
      var dir = btn.hasAttribute('data-next') ? 1 : -1;
      var rail = editorial.getElementById(id);
      if (!rail) return;
      var step = rail.classList.contains('salon-card__photos')
        ? rail.clientWidth
        : Math.min(rail.clientWidth, Math.max(300, Math.round(rail.clientWidth * 0.72)));
      rail.scrollBy({ left: dir * step, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    });
  });

  // Start loading portfolio thumbnails before they enter the horizontal viewport.
  var worksRail = editorial.getElementById('worksGallery');
  if (worksRail) {
    var workImageObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.loading = 'eager';
        workImageObserver.unobserve(entry.target);
      });
    }, { root: worksRail, rootMargin: '0px 100%' });
    worksRail.querySelectorAll('img[loading="lazy"]').forEach(function (img) {
      workImageObserver.observe(img);
    });
  }

  // 7. Cinema & Photo Lightbox Modal
  var modal = editorial.getElementById('cinemaModal');
  var modalStage = editorial.getElementById('cinemaStage');
  var modalTitle = editorial.getElementById('cinemaTitle');
  var modalSub = editorial.getElementById('cinemaSub');
  var modalCaption = modalTitle.parentElement;
  var closeBtn = editorial.getElementById('cinemaClose');
  var modalSound = editorial.getElementById('cinemaSound');

  modalSound.addEventListener('click', function () {
    var video = modalStage.querySelector('video');
    if (!video) return;
    var enableSound = video.muted || video.volume === 0;
    if (enableSound && video.volume === 0) video.volume = 1;
    video.muted = !enableSound;
  });
  var backdrop = editorial.getElementById('cinemaBackdrop');
  var cinemaOpener;

  function openCinema(type, src, title, sub, opener, poster) {
    if (!modal || !modalStage) return;
    cinemaOpener = opener;
    // Keep background videos muted while the modal plays.
    autoVideos.forEach(function (video) { video.muted = true; });
    modalStage.innerHTML = '';
    modalSound.hidden = type !== 'video';
    modalCaption.hidden = type === 'img' && worksRail && worksRail.contains(opener);
    if (type === 'video') {
      var v = document.createElement('video');
      v.src = src;
      v.controls = true;
      v.autoplay = true;
      v.playsInline = true;
      v.tabIndex = 0;
      function updateModalSound() {
        modalSound.setAttribute('aria-pressed', String(!v.muted && v.volume > 0));
      }
      v.addEventListener('volumechange', updateModalSound);
      updateModalSound();
      if (poster) v.poster = poster;
      modalStage.appendChild(v);
    } else {
      var img = document.createElement('img');
      img.src = src;
      var thumbnail = opener.querySelector('img');
      img.alt = sub || (thumbnail && thumbnail.alt) || title || '';
      modalStage.appendChild(img);
    }
    if (modalTitle) modalTitle.textContent = title || '';
    if (modalSub) modalSub.textContent = sub || '';
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeCinema() {
    if (!modal || !modalStage || !modal.classList.contains('is-open')) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    modalStage.innerHTML = '';
    document.body.style.overflow = '';
    if (cinemaOpener) cinemaOpener.focus({ preventScroll: true });
    cinemaOpener = null;
  }

  editorial.querySelectorAll('.js-open-cinema').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var rail = btn.closest('[data-gallery]');
      if (e.detail !== 0 && rail && rail.dataset.suppressClick) return;
      openCinema(
        'video',
        btn.getAttribute('data-src'),
        btn.getAttribute('data-title'),
        btn.getAttribute('data-sub'),
        btn,
        btn.getAttribute('data-poster')
      );
    });
  });

  editorial.querySelectorAll('.js-lightbox-img').forEach(function (el) {
    function showImage() {
      var rail = el.closest('[data-gallery]');
      if (rail && rail.dataset.suppressClick) return;
      var src = el.getAttribute('data-src') || (el.querySelector('img') && el.querySelector('img').src);
      var cap = el.getAttribute('data-caption') || '';
      openCinema('img', src, 'Aldo Coppola', cap, el);
    }

    el.addEventListener('click', showImage);
    if (el.getAttribute('role') === 'button') {
      el.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          showImage();
        }
      });
    }
  });

  if (closeBtn) closeBtn.addEventListener('click', closeCinema);
  if (backdrop) backdrop.addEventListener('click', closeCinema);
  window.addEventListener('keydown', function (e) {
    if (!modal || !modal.classList.contains('is-open')) return;
    if (e.key === 'Escape') {
      closeCinema();
    } else if (e.key === 'Tab') {
      var focusable = modal.querySelectorAll('button:not([hidden]), video[controls]');
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      var edge = e.shiftKey ? first : last;
      if (editorial.activeElement === edge || !modal.contains(editorial.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus({ preventScroll: true });
      }
    }
  });

  editorial.querySelectorAll('.career-panel').forEach(function (panel) {
    panel.addEventListener('toggle', function () {
      if (panel.open) {
        panel.querySelectorAll('[data-gallery]').forEach(updateGalleryUI);
      } else {
        panel.querySelectorAll('video').forEach(function (video) { video.pause(); });
      }
    });
  });

  // The photo rail can be measured once its center is expanded.
  editorial.querySelectorAll('#salonsGallery details').forEach(function (center) {
    center.addEventListener('toggle', function () {
      if (center.open) updateGalleryUI(center.querySelector('[data-gallery]'));
    });
  });

  // One campaign page on phones, facing pages on wider screens.
  var book = editorial.getElementById('pressGallery');
  var bookStage = editorial.getElementById('campaignPages');
  var bookPages = Array.from(bookStage.children);
  var bookControls = book.querySelector('.campaign-book__controls');
  var bookCounter = book.querySelector('[data-book-counter]');
  var autoplayButton = book.querySelector('[data-book-autoplay]');
  var twoPages = window.matchMedia('(min-width: 760px)');
  var hovering = window.matchMedia('(hover: hover)');
  var bookIndex = 0;
  var bookInView = false;
  var autoplay = !reducedMotion.matches;
  var bookGesture;
  var suppressBookClick = false;
  var bookTimer;

  function showBookPages(nextIndex, animate) {
    var pageCount = twoPages.matches ? 2 : 1;
    bookIndex = (nextIndex + bookPages.length) % bookPages.length;
    bookPages.forEach(function (page, index) {
      var distance = (index - bookIndex + bookPages.length) % bookPages.length;
      page.hidden = distance >= pageCount;
      page.classList.remove('is-turning');
      if (distance <= pageCount) page.querySelector('img').loading = 'eager';
    });
    if (animate && !reducedMotion.matches) {
      var turningPage = bookPages[bookIndex];
      void turningPage.offsetWidth;
      turningPage.classList.add('is-turning');
    }
    var endIndex = Math.min(bookIndex + pageCount, bookPages.length);
    bookCounter.textContent = String(bookIndex + 1).padStart(2, '0')
      + (endIndex > bookIndex + 1 ? '–' + String(endIndex).padStart(2, '0') : '')
      + ' / ' + String(bookPages.length).padStart(2, '0');
  }

  function turnBook(direction) {
    var step = twoPages.matches ? 2 : 1;
    var target = bookIndex + direction * step;
    if (target >= bookPages.length) target = 0;
    if (target < 0) target = Math.floor((bookPages.length - 1) / step) * step;
    showBookPages(target, true);
  }

  function syncAutoplay() {
    autoplayButton.setAttribute('aria-pressed', String(autoplay));
    autoplayButton.disabled = reducedMotion.matches;
    window.clearInterval(bookTimer);
    if (!autoplay || !bookInView || document.hidden) return;
    bookTimer = window.setInterval(function () {
      if (modal.classList.contains('is-open')
        || bookStage.contains(editorial.activeElement)
        || (hovering.matches && book.matches(':hover'))) return;
      turnBook(1);
    }, 4200);
  }

  book.querySelector('[data-book-prev]').addEventListener('click', function () {
    turnBook(-1);
    syncAutoplay();
  });
  book.querySelector('[data-book-next]').addEventListener('click', function () {
    turnBook(1);
    syncAutoplay();
  });
  autoplayButton.addEventListener('click', function () {
    autoplay = !autoplay;
    syncAutoplay();
  });
  bookStage.addEventListener('pointerdown', function (event) {
    if (event.pointerType === 'touch' && event.isPrimary) {
      bookGesture = { x: event.clientX, y: event.clientY };
      suppressBookClick = false;
    }
  });
  bookStage.addEventListener('pointercancel', function () {
    bookGesture = undefined;
  });
  bookStage.addEventListener('pointerup', function (event) {
    if (!bookGesture) return;
    var dx = event.clientX - bookGesture.x;
    var dy = event.clientY - bookGesture.y;
    bookGesture = undefined;
    if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy) * 1.4) return;
    suppressBookClick = true;
    turnBook(dx < 0 ? 1 : -1);
    syncAutoplay();
  });
  bookStage.addEventListener('click', function (event) {
    if (!suppressBookClick || event.detail === 0) return;
    suppressBookClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  twoPages.addEventListener('change', function () {
    showBookPages(twoPages.matches ? bookIndex - bookIndex % 2 : bookIndex, false);
  });
  reducedMotion.addEventListener('change', function () {
    autoplay = !reducedMotion.matches;
    syncAutoplay();
  });
  document.addEventListener('visibilitychange', syncAutoplay);
  new IntersectionObserver(function (entries) {
    bookInView = entries[0].isIntersecting;
    syncAutoplay();
  }, { threshold: 0.3 }).observe(bookStage);
  book.classList.add('is-enhanced');
  bookControls.hidden = false;
  showBookPages(0, false);
  syncAutoplay();

})();
