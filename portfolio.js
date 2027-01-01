const $ = selector => document.querySelector(selector);
const root = document.documentElement;
const themeButton = $('#theme-toggle');
function theme(name) {
  root.dataset.theme = name;
  themeButton.setAttribute('aria-label', 'Use ' + (name === 'dark' ? 'light' : 'dark') + ' theme');
}
try { if (localStorage.getItem('jj-theme') === 'light') theme('light'); } catch {}
themeButton.addEventListener('click', () => {
  theme(root.dataset.theme === 'dark' ? 'light' : 'dark');
  try { localStorage.setItem('jj-theme', root.dataset.theme); } catch {}
});

const menu = $('#menu'), nav = $('#navigation');
function showMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
}
menu.addEventListener('click', () => showMenu(!nav.classList.contains('open')));
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) showMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    showMenu(false);
    menu.focus();
  }
});

// The stills are also the fallback when a phone cannot initialise WebGL.
const model = $('#model'), hero = $('#hero');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const sections = [...document.querySelectorAll('main > section')];
let active, pending = false;
function update() {
  pending = false;
  const current = sections.filter(el => el.getBoundingClientRect().top <= innerHeight * .33).pop() || hero;
  if (current !== active) {
    active = current;
    for (const a of nav.querySelectorAll('a')) {
      if (a.hash === '#' + active.id) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
  }
  if (!model.classList.contains('ready')) {
    const box = model.getBoundingClientRect();
    const start = Math.min(box.top + scrollY, Math.max(innerHeight * .78 - box.height * .5, 280));
    const progress = innerWidth > 900 ? -hero.getBoundingClientRect().top / 410 :
      (start - box.top) / Math.max(175, start - 114);
    model.style.setProperty('--lift', reduced.matches ? 0 : Math.max(0,Math.min(1,progress)).toFixed(3));
  }
}
function requestUpdate() {
  if (!pending) { pending = true; requestAnimationFrame(update); }
}
window.addEventListener('scroll', requestUpdate, {passive:true});
window.addEventListener('resize', requestUpdate);
reduced.addEventListener('change', requestUpdate);
update();

const gallery = $('#gallery'), photo = $('#photo');
let album = [], index = 0;
function displayPhoto(n) {
  index = (n + album.length) % album.length;
  const current = album[index];
  photo.alt = current.dataset.alt;
  photo.src = current.href;
  $('#count').textContent = (index + 1) + ' / ' + album.length;
  $('#caption').textContent = current.textContent;
}
for (const cover of document.querySelectorAll('.cover')) {
  cover.addEventListener('click', e => {
    if (!gallery.showModal || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const card = cover.closest('article');
    album = [...card.querySelectorAll('.album a')];
    $('#album-title').textContent = card.querySelector('h3').textContent;
    displayPhoto(0);
    gallery.showModal();
  });
}
$('#close').addEventListener('click', () => gallery.close());
$('#next').addEventListener('click', () => displayPhoto(index + 1));
$('#previous').addEventListener('click', () => displayPhoto(index - 1));
gallery.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') displayPhoto(index - 1);
  if (e.key === 'ArrowRight') displayPhoto(index + 1);
});
gallery.addEventListener('click', e => {
  if (e.target === gallery) gallery.close();
});
let start;
photo.addEventListener('touchstart', e => {
  start = e.touches.length === 1 ? e.touches[0] : null;
}, {passive:true});
photo.addEventListener('touchend', e => {
  if (!start) return;
  const dx = e.changedTouches[0].clientX - start.clientX;
  const dy = e.changedTouches[0].clientY - start.clientY;
  if (Math.abs(dx) > Math.max(45, Math.abs(dy))) displayPhoto(index + (dx < 0 ? 1 : -1));
  start = null;
}, {passive:true});
