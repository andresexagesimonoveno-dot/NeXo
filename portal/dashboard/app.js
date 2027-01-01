import {
  getActiveCampaign, listDevices, listCommands, listCaptures, listNetEvents,
  listObservations, pushCommand, setWatching, signedUrl, renameDevice,
  updateCampaign, listSecrets,
} from "../lib/db.js";

(() => {
  "use strict";
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const view = $("#view");
  const toastEl = $("#toast");
  const breadcrumb = $("#breadcrumb-current");

  const svg = (p,vb="0 0 24 24") => `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ICO = {
    grid: svg('<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>'),
    phone: svg('<rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.5 18.5h3"/>'),
    pulse: svg('<path d="M3 12h3.5l2-6 3.5 12 2.5-8 1.8 4H21"/>'),
    sliders: svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/>'),
    signal: svg('<path d="M4 20v-5M9.3 20v-9M14.6 20v-13M20 20V5"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/>'),
    trend: svg('<path d="M4 15l5-5 3.5 3.5L20 6"/><path d="M15 6h5v5"/>'),
    eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>'),
    check: svg('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/>'),
    camera: svg('<path d="M4 8.5h3l1.3-2h7.4L18 8.5h2a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18v-8A1.5 1.5 0 0 1 4 8.5Z"/><circle cx="12" cy="13" r="3.2"/>'),
    bell: svg('<path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 5 2 6 2 6H4.5s2-1 2-6Z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
    menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    chevron: svg('<path d="M6 9l6 6 6-6"/>'),
    search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>'),
    refresh: svg('<path d="M20 11a8 8 0 1 0-1.2 4.5"/><path d="M20 5v6h-6"/>'),
    shield: svg('<path d="M12 3l7 2.5V11c0 5-3.5 8-7 9.5C8.5 19 5 16 5 11V5.5L12 3Z"/><path d="M9 12l2 2 4-4"/>'),
    edit: svg('<path d="M4 20h4L18.5 9.5a2 2 0 0 0-2.8-2.8L5 17.2 4 20Z"/><path d="M14 8l2.8 2.8"/>'),
    net: svg('<circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="4" r="1.6"/><circle cx="12" cy="20" r="1.6"/><circle cx="4.7" cy="8" r="1.6"/><circle cx="19.3" cy="8" r="1.6"/><path d="M12 6.2v3.6M10.3 11l-4-2M13.7 11l4-2"/>'),
    dots: svg('<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>')
  };
  const actIco = {visual:ICO.eye, network:ICO.pulse, operation:ICO.check, device:ICO.phone};

  const statusLabels = {online:"En línea", slow:"Con demora", offline:"Sin conexión", revoked:"Desvinculado", watching:"Modo visor"};
  const commandLabels = {capture:"Captura de pantalla",text:"Escribir texto",tap:"Pulsar pantalla",dump:"Volcar interfaz",net:"Enviar eventos de red",config:"Actualizar configuración",ping:"Comprobar conexión"};
  const stateLabels = {pending:"Pendiente",served:"Entregado",acked:"Confirmado",failed:"Fallido",expired:"Expirado"};
  let devices = [];
  let observations = [];
  let networkEvents = [];
  let commands = [];
  let campaign = null;
  let secrets = [];
  let selectedDevice = null;
  let captures = [];
  let captureUrl = null;
  let detailTab = "screen";
  let activityTab = "observations";
  let toastTimer;
  let loading = false;
  let watching = false;
  let watchTimer = null;
  let lastCaptureSignature = "";

  const dateTime = value => value ? new Date(value).toLocaleString("es-PE") : "—";
  const relative = value => {
    if (!value) return "Nunca";
    const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
    if (seconds < 60) return `hace ${seconds} s`;
    if (seconds < 3600) return `hace ${Math.floor(seconds / 60)} min`;
    if (seconds < 86400) return `hace ${Math.floor(seconds / 3600)} h`;
    return dateTime(value);
  };
  const deviceStatus = d => d.status === "revoked" ? "revoked" : d.watching_until && new Date(d.watching_until) > new Date() ? "watching" : !d.last_seen || Date.now() - new Date(d.last_seen) > 15 * 60_000 ? "offline" : Date.now() - new Date(d.last_seen) > 5 * 60_000 ? "slow" : "online";
  const mapDevice = d => ({...d,android:d.android != null ? `Android ${d.android}` : "—",name:d.label || d.model || d.install_id || d.id,version:d.app_version,ip:d.last_ip,last:relative(d.last_seen),status:deviceStatus(d)});
  const mapCommand = c => ({...c,device:devices.find(d=>d.id===c.device_id)?.name || c.device_id,action:commandLabels[c.type] || c.type,state:stateLabels[c.state] || c.state,time:dateTime(c.created_at),result:c.result ? JSON.stringify(c.result) : "Sin resultado"});
  const mapObservation = o => ({...o,device:devices.find(d=>d.id===o.device_id)?.name || "Sin dispositivo vinculado",type:o.kind,target:o.target || "—",browser:o.ua || "—",time:dateTime(o.created_at),status:"Registrada",details:o.fingerprint || {}});
  const mapNetwork = e => ({...e,device:devices.find(d=>d.id===e.device_id)?.name || e.device_id,protocol:e.proto,host:e.host || e.sni || "—",destination:`Puerto ${e.dst_port ?? "—"}`,time:dateTime(e.ts),result:"Registrado"});
  const errorText = err => err?.message || String(err);

  async function refreshData(showErrors=true) {
    if (loading) return;
    loading = true;
    const route=(location.hash||"#overview").slice(1);
    try {
      campaign = await getActiveCampaign();
      if (!campaign) throw new Error("No hay una campaña activa disponible.");
      devices = (await listDevices(campaign.id)).map(mapDevice);
      $("#nav-device-count").textContent=String(devices.length).padStart(2,"0");
      document.querySelectorAll(".workspace-copy strong,.topbar-environment").forEach(el=>el.textContent=campaign.name);
      if (selectedDevice) {
        const watchingUntil = selectedDevice.watching_until;
        selectedDevice = devices.find(d=>d.id===selectedDevice.id) || null;
        if (watching && selectedDevice) selectedDevice.watching_until = watchingUntil;
      }
      if (route === "campaign") {
        secrets = await listSecrets(campaign.id);
        commands = [];
        networkEvents = [];
      } else if (route === "activity") {
        observations = (await listObservations(500)).map(mapObservation);
        const details = await Promise.all(devices.map(async d => {
          const [deviceCommands, deviceNetwork] = await Promise.all([listCommands(d.id,50),listNetEvents(d.id,200)]);
          return {commands:deviceCommands,network:deviceNetwork};
        }));
        commands = details.flatMap(d=>d.commands).map(mapCommand).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
        networkEvents = details.flatMap(d=>d.network).map(mapNetwork).sort((a,b)=>new Date(b.ts)-new Date(a.ts));
      } else if (route === "device" && selectedDevice) {
        const [deviceCommands,deviceNetwork] = await Promise.all([listCommands(selectedDevice.id,50),listNetEvents(selectedDevice.id,200)]);
        commands = deviceCommands.map(mapCommand);
        networkEvents = deviceNetwork.map(mapNetwork);
        observations = [];
        if (detailTab === "screen") await loadCaptures();
      } else {
        observations = (await listObservations(500)).map(mapObservation);
        const details = await Promise.all(devices.map(async d => {
          const [deviceCommands,deviceNetwork] = await Promise.all([listCommands(d.id,10),listNetEvents(d.id,10)]);
          return {commands:deviceCommands,network:deviceNetwork};
        }));
        commands = details.flatMap(d=>d.commands).map(mapCommand).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
        networkEvents = details.flatMap(d=>d.network).map(mapNetwork).sort((a,b)=>new Date(b.ts)-new Date(a.ts));
      }
      render();
    } catch (err) {
      console.error(err);
      if (showErrors) showToast("Error al cargar datos: "+errorText(err));
      view.innerHTML=`<div class="empty-state">No se pudo cargar la consola: ${esc(errorText(err))}</div>`;
    } finally {
      loading = false;
    }
  }

  async function loadCaptures() {
    if (!selectedDevice) return;
    const deviceId = selectedDevice.id;
    const rows = await listCaptures(deviceId,20);
    const signature = rows.map(c=>c.id).join(",");
    if (signature === lastCaptureSignature && deviceId === selectedDevice?.id) return;
    const latestUrl = rows[0] ? await signedUrl(rows[0].path,300) : null;
    if (deviceId !== selectedDevice?.id) return;
    captures = rows;
    captureUrl = latestUrl;
    lastCaptureSignature = signature;
  }

  function stopWatching() {
    watching = false;
    if (watchTimer) clearInterval(watchTimer);
    watchTimer = null;
  }

  async function renewWatching() {
    if (!watching || !selectedDevice) return;
    try {
      await setWatching(selectedDevice.id,30);
      selectedDevice.watching_until = new Date(Date.now()+30_000).toISOString();
      if (location.hash === "#device") renderDeviceTab();
    } catch (err) {
      showToast("No se pudo renovar el visor: "+errorText(err));
    }
  }

  function startWatching() {
    if (watchTimer) clearInterval(watchTimer);
    watching = true;
    watchTimer = setInterval(renewWatching,15_000);
    renewWatching();
  }

  async function sendCommand(type,payload={}) {
    if (!selectedDevice) return false;
    try {
      const result = await pushCommand(selectedDevice.id,type,payload);
      showToast(result.pushed ? "Comando creado y notificado al dispositivo." : "Comando creado; el dispositivo lo recogerá por polling.");
      await refreshData();
      return true;
    } catch (err) {
      showToast("No se pudo crear el comando: "+errorText(err));
      return false;
    }
  }

  const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const status = s => `<span class="status-pill ${s}">${esc(statusLabels[s] || s)}</span>`;
  const showToast = message => { toastEl.textContent=message;toastEl.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.classList.remove("show"),2600); };
  const timeNow = () => new Date().toLocaleTimeString("es-PE",{hour:"2-digit",minute:"2-digit"});
  const pageHead = (kicker,title,subtitle,actions="") => `<div class="page-title-row"><div class="page-title-copy"><span class="eyebrow"><i class="tiny-dot"></i>${kicker}</span><h1 class="page-title">${title}</h1><p class="page-subtitle">${subtitle}</p></div><div class="title-actions">${actions}</div></div>`;
  const kpi = (label,value,foot,icon,accent="") => `<article class="kpi-card"><div class="kpi-top"><span>${label}</span><span class="kpi-icon">${ICO[icon]||icon}</span></div><div class="kpi-value">${value}</div><div class="kpi-foot"><span class="${accent}">${foot}</span></div></article>`;
  const deviceRow = d => `<div class="device-row" data-device="${esc(d.id)}" tabindex="0" role="button" aria-label="Abrir ${esc(d.name)}"><div class="device-primary"><span class="device-glyph">${ICO.phone}</span><div class="device-primary-copy"><strong>${esc(d.name)}</strong><small>${esc(d.id)} · ${esc(d.model)}</small></div></div><div class="device-col"><strong>${esc(d.android)}</strong><small>${esc(d.version)}</small></div><div class="device-col"><strong>${esc(d.last)}</strong><small>Última actividad</small></div>${status(d.status)}</div>`;
  const activityItem = a => `<div class="activity-item"><span class="activity-mark ${a.type}">${actIco[a.type]||ICO.pulse}</span><div class="activity-copy"><strong>${esc(a.title)}</strong><p>${esc(a.detail)}</p><time>${esc(a.time)}</time></div></div>`;
  const recentActivity = () => [
    ...commands.slice(0,4).map(c=>({title:c.action,detail:`${c.device} · ${c.state}`,time:c.time,type:"operation"})),
    ...networkEvents.slice(0,4).map(e=>({title:`Evento ${e.protocol}`,detail:`${e.device} · ${e.host}`,time:e.time,type:"network"})),
  ].slice(0,6);

  function renderOverview(){
    breadcrumb.textContent="Centro de operaciones";
    const online=devices.filter(d=>d.status==="online"||d.status==="watching").length;
    view.innerHTML=pageHead("RESUMEN DE OPERACIONES","Centro de operaciones","Administra los dispositivos Android enrolados, solicita capturas, ejecuta acciones remotas y analiza la actividad de red y las observaciones recibidas.",`<button class="btn subtle" data-action="refresh">${ICO.refresh} Actualizar vista</button><button class="btn primary" data-route-button="devices">Ver dispositivos <span>→</span></button>`)+
      `<div class="kpi-grid">${kpi("Dispositivos vinculados",devices.length,"Inventario de la campaña","phone")}${kpi("Conectados",online,"Disponibles o en modo visor","signal","positive")}${kpi("Con demora",devices.filter(d=>d.status==="slow").length,"Requieren revisión","clock","")}${kpi("Operaciones recientes",commands.length,"Comandos registrados","trend","accent")}</div>
      <div class="content-grid">
        <section class="panel framed"><header class="panel-head"><div><h2 class="panel-title">Dispositivos</h2><p class="panel-caption">Estado y actividad reciente de los equipos enrolados</p></div><a class="text-link" href="#devices">Ver inventario →</a></header><div class="device-list">${devices.slice(0,4).map(deviceRow).join("")||'<div class="empty-state">No hay dispositivos enrolados.</div>'}</div></section>
        <section class="panel"><header class="panel-head"><div><h2 class="panel-title">Actividad reciente</h2><p class="panel-caption">Últimos eventos recibidos por la consola</p></div><a class="text-link" href="#activity">Ver actividad →</a></header><div class="panel-body"><div class="activity-list">${recentActivity().map(activityItem).join("")||'<div class="empty-state">Sin actividad registrada.</div>'}</div></div></section>
        <section class="panel"><header class="panel-head"><div><h2 class="panel-title">Actividad registrada</h2><p class="panel-caption">Eventos de red y observaciones disponibles</p></div><span class="badge">EN VIVO</span></header><div class="panel-body"><div class="event-stat"><span>Eventos de red</span><strong>${networkEvents.length}</strong></div><div class="event-stat"><span>Observaciones</span><strong>${observations.length}</strong></div></div></section>
        <section class="panel"><header class="panel-head"><div><h2 class="panel-title">Campaña activa</h2><p class="panel-caption">Configuración de enrolamiento y control</p></div><span class="badge green">${campaign?.active?"ACTIVA":"INACTIVA"}</span></header><div class="panel-body"><div class="info-pair"><span>Campaña</span><strong>${esc(campaign?.name)}</strong></div><div class="info-pair"><span>Plataforma</span><strong>Android</strong></div><div class="info-pair"><span>Dispositivos</span><strong>${devices.length}</strong></div><div class="info-pair"><span>Última actualización</span><strong>${timeNow()}</strong></div><div class="divider"></div><button class="btn subtle" data-route-button="campaign">Abrir configuración →</button></div></section>
      </div>`;
  }

  function renderDevices(){
    breadcrumb.textContent="Dispositivos";
    view.innerHTML=pageHead("INVENTARIO / 01","Dispositivos","Equipos enrolados en la campaña activa. Selecciona un dispositivo para capturar su pantalla, controlarlo y consultar su actividad.",`<button class="btn subtle" data-action="refresh">${ICO.refresh} Actualizar</button>`)+
      `<div class="toolbar"><div class="toolbar-left"><div class="search-wrap"><span class="search-icon">⌕</span><input id="device-search" type="search" placeholder="Buscar por nombre, modelo o identificador…"></div><select class="filter-select" id="device-filter"><option value="all">Todos los estados</option><option value="online">En línea</option><option value="watching">Modo visor</option><option value="slow">Con demora</option><option value="offline">Sin conexión</option></select></div><div class="toolbar-right"><span class="badge">${devices.length} EQUIPOS</span></div></div>
      <section class="panel framed"><header class="panel-head"><div><h2 class="panel-title">Inventario de dispositivos</h2><p class="panel-caption">Modelo, versión, conexión y última actividad reportada</p></div><span class="live-dot">DATOS EN VIVO</span></header><div class="device-list" id="device-list">${devices.map(deviceRow).join("")||'<div class="empty-state">No hay dispositivos enrolados.</div>'}</div></section>`;
    $("#device-search").addEventListener("input",filterDevices);
    $("#device-filter").addEventListener("change",filterDevices);
  }
  function filterDevices(){
    const q=$("#device-search").value.toLowerCase(),f=$("#device-filter").value;
    const list=devices.filter(d=>(f==="all"||d.status===f)&&`${d.name} ${d.model} ${d.id} ${d.ip}`.toLowerCase().includes(q));
    $("#device-list").innerHTML=list.length?list.map(deviceRow).join(""):'<div class="empty-state">No hay equipos que coincidan con esos filtros.</div>';
  }

  function renderDevice(){
    const d=selectedDevice;
    if (!d) { navigate("#devices"); return; }
    breadcrumb.textContent="Dispositivos / "+d.name;
    const tabs=[["screen","Capturas"],["operations","Control remoto"],["connectivity","Conectividad"],["history","Historial"]];
    view.innerHTML=`<div class="device-detail-head"><div class="detail-title-wrap"><button class="back-button" data-route-button="devices">${ICO.back} Volver</button><span class="device-large-icon">${ICO.phone}</span><div class="detail-title"><h1>${esc(d.name)}</h1><p>${esc(d.id)} · ${esc(d.model)} · ${esc(d.android)} · ${esc(d.version)}</p></div></div><div class="detail-actions">${status(d.status)}<button class="btn subtle" data-action="rename">${ICO.edit} Editar etiqueta</button></div></div>
      <div class="tabs">${tabs.map(([id,label])=>`<button class="tab-button ${detailTab===id?"active":""}" data-detail-tab="${id}">${label}</button>`).join("")}</div>
      <div id="device-tab-content"></div>`;
    renderDeviceTab();
  }
  function renderDeviceTab(){
    const d=selectedDevice,el=$("#device-tab-content");
    if (!d || !el) return;
    const deviceCommands=commands.filter(c=>c.device_id===d.id);
    const deviceNetwork=networkEvents.filter(e=>e.device_id===d.id);
    if(detailTab==="screen"){
      const latest=captures[0];
      el.innerHTML=`<div class="detail-grid"><section class="panel"><header class="panel-head"><div><h2 class="panel-title">Capturas del dispositivo</h2><p class="panel-caption">Imágenes recibidas mediante MediaProjection</p></div><button class="btn primary small" data-action="capture">${ICO.camera} Capturar ahora</button></header><div class="panel-body"><div class="screen-frame">${captureUrl?`<img src="${esc(captureUrl)}" alt="Última captura del dispositivo" style="max-width:100%;max-height:70vh">`:'<div class="empty-state">No hay capturas disponibles.</div>'}</div><div class="screen-caption"><span>${latest?dateTime(latest.taken_at):"Sin capturas"}</span><span class="mono">${latest?`${latest.width ?? "?"} × ${latest.height ?? "?"}`:"—"}</span></div></div></section><aside class="detail-side"><section class="info-card"><h3>Resumen del equipo</h3><div class="info-pair"><span>Estado</span><strong>${statusLabels[d.status]}</strong></div><div class="info-pair"><span>Dirección de red</span><strong class="mono">${esc(d.ip || "—")}</strong></div><div class="info-pair"><span>Identificador</span><strong class="mono">${esc(d.install_id)}</strong></div><div class="info-pair"><span>Última actividad</span><strong>${esc(d.last)}</strong></div></section><section class="info-card"><h3>Modo visor</h3><p class="form-note">Mantiene polling rápido mientras permanezcas en esta ficha. La ventana se renueva cada 15 segundos.</p><button class="btn subtle" data-action="watch">${watching?"Desactivar modo visor":"Activar modo visor"}</button><div class="info-pair"><span>Capturas registradas</span><strong>${captures.length}</strong></div></section></aside></div>`;
    }else if(detailTab==="operations"){
      el.innerHTML=`<div class="detail-grid"><section class="form-panel"><h2>Control remoto</h2><p class="page-subtitle" style="margin-bottom:16px">Las acciones se envían al agente mediante FCM o polling y quedan registradas con su ACK.</p><form id="operation-form" class="operation-form"><div class="field"><label for="operation-type">Acción</label><select id="operation-type"><option value="ping">Comprobar conexión</option><option value="dump">Volcar interfaz</option><option value="text">Escribir texto</option><option value="tap">Pulsar coordenadas</option><option value="net">Enviar eventos de red</option></select></div><div class="field" id="operation-payload"></div><button class="btn primary" type="submit">Enviar comando →</button><p class="form-note">El estado pendiente o entregado no implica ejecución. El resultado aparece cuando el agente responde.</p></form></section><section class="form-panel"><h2>Operaciones recientes</h2><div class="command-list">${deviceCommands.map(commandCard).join("")||'<div class="empty-state">No hay operaciones recientes para este equipo.</div>'}</div></section></div>`;
      const typeSelect=$("#operation-type"),payloadField=$("#operation-payload");
      const updatePayload=()=>{payloadField.innerHTML=typeSelect.value==="text"?'<label for="operation-text">Texto</label><textarea id="operation-text" required></textarea>':typeSelect.value==="tap"?'<label for="operation-x">Coordenada X</label><input id="operation-x" type="number" required value="0"><label for="operation-y">Coordenada Y</label><input id="operation-y" type="number" required value="0">':'';};
      typeSelect.addEventListener("change",updatePayload);updatePayload();
      $("#operation-form").addEventListener("submit",async e=>{e.preventDefault();const type=typeSelect.value;const payload=type==="text"?{text:$("#operation-text").value}:type==="tap"?{x:Number($("#operation-x").value),y:Number($("#operation-y").value)}:{};await sendCommand(type,payload);});
    }else if(detailTab==="connectivity"){
      el.innerHTML=`<div class="event-grid"><div class="event-stat"><span>Eventos de conectividad</span><strong>${deviceNetwork.length}</strong></div><div class="event-stat"><span>Registros DNS</span><strong>${deviceNetwork.filter(e=>e.protocol==="dns").length}</strong></div><div class="event-stat"><span>SNI / QUIC</span><strong>${deviceNetwork.filter(e=>e.protocol!=="dns").length}</strong></div></div><section class="panel"><header class="panel-head"><div><h2 class="panel-title">Eventos recientes</h2><p class="panel-caption">Actividad de red reportada por ${esc(d.name)}</p></div><span class="badge">DATOS DEL AGENTE</span></header>${networkTable(deviceNetwork)}</section>`;
    }else{
      el.innerHTML=`<section class="panel"><header class="panel-head"><div><h2 class="panel-title">Historial de operaciones</h2><p class="panel-caption">Estados y resultados asociados a ${esc(d.name)}</p></div></header>${commandTable(deviceCommands)}</section>`;
    }
  }

  function commandCard(c){return `<article class="command-card"><div class="command-card-head"><strong>${esc(c.action)}</strong><span class="command-state ${c.state==="Fallido"||c.state==="Expirado"?"error":""}">${esc(c.state)}</span></div><p>${esc(c.id)} · ${esc(c.time)} · ${esc(c.result)}</p></article>`;}
  function commandTable(rows){return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Referencia</th><th>Equipo</th><th>Operación</th><th>Hora</th><th>Estado</th><th>Resultado</th></tr></thead><tbody>${rows.map(c=>`<tr><td class="mono">${esc(c.id)}</td><td>${esc(c.device)}</td><td>${esc(c.action)}</td><td class="mono">${esc(c.time)}</td><td><span class="badge ${c.state==="Confirmado"?"green":c.state==="Fallido"||c.state==="Expirado"?"red":""}">${esc(c.state)}</span></td><td>${esc(c.result)}</td></tr>`).join("")||'<tr><td colspan="6" class="empty-state">Sin registros.</td></tr>'}</tbody></table></div>`;}
  function networkTable(rows){return `<div class="table-wrap"><table class="data-table"><thead><tr><th>Hora</th><th>Equipo</th><th>Tipo</th><th>Destino</th><th>Dirección</th><th>Resultado</th></tr></thead><tbody>${rows.map(e=>`<tr><td class="mono">${esc(e.time)}</td><td>${esc(e.device)}</td><td><span class="badge">${esc(e.protocol)}</span></td><td>${esc(e.host)}</td><td class="mono">${esc(e.destination)}</td><td><span class="badge green">${esc(e.result)}</span></td></tr>`).join("")||'<tr><td colspan="6" class="empty-state">Sin eventos de red.</td></tr>'}</tbody></table></div>`;}

  function renderActivity(){
    breadcrumb.textContent="Actividad técnica";
    const tabs=[["observations","Observaciones web"],["network","Eventos de red"],["history","Operaciones"]];
    view.innerHTML=pageHead("REGISTROS / 02","Actividad técnica","Consulta las observaciones web/iOS, los eventos de red y los comandos enviados a los dispositivos.")+
      `<div class="tabs">${tabs.map(([id,label])=>`<button class="tab-button ${activityTab===id?"active":""}" data-activity-tab="${id}">${label}</button>`).join("")}</div><div id="activity-content"></div>`;
    renderActivityTab();
  }
  function renderActivityTab(){
    const el=$("#activity-content");
    if(activityTab==="observations"){
      el.innerHTML=`<div class="split-layout"><section class="panel"><header class="panel-head"><div><h2 class="panel-title">Observaciones web</h2><p class="panel-caption">Fingerprints, direcciones IP y agentes de usuario recibidos</p></div><span class="badge">${observations.length} REGISTROS</span></header><div class="table-wrap"><table class="data-table"><thead><tr><th>Referencia</th><th>Hora</th><th>Tipo</th><th>Destino</th><th>Equipo</th><th>Estado</th></tr></thead><tbody>${observations.map(o=>`<tr data-observation="${o.id}"><td class="mono">${o.id}</td><td class="mono">${o.time}</td><td>${esc(o.type)}</td><td>${esc(o.target)}</td><td>${esc(o.device)}</td><td><span class="badge green">${o.status}</span></td></tr>`).join("")||'<tr><td colspan="6" class="empty-state">Sin observaciones.</td></tr>'}</tbody></table></div></section><aside class="observation-panel" id="observation-detail">${observations.length?observationDetail(observations[0]):'<div class="empty-state">Sin detalle disponible.</div>'}</aside></div>`;
    }else if(activityTab==="network"){
      el.innerHTML=`<section class="panel"><header class="panel-head"><div><h2 class="panel-title">Eventos de conectividad</h2><p class="panel-caption">DNS, SNI y rechazo QUIC reportados por los agentes</p></div><span class="badge">DATOS DEL AGENTE</span></header>${networkTable(networkEvents)}</section>`;
    }else{
      el.innerHTML=`<section class="panel"><header class="panel-head"><div><h2 class="panel-title">Historial de operaciones</h2><p class="panel-caption">Seguimiento de comandos, entregas, ACK y errores</p></div></header>${commandTable(commands)}</section>`;
    }
  }
  function observationDetail(o){
    if (!o) return '<div class="empty-state">Sin detalle disponible.</div>';
    const printable = value => typeof value === "object" && value !== null ? JSON.stringify(value) : value;
    return `<h3>Detalle de observación</h3><div class="eyebrow">${esc(o.id)}</div><div class="divider"></div>${Object.entries({Equipo:o.device,Tipo:o.type,Destino:o.target,Dirección:o.ip,Navegador:o.browser,Hora:o.time,Estado:o.status,...o.details}).map(([k,v])=>`<div class="observation-pair"><span>${esc(k)}</span><strong>${esc(printable(v))}</strong></div>`).join("")}`;
  }

  function renderCampaign(){
    breadcrumb.textContent="Campaña y configuración";
    const cfg=campaign?.config || {};
    view.innerHTML=pageHead("ADMINISTRACIÓN / 03","Campaña y configuración","Gestiona el enrolamiento, los intervalos de polling, la observación DNS y los límites de telemetría de la campaña activa.")+
      `<div class="campaign-grid"><section class="form-panel"><h2>Configuración operativa</h2><form id="campaign-form"><div class="field"><label for="campaign-name">Nombre de la campaña</label><input id="campaign-name" value="${esc(campaign?.name)}" required></div><div class="config-grid"><div class="field"><label for="campaign-quic">Modo UDP/443</label><select id="campaign-quic"><option value="reject" ${cfg.quic_mode==="reject"?"selected":""}>Rechazar QUIC</option><option value="relay" ${cfg.quic_mode==="relay"?"selected":""}>Relay</option></select></div><div class="field"><label for="campaign-idle">Polling en reposo (seg.)</label><input id="campaign-idle" type="number" min="5" max="3600" value="${cfg.idle_poll_s ?? 300}"></div><div class="field"><label for="campaign-watch">Polling en visor (seg.)</label><input id="campaign-watch" type="number" min="1" max="25" value="${cfg.watch_poll_s ?? 2}"></div><div class="field"><label for="campaign-ttl">Duración del visor (seg.)</label><input id="campaign-ttl" type="number" min="5" max="300" value="${cfg.watch_ttl_s ?? 30}"></div><div class="field"><label for="campaign-max">Máximo de eventos</label><input id="campaign-max" type="number" min="1" max="100000" value="${cfg.max_net_events ?? 5000}"></div></div><label class="field"><input id="campaign-dns" type="checkbox" ${cfg.dns_qr?"checked":""}><span>Registrar respuestas DNS</span></label><label class="field"><input id="campaign-active" type="checkbox" ${campaign?.active?"checked":""}><span>Campaña activa</span></label><button class="btn primary" type="submit">Guardar configuración</button><p class="form-note">Los cambios se guardan en Supabase y se distribuyen mediante la configuración de la campaña.</p></form></section><aside class="detail-side"><section class="info-card"><h3>Estado de la campaña</h3><div class="info-pair"><span>Estado</span><strong>${campaign?.active?"Activa":"Inactiva"}</strong></div><div class="info-pair"><span>Dispositivos vinculados</span><strong>${devices.length}</strong></div><div class="info-pair"><span>Plataforma</span><strong>Android</strong></div><div class="info-pair"><span>Secretos registrados</span><strong>${secrets.length}</strong></div></section><section class="info-card"><h3>Secretos de enrolamiento</h3>${secrets.map(s=>`<div class="info-pair"><span>${esc(s.note || "Secreto")}</span><strong class="mono">${esc(String(s.secret_hash).slice(0,16))}…</strong></div>`).join("")||'<p class="form-note">No se pudieron consultar los secretos.</p>'}<p class="form-note">El APK contiene el secreto de campaña; cada instalación recibe después su propio token de dispositivo.</p></section></aside></div>`;
    $("#campaign-form").addEventListener("submit",async e=>{e.preventDefault();try{const updated=await updateCampaign(campaign.id,{name:$("#campaign-name").value.trim(),active:$("#campaign-active").checked,config:{...cfg,quic_mode:$("#campaign-quic").value,idle_poll_s:Number($("#campaign-idle").value),watch_poll_s:Number($("#campaign-watch").value),watch_ttl_s:Number($("#campaign-ttl").value),max_net_events:Number($("#campaign-max").value),dns_qr:$("#campaign-dns").checked}});campaign=updated;showToast("Configuración guardada.");renderCampaign();}catch(err){showToast("No se pudo guardar: "+errorText(err));}});
  }

  function navigate(route){location.hash=route;}
  function render(){
    const route=(location.hash||"#overview").slice(1);
    if (route !== "device") stopWatching();
    $$(".nav-link").forEach(a=>a.classList.toggle("active",a.dataset.route===route || (route==="device"&&a.dataset.route==="devices")));
    if(route==="devices")renderDevices();
    else if(route==="activity")renderActivity();
    else if(route==="campaign")renderCampaign();
    else if(route==="device")renderDevice();
    else renderOverview();
  }
  document.addEventListener("click",e=>{
    const route=e.target.closest("[data-route-button]");
    if(route){navigate("#"+route.dataset.routeButton);return;}
    const nav=e.target.closest("[data-route]");
    if(nav){e.preventDefault();navigate("#"+nav.dataset.route);$("#sidebar").classList.remove("open");return;}
    const row=e.target.closest("[data-device]");
    if(row){
      selectedDevice=devices.find(d=>d.id===row.dataset.device)||null;
      detailTab="screen";
      captures=[];captureUrl=null;lastCaptureSignature="";
      navigate("#device");
      loadCaptures().then(renderDeviceTab).catch(err=>showToast("No se pudieron cargar las capturas: "+errorText(err)));
      return;
    }
    const tab=e.target.closest("[data-detail-tab]");
    if(tab){detailTab=tab.dataset.detailTab;renderDevice();return;}
    const atab=e.target.closest("[data-activity-tab]");
    if(atab){activityTab=atab.dataset.activityTab;renderActivity();return;}
    const obs=e.target.closest("[data-observation]");
    if(obs){const item=observations.find(o=>o.id===obs.dataset.observation);$("#observation-detail").innerHTML=observationDetail(item);return;}
    const action=e.target.closest("[data-action]")?.dataset.action;
    if(action==="refresh")refreshData();
    if(action==="capture")sendCommand("capture");
    if(action==="watch"){
      if (watching) { stopWatching(); renderDeviceTab(); }
      else startWatching();
    }
    if(action==="rename")openRename();
  });
  function openRename(){
    const backdrop=$("#modal-backdrop");$("#modal-title").textContent="Editar etiqueta del equipo";
    $("#modal-body").innerHTML=`<p>Cambia la etiqueta visible del dispositivo en la consola.</p><div class="field"><label for="rename-device">Nombre del equipo</label><input id="rename-device" value="${esc(selectedDevice.name)}"></div><div class="title-actions" style="margin-top:15px"><button class="btn subtle" id="rename-cancel">Cancelar</button><button class="btn primary" id="rename-save">Guardar etiqueta</button></div>`;
    backdrop.classList.remove("hidden");
    $("#rename-cancel").onclick=()=>backdrop.classList.add("hidden");
    $("#rename-save").onclick=async()=>{try{const name=$("#rename-device").value.trim();await renameDevice(selectedDevice.id,name||null);selectedDevice.name=name||selectedDevice.model;backdrop.classList.add("hidden");renderDevice();showToast("Etiqueta actualizada.");}catch(err){showToast("No se pudo renombrar: "+errorText(err));}};
  }
  $("#modal-close").addEventListener("click",()=>$("#modal-backdrop").classList.add("hidden"));
  $("#modal-backdrop").addEventListener("click",e=>{if(e.target.id==="modal-backdrop")e.currentTarget.classList.add("hidden");});
  $("#mobile-menu").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
  const teleClock=$("#tele-clock");
  if(teleClock){const tick=()=>teleClock.textContent=new Date().toLocaleTimeString("es-PE",{hour12:false});tick();setInterval(tick,1000);}
  window.addEventListener("hashchange",()=>refreshData(false));
  if(!location.hash)history.replaceState(null,"","#overview");
  refreshData();
  setInterval(()=>refreshData(false),15000);
})();
