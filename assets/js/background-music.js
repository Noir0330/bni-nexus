export function createBackgroundMusic(audio, button, status) {
  let enabled = true;
  let active = false;
  let pageActive = true;
  let request = 0;
  audio.volume = .4;
  button.hidden = false;

  function updateButton() {
    const playing = !audio.paused && !audio.ended;
    button.setAttribute('aria-pressed', String(playing));
    button.title = playing ? 'Хөгжим унтраах' : 'Хөгжим асаах';
  }

  function syncPlayback() {
    const currentRequest = ++request;
    if (!enabled || !active || !pageActive || document.hidden) {
      audio.pause();
      updateButton();
      return;
    }
    audio.play().catch((error) => {
      if (currentRequest !== request || error.name === 'AbortError') return;
      enabled = false;
      updateButton();
      status.textContent = 'Хөгжим тоглосонгүй. Чанга яригчийн товчийг дарж дахин оролдоно уу.';
    });
  }

  button.addEventListener('click', () => {
    enabled = !enabled;
    status.textContent = '';
    syncPlayback();
  });
  audio.addEventListener('play', updateButton);
  audio.addEventListener('pause', updateButton);
  audio.addEventListener('error', () => {
    enabled = false;
    audio.pause();
    updateButton();
    status.textContent = 'Хөгжим ачаалсангүй. Чанга яригчийн товчийг дарж дахин оролдоно уу.';
  });
  document.addEventListener('visibilitychange', syncPlayback);
  window.addEventListener('pagehide', () => { pageActive = false; syncPlayback(); });
  window.addEventListener('pageshow', () => { pageActive = true; syncPlayback(); });
  updateButton();

  return {
    start() { active = true; syncPlayback(); },
    suspend() { active = false; syncPlayback(); },
  };
}
