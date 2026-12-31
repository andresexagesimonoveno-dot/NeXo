/* Prototipo de interfaz local. Sin imports, red, autenticación ni operaciones externas. */
const root = document.getElementById("view");
const toastEl = document.getElementById("demo-toast");
const $ = (selector, scope = root) => scope.querySelector(selector);
const $$ = (selector, scope = root) => Array.from(scope.querySelectorAll(selector));
const now = Date.now();

const devices = [
  { id:"LAB-01-A7", label:"Pixel 7 · Mesa A", model:"Pixel 7", android:"14", version:"2.4.1", ip:"192.0.2.21", age:2, status:"live", fcm:true, battery:86 },
  { id:"LAB-02-SM", label:"Galaxy S23 · Mesa B", model:"Galaxy S23", android:"14", version:"2.4.1", ip:"192.0.2.34", age:8, status:"watching", fcm:true, battery:72 },
  { id:"LAB-03-MO", label:"Moto G84 · Mesa C", model:"Moto G84", android:"13", version:"2.3.8", ip:"192.0.2.48", age:11, status:"slow", fcm:false, battery:54 },
  { id:"LAB-04-PX", label:"Pixel 6a · Mesa D", model:"Pixel 6a", android:"14", version:"2.4.0", ip:"192.0.2.57", age:42, status:"lost", fcm:true, battery:31 },
  { id:"LAB-05-OP", label:"OnePlus 10 · Mesa E", model:"OnePlus 10", android:"13", version:"2.3.6", ip:"192.0.2.63", age:24, status:"revoked", fcm:false, battery:0 }
];
const observations = [
  {id:5081, mins:3, kind:"page_view", target:"/lab/overview", ip:"192.0.2.21", ua:"Mozilla/5.0 Android 14 Chrome/126", visitor:"visitor-a7", fingerprint:{localId:"demo-local-a7", platform:"Android", language:"es-PE", timezone:"America/Lima", screen:"412×915"}},
  {id:5080, mins:8, kind:"interaction", target:"/lab/session", ip:"192.0.2.34", ua:"Mozilla/5.0 Android 14 Chrome/126", visitor:"visitor-sm", fingerprint:{localId:"demo-local-sm", platform:"Android", language:"es-PE", timezone:"America/Lima", screen:"360×800"}},
  {id:5079, mins:16, kind:"page_view", target:"/lab/results", ip:"192.0.2.21", ua:"Mozilla/5.0 Android 14 Chrome/126", visitor:"visitor-a7", fingerprint:{localId:"demo-local-a7", platform:"Android", language:"es-PE", timezone:"America/Lima", screen:"412×915"}},
  {id:5078, mins:38, kind:"heartbeat", target:"/lab/overview", ip:"192.0.2.48", ua:"Mozilla/5.0 Android 13 Chrome/125", visitor:"visitor-mo", fingerprint:{localId:"demo-local-mo", platform:"Android", language:"es-PE", timezone:"America/Lima", screen:"393×873"}}
];
const netEvents = [
  {host:"lab.example.test", proto:"dns", qtype:"A", mins:2, count:8},
  {host:"updates.example.test", proto:"sni", qtype:"TLS", mins:5, count:4},
  {host:"telemetry.example.test", proto:"dns", qtype:"AAAA", mins:9, count:3},
  {host:"media.example.test", proto:"udp443_reject", qtype:"UDP/443", mins:14, count:2},
  {host:"lab.example.test", proto:"sni", qtype:"TLS", mins:19, count:6}
];
const commandHistory = [
  {type:"capture", state:"acked", mins:2, served:"124 ms", executed:"640 ms", result:"captura-demo-002.webp"},
  {type:"ping", state:"acked", mins:11, served:"91 ms", executed:"210 ms", result:"ok"},
  {type:"config", state:"failed", mins:24, served:"—", executed:"—", result:"muestra de error controlado"},
  {type:"capture", state:"acked", mins:37, served:"103 ms", executed:"590 ms", result:"captura-demo-001.webp"}
];
const sampleSvg = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 420"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#222936"/><stop offset="1" stop-color="#08090d"/></linearGradient></defs><rect width="720" height="420" fill="url(#g)"/><rect x="22" y="22" width="676" height="376" rx="18" fill="#0e1219" stroke="#515967"/><rect x="42" y="42" width="636" height="35" rx="8" fill="#1b222c"/><circle cx="62" cy="59" r="5" fill="#f0445b"/><text x="82" y="64" fill="#d8dce3" font-family="monospace" font-size="14">LAB DEVICE / DEMO SCREEN</text><rect x="44" y="98" width="300" height="128" rx="10" fill="#171e28" stroke="#374150"/><text x="64" y="132" fill="#f4f5f7" font-family="sans-serif" font-size="24">Panel de ejemplo</text><rect x="64" y="151" width="220" height="8" rx="4" fill="#535d6c"/><rect x="64" y="170" width="170" height="8" rx="4" fill="#333e4e"/><rect x="64" y="189" width="194" height="8" rx="4" fill="#333e4e"/><rect x="364" y="98" width="312" height="128" rx="10" fill="#171e28" stroke="#374150"/><path d="M385 192 425 158 466 177 510 128 557 146 604 116 650 137" fill="none" stroke="#f0445b" stroke-width="4"/><rect x="44" y="246" width="632" height="126" rx="10" fill="#121720" stroke="#303947"/><text x="64" y="276" fill="#aeb6c2" font-family="monospace" font-size="13">LOCAL PREVIEW · SYNTHETIC CONTENT</text><rect x="64" y="293" width="590" height="9" rx="4" fill="#303947"/><rect x="64" y="316" width="430" height="9" rx="4" fill="#252e3a"/><rect x="64" y="339" width="510" height="9" rx="4" fill="#252e3a"/></svg>');

let activeTab = "screen";
let currentDevice = devices[0];
let webGroup = "ip";
let selectedObservation = observations[0].id;
let webSearch = "";
let webKind = "";
let campaign = { name:"Laboratorio de validación", active:true, config:{quic_mode:"reject",idle_poll_s:300,watch_poll_s:2,watch_ttl_s:30,dns_qr:true,max_net_events:200} };

function esc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, function(c) {
    return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
  });
}
function ago(minutes) {
  return new Date(Date.now() - minutes * 60000).toLocaleTimeString("es-PE",{hour:"2-digit",minute:"2-digit"});
}
function relative(minutes) {
  return minutes < 1 ? "ahora" : "hace " + minutes + " min";
}
function absolute(minutes) {
  return new Date(Date.now() - minutes * 60000).toLocaleString("es-PE",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
}
function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("on");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(function(){ toastEl.classList.remove("on"); }, 2600);
}
function statusChip(device) {
  const names = {live:"en línea",watching:"transmitiendo",slow:"demorado",lost:"perdido",revoked:"revocado"};
  return '<span class="chip chip-' + device.status + '"><i class="dot"></i>' + names[device.status] + '</span>';
}
function navigate(hash) {
  if (location.hash === hash) renderRoute();
  else location.hash = hash;
}
function setNav(name) {
  $$(".nav a", document).forEach(function(link){ link.classList.toggle("on", link.dataset.nav === name); });
}
function renderRoute() {
  const hash = location.hash || "#/devices";
  if (hash === "#/web") { setNav("web"); renderWeb(); return; }
  if (hash === "#/campaign") { setNav("campaign"); renderCampaign(); return; }
  const match = hash.match(/^#\/device\/([^/]+)$/);
  if (match) {
    currentDevice = devices.find(function(d){ return d.id === decodeURIComponent(match[1]); }) || devices[0];
    setNav("devices");
    renderDevice();
    return;
  }
  setNav("devices");
  renderDevices();
}
function renderDevices() {
  root.innerHTML = '<section class="view-head dashboard-head"><div class="dashboard-head-main"><div class="dashboard-head-copy"><span class="eyebrow dashboard-eyebrow">NEXO / BLACKHAT — OPERATIONS</span><h1 class="dashboard-title">Centro de operaciones</h1><p class="dashboard-description">' + esc(campaign.name) + ' <span>/</span> Supervisión del inventario y actividad del laboratorio.</p></div><div class="dashboard-command-stamp" aria-label="Entorno de laboratorio uno"><span class="dashboard-stamp-label">ENVIRONMENT</span><strong>LAB <i>01</i></strong><span class="dashboard-stamp-status"><i></i> MONITORING</span></div></div><div class="dashboard-controls"><div class="counters" id="dev-counters" aria-live="polite"></div><div class="head-tools"><label class="dashboard-search" for="dev-search"><span>BUSCAR EQUIPO</span><input id="dev-search" class="search" type="search" placeholder="Nombre, modelo, IP o ID…" aria-label="Buscar dispositivos"></label><span class="dashboard-refresh" id="dev-refresh">vista de demostración</span></div></div></section><section class="dashboard-inventory"><div class="dashboard-section-heading"><div><span class="eyebrow">ASSET INVENTORY / 01</span><h2>Dispositivos</h2><p>Selecciona un equipo para consultar su actividad, capturas y controles.</p></div><span class="dashboard-section-meta">AUTHORIZED DEVICES</span></div><div class="legend" aria-label="Leyenda de estados"><span class="chip chip-live"><i class="dot"></i>en línea</span><span class="chip chip-slow"><i class="dot"></i>demorado</span><span class="chip chip-lost"><i class="dot"></i>perdido</span><span class="chip chip-watching"><i class="dot"></i>transmitiendo</span><span class="chip chip-revoked"><i class="dot"></i>revocado</span></div><div id="dev-grid" class="dev-grid"></div></section>';
  const grid = $("#dev-grid");
  function cards(filter) {
    const list = devices.filter(function(d){
      return (d.label + " " + d.model + " " + d.ip + " " + d.id).toLowerCase().includes(filter.toLowerCase());
    });
    const counts = {live:0,watching:0,slow:0,lost:0,revoked:0};
    devices.forEach(function(d){ counts[d.status] += 1; });
    $("#dev-counters").innerHTML = '<span class="counter counter-total"><strong>' + devices.length + '</strong> equipos</span><span class="counter counter-live"><strong>' + counts.live + '</strong> en línea</span><span class="counter counter-watching"><strong>' + counts.watching + '</strong> transmitiendo</span><span class="counter counter-slow"><strong>' + counts.slow + '</strong> demorados</span><span class="counter counter-lost"><strong>' + counts.lost + '</strong> perdidos</span><span class="counter counter-revoked"><strong>' + counts.revoked + '</strong> revocados</span>';
    if (!list.length) { grid.innerHTML = '<div class="empty-state">Ningún equipo coincide con la búsqueda.</div>'; return; }
    grid.innerHTML = list.map(function(d){
      return '<article class="dev-card" data-id="' + esc(d.id) + '" tabindex="0" role="link" aria-label="' + esc(d.label) + '"><header class="dev-card-head"><button class="dev-label" data-action="rename" title="Editar etiqueta">' + esc(d.label) + '</button>' + statusChip(d) + '</header><div class="dev-meta">' + esc(d.model) + ' · Android ' + esc(d.android) + ' · v' + esc(d.version) + '</div><div class="dev-meta muted">' + relative(d.age) + ' · ' + esc(d.ip) + '</div><div class="dev-thumb"><div class="demo-screen-preview"><div class="demo-screen-bar"><b>LAB / ' + esc(d.id.slice(-2)) + '</b><span>' + d.battery + '%</span></div><div class="demo-screen-card">Vista de pantalla de ejemplo<div class="demo-screen-line"></div><div class="demo-screen-line short"></div></div><div class="demo-screen-line"></div><div class="demo-screen-line short"></div></div></div><div class="dev-foot"><button class="btn primary" data-action="capture">Capturar</button><span class="dev-note muted small">' + (d.fcm ? "muestra disponible" : "sin datos recientes") + '</span></div></article>';
    }).join("");
    $$(".dev-card", grid).forEach(function(card){
      card.addEventListener("click", function(event){
        if (event.target.closest('[data-action="capture"]')) {
          event.stopPropagation();
          toast("Demostración local: no se ha solicitado ninguna captura.");
          return;
        }
        if (event.target.closest('[data-action="rename"]')) {
          event.stopPropagation();
          toast("La edición de etiquetas está representada en esta vista de demostración.");
          return;
        }
        navigate("#/device/" + encodeURIComponent(card.dataset.id));
      });
      card.addEventListener("keydown", function(event){ if (event.key === "Enter") navigate("#/device/" + encodeURIComponent(card.dataset.id)); });
    });
  }
  cards("");
  $("#dev-search").addEventListener("input", function(event){ cards(event.target.value); });
}
function renderDevice() {
  const d = currentDevice;
  root.innerHTML = '<section class="view-head device-head"><div class="device-head-main"><button class="btn ghost back" data-action="back">← Dispositivos</button><div class="device-title-wrap"><h2 class="view-title" id="dev-title">' + esc(d.label) + '</h2><div class="device-sub">' + statusChip(d) + ' <span class="muted small">' + esc(d.model) + ' · Android ' + esc(d.android) + ' · v' + esc(d.version) + ' · ' + esc(d.ip) + ' · ' + relative(d.age) + '</span></div></div></div><div class="device-head-actions"><button class="btn primary big" data-action="capture-now">Capturar ahora</button><button class="btn ghost" data-action="rename">Renombrar</button><button class="btn ghost danger" data-action="revoke">Revocar</button></div></section><div id="device-notice" class="demo-result-note hidden"></div><nav class="tabs" role="tablist" aria-label="Secciones del dispositivo"><button role="tab" data-tab="screen" class="' + (activeTab === "screen" ? "on" : "") + '">Pantalla</button><button role="tab" data-tab="control" class="' + (activeTab === "control" ? "on" : "") + '">Control</button><button role="tab" data-tab="traffic" class="' + (activeTab === "traffic" ? "on" : "") + '">Tráfico</button><button role="tab" data-tab="history" class="' + (activeTab === "history" ? "on" : "") + '">Historial</button></nav><div id="tab-screen" class="tab-panel ' + (activeTab === "screen" ? "" : "hidden") + '"></div><div id="tab-control" class="tab-panel ' + (activeTab === "control" ? "" : "hidden") + '"></div><div id="tab-traffic" class="tab-panel ' + (activeTab === "traffic" ? "" : "hidden") + '"></div><div id="tab-history" class="tab-panel ' + (activeTab === "history" ? "" : "hidden") + '"></div><div id="lightbox" class="lightbox hidden" role="dialog" aria-modal="true" aria-label="Captura ampliada"><button class="lightbox-close" data-action="close-lightbox" aria-label="Cerrar">×</button><img id="lightbox-img" alt="Captura de ejemplo"></div>';
  $$(".tabs [data-tab]").forEach(function(button){
    button.addEventListener("click", function(){ activeTab = button.dataset.tab; renderDevice(); });
  });
  $$("[data-action]").forEach(function(button){
    button.addEventListener("click", function(){
      const action = button.dataset.action;
      if (action === "back") navigate("#/devices");
      if (action === "capture-now") toast("Demostración local: acción de captura no ejecutada.");
      if (action === "rename") showDeviceNotice("Edición de nombre representada solamente en esta demostración.");
      if (action === "revoke") showDeviceNotice("Confirmación visual de revocación. No se modifica ningún equipo.");
      if (action === "close-lightbox") $("#lightbox").classList.add("hidden");
    });
  });
  renderDeviceTab();
}
function showDeviceNotice(message) {
  const box = $("#device-notice");
  box.textContent = message;
  box.classList.remove("hidden");
}
function renderDeviceTab() {
  if (activeTab === "screen") renderScreenTab();
  if (activeTab === "control") renderControlTab();
  if (activeTab === "traffic") renderTrafficTab();
  if (activeTab === "history") renderHistoryTab();
}
function renderScreenTab() {
  const panel = $("#tab-screen");
  panel.innerHTML = '<div class="screen-toolbar"><label class="check"><input type="checkbox" id="watch-toggle"><span>Modo visor</span></label><span class="muted small" id="watch-label">Vista de demostración · actualización manual</span><span class="chip chip-watching"><i class="dot"></i>muestra</span></div><div class="capture-grid" id="capture-grid"><figure class="capture-card"><button class="capture-open" data-open-capture><img class="demo-screenshot" src="' + sampleSvg + '" alt="Captura sintética de pantalla"><span class="muted small">Abrir vista</span></button><figcaption><span>' + absolute(2) + '</span><span class="mono">720×420</span><span class="mono">muestra</span></figcaption></figure><figure class="capture-card"><button class="capture-open" data-open-capture><img class="demo-screenshot" src="' + sampleSvg + '" alt="Captura sintética de pantalla"><span class="muted small">Abrir vista</span></button><figcaption><span>' + absolute(26) + '</span><span class="mono">720×420</span><span class="mono">muestra</span></figcaption></figure></div>';
  $("#watch-toggle", panel).addEventListener("change", function(event){ $("#watch-label", panel).textContent = event.target.checked ? "Modo visor activado solo visualmente." : "Vista de demostración · actualización manual"; });
  $$("[data-open-capture]", panel).forEach(function(button){ button.addEventListener("click", function(){ $("#lightbox-img").src = sampleSvg; $("#lightbox").classList.remove("hidden"); }); });
}
function renderControlTab() {
  const panel = $("#tab-control");
  panel.innerHTML = '<div class="control-grid"><section class="panel"><h3>Enviar comando</h3><label class="field-label" for="cmd-type">Tipo</label><select id="cmd-type" class="select"><option>capture</option><option>text</option><option>tap</option><option>dump</option><option>net</option><option>config</option><option>ping</option></select><div id="cmd-form" class="cmd-form"></div><button class="btn primary" id="cmd-send">Simular acción</button><div id="cmd-status" class="small muted" role="status" aria-live="polite"></div><div class="demo-result-note">Modo local: el botón solo añade un evento de demostración. No transmite instrucciones ni altera equipos.</div></section><section class="panel"><h3>Comandos recientes</h3><div id="cmd-list" class="cmd-list"></div></section></div>';
  const type = $("#cmd-type", panel);
  const form = $("#cmd-form", panel);
  function formFields() {
    const v = type.value;
    if (v === "text") form.innerHTML = '<label class="field-label" for="cmd-text">Texto de muestra</label><input id="cmd-text" class="input" type="text" placeholder="Contenido de ejemplo">';
    else if (v === "tap") form.innerHTML = '<div class="tap-row"><div><label class="field-label" for="cmd-x">x</label><input id="cmd-x" class="input" type="number" value="120"></div><div><label class="field-label" for="cmd-y">y</label><input id="cmd-y" class="input" type="number" value="240"></div></div><div class="tap-preview"><img class="demo-screenshot" src="' + sampleSvg + '" alt="Vista previa sintética"></div><div class="small muted">Vista de coordenadas ilustrativa.</div>';
    else if (v === "config") form.innerHTML = '<div class="config-grid"><label class="config-field"><span class="field-label">Modo de transporte</span><select class="select"><option>reject</option><option>relay</option></select></label><label class="config-field"><span class="field-label">Intervalo de consulta</span><input class="input" type="number" value="300"></label></div>';
    else form.innerHTML = '<div class="small muted">Esta opción se muestra como parte de la estructura original.</div>';
  }
  type.addEventListener("change", formFields);
  formFields();
  $("#cmd-send", panel).addEventListener("click", function(){
    commandHistory.unshift({type:type.value,state:"acked",mins:0,served:"—",executed:"—",result:"evento simulado localmente"});
    $("#cmd-status", panel).textContent = "Simulación completada localmente. No se envió ningún comando.";
    renderCommandList();
  });
  renderCommandList();
}
function renderCommandList() {
  const list = $("#cmd-list");
  if (!list) return;
  list.innerHTML = commandHistory.slice(0,6).map(function(c){
    return '<article class="cmd-entry ' + c.state + '"><header class="cmd-entry-head"><span class="mono">' + esc(c.type) + '</span><span class="chip chip-cmd-' + esc(c.state) + '">' + esc(c.state) + '</span><span class="muted small">' + ago(c.mins) + '</span></header><div class="steps" aria-label="Progreso ilustrativo"><span class="step done"><i></i>creado</span><span class="step-line"></span><span class="step done"><i></i>entregado</span><span class="step-line"></span><span class="step done"><i></i>ejecutado</span></div><div class="small muted">' + esc(c.result) + '</div></article>';
  }).join("");
}
function renderTrafficTab() {
  const panel = $("#tab-traffic");
  panel.innerHTML = '<div class="traffic-filters"><select id="net-proto" class="select" aria-label="Filtrar por protocolo"><option value="">todos los protocolos</option><option value="dns">dns</option><option value="sni">sni</option><option value="udp443_reject">udp443_reject</option></select><input id="net-text" class="search" type="search" placeholder="Filtrar host / sni…" aria-label="Filtrar por texto"></div><section class="panel udp-block"><div class="udp-number">2</div><div class="small muted">Eventos de protocolo representados con datos sintéticos.</div></section><section class="panel"><h3>DNS / SNI por host</h3><div class="host-list" id="host-list"></div></section><div class="demo-inline-note">Todos los nombres y eventos de esta vista son ficticios.</div>';
  function draw() {
    const proto = $("#net-proto", panel).value;
    const query = $("#net-text", panel).value.toLowerCase();
    const rows = netEvents.filter(function(e){ return (!proto || e.proto === proto) && e.host.toLowerCase().includes(query); });
    const groups = {};
    rows.forEach(function(e){ if (!groups[e.host]) groups[e.host] = []; groups[e.host].push(e); });
    $("#host-list", panel).innerHTML = Object.keys(groups).map(function(host){
      return '<div class="host-row"><button class="host-head" data-host="' + esc(host) + '" aria-expanded="false"><span class="mono host-name">' + esc(host) + '</span><span class="chip">×' + groups[host].reduce(function(total,e){return total+e.count;},0) + '</span><span class="muted small">' + relative(groups[host][0].mins) + '</span><span class="muted small">▸</span></button><div class="host-events hidden">' + groups[host].map(function(e){return '<div class="host-event"><span class="mono">' + esc(e.proto) + '</span><span class="mono">' + esc(e.host) + '</span><span class="muted small">' + esc(e.qtype) + '</span><span class="muted small">' + ago(e.mins) + '</span></div>';}).join("") + '</div></div>';
    }).join("") || '<div class="empty-state">Sin eventos con ese filtro.</div>';
    $$(".host-head", panel).forEach(function(button){ button.addEventListener("click",function(){ const events = button.nextElementSibling; events.classList.toggle("hidden"); button.setAttribute("aria-expanded",String(!events.classList.contains("hidden"))); }); });
  }
  $("#net-proto", panel).addEventListener("change",draw);
  $("#net-text", panel).addEventListener("input",draw);
  draw();
}
function renderHistoryTab() {
  const panel = $("#tab-history");
  panel.innerHTML = '<div class="table-wrap"><table class="dense"><thead><tr><th>hora</th><th>tipo</th><th>estado</th><th>creado→entregado</th><th>entregado→ejecutado</th><th>resultado</th></tr></thead><tbody>' + commandHistory.map(function(c){return '<tr><td class="mono">' + absolute(c.mins) + '</td><td class="mono">' + esc(c.type) + '</td><td><span class="chip chip-cmd-' + esc(c.state) + '">' + esc(c.state) + '</span></td><td class="mono">' + esc(c.served) + '</td><td class="mono">' + esc(c.executed) + '</td><td><details><summary>ver</summary><pre class="mono">' + esc(c.result) + '</pre></details></td></tr>';}).join("") + '</tbody></table></div>';
}
function renderWeb() {
  root.innerHTML = '<section class="view-head"><div><h2 class="view-title">Visitas web</h2><div class="counters" id="web-counters"></div></div><div class="head-tools"><div class="segmented" role="group" aria-label="Agrupar visitas"><button data-group="ip" class="' + (webGroup === "ip" ? "on" : "") + '">por IP</button><button data-group="localId" class="' + (webGroup === "localId" ? "on" : "") + '">por localId</button><button data-group="fp" class="' + (webGroup === "fp" ? "on" : "") + '">por huella</button></div><button class="btn ghost" id="web-refresh">Actualizar</button><span class="muted small" id="web-refresh-time">vista local</span></div></section><div class="ios-note small">Datos de visita y atributos sintéticos para revisar la tabla y el panel de detalle.</div><div class="web-layout"><div class="table-wrap web-table-wrap"><table class="dense web-table"><thead><tr><th>hora</th><th>kind</th><th>target</th><th>IP</th><th>UA</th><th>campos</th><th>visitante</th></tr></thead><tbody id="web-body"></tbody></table></div><aside id="web-panel" class="side-panel hidden" aria-label="Detalle de visita"></aside></div>';
  $$(".nav a",document).forEach(function(){});
  $$("[data-group]").forEach(function(button){button.addEventListener("click",function(){webGroup=button.dataset.group;renderWeb();});});
  $("#web-refresh").addEventListener("click",function(){ $("#web-refresh-time").textContent = "actualizado " + new Date().toLocaleTimeString("es-PE"); toast("Vista local actualizada."); });
  drawWebRows();
}
function drawWebRows() {
  const body = $("#web-body");
  if (!body) return;
  const groups = {};
  observations.filter(function(o){return !webKind || o.kind === webKind;}).forEach(function(o){
    const key = webGroup === "localId" ? o.visitor : webGroup === "fp" ? o.fingerprint.platform + "-" + o.fingerprint.screen : o.ip;
    if (!groups[key]) groups[key] = [];
    groups[key].push(o);
  });
  const rows = Object.keys(groups).map(function(key){return {key:key,latest:groups[key][0],count:groups[key].length};});
  $("#web-counters").innerHTML = '<span class="counter">' + observations.length + ' visitas</span><span class="counter">' + Object.keys(groups).length + ' visitantes únicos</span>';
  body.innerHTML = rows.map(function(row){
    const o=row.latest;
    return '<tr data-id="' + o.id + '" class="' + (o.id === selectedObservation ? "sel" : "") + '"><td class="mono">' + relative(o.mins) + '</td><td><span class="chip">' + esc(o.kind) + '</span></td><td><span class="chip chip-target">' + esc(o.target) + '</span></td><td class="mono">' + esc(o.ip) + '</td><td class="ua-cell" title="' + esc(o.ua) + '">' + esc(o.ua.slice(0,32)) + '…</td><td class="mono">' + Object.keys(o.fingerprint).length + '</td><td class="mono">' + esc(row.key) + (row.count>1 ? ' <span class="chip chip-repeat">×' + row.count + '</span>' : '') + '</td></tr>';
  }).join("");
  $$("tr[data-id]",body).forEach(function(row){row.addEventListener("click",function(){selectedObservation=Number(row.dataset.id);drawWebRows();renderWebPanel();});});
  renderWebPanel();
}
function renderWebPanel() {
  const panel = $("#web-panel");
  if (!panel) return;
  const obs = observations.find(function(o){return o.id===selectedObservation;});
  if (!obs) { panel.classList.add("hidden"); return; }
  panel.classList.remove("hidden");
  panel.innerHTML = '<header class="side-panel-head"><div><h3>Visita #' + obs.id + '</h3><div class="small muted">' + absolute(obs.mins) + ' · ' + esc(obs.kind) + ' · ' + esc(obs.target) + ' · ' + esc(obs.ip) + '</div></div><button class="btn ghost" data-close-panel aria-label="Cerrar panel">×</button></header><div class="fp-grid">' + Object.entries(obs.fingerprint).map(function(entry){return '<div class="fp-row"><span class="fp-key mono">' + esc(entry[0]) + '</span><span class="fp-val mono">' + esc(entry[1]) + '</span></div>';}).join("") + '</div>';
  $("[data-close-panel]",panel).addEventListener("click",function(){panel.classList.add("hidden");});
}
function renderCampaign() {
  const fields = [["quic_mode","reject | relay","Modo de transporte ilustrativo."],["idle_poll_s","número","Intervalo en reposo."],["watch_poll_s","número","Intervalo de observación."],["watch_ttl_s","número","Duración de la ventana."],["dns_qr","true | false","Incluir eventos de ejemplo."],["max_net_events","número","Límite de registros de muestra."]];
  root.innerHTML = '<section class="view-head"><div><h2 class="view-title">Campaña</h2><div class="small muted" id="camp-sub">' + esc(campaign.name) + ' · ' + (campaign.active ? "activa" : "inactiva") + ' · muestra local</div></div></section><div class="campaign-grid"><section class="panel"><h3>Datos</h3><label class="field-label" for="camp-name">Nombre</label><input id="camp-name" class="input" type="text" value="' + esc(campaign.name) + '"><label class="check" style="margin-top:12px"><input id="camp-active" type="checkbox" ' + (campaign.active ? "checked" : "") + '><span>Activa</span></label><h3 style="margin-top:20px">Config</h3><div class="config-grid" id="camp-config">' + fields.map(function(f){const value=campaign.config[f[0]];const isBool=f[0]==="dns_qr";return '<label class="config-field"><span class="field-label">' + esc(f[0]) + ' <em class="muted">(' + esc(f[1]) + ')</em></span>' + (isBool ? '<select class="select" data-cfg="' + f[0] + '"><option value="true" ' + (value===true?"selected":"") + '>true</option><option value="false" ' + (value===false?"selected":"") + '>false</option></select>' : '<input class="input" data-cfg="' + f[0] + '" type="' + (f[0]==="quic_mode"?"text":"number") + '" value="' + esc(value) + '">') + '<span class="small muted">' + esc(f[2]) + '</span></label>';}).join("") + '</div><div class="row" style="margin-top:14px"><button class="btn primary" id="camp-save">Guardar campaña</button><span class="small muted" id="camp-status" role="status" aria-live="polite"></span></div><div class="demo-result-note">Los cambios solo actualizan esta vista local y se pierden al recargar.</div></section><section class="panel"><h3>Secretos de enrolamiento</h3><div class="table-wrap"><table class="dense"><thead><tr><th>hash</th><th>desde</th><th>hasta</th><th>nota</th></tr></thead><tbody><tr><td class="mono">demo-a91f2c…</td><td class="mono">' + absolute(120) + '</td><td class="mono">vigente (muestra)</td><td>registro sintético</td></tr><tr><td class="mono">demo-34bd81…</td><td class="mono">' + absolute(2400) + '</td><td class="mono">' + absolute(1200) + '</td><td>registro anterior</td></tr></tbody></table></div><div class="row" style="margin-top:14px"><button class="btn" id="rotate-btn">Rotar secreto</button></div><div id="rotate-box" class="rotate-box hidden"></div><div class="demo-result-note">La rotación está representada visualmente. No se genera ni registra ningún secreto real.</div></section></div>';
  $("#camp-save").addEventListener("click",function(){
    campaign.name=$("#camp-name").value.trim() || campaign.name;
    campaign.active=$("#camp-active").checked;
    $$("[data-cfg]").forEach(function(input){const key=input.dataset.cfg;campaign.config[key]=input.tagName==="SELECT" ? input.value==="true" : (key==="quic_mode" ? input.value : Number(input.value));});
    $("#camp-sub").textContent=campaign.name+" · "+(campaign.active?"activa":"inactiva")+" · cambios locales";
    $("#camp-status").textContent="Guardado en esta demostración.";
  });
  $("#rotate-btn").addEventListener("click",function(){
    const box=$("#rotate-box");box.classList.remove("hidden");
    box.innerHTML='<div class="small muted">Vista de resultado de demostración</div><div class="mono rotate-secret">[valor ficticio oculto]</div><div class="small muted">No existe clave ni hash generado.</div><button class="btn ghost" id="rotate-close">Cerrar</button>';
    $("#rotate-close").addEventListener("click",function(){box.classList.add("hidden");});
  });
}
window.addEventListener("hashchange",renderRoute);
$("#nav-devices",document).addEventListener("click",function(){ if(location.hash==="#/devices") renderRoute(); });
$("#nav-web",document).addEventListener("click",function(){ if(location.hash==="#/web") renderRoute(); });
$("#nav-campaign",document).addEventListener("click",function(){ if(location.hash==="#/campaign") renderRoute(); });
$("#who",document).textContent = "MODO DEMOSTRACIÓN";
if (!location.hash) history.replaceState(null,"","#/devices");
renderRoute();
