import { createMatrixField } from './matrix-field.js';
import { createIntroEffects } from './intro-effects.js';

const PHRASES = ['CONNECT US', 'GROW US', 'NEXT US', 'BETTER TOGETHER', 'GIVEN GAINS', 'BNI NEXUS'];
const GLYPHS = [...new Set(PHRASES.join(' '))];

// Cache individual glyphs; position and brightness interpolate on every frame.
function makeAtlas(layer, colors, ratio) {
  const cell = Math.ceil(layer.size * 3.2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(cell * GLYPHS.length * ratio);
  canvas.height = Math.ceil(cell * 2 * ratio);
  const context = canvas.getContext('2d');
  context.scale(ratio, ratio);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '500 ' + layer.size + 'px monospace';
  context.shadowColor = colors.red;
  [colors.red, colors.bright].forEach((color, row) => {
    context.fillStyle = color;
    context.shadowBlur = (row ? 4 : 1.5) * ratio;
    GLYPHS.forEach((glyph, index) => {
      context.fillText(glyph, (index + .5) * cell, (row + .5) * cell);
    });
  });
  return { canvas, cell, ratio };
}

export function createMatrix(root, motionPreference) {
  const canvases = [...root.querySelectorAll('.intro-backdrop canvas')];
  const contexts = canvases.map((canvas) => canvas.getContext('2d', { alpha: false }));
  const scene = document.createElement('canvas');
  const ctx = scene.getContext('2d', { alpha: false });
  if (!ctx || contexts.some((context) => !context)) return { start() {}, stop() {}, open() {} };

  const style = getComputedStyle(root);
  const colors = Object.fromEntries(['bg', 'haze', 'red', 'bright'].map((key) => [
    key, style.getPropertyValue('--matrix-' + key).trim(),
  ]));
  const layers = [
    { size: 10, spacing: 38, step: 15, speed: 65, opacity: .38, trailSeconds: 1.1 },
    { size: 15, spacing: 44, step: 21, speed: 110, opacity: .95, trailSeconds: 1.25 },
    { size: 18, spacing: 94, step: 25, speed: 145, opacity: 1, trailSeconds: 1.35 },
  ];
  const field = createMatrixField(root, motionPreference);
  const effects = createIntroEffects(root, motionPreference, PHRASES);
  let width = 0;
  let height = 0;
  let ratio = 1;
  let streams = [];
  let background;
  let frame = 0;
  let running = false;
  let lastTime = null;
  let openingTime = null;

  function makeCells(count, phrase) {
    const cells = Array(count).fill(null);
    // Separate complete phrases with empty rows, preserving their reading order.
    let start = 2 + Math.floor(Math.random() * 5);
    while (start + phrase.length <= count) {
      [...phrase].forEach((letter, index) => {
        if (letter !== ' ') cells[start + index] = { glyph: GLYPHS.indexOf(letter) };
      });
      start += phrase.length + 2 + Math.floor(Math.random() * 3);
    }
    return cells;
  }

  function resize() {
    if (!running) return;
    field.refresh();
    effects.refresh();
    const nextWidth = root.clientWidth;
    const nextHeight = root.clientHeight;
    const nextRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    if (nextWidth === width && nextHeight === height && nextRatio === ratio) return;
    const sameColumns = nextWidth === width && nextRatio === ratio && streams.length;
    width = nextWidth;
    height = nextHeight;
    ratio = nextRatio;
    scene.width = Math.round(width * ratio);
    scene.height = Math.round(height * ratio);
    canvases.forEach((canvas) => { canvas.width = scene.width; canvas.height = scene.height; });
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    background = ctx.createRadialGradient(width * .5, height * .45, 0, width * .5, height * .5, Math.max(width, height) * .7);
    background.addColorStop(0, colors.haze);
    background.addColorStop(1, colors.bg);
    if (sameColumns) {
      // Browser chrome resizing on mobile must not shuffle existing characters.
      streams.forEach((stream) => {
        const missing = Math.ceil(height / stream.step) + 1 - stream.cells.length;
        if (missing > 0) stream.cells.push(...makeCells(missing, stream.phrase));
      });
    } else {
      streams = layers.flatMap((layer, depth) => {
        const atlas = makeAtlas(layer, colors, ratio);
        return Array.from({ length: Math.ceil(width / layer.spacing) }, (_, index) => {
          const phrase = PHRASES[(index + depth * 2) % PHRASES.length];
          const speed = layer.speed * (.85 + Math.random() * .3);
          // Bound persistence in seconds, regardless of phrase length or layer speed.
          const length = speed * layer.trailSeconds;
          return {
            ...layer, atlas, length, phrase, depth: .45 + depth * .28,
            front: depth === 2 || (depth === 1 && index % 3 === 0),
            x: (index + .25 + Math.random() * .5) * layer.spacing,
            head: Math.random() * (height + length),
            speed,
            cells: makeCells(Math.ceil(height / layer.step) + 1, phrase),
          };
        });
      });
    }
    render(0);
  }

  function drawGlyph(stream, cell, position, white, alpha) {
    if (alpha < .008) return;
    const atlas = stream.atlas;
    const size = atlas.cell;
    const target = stream.front && effects.context ? effects.context : ctx;
    target.globalAlpha = Math.min(1, alpha * stream.opacity * (stream.front ? .85 : 1));
    target.drawImage(atlas.canvas,
      cell.glyph * size * ratio, white * size * ratio, size * ratio, size * ratio,
      position.x - size / 2, position.y - size / 2, size, size);
  }

  function render(delta) {
    field.step(delta);
    effects.begin(delta, field.pointer());
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    const openingProgress = openingTime === null ? 0
      : Math.max(0, Math.min(1, ((performance.now() - openingTime) / 1000 - .23) / 1.02));
    for (const stream of streams) {
      stream.head += stream.speed * delta;
      if (stream.head - stream.length > height) {
        stream.head = -Math.random() * 160;
        stream.cells = makeCells(stream.cells.length, stream.phrase);
      }
      // Overlap adjacent reveals and drift glyphs without snapping to row boundaries.
      const first = Math.max(0, Math.floor((stream.head - stream.length) / stream.step));
      const last = Math.min(stream.cells.length - 1, Math.ceil(stream.head / stream.step) + 1);
      for (let row = first; row <= last; row++) {
        const age = stream.head - row * stream.step;
        const y = row * stream.step + age * .18;
        const entry = Math.max(0, Math.min(1, 1 + age / (stream.step * 1.5)));
        const reveal = entry * entry * (3 - 2 * entry);
        const cell = stream.cells[row];
        if (!cell || cell.hit) continue;
        const life = Math.max(0, Math.min(1, age / stream.length));
        const fade = 1 - life * life * (3 - 2 * life);
        const tip = Math.exp(-((age / (stream.step * 1.7)) ** 2));
        const position = field.sample(stream.x, y, stream.depth);
        if (openingTime !== null) {
          position.y -= openingProgress ** 2 * height * 1.2 * stream.depth;
        }
        effects.collide(position, cell, stream.atlas, tip * reveal * stream.opacity);
        if (cell.hit) continue;
        const interaction = position.light * .7;
        drawGlyph(stream, cell, position, 0, reveal * fade);
        drawGlyph(stream, cell, position, 1, reveal * Math.max(tip * .95, fade * interaction));
      }
    }
    effects.commit();
    contexts.forEach((context) => context.drawImage(scene, 0, 0));
  }

  function tick(time) {
    frame = 0;
    if (!running || document.hidden || motionPreference.matches) return;
    render(lastTime === null ? 0 : Math.min((time - lastTime) / 1000, .05));
    lastTime = time;
    frame = requestAnimationFrame(tick);
  }

  function update() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = null;
    if (running && !document.hidden && !motionPreference.matches) frame = requestAnimationFrame(tick);
  }

  document.addEventListener('visibilitychange', update);
  motionPreference.addEventListener('change', update);
  window.addEventListener('resize', resize, { passive: true });
  return {
    start() { openingTime = null; running = true; field.start(); effects.start(); resize(); update(); },
    open() { openingTime = performance.now(); field.stop(); },
    stop() { openingTime = null; running = false; field.stop(); effects.stop(); update(); },
  };
}
