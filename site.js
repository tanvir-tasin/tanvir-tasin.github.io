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
