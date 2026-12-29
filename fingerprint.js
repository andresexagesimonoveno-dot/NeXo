// Huella de navegador. Sin dependencias. Se manda con sendBeacon (sin preflight).
// Features inspiradas en FingerprintJS v5.3.0 (BSL 1.1); no es código copiado.
const FONT_LIST = [
  'Arial', 'Arial Black', 'Calibri', 'Cambria', 'Candara',
  'Comic Sans MS', 'Consolas', 'Courier New', 'Georgia', 'Helvetica',
  'Impact', 'Lucida Console', 'Lucida Sans Unicode', 'Palatino Linotype',
  'Segoe UI', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana',
  'Monaco',
];

function measureFonts() {
  const span = document.createElement('span');
  span.textContent = 'mmmmmmmmmmlli';
  Object.assign(span.style, {
    position: 'absolute',
    left: '-9999px',
    fontSize: '72px',
    whiteSpace: 'nowrap',
  });
  document.body.appendChild(span);
  span.style.fontFamily = 'monospace';
  const baseline = span.offsetWidth;
  const found = [];
  for (const font of FONT_LIST) {
    span.style.fontFamily = `'${font}', monospace`;
    if (span.offsetWidth !== baseline) found.push(font);
  }
  span.remove();
  return found;
}

async function audioFingerprint() {
  const OfflineAudioContextClass =
    window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OfflineAudioContextClass) return null;

  try {
    const context = new OfflineAudioContextClass(1, 44100, 44100);
    const oscillator = context.createOscillator();
    const compressor = context.createDynamicsCompressor();
    oscillator.type = 'triangle';
    oscillator.frequency.value = 10000;
    compressor.threshold.value = -50;
    compressor.knee.value = 40;
    compressor.ratio.value = 12;
    compressor.attack.value = 0;
    compressor.release.value = 0.25;
    oscillator.connect(compressor);
    compressor.connect(context.destination);
    oscillator.start(0);

    const rendered = await context.startRendering();
    const samples = rendered.getChannelData(0);
    let hash = 2166136261;
    for (const sample of samples) {
      hash = Math.imul(hash ^ Math.round(sample * 1e6), 16777619);
    }
    return (hash >>> 0).toString(16);
  } catch {
    return null;
  }
}

export async function fingerprint() {
  const out = {};

  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  if (g) {
    g.textBaseline = 'top';
    g.font = "14px 'Arial'";
    g.fillStyle = '#f60';
    g.fillRect(125, 1, 62, 20);
    g.fillStyle = '#069';
    g.fillText('NEXO 🦊', 2, 15);
    out.canvas = c.toDataURL().slice(-64);
  } else {
    out.canvas = null;
  }

  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
    out.webglVendor = gl && dbg
      ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL)
      : null;
    out.webglRenderer = gl && dbg
      ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
      : null;
    out.webgl = out.webglRenderer && out.webglVendor
      ? `${out.webglRenderer}|${out.webglVendor}`
      : null;
  } catch {
    out.webglVendor = null;
    out.webglRenderer = null;
    out.webgl = null;
  }

  out.tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  out.lang = navigator.language;
  out.langs = (navigator.languages || []).join(',');
  out.hc = navigator.hardwareConcurrency;
  out.dm = navigator.deviceMemory;
  out.px = screen.colorDepth + 'x' + (window.devicePixelRatio || 1);
  out.scr = `${screen.width}x${screen.height}x${screen.availWidth}`;
  out.screenAvail = `${screen.availWidth}x${screen.availHeight}`;
  out.touch = navigator.maxTouchPoints;
  out.ua = navigator.userAgent;
  out.plat = navigator.platform;
  out.dark = matchMedia('(prefers-color-scheme: dark)').matches;
  out.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  out.fonts = measureFonts();
  out.audio = await audioFingerprint();
  out.plugins = navigator.plugins?.length ?? 0;
  try {
    const { quota } = await navigator.storage.estimate();
    out.storage = Number.isFinite(quota)
      ? Math.round(quota / (10 * 1024 * 1024)) * 10
      : null;
  } catch {
    out.storage = null;
  }

  return out;
}

export function send(fp, endpoint, kind) {
  const body = JSON.stringify({ kind, fingerprint: fp });
  if (navigator.sendBeacon) {
    navigator.sendBeacon(endpoint, new Blob([body], { type: 'text/plain' }));
  } else {
    fetch(endpoint, { method: 'POST', keepalive: true, body,
                      headers: { 'content-type': 'text/plain' } });
  }
}