const HOLD = 5.5;
const MORPH_DURATION = .8;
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
  let sparks = [];
  let age = 0;
  let wait = 3.5;
  let phraseIndex = 0;
  let returning = false;
  let active = false;
  let moving = false;
  let target = original;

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
        entries.push({ node, row, rowIndex,
          position: clamp((box.left - origin.left + box.width / 2) / origin.width) });
      }
    });
    return entries;
  }

  function makeSparks() {
    const top = geometry[0].top + geometry[0].height * .58;
    return ['0', '1', '+'].map((glyph, index) => {
      const node = document.createElement('i');
      node.className = 'intro-morph-spark';
      node.textContent = glyph;
      node.style.left = 38 + index * 12 + '%';
      node.style.top = top + 'px';
      overlay.append(node);
      return node;
    });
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
    sparks = makeSparks();
    overlay.classList.remove('is-settled');
    active = moving = true;
    age = 0;
    title.classList.add('is-morphing');
    paint();
  }

  function paint() {
    source.forEach(({ node, rowIndex, position }) => {
      const progress = ease((age - position * .2) / .14);
      const fade = progress;
      const pulse = Math.sin(progress * Math.PI);
      node.style.opacity = String(1 - fade);
      node.style.transform = `translateY(${(-1.5 * pulse).toFixed(2)}px) scale(${(1 + .02 * pulse).toFixed(3)})`;
      if (rowIndex === 0) {
        node.style.color = `color-mix(in srgb, var(--matrix-red) ${Math.round(pulse * 38)}%, var(--ink))`;
      } else {
        node.style.color = 'transparent';
        node.style.webkitTextStroke = `1px color-mix(in srgb, #ff8793 ${Math.round(pulse * 48)}%, #f9d2d8)`;
      }
    });
    destination.forEach(({ node, rowIndex, position }) => {
      const progress = ease((age - .3 - position * .28) / .18);
      node.style.opacity = String(progress);
      node.style.transform = `translateY(${(2 * (1 - progress)).toFixed(2)}px)`;
      if (rowIndex === 0) {
        node.style.color = `color-mix(in srgb, var(--matrix-red) ${Math.round((1 - progress) * 36)}%, var(--ink))`;
      } else {
        node.style.color = 'transparent';
        node.style.webkitTextStroke = `1px color-mix(in srgb, #ff8793 ${Math.round((1 - progress) * 45)}%, #f9d2d8)`;
      }
    });
    sparks.forEach((node, index) => {
      const progress = clamp((age - .28 - index * .06) / .3);
      node.style.opacity = String(Math.sin(progress * Math.PI) * .32);
      node.style.transform = `translate(-50%,${(-9 * progress).toFixed(2)}px) scale(${(.8 + .2 * progress).toFixed(2)})`;
    });
  }

  function reset() {
    overlay.replaceChildren();
    overlay.classList.remove('is-settled');
    title.classList.remove('is-morphing');
    current = original;
    source = destination = [];
    sparks = [];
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
      if (age < MORPH_DURATION) return;
      remove(source);
      for (const spark of sparks) spark.remove();
      source = [];
      sparks = [];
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
