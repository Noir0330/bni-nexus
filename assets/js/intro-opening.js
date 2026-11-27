export const OPENING_DURATION = 1550;

export function createIntroOpening(root) {
  const canvas = document.createElement('canvas');
  canvas.className = 'intro-opening-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  root.append(canvas);
  const ctx = canvas.getContext('2d');
  let frame = 0;
  let fragments = [];
  let started = 0;
  let width = 0;
  let height = 0;
  let origin = { x: 0, y: 0 };
  let reach = 0;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    fragments = [];
    ctx?.clearRect(0, 0, width, height);
    for (const name of ['--reveal-x', '--reveal-y', '--reveal-radius']) root.style.removeProperty(name);
  }

  function snapshot() {
    const title = root.querySelector('.intro-title');
    const selector = title.classList.contains('is-morphing') ? '.intro-morph-letter' : '.intro-letter';
    const mask = document.createElement('canvas');
    const ink = mask.getContext('2d', { willReadFrequently: true });
    if (!ink) return;
    const bounds = root.getBoundingClientRect();
    const letters = 'CONNECTUSGROWUSNEXTUSBNINEXUS';
    for (const node of title.querySelectorAll(selector)) {
      const style = getComputedStyle(node);
      if (Number(style.opacity) < .25 || !node.textContent.trim()) continue;
      const box = node.getBoundingClientRect();
      const size = parseFloat(style.fontSize);
      const font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
      ink.font = font;
      const metrics = ink.measureText(node.textContent);
      const ascent = metrics.fontBoundingBoxAscent ?? size;
      const descent = metrics.fontBoundingBoxDescent ?? size * .25;
      const lineHeight = parseFloat(style.lineHeight) || size;
      const scale = box.height / lineHeight;
      mask.width = Math.ceil(metrics.width + 12);
      mask.height = Math.ceil(ascent + descent + 8);
      ink.font = font;
      ink.textBaseline = 'alphabetic';
      ink.fillStyle = '#fff';
      ink.fillText(node.textContent, 4, ascent + 4);
      const pixels = ink.getImageData(0, 0, mask.width, mask.height).data;
      // Larger, more legible glyphs need more room so the release stays clean.
      const spacing = width < 640 ? 7 : 9;
      for (let y = 0; y < mask.height; y += spacing) {
        for (let x = 0; x < mask.width; x += spacing) {
          if (pixels[(y * mask.width + x) * 4 + 3] < 90 || fragments.length >= 850) continue;
          const px = box.left - bounds.left + (x - 4) * scale;
          const py = box.top - bounds.top + ((lineHeight - ascent - descent) / 2 + y - 4) * scale;
          fragments.push({ x: px, y: py, glyph: letters[fragments.length % letters.length],
            size: 10 + Math.floor(Math.random() * 3) * 2, phase: Math.random() * Math.PI * 2,
            speed: .6 + Math.random() * .6, drift: (Math.random() - .6) * 100,
            delay: .22 + Math.random() * .09 });
        }
      }
    }
  }

  function draw(time) {
    const age = (time - started) / 1000;
    const progress = Math.max(0, Math.min(1, (age - .08) / 1.26));
    const radius = reach * (1 - (1 - progress) ** 3);
    root.style.setProperty('--reveal-radius', radius.toFixed(2) + 'px');
    if (ctx) paint(age, radius);
    if (age < OPENING_DURATION / 1000) frame = requestAnimationFrame(draw);
    else { frame = 0; ctx?.clearRect(0, 0, width, height); }
  }

  function paint(age, radius) {
    ctx.clearRect(0, 0, width, height);
    // One circular reveal expands from the button; the backdrop never translates.
    if (radius > 0 && age < 1.34) {
      const fade = Math.max(0, 1 - (age / 1.34) ** 2);
      ctx.globalAlpha = fade * .85;
      ctx.strokeStyle = '#ff8fa6';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, Math.max(0, radius - 16), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = fade * .28;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, Math.max(0, radius - 38), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of fragments) {
      const t = Math.max(0, age - p.delay);
      if (!t) continue;
      const progress = Math.min(1, t / 1.02);
      const lift = progress ** 1.6 * (height * .85 + 120) * p.speed;
      ctx.globalAlpha = Math.min(1, t / .08) * (1 - progress ** 2);
      ctx.fillStyle = progress < .08 ? '#ffc1cd' : '#ff5874';
      ctx.font = `600 ${p.size}px monospace`;
      ctx.fillText(p.glyph, p.x + Math.sin(p.phase + progress * 3) * 24 * progress + p.drift * progress * .25, p.y - lift);
    }
    ctx.globalAlpha = 1;
  }

  return {
    start() {
      stop();
      const bounds = root.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
      const button = root.querySelector('.intro-open').getBoundingClientRect();
      origin = { x: button.left - bounds.left + button.width / 2, y: button.top - bounds.top + button.height / 2 };
      reach = Math.hypot(Math.max(origin.x, width - origin.x), Math.max(origin.y, height - origin.y)) + 48;
      root.style.setProperty('--reveal-x', origin.x + 'px');
      root.style.setProperty('--reveal-y', origin.y + 'px');
      root.style.setProperty('--reveal-radius', '0px');
      if (ctx) snapshot();
      started = performance.now();
      frame = requestAnimationFrame(draw);
    },
    stop,
  };
}
