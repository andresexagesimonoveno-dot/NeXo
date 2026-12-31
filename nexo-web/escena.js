/* El operador de la portada: humo, código, ojos y relámpagos. Misma escena que el login. */

const escena = (() => {
  const humo = $('humo'), lienzo = $('operador'), img = $('operador-img');
  const ctx = lienzo.getContext('2d');
  const W = 1520, H = 940, CARA = 760;
  // borde izquierdo de la silueta cada 20 px: de ahí se desprenden los bloques
  const BORDE = [760,729,692,662,637,617,601,586,574,562,552,543,534,526,517,508,499,490,482,473,465,457,449,443,434,426,417,408,400,391,381,376,353,287,255,245,240,197,148,130,121,113,106,95,82,71,60];
  const azar = (a, b) => a + Math.random() * (b - a);

  let ancho = 0, alto = 0, dpr = 1, celular = false, listo = false, vivo = false, cuadro = 0, antes = 0, t = 7;
  let parpado = 1, cierra = 0, proximo = 4;
  let rayo = 0, tormenta = 5;
  let cara = 0, caraMeta = 0, cx0 = 0, cy0 = 0, ex0 = 1;
  let ojos = 0, ojosMeta = .42, furia = 0, furiaMeta = 0, zoom = 0, zoomMeta = 0;
  let nitidez = 1, lentos = 0;
  let falla = 0, proxima = 2.5, tiras = [], mx = 0, my = 0, px = 0, py = 0;

  /* --- Humo negro sobre rojo, en trama de puntos (fragment shader 2D) --- */
  const gl = humo.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  let u = null;
  if (gl) {
    const FS = `precision highp float;
    uniform vec2 r; uniform float t, furia, falla, foco, rayo, alza;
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
      vec2 c=(q/r-vec2(foco,alza))*vec2(r.x/r.y,1.);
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
      u = Object.fromEntries(['r', 't', 'furia', 'falla', 'foco', 'rayo', 'alza'].map(k => [k, gl.getUniformLocation(prog, k)]));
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
  const foco = () => celular ? .5 : .725;
  // escritorio: a la derecha, frente al titular. Celular: arriba, con el texto debajo
  function encuadrar() {
    if (celular) { ex0 = Math.max(ancho * 1.12, 400) / 900; cx0 = ancho * .5; cy0 = alto * (alto < 720 ? .25 : .335); return; }
    ex0 = Math.min(alto * .95, ancho * .62) / H; cx0 = ancho * foco(); cy0 = alto - (H - 575) * ex0 + 4;
  }

  function pintar() {
    if (u) {
      gl.uniform2f(u.r, humo.width, humo.height); gl.uniform1f(u.t, t); gl.uniform1f(u.furia, furia);
      gl.uniform1f(u.falla, falla > 0 ? 1 : 0); gl.uniform1f(u.foco, foco()); gl.uniform1f(u.alza, celular ? .70 : .56); gl.uniform1f(u.rayo, rayo);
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
    const sombra = (1 - rayo) * .22 * (1 - Math.max(cara, ojos)); // penumbra en reposo: se asoma con la contraseña
    if (sombra > .01) { ctx.fillStyle = `rgba(5,1,2,${sombra})`; ctx.fillRect(0, 0, ancho, alto); }

    // ojos
    const mira = Math.max(cara, ojos);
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

  function relampago() { sonido.trueno(); rayo = .75; setTimeout(() => { if (vivo) rayo = 1; }, 380); }
  function romper(dura = .16, fuerza = 1) {
    if (!vivo) return;
    falla = Math.max(falla, dura); sonido.rasga(fuerza);
    // el titular se desgarra junto con el operador
    const c = document.documentElement.classList; c.add('rota'); clearTimeout(romper.t); romper.t = setTimeout(() => c.remove('rota'), dura * 1000);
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
    // parpadeo: dos golpes secos cada tanto, también a oscuras
    proximo -= dt; if (proximo < 0) { cierra = .13; proximo = Math.random() < .25 ? .3 : azar(3.5, 8); }
    cierra -= dt; parpado = hacia(parpado, cierra > 0 ? 0 : 1, cierra > 0 ? 55 : 24);
    rayo *= Math.exp(-dt * 7); tormenta -= dt;
    if (tormenta < 0) { relampago(); tormenta = azar(6, 12); }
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
    else { parpado = 1; falla = 0; rayo = 0; zoom = 0; cara = caraMeta = 0; ojos = ojosMeta; furia = furiaMeta; pintar(); }
  }

  const arranca = () => { listo = true; document.documentElement.classList.add('con-lienzo'); if (!vivo) pintar(); };
  if (img.complete && img.naturalWidth) arranca(); else img.addEventListener('load', arranca, { once: true });
  document.fonts.load('600 12px "Martian Mono"').then(() => { if (!vivo) { llover(0); pintar(); } });
  medir(); new ResizeObserver(() => { medir(); pintar(); }).observe(lienzo);
  addEventListener('pointermove', ev => { mx = -(ev.clientX / innerWidth - .5) * 2; my = -(ev.clientY / innerHeight - .5) * 2; }, { passive: true });

  return {
    marcha, romper, relampago() { sonido.roce(); if (vivo) rayo = Math.max(rayo, .8); },
    animo(o, f) { sonido.animo(f); ojosMeta = o; furiaMeta = f; if (!vivo) { ojos = o; furia = f; pintar(); } }
  };
})();
