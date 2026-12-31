/* ================= Sonido =================
   Mismo sintetizador y misma preferencia (nexo-sonido) que el login: si aquí se activa, allá sigue.
   Todo se sintetiza aquí, no hay archivos de audio. Empieza apagado: el navegador
   exige un gesto y nadie quiere un susto que no pidió. */
const $ = id => document.getElementById(id);
const sonido = (() => {
  let ac = null, on = false, sala, zumbido, filtro, ruido;
  try { on = localStorage.getItem('nexo-sonido') === 'si'; } catch {}
  const b = $('son');
  const pinta = () => { b.setAttribute('aria-pressed', on); b.textContent = 'Sonido: ' + (on ? 'sí' : 'no'); };

  function montar() {
    if (ac) return;
    ac = new AudioContext();
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 12; lim.attack.value = .002;
    sala = ac.createGain(); sala.gain.value = .6;
    // techo suave: por fuerte que sea el golpe, nunca satura
    const techo = ac.createWaveShaper(); techo.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.4) * .82);
    sala.connect(lim).connect(techo).connect(ac.destination);
    ruido = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // zumbido: dos sierras casi iguales que se muerden, muy filtradas
    zumbido = ac.createGain(); zumbido.gain.value = 0;
    filtro = ac.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 110; filtro.Q.value = 5;
    for (const f of [48, 48.7, 72.3]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(filtro); o.start(); }
    filtro.connect(zumbido).connect(sala);
  }
  // un tono que cae: de f1 a f2 en t segundos
  function tono(tipo, f1, f2, t, vol, cuando = 0, corte = 0) {
    const n = ac.currentTime + cuando, o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f1, n); o.frequency.exponentialRampToValueAtTime(f2, n + t);
    g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(vol, n + .004); g.gain.exponentialRampToValueAtTime(.0008, n + t);
    if (corte) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = corte; o.connect(q).connect(g); } else o.connect(g);
    g.connect(sala); o.start(n); o.stop(n + t + .02);
  }
  function soplo(tipo, f1, f2, t, vol, cuando = 0, q = .8) {
    const n = ac.currentTime + cuando, r = ac.createBufferSource(), x = ac.createBiquadFilter(), g = ac.createGain();
    r.buffer = ruido; r.loop = true; x.type = tipo; x.Q.value = q; x.frequency.setValueAtTime(f1, n); x.frequency.exponentialRampToValueAtTime(f2, n + t);
    g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(vol, n + .003); g.gain.exponentialRampToValueAtTime(.0008, n + t);
    r.connect(x).connect(g).connect(sala); r.start(n, Math.random()); r.stop(n + t + .02);
  }
  const listo = f => (...a) => { if (on && ac && ac.state === 'running') f(...a); };
  const fondo = (v, f, t = .25) => { zumbido.gain.setTargetAtTime(v, ac.currentTime, t); filtro.frequency.setTargetAtTime(f, ac.currentTime, t); };

  async function encender() { montar(); await ac.resume(); fondo(.12, 110, .8); }
  b.addEventListener('click', async () => {
    on = !on; try { localStorage.setItem('nexo-sonido', on ? 'si' : 'no'); } catch {}
    pinta();
    if (on) { await encender(); api.trueno(); } else if (ac) { fondo(0, 110, .03); setTimeout(() => { if (!on) ac.suspend(); }, 200); }
  });
  // si ya lo tenía activado, espera al primer gesto
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (on && !ac) encender(); }, { capture: true });
  document.addEventListener('visibilitychange', () => { if (ac && on) document.hidden ? ac.suspend() : ac.resume(); });
  pinta();

  const api = {
    animo: listo(f => fondo(.12 + f * .10, 110 + f * 190)),
    trueno: listo(() => { soplo('lowpass', 420, 60, 1.5, .5); soplo('lowpass', 700, 70, .9, .35, .38); }),
    roce: listo(() => { tono('sawtooth', 90, 44, .28, .3, 0, 420); soplo('highpass', 3000, 5200, .06, .10); }),
    // la señal se rasga: tres mordidas de estática
    rasga: listo((v = 1) => { for (const c of [0, .045, .1]) { soplo('bandpass', 900 + Math.random() * 2600, 500, .04, .3 * v, c, 1.5); tono('square', 60 + Math.random() * 70, 40, .04, .14 * v, c, 700); } }),
    // un hilo que revienta: látigo corto y su cola grave
    corte: listo(() => { soplo('highpass', 5200, 1600, .05, .3); tono('sawtooth', 300 + Math.random() * 260, 55, .13, .2, 0, 1500); }),
    golpe: listo(() => { tono('sine', 150, 30, .75, 1); tono('square', 74, 28, .4, .38, 0, 520); soplo('lowpass', 5200, 110, .42, .75); tono('sine', 70, 26, .6, .5, .11); }),
    // relé que engancha: un equipo queda unido o una orden avanza
    rele: listo(() => { soplo('bandpass', 2300, 1100, .03, .3, 0, 2); tono('sine', 120, 52, .09, .45); }),
    captura: listo(() => { soplo('highpass', 4200, 6000, .03, .22); soplo('highpass', 2600, 1500, .05, .24, .07); tono('sine', 96, 44, .22, .55, .07); }),
    error: listo(() => { for (const c of [0, .15]) { tono('sawtooth', 82, 70, .11, .42, c, 620); tono('square', 87, 74, .11, .2, c, 620); } soplo('bandpass', 1500, 400, .3, .2, .02, 1); }),
    verbo: listo(() => { tono('sine', 105, 36, .24, .7); soplo('lowpass', 2400, 180, .1, .35); }),
    // cierre: la descarga baja silbando y parte la marca en dos
    parte: listo(() => { tono('sawtooth', 1500, 60, .32, .22, 0, 2600); soplo('bandpass', 5200, 500, .32, .35, 0, 1.2); tono('sine', 170, 26, 1.3, 1, .33); tono('square', 82, 26, .6, .42, .33, 620); soplo('lowpass', 7000, 90, .8, .9, .33); tono('sawtooth', 49, 41, 1.8, .34, .36, 300); soplo('lowpass', 500, 50, 1.9, .4, .5); })
  };
  return api;
})();
