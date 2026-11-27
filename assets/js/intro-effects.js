import { createTitleMorph } from './title-morph.js';

export function createIntroEffects(root, motionPreference, phrases = []) {
  const content = root.querySelector('.intro-content');
  const title = root.querySelector('.intro-title');
  const logo = root.querySelector('.intro-logo');
  const logoImage = logo.querySelector('img');
  const canvas = root.querySelector('.intro-front');
  const context = canvas.getContext('2d');
  const letters = [];
  const button = root.querySelector('.intro-open');
  const ripple = document.createElement('span');
  ripple.className = 'intro-button-ripple';
  ripple.setAttribute('aria-hidden', 'true');
  button.append(ripple);
  let rippleAnimation;
  let morphLetters = null;
  let bodies = letters;
  let enabled = false;
  let bounds;
  let ratio = 1;
  let pointer = { x: 0, y: 0, power: 0 };
  let particles = [];

  // Keep one accessible heading; each visible letter can respond independently.
  title.querySelector('.intro-morph')?.remove();
  title.setAttribute('aria-label', [...title.children].map((row) => row.textContent.trim()).join(' '));
  for (const row of title.children) {
    const text = row.textContent;
    row.setAttribute('aria-hidden', 'true');
    row.replaceChildren(...[...text].map((char, index) => {
      const node = document.createElement('i');
      node.className = 'intro-letter';
      node.textContent = char === ' ' ? '\u00a0' : char;
      node.style.setProperty('--letter-delay', index * .055 + 's');
      if (char !== ' ') letters.push({ node, motion: 1, x: 0, y: 0, vx: 0, vy: 0, cooldown: 0 });
      return node;
    }));
  }
  const logoBody = { node: logo, motion: 0, x: 0, y: 0, vx: 0, vy: 0, cooldown: 0, mask: null };
  letters.push(logoBody, {
    node: root.querySelector('.intro-invitation-text'), motion: .14,
    x: 0, y: 0, vx: 0, vy: 0, cooldown: 0,
  });
  const buttonBody = { node: button, motion: .12, noPointer: true,
    x: 0, y: 0, vx: 0, vy: 0, cooldown: 0 };
  letters.push(buttonBody, {
    node: root.querySelector('.intro-date'), motion: .1, noPointer: true,
    x: 0, y: 0, vx: 0, vy: 0, cooldown: 0,
  });
  const morph = createTitleMorph(title, phrases);

  function syncTitleBodies() {
    const next = morph.impactLetters();
    if (next === morphLetters) return;
    morphLetters = next;
    // Use the visible phrase's geometry; hidden WEEKLY letters must not collide.
    bodies = next === null ? letters : [
      ...letters.filter((body) => body.motion !== 1),
      ...next.filter(({ node }) => node.textContent.trim()).map(({ node }) => {
        const box = node.getBoundingClientRect();
        return { node, motion: 1, x: 0, y: 0, vx: 0, vy: 0, cooldown: 0,
          box: { left: box.left - bounds.left, top: box.top - bounds.top, width: box.width, height: box.height } };
      }),
    ];
  }

  function refresh() {
    bounds = root.getBoundingClientRect();
    ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.round(bounds.width * ratio);
    const height = Math.round(bounds.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    // Measure resting positions, so a resize never turns an offset into a new anchor.
    for (const letter of letters) letter.node.style.transform = 'none';
    for (const letter of letters) {
      const box = letter.node.getBoundingClientRect();
      letter.box = { left: box.left - bounds.left, top: box.top - bounds.top, width: box.width, height: box.height };
    }
    morph.refresh();
    morphLetters = null;
    bodies = letters;
    logoBody.mask = null;
    if (logoImage.complete && logoImage.naturalWidth && logoBody.box.width > 0) {
      // Match the supplied logo's visible pixels, including its transparent gaps.
      const mask = document.createElement('canvas');
      mask.width = Math.ceil(logoBody.box.width);
      mask.height = Math.ceil(logoBody.box.height);
      const maskContext = mask.getContext('2d');
      if (maskContext) {
        const image = logoImage.getBoundingClientRect();
        maskContext.drawImage(logoImage, image.left - bounds.left - logoBody.box.left,
          image.top - bounds.top - logoBody.box.top, image.width, image.height);
        logoBody.mask = maskContext.getImageData(0, 0, mask.width, mask.height);
      }
    }
  }

  function reset() {
    particles = [];
    rippleAnimation?.cancel();
    morph.reset();
    morphLetters = null;
    bodies = letters;
    for (const letter of letters) {
      letter.x = letter.y = letter.vx = letter.vy = letter.cooldown = 0;
      letter.node.style.transform = 'none';
    }
    if (context) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function begin(dt, nextPointer) {
    pointer = nextPointer;
    if (context) {
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, bounds.width, bounds.height);
    }
    if (!enabled || motionPreference.matches || root.classList.contains('is-opening')) return;
    morph.step(dt);
    syncTitleBodies();
    for (const letter of bodies) {
      const box = letter.box;
      const dx = box.left + box.width / 2 - pointer.x;
      const dy = box.top + box.height / 2 - pointer.y;
      const distance = Math.hypot(dx, dy);
      const influence = letter.motion === 1 || letter.noPointer ? 0 : Math.exp(-((distance / 105) ** 2)) * pointer.power;
      const targetX = dx / Math.max(distance, 20) * influence * 10 * letter.motion;
      const targetY = -influence * 7 * letter.motion;
      // A damped spring keeps impacts brief and returns every letter to its anchor.
      const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
      const step = dt / steps;
      for (let i = 0; i < steps; i++) {
        letter.vx += ((targetX - letter.x) * 145 - letter.vx * 18) * step;
        letter.vy += ((targetY - letter.y) * 145 - letter.vy * 18) * step;
        letter.x += letter.vx * step;
        letter.y += letter.vy * step;
      }
      letter.x = Math.max(-12 * letter.motion, Math.min(12 * letter.motion, letter.x));
      letter.y = Math.max(-10 * letter.motion, Math.min(10 * letter.motion, letter.y));
      letter.cooldown = Math.max(0, letter.cooldown - dt);
    }
    particles = particles.filter((particle) => {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 190 * dt;
      return particle.age < .55;
    });
  }

  function collide(position, cell, atlas, strength) {
    if (!enabled || !context || motionPreference.matches || strength < .5 || cell.hit
      || root.classList.contains('is-opening')) return;
    const letter = bodies.find((body) => {
      const { box, x, y } = body;
      const px = position.x - box.left - x;
      const py = position.y - box.top - y;
      if (box.width <= 0 || box.height <= 0 || px < 2 || px > box.width - 2 || py < -3
        || py > box.height * (body === logoBody ? 1 : .7)) return false;
      if (body === logoBody) {
        if (!body.mask || py < 0) return false;
        return body.mask.data[(Math.floor(py) * body.mask.width + Math.floor(px)) * 4 + 3] > 32;
      }
      return true;
    });
    if (!letter) return;
    cell.hit = true;
    if (letter.cooldown > 0) return;
    letter.cooldown = .45;
    letter.vy += 65 * strength * letter.motion;
    letter.vx += (position.x - letter.box.left - letter.box.width / 2) * .65 * letter.motion;
    if (letter === buttonBody) {
      letter.cooldown = .7;
      ripple.style.left = (position.x - letter.box.left) + 'px';
      ripple.style.top = (position.y - letter.box.top) + 'px';
      rippleAnimation?.cancel();
      rippleAnimation = ripple.animate([
        { transform: 'translate(-50%, -50%) scale(.08)', opacity: .7 },
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 },
      ], { duration: 700, easing: 'cubic-bezier(.2,.6,.3,1)' });
      return;
    }
    if (particles.length > 38) return;
    for (const direction of [-1, 1]) {
      particles.push({
        x: position.x, y: position.y, vx: direction * (38 + Math.random() * 28),
        vy: -35 - Math.random() * 30, age: 0, atlas, glyph: cell.glyph,
        size: letter.motion === 1 ? 34 : 24,
      });
    }
  }

  function commit() {
    if (!enabled || motionPreference.matches || root.classList.contains('is-opening')) return;
    for (const letter of bodies) {
      letter.node.style.transform = 'translate3d(' + letter.x.toFixed(2) + 'px,'
        + letter.y.toFixed(2) + 'px,0) rotate(' + (letter.x * .18).toFixed(2) + 'deg)';
    }
    if (!context) return;
    for (const particle of particles) {
      const size = particle.atlas.cell;
      const scale = particle.atlas.ratio;
      context.globalAlpha = (1 - particle.age / .55) ** 1.4 * .85;
      context.drawImage(particle.atlas.canvas,
        particle.glyph * size * scale, size * scale, size * scale, size * scale,
        particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    }
  }

  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  motionPreference.addEventListener('change', reset);
  const observer = new ResizeObserver(() => { if (enabled) refresh(); });
  observer.observe(content);
  logoImage.addEventListener('load', () => { if (enabled) refresh(); });

  return {
    context, refresh, begin, collide, commit,
    start() { reset(); enabled = true; refresh(); },
    stop() { enabled = false; reset(); },
  };
}
