export function createMatrixField(root, motionPreference) {
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, power: 0, active: false };
  let enabled = false;
  let bounds;

  function refresh() {
    bounds = root.getBoundingClientRect();
  }

  function move(event) {
    if (!enabled || motionPreference.matches || root.classList.contains('is-opening')) return;
    if (event.pointerType === 'touch' && event.type === 'pointermove' && !event.buttons) return;
    pointer.targetX = event.clientX - bounds.left;
    pointer.targetY = event.clientY - bounds.top;
    // A fresh pointer fades in at its own position instead of flying across the page.
    if (!pointer.active && pointer.power < .01) {
      pointer.x = pointer.targetX;
      pointer.y = pointer.targetY;
    }
    pointer.active = true;
  }

  function release() { pointer.active = false; }

  function step(delta) {
    if (!enabled) return;
    const moving = !motionPreference.matches && !document.hidden && !root.classList.contains('is-opening');
    const ease = 1 - Math.exp(-delta * 10);
    pointer.x += (pointer.targetX - pointer.x) * ease;
    pointer.y += (pointer.targetY - pointer.y) * ease;
    pointer.power += ((moving && pointer.active ? 1 : 0) - pointer.power) * ease;
    if (pointer.power < .001) pointer.power = 0;
  }

  function sample(x, y, depth) {
    let px = x;
    let py = y;
    const radius = Math.min(175, bounds.width * .29);
    const cursorX = px - pointer.x;
    const cursorY = py - pointer.y;
    const distance = Math.hypot(cursorX, cursorY);
    const influence = Math.max(0, 1 - distance / radius) ** 2 * pointer.power;
    const force = influence * 78 * depth;
    px += cursorX / Math.max(12, distance) * force;
    py += cursorY / Math.max(12, distance) * force * .55;
    return { x: px, y: py, light: influence };
  }

  root.addEventListener('pointermove', move, { passive: true });
  root.addEventListener('pointerdown', move, { passive: true });
  root.addEventListener('pointerleave', release);
  root.addEventListener('pointercancel', release);
  root.addEventListener('pointerup', (event) => { if (event.pointerType !== 'mouse') release(); });
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);
  motionPreference.addEventListener('change', () => {
    release();
    pointer.power = 0;
  });

  return {
    refresh, step, sample,
    pointer() { return { x: pointer.x, y: pointer.y, power: pointer.power }; },
    start() { enabled = true; refresh(); },
    stop() {
      enabled = false;
      release();
      pointer.power = 0;
    },
  };
}
