/* Interfaz del login. La autenticación vive en auth.js, que define window.NEXO_autenticar. */

// Panel real. La ruta supone que esta carpeta es portal/demo/
const DESTINO = '../dashboard/index.html';

const $ = id => document.getElementById(id);
const raiz = $('login'), form = $('login-form'), email = $('login-email'), pass = $('login-pass');
const boton = $('login-submit'), msg = $('login-msg'), ver = $('ver');
const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)');

/* ================= Sonido =================
   Todo se sintetiza aquí, no hay archivos de audio. Empieza apagado: el navegador
   exige un gesto y nadie quiere un susto que no pidió. */
const sonido = (() => {
  let ac = null, on = false, sala, zumbido, filtro, ruido, pulso = 0;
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
  const latir = () => { tono('sine', 62, 38, .16, .75); tono('sine', 54, 34, .2, .5, .19); };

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
    tecla: listo(() => { soplo('bandpass', 1900 + Math.random() * 700, 900, .035, .22, 0, 2); tono('sine', 95, 50, .06, .22); }),
    trueno: listo(() => { soplo('lowpass', 420, 60, 1.5, .5); soplo('lowpass', 700, 70, .9, .35, .38); }),
    roce: listo(() => { tono('sawtooth', 90, 44, .28, .3, 0, 420); soplo('highpass', 3000, 5200, .06, .10); }),
    // se corta la luz: todo cae y solo queda un corazón
    apagon: listo(() => { fondo(0, 60, .03); tono('sawtooth', 210, 26, .42, .4, 0, 900); clearInterval(pulso); pulso = setInterval(latir, 760); setTimeout(latir, 330); }),
    silencio: listo(() => clearInterval(pulso)),
    golpe: listo(() => { clearInterval(pulso); fondo(.2, 260, .02); tono('sine', 150, 30, .75, 1); tono('square', 74, 28, .4, .38, 0, 520); soplo('lowpass', 5200, 110, .42, .75); tono('sine', 70, 26, .6, .5, .11); }),
    // negro, un respiro y el bramido cuando se abren los ojos
    dentro: listo(() => {
      clearInterval(pulso); fondo(0, 60, .02);
      soplo('bandpass', 260, 2600, .40, .20, 0, 1.2);
      tono('sine', 120, 27, 1.7, 1, .42); soplo('lowpass', 3800, 90, .5, .6, .42);
      for (const [f, v] of [[55, .30], [55.6, .30], [82.6, .20], [110.4, .13]]) tono('sawtooth', f, f * .94, 2.4, v, .42, 780);
    })
  };
  addEventListener('pagehide', () => clearInterval(pulso));
  return api;
})();

/* ================= Escena ================= */
const escena = (() => {
  const humo = $('humo'), lienzo = $('operador'), img = $('operador-img');
  const ctx = lienzo.getContext('2d');
  const W = 1520, H = 940, CARA = 760;
  // borde izquierdo de la silueta cada 20 px: de ahí se desprenden los bloques
  const BORDE = [760,729,692,662,637,617,601,586,574,562,552,543,534,526,517,508,499,490,482,473,465,457,449,443,434,426,417,408,400,391,381,376,353,287,255,245,240,197,148,130,121,113,106,95,82,71,60];
  const azar = (a, b) => a + Math.random() * (b - a);

  let ancho = 0, alto = 0, dpr = 1, celular = false, listo = false, vivo = false, cuadro = 0, antes = 0, t = 7;
  let parpado = 1, cierra = 0, proximo = 4;
  let negro = 0, negroMeta = 0, rayo = 0, tormenta = 5;
  let cara = 0, caraMeta = 0, cx0 = 0, cy0 = 0, ex0 = 1;
  let ojos = 0, ojosMeta = .12, furia = 0, furiaMeta = 0, zoom = 0, zoomMeta = 0;
  let nitidez = 1, lentos = 0;
  let falla = 0, proxima = 2.5, tiras = [], mx = 0, my = 0, px = 0, py = 0;

  /* --- Humo negro sobre rojo, en trama de puntos (fragment shader 2D) --- */
  const gl = humo.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  let u = null;
  if (gl) {
    const FS = `precision highp float;
    uniform vec2 r; uniform float t, furia, falla, foco, rayo;
    float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
    void main(){
      vec2 px=gl_FragCoord.xy; float esc=r.y/900.;
      vec2 zona=floor(px/(vec2(150.,44.)*esc));
      float roto=step(.90-.10*furia-.5*falla, h(zona+floor(t*1.6)*.37));
      float celda=mix(1.,8.,roto)*esc;
      vec2 q=(floor(px/celda)+.5)*celda;
      float fila=floor(q.y/(7.*esc));
      q.x+=step(1.-.004-.4*falla, h(vec2(fila,floor(t*12.))))*(h(vec2(fila,floor(t*12.)+3.))-.5)*(.1+.5*falla)*r.y;
      vec2 uv=q/r.y; float v=t*(.08+.24*furia);
      vec2 p=uv*vec2(2.2,1.7), w=vec2(fbm(p+vec2(0.,-v)), fbm(p+vec2(4.7,-v*1.2)));
      float s=fbm(p*1.3+w*2.1+vec2(-v*.2,-v*1.6));
      vec2 c=(q/r-vec2(foco,.56))*vec2(r.x/r.y,1.);
      // la luz nace detrás de la capucha y muere pronto: el resto es negro
      float luz=1.-smoothstep(.10,.70+.16*furia+.2*rayo,length(c*vec2(1.,.92)));
      float k=luz*(.20+.30*furia+.35*rayo)+(s-.50)*(1.7+.5*furia)*luz;
      vec3 col=vec3(.006,.002,.003);
      col=mix(col,vec3(.24,0.,.016),smoothstep(.03,.32,k));
      col=mix(col,vec3(.66,0.,.035),smoothstep(.30,.68,k));
      col=mix(col,vec3(1.,.12,.08),smoothstep(.70,1.05,k));
      gl_FragColor=vec4(col+(h(px+fract(t))-.5)*.022,1.);
    }`;
    const compila = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, compila(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }'));
    gl.attachShader(prog, compila(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const lugar = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(lugar); gl.vertexAttribPointer(lugar, 2, gl.FLOAT, false, 0, 0);
      u = Object.fromEntries(['r', 't', 'furia', 'falla', 'foco', 'rayo'].map(k => [k, gl.getUniformLocation(prog, k)]));
    }
  }
  if (!u) humo.style.display = 'none'; // queda el degradado de .escena

  /* --- Bloques que se desprenden y brasas con el ángulo del corte --- */
  const bloque = b => Object.assign(b || {}, { y: azar(40, 900), a: azar(26, 120), h: azar(5, 17), d: azar(0, 34), v: azar(22, 95), vida: 0, dura: azar(1.1, 3), rojo: Math.random() < .3 });
  const bloques = Array.from({ length: 54 }, () => { const b = bloque(); b.vida = azar(0, b.dura); return b; });
  const brasa = (b, x, y) => Object.assign(b || {}, { x: x ?? azar(0, 1), y: y ?? azar(1, 1.2), l: azar(6, 30), g: azar(1, 3.2), v: azar(.10, .42), hueso: Math.random() < .25 });
  const brasas = Array.from({ length: 46 }, () => brasa(null, azar(0, 1), azar(0, 1)));

  /* --- Código cayendo detrás del operador (se redibuja 14 veces por segundo) --- */
  const lluvia = document.createElement('canvas'), lx = lluvia.getContext('2d');
  const SIGNOS = '0123456789ABCDEF<>/{}[]$#%&=+*;:'.split('');
  const signo = () => SIGNOS[Math.random() * SIGNOS.length | 0];
  let columnas = [], paso_ = 15, reloj_ = 0;
  function sembrar() {
    paso_ = celular ? 13 : 16; lluvia.width = ancho; lluvia.height = alto;
    const filas = Math.ceil(alto / paso_) + 2;
    columnas = Array.from({ length: Math.ceil(ancho / paso_) }, () => ({ y: azar(-filas, filas), v: azar(.35, 1.3), l: azar(8, 30) | 0, s: Array.from({ length: filas }, signo), viva: Math.random() < .7 }));
  }
  function llover(dt) {
    reloj_ += dt; if (reloj_ < .07 && dt) return; reloj_ = 0;
    lx.clearRect(0, 0, lluvia.width, lluvia.height);
    lx.font = `600 ${paso_ - 4}px "Martian Mono", monospace`; lx.textBaseline = 'top';
    columnas.forEach((c, i) => {
      if (!c.viva) return;
      c.y += c.v * (1 + furia * 1.8);
      if (c.y - c.l > c.s.length) { c.y = azar(-14, 0); c.v = azar(.35, 1.3); }
      const y0 = Math.floor(c.y);
      for (let k = 0; k < c.l; k++) {
        const y = y0 - k; if (y < 0 || y >= c.s.length) continue;
        if (Math.random() < .03) c.s[y] = signo();
        const a = (1 - k / c.l);
        lx.fillStyle = k === 0 ? '#ff8a78' : `rgba(190,0,18,${a * a * .7})`;
        lx.fillText(c.s[y], i * paso_, y * paso_);
      }
    });
  }

  function medir() {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    ancho = lienzo.clientWidth; alto = lienzo.clientHeight; celular = innerWidth <= 860;
    lienzo.width = ancho * dpr; lienzo.height = alto * dpr;
    if (u) { humo.width = ancho * nitidez; humo.height = alto * nitidez; gl.viewport(0, 0, humo.width, humo.height); }
    encuadrar(); sembrar(); llover(0);
  }
  const foco = () => celular ? .5 : .28;
  // escritorio: el operador va al costado. Celular: detrás del logo
  function encuadrar() {
    const c = $('cabeza'); let x = c.offsetWidth / 2, y = c.offsetHeight / 2, n = c;
    while (n && n !== raiz) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    if (celular) { cx0 = x; cy0 = y; ex0 = Math.min(c.offsetWidth * .0032, raiz.clientWidth * .00135); return; }
    ex0 = Math.min(alto * .92, ancho * .60) / H; cx0 = ancho * .275; cy0 = alto - (H - 575) * ex0 + 4;
  }

  function pintar() {
    if (u) {
      gl.uniform2f(u.r, humo.width, humo.height); gl.uniform1f(u.t, t); gl.uniform1f(u.furia, furia);
      gl.uniform1f(u.falla, falla > 0 ? 1 : 0); gl.uniform1f(u.foco, foco()); gl.uniform1f(u.rayo, rayo);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, ancho, alto);
    ctx.globalAlpha = .55; ctx.drawImage(lluvia, 0, 0); ctx.globalAlpha = 1;
    if (!listo) return;

    const e = ex0 * (1 + zoom * .10 + Math.sin(t * .9) * .004);
    const ox = cx0 - CARA * e + px * 10;
    const oy = cy0 - 575 * e - (celular ? cara * 34 * e : 0) + py * 6;

    // bloques: pedazos reales de la silueta que se van hacia la izquierda
    for (const b of bloques) {
      const f = b.vida / b.dura, borde = BORDE[Math.min(46, b.y / 20 | 0)];
      const x = borde + b.d - b.v * b.vida * (1 + furia) - 8, w = b.a * (1 - f);
      if (w < 3) continue;
      if (b.rojo) { ctx.fillStyle = b.d > 17 ? '#e8000f' : '#7a0009'; ctx.fillRect(ox + x * e, oy + b.y * e, w * e, b.h * .5 * e); }
      else ctx.drawImage(img, borde + b.d + 22, b.y, w, b.h, ox + x * e, oy + b.y * e, w * e, b.h * e);
    }

    // operador
    if (falla > 0) {
      for (const s of tiras) {
        const dx = s.dx * e;
        if (s.dx) { ctx.globalAlpha = .55; ctx.drawImage(img, 0, s.y, W, s.h, ox - dx * .7, oy + s.y * e, W * e, s.h * e); ctx.globalAlpha = 1; }
        ctx.drawImage(img, 0, s.y, W, s.h, ox + dx, oy + s.y * e, W * e, s.h * e + .6);
        if (Math.abs(s.dx) > 46) { ctx.fillStyle = s.dx > 0 ? '#ff7a5c' : '#ff2a1f'; ctx.fillRect(ox + (CARA + s.dx * 5) * e, oy + s.y * e, 150 * e, Math.min(5, s.h) * e); }
      }
    } else ctx.drawImage(img, ox, oy, W * e, H * e);

    // la imagen termina antes que la pantalla: se funde a negro
    const fin = oy + H * e;
    if (fin < alto + 40) {
      const alt = 190 * e, g = ctx.createLinearGradient(0, fin - alt, 0, fin - 4);
      g.addColorStop(0, 'rgba(5,1,2,0)'); g.addColorStop(1, 'rgba(5,1,2,1)');
      ctx.fillStyle = g; ctx.fillRect(0, fin - alt, ancho, alto);
    }
    if (rayo > .03) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, rayo * .9); ctx.drawImage(img, ox, oy, W * e, H * e); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    if (celular && cara < .99) { // detrás del logo: capucha vacía
      const X = ox + CARA * e, Y = oy + 620 * e, g = ctx.createRadialGradient(X, Y, 90 * e, X, Y, 330 * e);
      g.addColorStop(0, `rgba(5,1,2,${1 - cara})`); g.addColorStop(.62, `rgba(5,1,2,${.96 * (1 - cara)})`); g.addColorStop(1, 'rgba(5,1,2,0)');
      ctx.fillStyle = g; ctx.fillRect(X - 340 * e, Y - 340 * e, 680 * e, 680 * e);
    }
    const sombra = (1 - rayo) * .30 * (1 - Math.max(cara, ojos)); // penumbra en reposo: se asoma con la contraseña
    if (sombra > .01) { ctx.fillStyle = `rgba(5,1,2,${sombra})`; ctx.fillRect(0, 0, ancho, alto); }

    // ojos
    if (negro > .01) { ctx.fillStyle = `rgba(2,0,1,${negro * .97})`; ctx.fillRect(0, 0, ancho, alto); }

    const mira = celular ? cara : Math.max(cara, ojos);
    if (mira > .05) {
      const pulso = mira * (.25 + .75 * parpado) * (.93 + .07 * Math.sin(t * 11));
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const l of [-1, 1]) {
        // la mirada sigue al cursor
        const cx = ox + (758 + l * 84) * e - px * 9 * e, cy = oy + 519 * e - py * 5 * e;
        const R = 105 * e * (.45 + .75 * pulso);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
        g.addColorStop(0, `rgba(255,30,15,${.75 * pulso})`); g.addColorStop(.35, `rgba(212,0,15,${.28 * pulso})`); g.addColorStop(1, 'rgba(212,0,15,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        const a = 34 * e, k = (4 + 11 * pulso) * e * (.06 + .94 * parpado); // rendija inclinada hacia la nariz
        ctx.beginPath(); ctx.moveTo(cx + l * a, cy - 15 * e); ctx.quadraticCurveTo(cx, cy - k * .55, cx - l * a, cy + 13 * e); ctx.quadraticCurveTo(cx + l * 4 * e, cy + k, cx + l * a, cy - 15 * e);
        ctx.fillStyle = `rgba(255,${60 + 150 * pulso | 0},${40 + 110 * pulso | 0},${Math.min(1, .25 + pulso)})`; ctx.fill();
      }
      ctx.restore();
    }

    // brasas
    for (const b of brasas) {
      const g = b.g * (1 + furia * .5);
      ctx.globalAlpha = Math.min(1, Math.max(0, b.y * 1.3)); ctx.fillStyle = b.hueso ? '#ff7a5c' : '#ff2a1f';
      ctx.fillRect(b.x * ancho, b.y * alto, g, g * 2.2);
    }
    ctx.globalAlpha = 1;
  }

  const alPanel = () => { raiz.classList.add('rayo'); setTimeout(() => raiz.classList.remove('rayo'), 90); };
  function relampago() { sonido.trueno(); rayo = .75; alPanel(); setTimeout(() => { if (vivo) { rayo = 1; alPanel(); } }, 380); }
  function romper(dura = .16, fuerza = 1) {
    if (!vivo) return;
    falla = Math.max(falla, dura);
    $('cabeza').classList.add('rota'); clearTimeout(romper.t); romper.t = setTimeout(() => $('cabeza').classList.remove('rota'), dura * 1000);
    tiras = []; let y = 0;
    while (y < H) { const h = Math.min(azar(8, 74), H - y); tiras.push({ y, h, dx: Math.random() < .42 ? azar(-85, 85) * fuerza : 0 }); y += h; }
  }

  function paso(ahora) {
    // equipo lento: el humo baja de resolución solo
    lentos = ahora - antes > 26 ? lentos + 1 : Math.max(0, lentos - .5);
    if (lentos > 40 && nitidez > .4) { nitidez -= .25; lentos = 0; medir(); }
    const dt = Math.min(.05, (ahora - antes) / 1000 || .016); antes = ahora; t += dt;
    const hacia = (v, m, k) => v + (m - v) * (1 - Math.exp(-dt * k));
    ojos = hacia(ojos, ojosMeta, 9); cara = caraMeta > cara ? 1 : hacia(cara, caraMeta, 14); furia = hacia(furia, furiaMeta, 3.2); zoom = hacia(zoom, zoomMeta, zoomMeta > zoom ? 26 : 5);
    px = hacia(px, mx, 5); py = hacia(py, my, 5);
    negro = hacia(negro, negroMeta, negroMeta ? 26 : 40);
    // parpadeo: dos golpes secos cada tanto, también a oscuras
    proximo -= dt; if (proximo < 0) { cierra = .13; proximo = Math.random() < .25 ? .3 : azar(3.5, 8); }
    cierra -= dt; parpado = hacia(parpado, cierra > 0 ? 0 : 1, cierra > 0 ? 55 : 24);
    rayo *= Math.exp(-dt * 7); tormenta -= dt;
    if (tormenta < 0 && !negroMeta) { relampago(); tormenta = azar(6, 12); }
    if (falla > 0) falla -= dt;
    if (t > proxima + 7) { romper(.15, .8); proxima = t - 7 + azar(3.5, 7); }
    for (const b of bloques) { b.vida += dt; if (b.vida > b.dura) bloque(b); }
    for (const b of brasas) { b.y -= b.v * dt * (1 + furia * 2); b.x += b.v * dt * .19 * alto / ancho; if (b.y < -.08) brasa(b); }
    llover(dt); pintar();
    if (vivo) cuadro = requestAnimationFrame(paso);
  }
  function marcha(si) {
    cancelAnimationFrame(cuadro); vivo = si && !document.hidden;
    if (vivo) { antes = performance.now(); cuadro = requestAnimationFrame(paso); }
    else { parpado = 1; negro = negroMeta; falla = 0; rayo = 0; zoom = 0; cara = caraMeta = 0; ojos = ojosMeta; furia = furiaMeta; pintar(); }
  }

  const arranca = () => { listo = true; raiz.classList.add('con-lienzo'); if (!vivo) pintar(); };
  if (img.complete && img.naturalWidth) arranca(); else img.addEventListener('load', arranca, { once: true });
  document.fonts.load('600 12px "Martian Mono"').then(() => { if (!vivo) { llover(0); pintar(); } });
  medir(); new ResizeObserver(() => { medir(); pintar(); }).observe(lienzo);
  addEventListener('pointermove', ev => { mx = -(ev.clientX / innerWidth - .5) * 2; my = -(ev.clientY / innerHeight - .5) * 2; }, { passive: true });

  return {
    marcha, romper, relampago: () => { sonido.roce(); if (vivo) rayo = Math.max(rayo, .8); },
    apagar(si) { raiz.classList.toggle('apagado', si); negroMeta = si ? 1 : 0; if (!vivo) { negro = negroMeta; pintar(); } },
    animo(o, f) { sonido.animo(f); raiz.style.setProperty('--ojos', o); raiz.style.setProperty('--luz', .46 + .54 * Math.max(o - .12, 0) / .88); ojosMeta = o; furiaMeta = f; if (!vivo) { ojos = o; furia = f; pintar(); } },
    embestir() { if (!vivo) return; zoomMeta = 1; caraMeta = 1; rayo = 1; romper(.2, 1.4); setTimeout(() => romper(.16, 1.5), 520); setTimeout(() => { zoomMeta = 0; caraMeta = 0; }, 640); },
    chispa() { if (!vivo) return; rayo = Math.max(rayo, .26); for (let i = 0; i < 3; i++) brasa(brasas[Math.random() * brasas.length | 0], foco() + azar(-.2, .2), azar(.55, .95)); }
  };
})();

/* ================= Efectos sí / no ================= */
const fx = $('fx');
let efectos = !sinMovimiento.matches;
try { const g = localStorage.getItem('nexo-efectos'); if (g) efectos = g === 'si'; } catch {}
function aplicarEfectos() {
  fx.setAttribute('aria-pressed', efectos); fx.textContent = 'Efectos: ' + (efectos ? 'sí' : 'no');
  raiz.classList.toggle('sin-fx', !efectos); escena.marcha(efectos);
}
fx.addEventListener('click', () => { efectos = !efectos; try { localStorage.setItem('nexo-efectos', efectos ? 'si' : 'no'); } catch {} aplicarEfectos(); });
document.addEventListener('visibilitychange', () => { if (!raiz.classList.contains('abierto')) aplicarEfectos(); });
sinMovimiento.addEventListener('change', e => { efectos = !e.matches; aplicarEfectos(); });
aplicarEfectos();

/* ================= Consola: cuenta lo que pasa en el formulario ================= */
const consola = $('consola'), lineas = [];
function decir(t) { if (lineas.at(-1) === t) return; lineas.push(t); if (lineas.length > 5) lineas.shift(); consola.textContent = lineas.map(l => '> ' + l).join('\n') + '_'; }
decir('NEXO: monitoreo y control'); setTimeout(() => decir('esperando credenciales root'), 700);
const hora = () => $('reloj').textContent = new Date().toLocaleTimeString('es-PE', { hour12: false });
hora(); setInterval(hora, 1000);

/* ================= Formulario ================= */
setTimeout(() => raiz.classList.remove('entrando'), 1200);
let ocupado = false;
// El operador reacciona: despierta con el correo, arde con la contraseña
const animo = () => {
  const a = document.activeElement;
  if (ocupado || sobreBoton) escena.animo(1, 1);
  else if (a === pass || a === ver) { escena.animo(.95, .6); decir('leyendo contraseña'); }
  else if (a === email) { escena.animo(.5, .2); decir('leyendo correo'); }
  else escena.animo(.12, 0);
};

form.addEventListener('focusin', animo);
form.addEventListener('focusout', () => setTimeout(animo));
form.addEventListener('input', () => { sonido.tecla(); escena.chispa(); if (Math.random() < .3) escena.romper(.07, .35); });

const avisar = (campo, texto) => {
  $(campo === email ? 'aviso-email' : 'aviso-pass').textContent = texto;
  texto ? campo.setAttribute('aria-invalid', 'true') : campo.removeAttribute('aria-invalid');
};
const revisar = campo => {
  let texto = '';
  if (campo === email) { const v = email.value.trim(); texto = !v ? 'Escribe tu correo' : !/^\S+@\S+\.\S+$/.test(v) ? 'Falta algo en el correo' : ''; }
  else if (!pass.value) texto = 'Escribe tu contraseña';
  avisar(campo, texto); return !texto;
};
for (const c of [email, pass]) {
  c.addEventListener('blur', () => { if (c.value) revisar(c); });
  c.addEventListener('input', () => { if (c.hasAttribute('aria-invalid')) avisar(c, ''); msg.textContent = ''; });
}
const mayus = e => {
  if (!e.getModifierState || pass.hasAttribute('aria-invalid')) return;
  $('aviso-pass').textContent = e.getModifierState('CapsLock') ? 'Bloq Mayús activado' : '';
};
pass.addEventListener('keyup', mayus); pass.addEventListener('keydown', mayus);

ver.addEventListener('click', () => {
  const mostrar = pass.type === 'password';
  pass.type = mostrar ? 'text' : 'password';
  ver.title = mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña';
  ver.setAttribute('aria-pressed', mostrar);
  pass.focus();
});

// Rechazo: vuelve la luz de golpe, el operador se abalanza y el panel recibe el impacto
let fallos = 0;
function golpe() {
  fallos++; sonido.golpe(); escena.embestir(); decir(`acceso rechazado [${fallos}]`);
  if (!efectos || sinMovimiento.matches) return;
  raiz.classList.remove('golpe'); void raiz.offsetWidth; raiz.classList.add('golpe');
  setTimeout(() => raiz.classList.remove('golpe'), 760);
  document.querySelector('.acceso').animate(
    [{ translate: '0' }, { translate: '-22px 12px', offset: .14 }, { translate: '10px -5px', offset: .4 }, { translate: '-3px 1px', offset: .7 }, { translate: '0' }],
    { duration: 260, delay: 50, easing: 'ease-out' });
}
function ocupar(si) {
  ocupado = si; boton.setAttribute('aria-disabled', si);
  boton.setAttribute('aria-label', si ? 'Verificando' : 'Iniciar sesión'); if (si) decir('verificando'); animo();
  $('boton-texto').textContent = $('boton-texto').dataset.t = si ? 'Verificando' : 'Iniciar sesión'; escena.apagar(si);
}

form.addEventListener('submit', async ev => {
  ev.preventDefault();
  if (ocupado) return;
  msg.textContent = '';
  const bien = [email, pass].filter(c => !revisar(c));
  if (bien.length) { bien[0].focus(); escena.romper(.16, .9); return; }
  if (!window.NEXO_autenticar) { msg.textContent = 'La autenticación aún no está conectada.'; return; }

  escena.romper(.08, .7); ocupar(true); sonido.apagon();
  let r;
  try { r = await window.NEXO_autenticar({ email: email.value.trim(), password: pass.value }); }
  catch { r = { ok: false, message: 'Sin conexión con el servidor. Intenta otra vez.' }; }
  ocupar(false);

  if (r?.ok === true) {
    pass.value = ''; sonido.dentro();
    form.inert = true; $('dentro').inert = false;
    raiz.classList.add('abierto'); $('dentro').focus({ preventScroll: true });
    decir('acceso concedido'); escena.marcha(false); // la escena ya no se ve: deja de gastar
    if (DESTINO) setTimeout(() => location.assign(DESTINO), sinMovimiento.matches ? 900 : 2500);
    return;
  }
  golpe();
  msg.textContent = r?.message || 'No se pudo iniciar sesión.';
  pass.focus(); pass.select();
});

// El botón manda sobre la escena: al rozarlo, el operador despierta
let sobreBoton = false;
boton.addEventListener('pointerenter', ev => { if (ev.pointerType !== 'mouse') return; sobreBoton = true; if (!ocupado) { escena.romper(.08, .7); escena.relampago(); } animo(); });
boton.addEventListener('pointerleave', () => { sobreBoton = false; animo(); });
