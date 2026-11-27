const HOLD = 5.5;
const NO_LETTERS = [];
const clamp = (value) => Math.max(0, Math.min(1, value));
const ease = (value) => { const t = clamp(value); return t * t * (3 - 2 * t); };

export function createTitleMorph(title, phrases) {
  title.querySelector('.intro-morph')?.remove();
  const rows = [...title.children];
  const original = rows.map((row) => row.textContent.trim());
  const overlay = document.createElement('span');
  overlay.className = 'intro-morph';
  overlay.setAttribute('aria-hidden', 'true');
  title.append(overlay);
  let geometry = [];
  let current = original;
  let source = [];
  let destination = [];
  let age = 0;
  let wait = 3.5;
  let phraseIndex = 0;
  let returning = false;
  let active = false;
  let moving = false;
  let target = original;
  let approach = 1.8;
  let startY = 0;
  let dropScale = .4;

  // The original rows reserve the layout, including the button's position.
  function measure() {
    const origin = title.getBoundingClientRect();
    geometry = rows.map((row) => {
      const box = row.getBoundingClientRect();
      const style = getComputedStyle(row);
      return { top: box.top - origin.top, height: box.height,
        size: parseFloat(style.fontSize), spacing: parseFloat(style.letterSpacing) || 0 };
    });
  }

  function makeLetters(texts) {
    const entries = [];
    const origin = title.getBoundingClientRect();
    texts.forEach((text, rowIndex) => {
      const row = document.createElement('b');
      row.className = 'intro-morph-line';
      row.dataset.row = rowIndex;
      const layout = geometry[rowIndex];
      Object.assign(row.style, { top: layout.top + 'px', height: layout.height + 'px',
        fontSize: layout.size + 'px', letterSpacing: layout.spacing + 'px' });
      for (const char of text) {
        const node = document.createElement('i');
        node.className = 'intro-morph-letter';
        node.textContent = char === ' ' ? '\u00a0' : char;
        node.style.setProperty('--letter-delay', entries.length * .055 + row.children.length * .055 + 's');
        row.append(node);
      }
      overlay.append(row);
      const width = [...row.children].reduce((sum, node) => sum + node.getBoundingClientRect().width, 0);
      const scale = Math.min(1, (title.clientWidth - 8) / Math.max(1, width));
      row.style.fontSize = layout.size * scale + 'px';
      row.style.letterSpacing = layout.spacing * scale + 'px';
      for (const node of row.children) {
        const box = node.getBoundingClientRect();
        entries.push({ node, row, x: box.left - origin.left + box.width / 2 });
      }
    });
    return entries;
  }

  function remove(entries) {
    for (const row of new Set(entries.map((entry) => entry.row))) row.remove();
  }

  function launch() {
    overlay.replaceChildren();
    source = makeLetters(current);
    if (returning) target = original;
    else {
      const [first, ...rest] = phrases[phraseIndex++ % phrases.length].split(' ');
      target = [first, rest.join(' ')];
    }
    destination = makeLetters(target);
    const firstBox = destination[0].node.getBoundingClientRect();
    // Start fully above the viewport, independent of the title's mobile position.
    startY = -firstBox.top - 48;
    approach = Math.max(1.4, Math.min(3, -startY / 220));
    dropScale = Math.min(1, 32 / parseFloat(getComputedStyle(destination[0].node).fontSize));
    overlay.classList.remove('is-settled');
    active = moving = true;
    age = 0;
    title.classList.add('is-morphing');
    paint();
  }

  function paint() {
    const impactAge = age - approach;
    const first = destination[0];
    const offset = source[0].x - first.x;
    // A single incoming glyph aims at the existing first letter. Only contact
    // starts the wave; unrelated background collisions cannot replace the title.
    if (impactAge < 0) {
      const progress = clamp(age / approach);
      first.node.style.opacity = '1';
      first.node.style.color = 'var(--matrix-red)';
      first.node.style.webkitTextStroke = '1px #ff8793';
      first.node.style.transform = `translate(${offset}px,${startY * (1 - progress)}px) scale(${dropScale})`;
    } else {
      const settle = ease(impactAge / .42);
      first.node.style.opacity = '1';
      first.node.style.color = `color-mix(in srgb, var(--matrix-red) ${(1 - settle) * 100}%, var(--ink))`;
      first.node.style.webkitTextStroke = settle < 1 ? `${1 - settle}px #ff8793` : '';
      first.node.style.transform = `translate(${offset * (1 - settle)}px,${Math.sin(settle * Math.PI) * 3}px) scale(${dropScale + (1 - dropScale) * settle})`;
    }
    source.forEach(({ node }, index) => {
      if (index === 0) {
        const fall = clamp(impactAge / .65);
        node.style.opacity = String(1 - ease(fall));
        node.style.transform = `translate(${fall * 12}px,${150 * fall * fall}px) rotate(${fall * 14}deg)`;
      } else {
        const progress = ease((impactAge - .12 - (index - 1) * .065) / .16);
        node.style.opacity = String(1 - progress);
        node.style.transform = `translateY(${progress * 7}px)`;
      }
    });
    destination.forEach(({ node }, index) => {
      if (index === 0) return;
      const progress = ease((impactAge - .28 - (index - 1) * .065) / .22);
      node.style.opacity = String(progress);
      node.style.transform = `translateY(${-4 * (1 - progress)}px)`;
    });
  }

  function reset() {
    overlay.replaceChildren();
    overlay.classList.remove('is-settled');
    title.classList.remove('is-morphing');
    current = original;
    source = destination = [];
    active = moving = returning = false;
    phraseIndex = 0;
    wait = 3.5;
  }

  return {
    refresh() { reset(); measure(); },
    isActive() { return active; },
    impactLetters() { return active ? (moving ? NO_LETTERS : destination) : null; },
    step(dt) {
      if (!phrases.length || !geometry.length) return;
      if (!moving) {
        wait -= dt;
        if (wait <= 0) launch();
        return;
      }
      age += dt;
      paint();
      const duration = approach + .28 + (Math.max(source.length, destination.length) - 1) * .065 + .22;
      if (age < duration) return;
      remove(source);
      source = [];
      current = target;
      moving = false;
      overlay.classList.add('is-settled');
      wait = HOLD;
      // Give the actual event name equal reading time between brand phrases.
      if (returning) {
        overlay.replaceChildren();
        title.classList.remove('is-morphing');
        active = false;
      }
      returning = !returning;
    },
    reset,
  };
}
