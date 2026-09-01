/* Navigation, descent rail, and scroll reveals. */

(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Footer year ---------- */

  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Mobile navigation ---------- */

  var toggle = document.getElementById('nav-toggle');
  var navLinks = document.getElementById('nav-links');

  function closeNav() {
    if (!navLinks || !toggle) return;
    navLinks.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open menu');
    document.body.style.overflow = '';
  }

  if (toggle && navLinks) {
    toggle.addEventListener('click', function () {
      var open = navLinks.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.style.overflow = open ? 'hidden' : '';
    });

    navLinks.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') closeNav();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeNav();
    });
  }

  /* ---------- Navbar background on scroll ---------- */

  var navbar = document.getElementById('navbar');

  /* ---------- Descent rail ---------- */

  var rail = document.getElementById('rail');
  var sections = Array.prototype.slice.call(
    document.querySelectorAll('main section[id]')
  );
  var navAnchors = Array.prototype.slice.call(
    document.querySelectorAll('.nav-links a[href^="#"]')
  );
  var ticks = [];

  if (rail && sections.length) {
    var track = rail.querySelector('.rail__track');
    var docSpan = document.documentElement.scrollHeight - window.innerHeight;

    sections.forEach(function (section) {
      if (section.id === 'top') return;

      var tick = document.createElement('button');
      tick.type = 'button';
      tick.className = 'rail__tick';
      tick.dataset.target = section.id;

      var heading = section.querySelector('.eyebrow');
      tick.dataset.label = heading ? heading.textContent.trim() : section.id;
      tick.setAttribute('aria-label', 'Jump to ' + tick.dataset.label);

      tick.addEventListener('click', function () {
        section.scrollIntoView({
          behavior: reduceMotion ? 'auto' : 'smooth',
          block: 'start'
        });
      });

      track.parentNode.appendChild(tick);
      ticks.push({ el: tick, section: section });
    });

    // Position each tick at its section's place in the document
    var placeTicks = function () {
      docSpan = document.documentElement.scrollHeight - window.innerHeight;
      if (docSpan <= 0) return;

      ticks.forEach(function (t) {
        var offset = t.section.offsetTop;
        var pct = Math.min(100, Math.max(0, (offset / docSpan) * 100));
        t.el.style.top = pct + '%';
      });
    };

    placeTicks();
    window.addEventListener('resize', placeTicks);
    window.addEventListener('load', placeTicks);
  }

  /* ---------- Scroll handling (single rAF-throttled listener) ---------- */

  var ticking = false;

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;

    if (navbar) navbar.classList.toggle('is-scrolled', y > 40);

    if (rail) {
      var span = document.documentElement.scrollHeight - window.innerHeight;
      var progress = span > 0 ? Math.min(1, Math.max(0, y / span)) : 0;
      rail.style.setProperty('--rail-progress', (progress * 100).toFixed(2) + '%');
    }

    // Which section is the viewport currently reading?
    var mark = y + window.innerHeight * 0.35;
    var currentId = null;

    for (var i = 0; i < sections.length; i++) {
      if (sections[i].offsetTop <= mark) currentId = sections[i].id;
    }

    ticks.forEach(function (t) {
      t.el.classList.toggle('is-active', t.section.id === currentId);
    });

    navAnchors.forEach(function (a) {
      a.classList.toggle('is-current', a.getAttribute('href') === '#' + currentId);
    });

    ticking = false;
  }

  window.addEventListener(
    'scroll',
    function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(onScroll);
      }
    },
    { passive: true }
  );

  onScroll();

  /* ---------- Scroll reveals ---------- */

  var revealables = document.querySelectorAll('[data-reveal]');

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealables.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.05 }
    );

    revealables.forEach(function (el) { observer.observe(el); });
  }

  /* ---------- Image slots ----------
     Every [data-slot] frame holds an image that may not have been added to the
     repository yet, so the placeholder is the resting state and a slot only
     reveals itself once its file has actually loaded. Waiting on `error`
     instead would never fire for the lazy gallery images below the fold —
     the browser never attempts a load it hasn't scrolled near. */

  var slots = document.querySelectorAll('[data-slot]');

  function fillSlot(frame) {
    frame.classList.add('is-loaded');

    // A gallery tile is only worth enlarging once there is something in it
    var btn = frame.closest('.shot__btn');
    if (btn) btn.disabled = false;
  }

  slots.forEach(function (frame) {
    var img = frame.querySelector('img');
    if (!img) return;

    var btn = frame.closest('.shot__btn');
    if (btn) btn.disabled = true;

    // complete is true for a cached hit and for a failure alike; only a
    // successful decode reports an intrinsic width
    if (img.complete) {
      if (img.naturalWidth) fillSlot(frame);
    } else {
      img.addEventListener('load', function () { fillSlot(frame); });
    }
  });

  /* ---------- Gallery lightbox ---------- */

  var lightbox = document.getElementById('lightbox');
  var shots = Array.prototype.slice.call(document.querySelectorAll('.shot__btn'));

  if (lightbox && shots.length) {
    var lbImg = document.getElementById('lightbox-img');
    var lbRank = document.getElementById('lightbox-rank');
    var lbTitle = document.getElementById('lightbox-title');
    var lbSub = document.getElementById('lightbox-sub');
    var lbCount = document.getElementById('lightbox-count');
    var lbClose = document.getElementById('lightbox-close');
    var lbScrim = document.getElementById('lightbox-scrim');
    var lbPrev = document.getElementById('lightbox-prev');
    var lbNext = document.getElementById('lightbox-next');

    var index = 0;
    var lastFocus = null;

    // Recomputed on open: slots that never loaded are not worth stepping through
    function filled() {
      return shots.filter(function (btn) { return !btn.disabled; });
    }

    function text(btn, selector) {
      var el = btn.querySelector(selector);
      return el ? el.textContent.trim() : '';
    }

    function show(i) {
      var list = filled();
      if (!list.length) return;

      index = (i + list.length) % list.length;

      var btn = list[index];
      var img = btn.querySelector('img');

      // data-full lets a tile carry a print-resolution copy behind its thumbnail
      lbImg.src = btn.dataset.full || img.currentSrc || img.src;
      lbImg.alt = img.alt;
      lbRank.textContent = text(btn, '.rank');
      lbTitle.textContent = text(btn, '.shot__title');
      lbSub.textContent = text(btn, '.shot__sub');
      lbCount.textContent = index + 1 + ' / ' + list.length;
      lightbox.classList.toggle('is-single', list.length < 2);
    }

    function openLightbox(btn) {
      var list = filled();
      var at = list.indexOf(btn);
      if (at < 0) return;

      lastFocus = document.activeElement;
      show(at);
      lightbox.classList.add('is-open');
      lightbox.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';

      // Reading a layout property flushes the class change, so the panel counts
      // as visible by the time focus() checks — otherwise focus is refused and
      // keyboard users are left behind the scrim
      void lightbox.offsetWidth;
      lbClose.focus();
    }

    function closeLightbox() {
      lightbox.classList.remove('is-open');
      lightbox.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (lastFocus) lastFocus.focus();
      lastFocus = null;
    }

    // Nothing behind the scrim is inert, so keep Tab inside the dialog
    function trapTab(e) {
      var stops = [lbClose, lbPrev, lbNext].filter(function (el) {
        return el.offsetParent !== null;
      });
      if (!stops.length) return;

      var edge = stops[e.shiftKey ? 0 : stops.length - 1];
      if (document.activeElement === edge || !lightbox.contains(document.activeElement)) {
        e.preventDefault();
        stops[e.shiftKey ? stops.length - 1 : 0].focus();
      }
    }

    shots.forEach(function (btn) {
      btn.addEventListener('click', function () { openLightbox(btn); });
    });

    lbClose.addEventListener('click', closeLightbox);
    lbScrim.addEventListener('click', closeLightbox);
    lbPrev.addEventListener('click', function () { show(index - 1); });
    lbNext.addEventListener('click', function () { show(index + 1); });

    document.addEventListener('keydown', function (e) {
      if (!lightbox.classList.contains('is-open')) return;

      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') show(index - 1);
      else if (e.key === 'ArrowRight') show(index + 1);
      else if (e.key === 'Tab') trapTab(e);
    });
  }

  /* ---------- Hero entrance ---------- */

  if (!reduceMotion) {
    var heroBits = document.querySelectorAll(
      '.hero-content > *, .hero-stats'
    );

    heroBits.forEach(function (el, i) {
      el.style.opacity = '0';
      el.style.transform = 'translateY(18px)';
      el.style.transition =
        'opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1) ' + (150 + i * 110) + 'ms, ' +
        'transform 0.9s cubic-bezier(0.22, 1, 0.36, 1) ' + (150 + i * 110) + 'ms';
    });

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        heroBits.forEach(function (el) {
          el.style.opacity = '';
          el.style.transform = '';
        });
      });
    });
  }
})();
