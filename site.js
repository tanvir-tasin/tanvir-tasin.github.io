'use strict';

const header = document.querySelector('header');
const menu = header.querySelector('.menu');
const links = [...header.querySelectorAll('nav a, .talk')];
const sections = links.map(link => document.querySelector(link.hash));

document.querySelector('#year').textContent = new Date().getFullYear();

function setMenu(open) {
  header.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.textContent = open ? 'Close' : 'Menu';
}

menu.addEventListener('click', () => setMenu(!header.classList.contains('open')));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('focusin', event => {
  if (!header.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});
matchMedia('(max-width: 920px)').addEventListener('change', () => setMenu(false));

let active = -1;
function trackSection() {
  header.classList.toggle('scrolled', scrollY > 28);
  const atEnd = Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight;
  const next = atEnd ? links.length - 1 :
    sections.findLastIndex(section => section.getBoundingClientRect().top <= innerHeight * .33);
  if (next === active) return;
  links[active]?.removeAttribute('aria-current');
  links[next]?.setAttribute('aria-current', 'location');
  active = next;
}

window.addEventListener('scroll', trackSection, { passive: true });
window.addEventListener('resize', trackSection);
trackSection();

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('enter');
      observer.unobserve(entry.target);
    }
  });
  document.querySelectorAll('.showcase, .roles section, .highlights, .split, #contact .wrap')
    .forEach(node => observer.observe(node));
}

// Project cards and experience entries open the same project viewer.
const projects = [...document.querySelectorAll('.work article')];
const projectDialog = document.querySelector('#project-dialog');
const content = projectDialog.querySelector('.project-content');
const controls = projectDialog.querySelector('.project-controls');
let collection = [];
let selected = 0;

function renderProject(index) {
  selected = (index + collection.length) % collection.length;
  const card = collection[selected];
  const copy = selector => card.querySelector(selector).cloneNode(true);
  const title = copy('h3');
  title.id = 'project-title';
  content.replaceChildren(
    copy('.label'), title, card.querySelector('template').content.cloneNode(true),
    copy('.result'), copy('.chips')
  );
  projectDialog.querySelector('#project-position').textContent =
    'Project ' + (selected + 1) + ' / ' + collection.length;
  controls.hidden = collection.length < 2;
  projectDialog.scrollTop = 0;
}

function openProject(card, group) {
  collection = group;
  renderProject(collection.indexOf(card));
  projectDialog.showModal();
  projectDeck.updatePlayback();
  highlightDeck.updatePlayback();
}

const motion = matchMedia('(prefers-reduced-motion: reduce)');

function onSwipe(element, move) {
  let touch;
  element.addEventListener('touchstart', event => {
    touch = event.touches.length === 1 && !event.target.closest('select') ? event.touches[0] : null;
  }, { passive: true });
  element.addEventListener('touchend', event => {
    if (!touch) return;
    const dx = event.changedTouches[0].clientX - touch.clientX;
    const dy = event.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.6) move(dx < 0 ? 1 : -1);
  }, { passive: true });
}

// Each carousel has independent filters, focus, timing and playback state.
function createCarousel(root, cards, { index, filters, controls, count, duration, title, selector }) {
  const play = root.querySelector('.play');
  const position = root.querySelector('.position');
  let slides = cards;
  let current = slides[0];
  let autoplay = !motion.matches;
  let visible = false;
  let elapsed = 0;
  let frame;
  let lastTick;

  function advance(time) {
    elapsed += Math.max(0, time - lastTick);
    lastTick = time;
    if (elapsed >= duration) select(slides.indexOf(current) + 1);
    else {
      index.style.setProperty('--progress', elapsed / duration);
      frame = requestAnimationFrame(advance);
    }
  }

  function updatePlayback() {
    if (frame) cancelAnimationFrame(frame);
    frame = null;
    const rotating = autoplay && slides.length > 1;
    root.classList.toggle('paused', !rotating);
    play.setAttribute('aria-label', rotating ? 'Pause slideshow' : 'Play slideshow');
    play.textContent = rotating ? 'Ⅱ' : '▶';
    if (rotating && visible && !document.hidden && !document.querySelector('dialog[open]')) {
      lastTick = performance.now();
      frame = requestAnimationFrame(advance);
    }
  }

  function pause() {
    autoplay = false;
    updatePlayback();
  }

  const buttons = cards.map(card => {
    const button = document.createElement('button');
    button.setAttribute('aria-controls', card.id);
    button.append(selector(card));
    button.addEventListener('click', () => {
      pause();
      select(slides.indexOf(card));
    });
    index.append(button);
    return button;
  });

  function select(n) {
    const i = (n + slides.length) % slides.length;
    current = slides[i];
    cards.forEach((card, j) => {
      card.inert = card !== current;
      card.classList.toggle('is-selected', card === current);
      buttons[j].hidden = card.hidden;
      buttons[j].setAttribute('aria-pressed', String(card === current));
    });
    controls.hidden = slides.length === 1;
    index.hidden = slides.length === 1;
    elapsed = 0;
    index.style.setProperty('--progress', 0);
    count.setAttribute('aria-live', autoplay ? 'off' : 'polite');
    count.textContent = (i + 1) + ' of ' + slides.length + ' · ' + title(current);
    if (position) position.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
    updatePlayback();
  }

  function move(step) {
    if (slides.length < 2) return;
    pause();
    select(slides.indexOf(current) + step);
  }

  function filter(category) {
    for (const option of filters.querySelectorAll('button')) {
      option.setAttribute('aria-pressed', String(option.dataset.filter === category));
    }
    slides = cards.filter(card => {
      card.hidden = category !== 'all' && card.dataset.category !== category;
      return !card.hidden;
    });
    select(0);
    trackSection();
  }

  filters.hidden = false;
  filters.addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');
    if (button) filter(button.dataset.filter);
  });
  root.querySelector('.back').addEventListener('click', () => move(-1));
  root.querySelector('.forward').addEventListener('click', () => move(1));
  play.addEventListener('click', () => {
    autoplay = !autoplay;
    updatePlayback();
  });
  root.addEventListener('focusin', event => {
    if (event.target !== play) pause();
  });
  root.addEventListener('pointerdown', event => {
    if (event.target.closest('button,select') && !play.contains(event.target)) pause();
  });
  root.addEventListener('keydown', event => {
    if (event.target.closest('select,[data-filter]') || slides.length === 1) return;
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(event.key === 'ArrowRight' ? 1 : -1);
    index.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  });
  onSwipe(root, move);

  root.classList.add('ready');
  select(0);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .25;
      updatePlayback();
    }, { threshold: .25 }).observe(root);
  }
  document.addEventListener('visibilitychange', updatePlayback);
  document.querySelectorAll('dialog').forEach(modal => {
    modal.addEventListener('close', updatePlayback);
    modal.addEventListener('toggle', updatePlayback);
  });
  motion.addEventListener('change', pause);
  return {
    get slides() { return slides; },
    get current() { return current; },
    jump(card) {
      pause();
      if (!slides.includes(card)) filter('all');
      select(slides.indexOf(card));
    },
    move, pause, updatePlayback
  };
}

const projectName = card => card.querySelector('h3').textContent;
const projectDeck = createCarousel(document.querySelector('.showcase'), projects, {
  index: document.querySelector('.project-index'),
  filters: document.querySelector('#projects .filters'),
  controls: document.querySelector('.deck-bar'),
  count: document.querySelector('#project-count'),
  duration: 9500,
  title: projectName,
  selector: projectName
});
projects.forEach(card => {
  const button = card.querySelector('.open-project');
  button.hidden = false;
  button.addEventListener('click', () => openProject(card, projectDeck.slides));
});

// A role can link to any project, even when a different filter is selected.
document.querySelectorAll('[data-project]').forEach(button => {
  const project = document.getElementById(button.dataset.project);
  button.hidden = false;
  if (button.parentElement.matches('.related')) button.parentElement.hidden = false;
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', () => openProject(project, projects));
});

controls.addEventListener('click', event => {
  const button = event.target.closest('[data-step]');
  if (button) renderProject(selected + Number(button.dataset.step));
});
projectDialog.addEventListener('keydown', event => {
  if (collection.length < 2) return;
  if (event.key === 'ArrowRight') renderProject(selected + 1);
  if (event.key === 'ArrowLeft') renderProject(selected - 1);
});
projectDialog.addEventListener('click', event => {
  if (event.target === projectDialog) projectDialog.close();
});

// An illustration remains in place until a real photo can be opened.
function onImage(img, ready) {
  if (img.complete && img.naturalWidth) ready();
  else img.addEventListener('load', ready, { once: true });
}
const portrait = document.querySelector('.portrait');
onImage(portrait, () => { portrait.hidden = false; });

// The thumbnail, feature and full-size viewer all follow the same selection.
const highlights = document.querySelector('.highlights');
const achievements = [...highlights.querySelectorAll('.gallery > li')];
const dialog = document.querySelector('#photos');
const preview = dialog.querySelector('img');
const highlightName = card => card.querySelector('strong').textContent;

function makeThumbnail(card) {
  const thumb = document.createDocumentFragment();
  const image = card.querySelector('.frame img').cloneNode();
  const label = document.createElement('span');
  label.textContent = card.dataset.name;
  thumb.append(image, label);
  onImage(card.querySelector('.photo'), () => {
    card.classList.add('has-photo');
    image.src = card.querySelector('.photo').src;
    if (dialog.open && highlightDeck.current === card) showHighlight();
  });
  return thumb;
}

const highlightDeck = createCarousel(highlights, achievements, {
  index: highlights.querySelector('.filmstrip'),
  filters: highlights.querySelector('.filters'),
  controls: highlights.querySelector('.deck-controls'),
  count: highlights.querySelector('[role="status"]'),
  duration: 7000,
  title: highlightName,
  selector: makeThumbnail
});
highlights.querySelector('.highlight-tools').hidden = false;

function showHighlight() {
  const { current, slides } = highlightDeck;
  const image = current.querySelector(current.classList.contains('has-photo') ? '.photo' : '.frame img');
  const src = image.currentSrc || image.src;
  preview.onerror = () => {
    preview.onerror = null;
    preview.src = src;
  };
  preview.src = image.dataset.full || src;
  preview.alt = image.alt || highlightName(current);
  dialog.querySelector('p').textContent = (slides.indexOf(current) + 1) + ' / ' + slides.length +
    ' · ' + current.querySelector('.label').textContent + ' · ' + highlightName(current);
  dialog.querySelector('.row').hidden = slides.length < 2;
}

achievements.forEach(card => {
  const enlarge = document.createElement('button');
  enlarge.setAttribute('aria-label', 'Enlarge ' + highlightName(card));
  enlarge.setAttribute('aria-haspopup', 'dialog');
  card.querySelector('.frame').append(enlarge);
  enlarge.addEventListener('click', () => {
    highlightDeck.pause();
    showHighlight();
    dialog.showModal();
  });
});

function moveHighlight(step) {
  highlightDeck.move(step);
  showHighlight();
}
dialog.querySelector('#previous').addEventListener('click', () => moveHighlight(-1));
dialog.querySelector('#next').addEventListener('click', () => moveHighlight(1));
dialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') moveHighlight(-1);
  if (event.key === 'ArrowRight') moveHighlight(1);
});
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => {
  highlightDeck.current.querySelector('.frame button').focus({ preventScroll: true });
});
onSwipe(dialog, moveHighlight);

// Experience links must also work after a filter has hidden their target.
function followHighlight(hash) {
  const card = achievements.find(item => '#' + item.id === hash);
  if (card) {
    highlightDeck.jump(card);
    card.querySelector('.frame button').focus({ preventScroll: true });
    card.scrollIntoView({ block: 'center' });
  }
}
document.querySelectorAll('.milestones a').forEach(link => {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    followHighlight(link.hash);
  });
});
window.addEventListener('hashchange', () => followHighlight(location.hash));
followHighlight(location.hash);

const copyEmail = document.querySelector('.copy-email');
const feedback = document.querySelector('.email [role=status]');
if (navigator.clipboard?.writeText) {
  copyEmail.hidden = false;
  let reset;
  copyEmail.addEventListener('click', async () => {
    const address = document.querySelector('.email a').href.slice('mailto:'.length);
    try {
      await navigator.clipboard.writeText(address);
      feedback.textContent = 'Copied';
    } catch {
      feedback.textContent = 'Select the address to copy it manually.';
    }
    clearTimeout(reset);
    reset = setTimeout(() => { feedback.textContent = ''; }, 3000);
  });
}

// Interactive examples use local sample data. They never send requests or bookings.
const study = document.querySelector('.study');
study.querySelector('.quiz-toggle').addEventListener('click', event => {
  const quiz = study.querySelector('.study-quiz');
  quiz.hidden = !quiz.hidden;
  study.querySelector('.study-note').hidden = !quiz.hidden;
  study.querySelector('.answer').textContent = '';
  event.currentTarget.textContent = quiz.hidden ? 'Try a quiz →' : '← Back to notes';
});
study.querySelectorAll('[data-answer]').forEach(answer => {
  answer.addEventListener('click', () => {
    study.querySelector('.answer').textContent = answer.dataset.answer === 'against'
      ? 'Correct! The negative gradient points downhill.'
      : 'That points uphill. Try the other direction.';
  });
});

const sensor = document.querySelector('.sensor');
sensor.querySelector('.switch-leaf').addEventListener('click', () => {
  const clean = sensor.classList.toggle('clean');
  const reading = sensor.querySelector('.reading');
  reading.textContent = clean ? 'Sample B · No spots detected' : 'Sample A · Spots detected';
});

const api = document.querySelector('.api');
const zone = api.querySelector('select');
const response = api.querySelector('.response');
const pickups = { mirpur: 'Scheduled', uttara: 'In progress', badda: 'Complete' };
zone.addEventListener('change', () => {
  response.querySelector('b').textContent = 'Ready';
  response.querySelector('pre').textContent = 'Run the sample to see the result.';
});
api.querySelector('.run-request').addEventListener('click', () => {
  const name = zone.value;
  response.querySelector('b').textContent = '200 OK';
  response.querySelector('pre').textContent = JSON.stringify({
    zone: name[0].toUpperCase() + name.slice(1),
    pickup: pickups[name]
  }, null, 2);
  if (!motion.matches) response.animate?.([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1 }], 380);
});

const pickup = document.querySelector('.pickup');
pickup.querySelector('.book').addEventListener('click', event => {
  const options = pickup.querySelector('.pickup-options');
  const [material, time] = pickup.querySelectorAll('select');
  options.hidden = !options.hidden;
  pickup.querySelector('.receipt').textContent = options.hidden
    ? material.value + ' pickup · ' + time.value.toLowerCase() : '';
  event.currentTarget.textContent = options.hidden ? '← Edit selection' : 'Preview pickup →';
});

// Step through the routing example without making a network request.
const trace = document.querySelector('.trace');
const stages = [...trace.querySelectorAll('button')];
const samples = trace.querySelectorAll('.steps p');
trace.hidden = false;
stages.forEach(stage => {
  stage.addEventListener('click', () => {
    stages.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(button === stage));
      samples[index].hidden = button !== stage;
    });
  });
});

// Synchronize the role navigation with the chapter passing the reading line.
const roleIndex = document.querySelector('.role-index');
const anchors = [...roleIndex.querySelectorAll('a')];
const chapters = anchors.map(link => document.querySelector(link.hash));
let lastRole = -1;
function trackRoles() {
  const line = Math.max(innerHeight * .42, 180);
  const positions = chapters.map(section => section.getBoundingClientRect().top);
  const index = Math.max(0, positions.findLastIndex(y => y <= line));
  const distance = positions[index + 1] - positions[index];
  const fraction = distance ? Math.max(0, (line - positions[index]) / distance) : 0;
  roleIndex.style.setProperty('--progress', (index + fraction) / (chapters.length - 1));
  if (lastRole === index) return;
  anchors.forEach((anchor, i) => {
    if (i === index) anchor.setAttribute('aria-current', 'step');
    else anchor.removeAttribute('aria-current');
    chapters[i].classList.toggle('active', i === index);
  });
  lastRole = index;
}
window.addEventListener('scroll', trackRoles, { passive: true });
window.addEventListener('resize', trackRoles);
document.addEventListener('toggle', trackRoles, true);
trackRoles();
