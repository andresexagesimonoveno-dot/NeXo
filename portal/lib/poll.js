// Único helper de polling: setTimeout encadenado, pausa por visibilidad y
// backoff 2→4→8→16→30 s. Nada de setInterval en el resto del código.
let offlineCount = 0;

function setOffline(on) {
  offlineCount = Math.max(0, offlineCount + (on ? 1 : -1));
  const bar = document.getElementById('offline-bar');
  if (bar) bar.classList.toggle('hidden', offlineCount === 0);
}

export function poll(fn, ms, { immediate = true } = {}) {
  let stopped = false;
  let timer = null;
  let backoff = 2000;
  let running = false;
  let pending = false;
  let offline = false;

  const interval = () => (typeof ms === 'function' ? ms() : ms);

  const clear = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const schedule = (wait) => {
    clear();
    if (!stopped) timer = setTimeout(run, wait);
  };

  async function run() {
    if (stopped) return;
    if (document.visibilityState === 'hidden') {
      schedule(interval());
      return;
    }
    if (running) {
      pending = true;
      return;
    }
    running = true;
    try {
      await fn();
      if (offline) {
        offline = false;
        setOffline(false);
      }
      backoff = 2000;
      running = false;
      if (pending) {
        pending = false;
        schedule(0);
      } else {
        schedule(interval());
      }
    } catch (err) {
      if (!offline) {
        offline = true;
        setOffline(true);
      }
      const wait = backoff;
      backoff = Math.min(backoff * 2, 30000);
      running = false;
      if (pending) {
        pending = false;
        schedule(0);
      } else {
        schedule(wait);
      }
    }
  }

  const onVisibility = () => {
    if (document.visibilityState === 'visible') {
      backoff = 2000;
      schedule(0);
    } else {
      clear();
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  if (immediate) run();
  else schedule(interval());

  return {
    stop() {
      stopped = true;
      clear();
      document.removeEventListener('visibilitychange', onVisibility);
      if (offline) {
        offline = false;
        setOffline(false);
      }
    },
    now() {
      backoff = 2000;
      schedule(0);
    },
  };
}
