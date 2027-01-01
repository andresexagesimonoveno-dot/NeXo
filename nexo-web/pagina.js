const raiz = document.documentElement;
const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = v => v * v * (3 - 2 * v);
const tramo = (p, a, b) => limitar((p - a) / (b - a));

/* ================= Efectos: misma preferencia que el login ================= */
let efectos = !quieto.matches, portadaVisible = true;
try { const g = localStorage.getItem('nexo-efectos'); if (g) efectos = g === 'si'; } catch {}
function aplicar() {
  $('fx').setAttribute('aria-pressed', efectos); $('fx').textContent = 'Efectos: ' + (efectos ? 'sí' : 'no');
  raiz.classList.toggle('sin-fx', !efectos);
  escena.marcha(efectos && portadaVisible);
}
$('fx').addEventListener('click', () => { efectos = !efectos; try { localStorage.setItem('nexo-efectos', efectos ? 'si' : 'no'); } catch {} aplicar(); });
document.addEventListener('visibilitychange', aplicar);
new IntersectionObserver(([e]) => { portadaVisible = e.isIntersecting; aplicar(); }).observe($('portada'));

// el botón despierta al operador, igual que en el login
const despierta = document.querySelector('[data-despierta]');
for (const e of ['pointerenter', 'focus']) despierta.addEventListener(e, () => { escena.animo(1, 1); escena.relampago(); escena.romper(.08, .7); });
for (const e of ['pointerleave', 'blur']) despierta.addEventListener(e, () => escena.animo(.42, 0));

// un solo botón de entrar a la vista: cuando el de la portada sale, toma su lugar el de la esquina
new IntersectionObserver(([e]) => { const f = !e.isIntersecting; $('ancla').classList.toggle('puesta', f); $('ancla').inert = !f; }).observe($('entrar'));
setTimeout(() => raiz.classList.remove('entrando'), 1100);

/* ================= La maraña y la rama ================= */
(() => {
  const seccion = $('rama'), plano = $('plano'), svg = $('hilos'), nodo = $('nodo'), li = [...$('equipos').children];
  const NS = 'http://www.w3.org/2000/svg';
  const nuevo = (t, c) => { const e = document.createElementNS(NS, t); if (c) e.setAttribute('class', c); svg.append(e); return e; };
  // el ir y venir de quien revisa equipo por equipo: de cuál a cuál, haciendo qué, y cuánto se enreda
  const ENVIOS = [
    [2, 0, '', -.5, .3], [1, 4, '', .3, .5], [3, 2, '', -.1, -.5], [0, 4, '', -.3, .1], [3, 1, '', -.5, .1], [4, 2, '', .5, .2], [1, 0, '', -.2, -.35],
    [0, 2, 'abrir', .34, -.30, .42], [0, 1, 'capturar', -.26, .30, .42], [1, 3, 'rastrear', .12, .20, .6], [2, 4, 'registrar', -.34, -.2, .55], [3, 0, 'esperar', .30, .16, .62], [4, 1, 'repetir', -.12, -.42, .6], [2, 1, 'volver', .2, .4, .5], [4, 3, 'controlar', .26, -.32, .3]
  ];
  const hilos = ENVIOS.map(e => { const p = nuevo('path', e[2] ? 'hilo' : 'hilo hilo--mudo'); p.setAttribute('pathLength', 1); return p; });
  const ramas = li.map(() => { const p = nuevo('path', 'brote'); p.setAttribute('pathLength', 1); return p; });
  const cartas = ENVIOS.map(() => nuevo('rect', 'carta'));
  const rotulos = ENVIOS.map(e => { const t = nuevo('text', 'medio'); t.textContent = e[2]; return t; });

  let W = 1, H = 1, movil = false, visible = false, p = -1, corre = false, rotos = 0, unidos = 0;
  // posiciones en proporción del plano: revueltos y en orden
  const REV = [[.54, .20], [.88, .30], [.68, .52], [.87, .76], [.55, .82]];
  const REV_M = [[.20, .50], [.80, .54], [.46, .68], [.84, .82], [.18, .88]];
  function puntos(q) {
    const k = suave(q);
    return li.map((_, i) => {
      const a = (movil ? REV_M : REV)[i], b = movil ? [.58, .50 + i * .102] : [.80, .15 + i * .175];
      return [(a[0] + (b[0] - a[0]) * k) * W, (a[1] + (b[1] - a[1]) * k) * H];
    });
  }
  function pintar(ahora) {
    const P = puntos(tramo(p, .36, .54)), n = movil ? [.17 * W, .704 * H] : [.53 * W, .5 * H];
    li.forEach((e, i) => { e.style.translate = `${P[i][0]}px ${P[i][1]}px`; });
    raiz.style.setProperty('--orden', tramo(p, .36, .54));
    const vibra = efectos && p < .3 ? 1 : 0;

    ENVIOS.forEach(([a, b, , cx, cy, u = .5], i) => {
      const [x1, y1] = P[a], [x2, y2] = P[b], z = vibra * Math.sin(ahora / 260 + i * 2) * 5;
      const alza = movil ? .30 : .78; // en celular la maraña no debe trepar hasta el texto
      const c1 = [x1 + cx * W * .55 + z, y1 + cy * H * alza], c2 = [x2 - cx * W * .5, y2 + cy * H * alza - z];
      hilos[i].setAttribute('d', `M${x1} ${y1}C${c1} ${c2} ${x2} ${y2}`);
      // se corta por el medio y cada mitad se recoge de golpe
      const c = Math.pow(tramo(p, .24 + i * .009, .28 + i * .009), .6);
      hilos[i].style.strokeDasharray = c ? `${(1 - c) / 2} ${c} ${(1 - c) / 2} 0` : 'none';
      hilos[i].style.opacity = c >= 1 ? 0 : 1; hilos[i].style.stroke = c > 0 ? '#ff2a1f' : '';
      const B = u => [0, 1].map(k => (1 - u) ** 3 * P[a][k] + 3 * (1 - u) ** 2 * u * c1[k] + 3 * (1 - u) * u * u * c2[k] + u ** 3 * P[b][k]);
      const m = B(u); rotulos[i].setAttribute('x', m[0]); rotulos[i].setAttribute('y', m[1] + 4); rotulos[i].style.opacity = c > 0 ? 0 : 1;
      const g = B(efectos ? (ahora / (2600 + i * 310) + i * .37) % 1 : .25); cartas[i].setAttribute('x', g[0] - 4); cartas[i].setAttribute('y', g[1] - 5); cartas[i].style.opacity = c > 0 ? 0 : 1;
    });

    // suena solo al avanzar: cada hilo que revienta
    const r = p < .24 ? 0 : Math.min(ENVIOS.length, Math.floor((p - .24) / .009) + 1);
    if (r > rotos && p < .5) sonido.corte(); rotos = r;

    const s = tramo(p, .40, .44); nodo.style.opacity = s > 0 ? 1 : 0;
    nodo.style.transform = `translate(${n[0]}px, ${n[1]}px) translate(-50%, -50%) scale(${1 + (1 - s) * 1.1})`;
    // troncal en ángulo recto con esquina cortada: una rama, no una telaraña
    const aire = movil ? 34 : 46, xt = movil ? .345 * W : .69 * W, salida = n[0] + nodo.offsetWidth * (movil ? .42 : .47);
    P.forEach(([x, y], i) => {
      const d = y - n[1], c = Math.min(16, Math.abs(d)), sg = Math.sign(d);
      ramas[i].setAttribute('d', Math.abs(d) < 2 ? `M${salida} ${n[1]}H${x - aire}` : `M${salida} ${n[1]}H${xt - c}L${xt} ${n[1] + c * sg}V${y - c * sg}L${xt + c} ${y}H${x - aire}`);
      const k = Math.pow(tramo(p, .50 + i * .025, .62 + i * .025), .7); ramas[i].style.strokeDasharray = `${k} 1`; ramas[i].style.opacity = k ? 1 : 0;
      li[i].classList.toggle('unido', k >= 1);
    });
    const u = li.filter(e => e.classList.contains('unido')).length; if (u > unidos && visible) sonido.rele(); unidos = u;
    plano.dataset.paso = p < .37 ? 1 : 2;
    // el logo cae: golpe en toda la pantalla, una vez por pasada
    const cayo = p >= .43;
    if (cayo && plano.dataset.cayo === '0' && p < .6) sonido.golpe();
    if (cayo && plano.dataset.cayo === '0' && efectos && !quieto.matches) { plano.classList.remove('impacto'); void plano.offsetWidth; plano.classList.add('impacto'); }
    plano.dataset.cayo = cayo ? 1 : 0;
  }
  function leer() {
    const r = seccion.getBoundingClientRect(), nuevoP = quieto.matches ? 1 : limitar(-r.top / (r.height - innerHeight));
    const cambia = nuevoP !== p; p = nuevoP; return cambia;
  }
  function ciclo(t) {
    if (!visible) { corre = false; return; }
    if (leer() || (efectos && p < .38)) pintar(t);
    requestAnimationFrame(ciclo);
  }
  const medir = () => { W = plano.clientWidth; H = plano.clientHeight; movil = innerWidth <= 860; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); leer(); pintar(performance.now()); };
  new ResizeObserver(medir).observe(plano); nodo.addEventListener('load', medir);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !corre) { corre = true; requestAnimationFrame(ciclo); } }).observe(seccion);
  medir();
})();

/* ================= Demostración: pedir una captura ================= */
(() => {
  const EQUIPOS = [
    { nombre: 'Recepción', modelo: 'Pixel 7', estado: 'En línea', linea: true, hora: '10:42' },
    { nombre: 'Almacén', modelo: 'Galaxy A54', estado: 'En línea', linea: true, hora: '10:42' },
    { nombre: 'Reparto', modelo: 'Moto G84', estado: 'Hace 3 h', linea: false }
  ];
  const caja = $('columnas'), tablero = $('tablero'), parte = $('parte'), base = $('tronco-base'), pulso = $('tronco-pulso');
  const espera = ms => new Promise(r => setTimeout(r, ms));
  let tocado = false, mostrada = false;

  caja.innerHTML = EQUIPOS.map((q, k) => `
    <section class="equipo${q.linea ? '' : ' ausente'}" aria-label="${q.nombre}">
      <div class="fono" aria-hidden="true"><div class="fono__vacio">Sin captura</div>
        <div class="fono__foto fono__foto--${k}"><b>${q.hora || ''}</b><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
      <div class="equipo__datos">
        <h3>${q.nombre}</h3><p>${q.modelo}</p><p class="estado">${q.estado}</p>
        <ol class="orden"><li>Enviada</li><li>Entregada</li><li>Ejecutada</li></ol>
        <button type="button" class="pedir" aria-label="Pedir captura a ${q.nombre}">Pedir captura</button>
      </div>
    </section>`).join('');
  const cajas = [...caja.children];

  // de la consola (arriba) a cada equipo, medido sobre lo que hay en pantalla
  const EJE = 24;
  function ruta(k) {
    const r = tablero.getBoundingClientRect(), q = cajas[k].getBoundingClientRect(), c = 10;
    if (innerWidth <= 960) { const y = q.top - r.top + 40; return `M${EJE} 0V${y - c}L${EJE + c} ${y}H${q.left - r.left}`; }
    const x = q.left - r.left + q.width / 2, m = r.width / 2, y = q.top - r.top, s = Math.sign(Math.round(x - m));
    return s ? `M${m} 0V${EJE - c}L${m + c * s} ${EJE}H${x - c * s}L${x} ${EJE + c}V${y}` : `M${m} 0V${y}`;
  }
  const trazar = () => base.setAttribute('d', cajas.map((_, k) => ruta(k)).join(''));

  async function pedir(k) {
    const e = cajas[k], q = EQUIPOS[k], b = e.querySelector('.pedir'), pasos = [...e.querySelectorAll('.orden li')];
    if (b.getAttribute('aria-disabled') === 'true') return;
    b.setAttribute('aria-disabled', 'true'); e.classList.remove('visto', 'fallo'); pasos.forEach(p => p.className = ''); pasos[1].textContent = 'Entregada';
    pasos[0].className = 'hecho'; sonido.rele(); parte.textContent = `Orden enviada a ${q.nombre}.`;
    if (efectos && !quieto.matches) {
      const p = pulso.cloneNode(); pulso.after(p); p.setAttribute('d', ruta(k)); const l = p.getTotalLength(); p.style.opacity = 1;
      await p.animate([{ strokeDasharray: `0 ${l + 200}`, strokeDashoffset: 0 }, { strokeDasharray: `90 ${l + 200}`, strokeDashoffset: -l * .35, offset: .4 }, { strokeDasharray: `10 ${l + 200}`, strokeDashoffset: -l }], { duration: 480, easing: 'cubic-bezier(.6,0,.2,1)' }).finished;
      p.remove();
    }
    if (!q.linea) {
      await espera(900); pasos[1].textContent = 'Error: sin conexión'; pasos[1].className = 'error'; e.classList.add('fallo'); sonido.error();
      parte.textContent = `${q.nombre} no respondió. El error queda en el panel.`;
    } else {
      pasos[1].className = 'hecho'; sonido.rele(); await espera(650); pasos[2].className = 'hecho'; e.classList.add('visto'); sonido.captura();
      parte.textContent = `Captura de ${q.nombre} recibida.`;
    }
    b.removeAttribute('aria-disabled');
  }
  cajas.forEach((e, k) => e.querySelector('.pedir').addEventListener('click', () => { tocado = true; pedir(k); }));

  // se muestra sola una vez: una que sale bien y una que falla
  new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting || mostrada || tocado || quieto.matches || !efectos) return;
    mostrada = true; await espera(500); if (tocado) return; await pedir(0);
    await espera(900); if (tocado) return; await pedir(2);
  }, { threshold: .5 }).observe(tablero);
  new ResizeObserver(trazar).observe(tablero);
})();

/* ================= Los verbos: se enciende el que cruza el centro ================= */
(() => {
  const io = new IntersectionObserver(es => es.forEach(e => { e.target.classList.toggle('activo', e.isIntersecting); if (e.isIntersecting) sonido.verbo(); }), { rootMargin: '-50% 0px -49.9% 0px' });
  for (const li of $('verbos').children) io.observe(li);
  // cierre: la descarga baja, golpea la marca y la abre
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !$('cierre').classList.contains('llego')) { $('cierre').classList.add('llego'); sonido.parte(); } }, { threshold: .55 }).observe($('cierre'));
})();
aplicar();
