import { event, countdownParts } from './event.js';
import { createMatrix } from './matrix.js';
import { createIntroOpening, OPENING_DURATION } from './intro-opening.js';
import { createBackgroundMusic } from './background-music.js';

const intro = document.getElementById('intro');
const content = document.getElementById('invitation');
const openButton = document.getElementById('open-invitation');
const replayButton = document.getElementById('replay-intro');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const matrix = createMatrix(intro, motionPreference);
const openingEffect = createIntroOpening(intro);
const backgroundMusic = createBackgroundMusic(
  document.getElementById('background-music'),
  document.getElementById('music-toggle'),
  document.getElementById('music-status'),
);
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
  syncMemberAnimation();
  syncLocationVideo();
}

function openInvitation() {
  if (opening || intro.hidden) return;
  backgroundMusic.start();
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
  backgroundMusic.suspend();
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
  syncMemberAnimation();
  syncLocationVideo();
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
const countdown = document.getElementById('countdown');
let countdownTimer;
function tickCountdown() {
  const parts = countdownParts(event.start);
  for (const key of ['days', 'hours', 'minutes', 'seconds']) {
    countdown.querySelector(`[data-unit="${key}"]`).textContent = String(parts[key]).padStart(2, '0');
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

const highlightCarousel = document.querySelector('.program-highlights');
if (highlightCarousel) {
  const highlightSlides = [...highlightCarousel.querySelectorAll('figure')];
  const highlightControls = document.querySelector('.program-highlights-controls');
  const highlightStatus = highlightControls?.querySelector('[data-highlight-status]');
  const previousHighlight = highlightControls?.querySelector('[data-highlight-previous]');
  const nextHighlight = highlightControls?.querySelector('[data-highlight-next]');
  if (highlightSlides.length > 1 && highlightStatus && previousHighlight && nextHighlight) {
    let activeHighlight = 0;
    let swipeStartX = 0;
    let trackingSwipe = false;

    highlightCarousel.classList.add('is-carousel');
    highlightCarousel.setAttribute('role', 'region');
    highlightCarousel.setAttribute('aria-roledescription', 'carousel');
    highlightCarousel.setAttribute('tabindex', '0');
    highlightControls.hidden = false;

    function showHighlight(index) {
      activeHighlight = (index + highlightSlides.length) % highlightSlides.length;
      highlightSlides.forEach((slide, slideIndex) => {
        const position = ((slideIndex - activeHighlight + highlightSlides.length + 1) % highlightSlides.length) - 1;
        slide.dataset.position = String(position);
        slide.setAttribute('role', 'group');
        slide.setAttribute('aria-roledescription', 'slide');
        slide.setAttribute('aria-label', `${slideIndex + 1} / ${highlightSlides.length}`);
        slide.setAttribute('aria-hidden', String(position !== 0));
      });
      highlightStatus.textContent = `${activeHighlight + 1} / ${highlightSlides.length}`;
    }

    previousHighlight.addEventListener('click', () => showHighlight(activeHighlight - 1));
    nextHighlight.addEventListener('click', () => showHighlight(activeHighlight + 1));
    highlightCarousel.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') showHighlight(activeHighlight - 1);
      else if (event.key === 'ArrowRight') showHighlight(activeHighlight + 1);
      else if (event.key === 'Home') showHighlight(0);
      else if (event.key === 'End') showHighlight(highlightSlides.length - 1);
      else return;
      event.preventDefault();
    });
    highlightCarousel.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
      swipeStartX = event.clientX;
      trackingSwipe = true;
      highlightCarousel.setPointerCapture(event.pointerId);
    });
    highlightCarousel.addEventListener('pointerup', (event) => {
      if (!trackingSwipe) return;
      trackingSwipe = false;
      const distance = event.clientX - swipeStartX;
      if (Math.abs(distance) >= 48) showHighlight(activeHighlight + (distance < 0 ? 1 : -1));
    });
    highlightCarousel.addEventListener('pointercancel', () => { trackingSwipe = false; });
    showHighlight(activeHighlight);
  }
}

const memberTrack = document.getElementById('members-carousel');
memberTrack.scrollLeft = 0;
const memberLoop = document.createElement('div');
memberLoop.className = 'member-loop';
memberLoop.append(...memberTrack.children);
memberTrack.replaceChildren(memberLoop);
memberTrack.classList.add('is-marquee');
const memberSpeed = 104;
let memberOffset = 0;
let memberFrameTime = 0;
let memberFrame = 0;
let memberStep = 0;
let memberIsVisible = false;

function stopMemberAnimation() {
  cancelAnimationFrame(memberFrame);
  memberFrame = 0;
  memberFrameTime = 0;
  memberLoop.style.willChange = 'auto';
}

function syncMemberAnimation() {
  stopMemberAnimation();
  memberLoop.style.transform = motionPreference.matches ? 'none' : `translate3d(${-memberOffset}px, 0, 0)`;
  if (!memberIsVisible || !intro.hidden || motionPreference.matches || document.hidden || memberStep <= 0) return;
  memberLoop.style.willChange = 'transform';
  memberFrame = requestAnimationFrame(animateMemberLoop);
}

function measureMemberStep() {
  // Every card has the same responsive width; only remeasure when the track resizes.
  memberStep = memberLoop.firstElementChild.getBoundingClientRect().width
    + parseFloat(getComputedStyle(memberLoop).columnGap);
  syncMemberAnimation();
}

function animateMemberLoop(timestamp) {
  if (memberFrameTime) memberOffset += Math.min(timestamp - memberFrameTime, 64) * memberSpeed / 1000;
  memberFrameTime = timestamp;
  while (memberOffset >= memberStep) {
    memberOffset -= memberStep;
    memberLoop.append(memberLoop.firstElementChild);
  }
  memberLoop.style.transform = `translate3d(${-memberOffset}px, 0, 0)`;
  memberFrame = requestAnimationFrame(animateMemberLoop);
}

if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    memberIsVisible = entry.isIntersecting;
    syncMemberAnimation();
  }).observe(memberTrack);
} else {
  const updateMemberVisibility = () => {
    const box = memberTrack.getBoundingClientRect();
    memberIsVisible = box.bottom > 0 && box.top < innerHeight;
    syncMemberAnimation();
  };
  window.addEventListener('scroll', updateMemberVisibility, { passive: true });
  window.addEventListener('resize', updateMemberVisibility);
  updateMemberVisibility();
}
if ('ResizeObserver' in window) new ResizeObserver(measureMemberStep).observe(memberTrack);
else window.addEventListener('resize', measureMemberStep);
measureMemberStep();
document.addEventListener('visibilitychange', syncMemberAnimation);
motionPreference.addEventListener('change', syncMemberAnimation);

function resetMemberOffset() {
  memberTrack.scrollLeft = 0;
}
resetMemberOffset();
requestAnimationFrame(resetMemberOffset);
window.addEventListener('pageshow', resetMemberOffset);

// Keep the video box in the layout, but fetch its poster only near the viewport.
const videoTemplate = document.getElementById('location-video');
const locationVideo = videoTemplate.content.querySelector('video').cloneNode(true);
locationVideo.muted = true;
const videoPoster = locationVideo.getAttribute('poster');
locationVideo.removeAttribute('poster');
videoTemplate.replaceWith(locationVideo);
if ('IntersectionObserver' in window) {
  const videoObserver = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    locationVideo.poster = videoPoster;
    videoObserver.disconnect();
  }, { rootMargin: '1200px 0px' });
  videoObserver.observe(locationVideo);
} else locationVideo.poster = videoPoster;

let videoIsVisible = false;
let videoPausedByUser = false;
function canAutoplayLocationVideo() {
  return videoIsVisible && intro.hidden && !document.hidden && !motionPreference.matches;
}
function syncLocationVideo() {
  if (!canAutoplayLocationVideo()) {
    locationVideo.pause();
    return;
  }
  if (!videoPausedByUser && !locationVideo.ended && locationVideo.paused) {
    // Browsers may decline autoplay; native controls remain available.
    locationVideo.play().catch(() => {});
  }
}
locationVideo.addEventListener('pause', () => {
  if (canAutoplayLocationVideo() && !locationVideo.ended) videoPausedByUser = true;
});
locationVideo.addEventListener('play', () => { videoPausedByUser = false; });
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    videoIsVisible = entry.isIntersecting && entry.intersectionRatio >= .25;
    syncLocationVideo();
  }, { threshold: .25 }).observe(locationVideo);
} else {
  const updateVideoVisibility = () => {
    const box = locationVideo.getBoundingClientRect();
    const visibleHeight = Math.min(box.bottom, innerHeight) - Math.max(box.top, 0);
    videoIsVisible = visibleHeight >= box.height * .25;
    syncLocationVideo();
  };
  window.addEventListener('scroll', updateVideoVisibility, { passive: true });
  window.addEventListener('resize', updateVideoVisibility);
  updateVideoVisibility();
}
document.addEventListener('visibilitychange', syncLocationVideo);
motionPreference.addEventListener('change', syncLocationVideo);

replayButton.hidden = false;
showIntro();
document.documentElement.classList.add('intro-ready');

const shareButton = document.getElementById('share-invitation');
const shareStatus = document.getElementById('share-status');
const shareFallback = document.getElementById('share-fallback');
shareButton.hidden = false;
shareButton.addEventListener('click', async () => {
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.protocol === 'file:';
  const url = isLocal ? event.sourceUrl : location.origin + location.pathname;
  const eventStart = new Date(event.start);
  const eventDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ulaanbaatar' })
    .format(eventStart).replaceAll('-', '.');
  const eventTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ulaanbaatar', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(eventStart);
  const data = { title: event.title, text: `${eventDate} · ${eventTime} · ${event.location}. Таныг урьж байна.`, url };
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
  stopMemberAnimation();
  locationVideo.pause();
  clearInterval(countdownTimer);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && opening) finishOpening();
});
window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  if (!intro.hidden) matrix.start();
  syncCountdown();
  syncMemberAnimation();
  syncLocationVideo();
});
