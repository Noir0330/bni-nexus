import { event, countdownParts } from './event.js';
import { createMatrix } from './matrix.js';
import { createIntroOpening, OPENING_DURATION } from './intro-opening.js';

const intro = document.getElementById('intro');
const content = document.getElementById('invitation');
const openButton = document.getElementById('open-invitation');
const replayButton = document.getElementById('replay-intro');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const matrix = createMatrix(intro, motionPreference);
const openingEffect = createIntroOpening(intro);
let opening = false;
let openTimeout;
let revealObserver;

function resetOpeningPosition() {
  // A previous section anchor or restored scroll must not become the reveal target.
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}

function revealContent() {
  if (revealObserver || motionPreference.matches || !('IntersectionObserver' in window)) return;
  revealObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.remove('is-pending');
        revealObserver.unobserve(entry.target);
      }
    }
  }, { threshold: .08 });
  document.querySelectorAll('.reveal').forEach((element) => {
    // Already-visible sections should not disappear when observation starts.
    if (element.getBoundingClientRect().top < window.innerHeight) return;
    element.classList.add('is-pending');
    revealObserver.observe(element);
  });
}

function finishOpening() {
  if (!opening) return;
  clearTimeout(openTimeout);
  matrix.stop();
  openingEffect.stop();
  intro.hidden = true;
  intro.classList.remove('is-opening');
  content.inert = false;
  document.body.classList.remove('has-intro');
  content.classList.remove('is-entering');
  opening = false;
  resetOpeningPosition();
  document.getElementById('hero-title').focus({ preventScroll: true });
  revealContent();
}

function openInvitation() {
  if (opening || intro.hidden) return;
  resetOpeningPosition();
  opening = true;
  openButton.disabled = true;
  if (!motionPreference.matches) {
    openingEffect.start();
    matrix.open();
    content.classList.add('is-entering');
  }
  intro.classList.add('is-opening');
  if (motionPreference.matches) finishOpening();
  else openTimeout = setTimeout(finishOpening, OPENING_DURATION);
}

function showIntro() {
  clearTimeout(openTimeout);
  openingEffect.stop();
  content.classList.remove('is-entering');
  opening = false;
  intro.classList.remove('is-opening');
  openButton.disabled = false;
  intro.hidden = false;
  content.inert = true;
  document.body.classList.add('has-intro');
  resetOpeningPosition();
  matrix.start();
  openButton.focus({ preventScroll: true });
}

openButton.addEventListener('click', openInvitation);
replayButton.addEventListener('click', showIntro);
intro.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') openInvitation();
  if (event.key !== 'Tab') return;
  event.preventDefault();
  if (!openButton.disabled) openButton.focus();
});

motionPreference.addEventListener('change', () => {
  if (motionPreference.matches && opening) finishOpening();
});
replayButton.hidden = false;
showIntro();

const countdown = document.getElementById('countdown');
let countdownTimer;
function tickCountdown() {
  const parts = countdownParts(event.start);
  for (const key of ['days', 'hours', 'minutes', 'seconds']) {
    countdown.querySelector(`[data-unit="${key}"]`).textContent = String(parts[key]).padStart(2, '0');
  }
  if (parts.ended) {
    document.getElementById('countdown-caption').textContent = Date.now() >= new Date(event.end).getTime()
      ? 'Арга хэмжээ өндөрлөсөн' : 'Арга хэмжээ эхэлсэн';
  }
}
function syncCountdown() {
  clearInterval(countdownTimer);
  if (document.hidden) return;
  tickCountdown();
  countdownTimer = setInterval(tickCountdown, 1000);
}
document.addEventListener('visibilitychange', syncCountdown);
syncCountdown();

for (const [id, direction] of [['members-prev', -1], ['members-next', 1]]) {
  document.getElementById(id).addEventListener('click', () => {
    document.querySelectorAll('.member-track').forEach((track) => {
      track.scrollBy({ left: direction * track.clientWidth * .7, behavior: motionPreference.matches ? 'instant' : 'smooth' });
    });
  });
}

document.getElementById('register-link').href = event.registrationUrl;
const shareButton = document.getElementById('share-invitation');
const shareStatus = document.getElementById('share-status');
const shareFallback = document.getElementById('share-fallback');
shareButton.hidden = false;
shareButton.addEventListener('click', async () => {
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.protocol === 'file:';
  const url = isLocal ? event.sourceUrl : location.origin + location.pathname;
  const data = { title: event.title, text: '2026.12.01 · 07:30 · IBIS HALL. Таныг урьж байна.', url };
  shareStatus.textContent = '';
  shareFallback.hidden = true;
  try {
    if (navigator.share) {
      await navigator.share(data);
      shareStatus.textContent = 'Урилгыг хуваалцлаа.';
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      shareStatus.textContent = 'Урилгын холбоосыг хууллаа.';
    } else throw new Error('Use manual copy');
  } catch (error) {
    if (error.name === 'AbortError') return;
    shareFallback.value = url;
    shareFallback.hidden = false;
    shareFallback.focus();
    shareFallback.select();
    shareStatus.textContent = 'Энэ холбоосыг хуулж хуваалцаарай.';
  }
});

window.addEventListener('pagehide', () => {
  if (opening) finishOpening();
  openingEffect.stop();
  matrix.stop();
  clearInterval(countdownTimer);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && opening) finishOpening();
});
window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  if (!intro.hidden) matrix.start();
  syncCountdown();
});
