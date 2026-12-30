// Detalle de dispositivo (#/device/<id>): 4 pestañas, sin más.
// Pantalla · Control · Tráfico · Historial. No consulta Supabase: usa lib/db.js.
import {
  getDevice,
  listCaptures,
  listCommands,
  listNetEvents,
  pushCommand,
  setWatching,
  signedUrls,
  renameDevice,
  revokeDevice,
  updateCampaign,
} from '../lib/db.js';
import { poll } from '../lib/poll.js';
import { esc, relTime, absTime, clock, bytes, latency, ip, shortId } from '../lib/fmt.js';
import { failureText } from '../lib/reasons.js';
import { STRINGS } from '../lib/strings.js';
import { statusChip } from './devices.js';

const TERMINAL = new Set(['acked', 'failed', 'expired']);
const COMMAND_TYPES = ['capture', 'text', 'tap', 'dump', 'net', 'config', 'ping'];
const CONFIG_FIELDS = [
  ['quic_mode', 'reject | relay', 'Rechazar UDP/443 (reject) o relayarlo (relay).'],
  ['idle_poll_s', 'número', 'Segundos entre polls en reposo (respaldo sin FCM).'],
  ['watch_poll_s', 'número', 'Segundos entre polls en modo visor.'],
  ['watch_ttl_s', 'número', 'Segundos que dura la ventana de observación.'],
  ['dns_qr', 'true | false', 'Incluir query/response DNS en net_events.'],
  ['max_net_events', 'número', 'Tope de eventos de red por dispositivo.'],
];

export function mount(root, ctx) {
  const deviceId = ctx.params.id;
  const campaign = ctx.campaign;

  let device = null;
  let captures = [];
  let commands = [];
  let netEvents = [];
  let captureUrls = {};
  let activeTab = 'screen';
  let watching = false;
  let inFlight = new Set();
  let destroyed = false;
  let lastRefresh = null;
  let netFilterProto = '';
  let netFilterText = '';
  let expandedHosts = new Set();
  let tapPoint = null;
  let revokeConfirm = false;
  let renaming = false;
  let configDraft = null;
  let lastCapture = null;

  root.innerHTML = `
    <section class="view-head device-head">
      <div class="device-head-main">
        <button class="btn ghost back" data-action="back">← Dispositivos</button>
        <div class="device-title-wrap">
          <h2 class="view-title" id="dev-title">—</h2>
          <div class="device-sub" id="dev-sub"></div>
        </div>
      </div>
      <div class="device-head-actions">
        <button class="btn primary big" data-action="capture-now">Capturar ahora</button>
        <button class="btn ghost" data-action="rename">Renombrar</button>
        <button class="btn ghost danger" data-action="revoke">Revocar</button>
      </div>
    </section>
    <div id="revoke-confirm" class="inline-confirm hidden"></div>
    <div id="rename-box" class="inline-confirm hidden"></div>
    <nav class="tabs" role="tablist" aria-label="Secciones del dispositivo">
      <button role="tab" data-tab="screen" class="on">Pantalla</button>
      <button role="tab" data-tab="control">Control</button>
      <button role="tab" data-tab="traffic">Tráfico</button>
      <button role="tab" data-tab="history">Historial</button>
    </nav>
    <div id="tab-screen" class="tab-panel"></div>
    <div id="tab-control" class="tab-panel hidden"></div>
    <div id="tab-traffic" class="tab-panel hidden"></div>
    <div id="tab-history" class="tab-panel hidden"></div>
    <div id="lightbox" class="lightbox hidden" role="dialog" aria-modal="true" aria-label="Captura ampliada">
      <button class="lightbox-close" data-action="close-lightbox" aria-label="Cerrar (Esc)">×</button>
      <img id="lightbox-img" alt="Captura ampliada">
    </div>
  `;

  const titleEl = root.querySelector('#dev-title');
  const subEl = root.querySelector('#dev-sub');
  const revokeBox = root.querySelector('#revoke-confirm');
  const renameBox = root.querySelector('#rename-box');
  const lightbox = root.querySelector('#lightbox');
  const lightboxImg = root.querySelector('#lightbox-img');
  const panels = {
    screen: root.querySelector('#tab-screen'),
    control: root.querySelector('#tab-control'),
    traffic: root.querySelector('#tab-traffic'),
    history: root.querySelector('#tab-history'),
  };

  // ── Eventos de cabecera ────────────────────────────────────────────────
  root.addEventListener('click', (ev) => {
    const tabBtn = ev.target.closest('[data-tab]');
    if (tabBtn) {
      setTab(tabBtn.dataset.tab);
      return;
    }
    const action = ev.target.closest('[data-action]')?.dataset.action;
    if (!action) return;
    if (action === 'back') ctx.navigate('#/devices');
    if (action === 'capture-now') sendCommand('capture', {});
    if (action === 'rename') openRename();
    if (action === 'revoke') openRevoke();
    if (action === 'close-lightbox') closeLightbox();
  });

  document.addEventListener('keydown', onKeydown);
  function onKeydown(ev) {
    if (ev.key === 'Escape' && !lightbox.classList.contains('hidden')) closeLightbox();
  }

  function setTab(tab) {
    activeTab = tab;
    root.querySelectorAll('.tabs [data-tab]').forEach((b) => {
      b.classList.toggle('on', b.dataset.tab === tab);
      b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    });
    for (const [k, el] of Object.entries(panels)) el.classList.toggle('hidden', k !== tab);
    if (tab === 'traffic') {
      if (!trafficPoll) trafficPoll = poll(refreshTraffic, 5000);
      else trafficPoll.now();
    } else if (trafficPoll) {
      trafficPoll.stop();
      trafficPoll = null;
    }
    renderTab();
  }

  // ── Renombrar / revocar ────────────────────────────────────────────────
  function openRename() {
    renaming = true;
    revokeConfirm = false;
    revokeBox.classList.add('hidden');
    renameBox.classList.remove('hidden');
    renameBox.innerHTML = `
      <label class="small muted" for="rename-input">Nuevo nombre</label>
      <input id="rename-input" class="inline-edit" value="${esc(device?.label ?? '')}" maxlength="80">
      <button class="btn primary" data-action="rename-save">Guardar</button>
      <button class="btn ghost" data-action="rename-cancel">Cancelar</button>
    `;
    const input = renameBox.querySelector('#rename-input');
    input.focus();
    input.select();
    renameBox.querySelector('[data-action="rename-save"]').onclick = async () => {
      const value = input.value.trim();
      try {
        await renameDevice(deviceId, value || null);
        if (device) device.label = value || null;
      } catch (err) {
        console.error(err);
      }
      renaming = false;
      renameBox.classList.add('hidden');
      renderHeader();
    };
    renameBox.querySelector('[data-action="rename-cancel"]').onclick = () => {
      renaming = false;
      renameBox.classList.add('hidden');
    };
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') renameBox.querySelector('[data-action="rename-save"]').click();
      if (ev.key === 'Escape') renameBox.querySelector('[data-action="rename-cancel"]').click();
    });
  }

  function openRevoke() {
    revokeConfirm = true;
    renaming = false;
    renameBox.classList.add('hidden');
    revokeBox.classList.remove('hidden');
    revokeBox.innerHTML = `
      <span class="small">Revocar invalida el token del dispositivo: para volver a usarlo hay que <strong>re-enrolarlo</strong> desde la app (tocá «4. Activar enlace»).</span>
      <button class="btn danger" data-action="revoke-confirm">Confirmar revocación</button>
      <button class="btn ghost" data-action="revoke-cancel">Cancelar</button>
    `;
    revokeBox.querySelector('[data-action="revoke-confirm"]').onclick = async () => {
      try {
        await revokeDevice(deviceId);
        if (device) {
          device.status = 'revoked';
          device.token_hash = null;
        }
      } catch (err) {
        console.error(err);
      }
      revokeConfirm = false;
      revokeBox.classList.add('hidden');
      renderHeader();
      renderTab();
    };
    revokeBox.querySelector('[data-action="revoke-cancel"]').onclick = () => {
      revokeConfirm = false;
      revokeBox.classList.add('hidden');
    };
  }

  // ── Cabecera ───────────────────────────────────────────────────────────
  function renderHeader() {
    if (!device) {
      titleEl.textContent = 'Dispositivo';
      subEl.textContent = '';
      return;
    }
    const name = device.label || device.model || shortId(device.id);
    titleEl.textContent = name;
    subEl.innerHTML =
      `${statusChip(device)} ` +
      `<span class="muted small">${esc(device.model ?? '—')} · Android ${esc(device.android ?? '?')} · v${esc(device.app_version ?? '?')} · ${esc(ip(device.last_ip))} · ${esc(relTime(device.last_seen))}</span>`;
  }

  // ── Pantalla ───────────────────────────────────────────────────────────
  function renderScreen() {
    const el = panels.screen;
    const now = Date.now();
    const watchingActive = device?.watching_until && new Date(device.watching_until).getTime() > now;
    el.innerHTML = `
      <div class="screen-toolbar">
        <label class="check">
          <input type="checkbox" id="watch-toggle" ${watching ? 'checked' : ''}>
          <span>Modo visor</span>
        </label>
        <span class="muted small">${watching ? esc(STRINGS.watchingHint) : 'marcá para renovar la ventana de observación cada 15 s'}</span>
        ${watchingActive ? '<span class="chip chip-watching"><i class="dot"></i>transmitiendo</span>' : ''}
      </div>
      <div class="capture-grid" id="capture-grid">
        ${
          captures.length
            ? captures
                .map((c) => {
                  const url = captureUrls[c.path];
                  return `
                    <figure class="capture-card" data-path="${esc(c.path)}">
                      <button class="capture-open" data-action="open-capture" aria-label="Ampliar captura">
                        ${url ? `<img src="${esc(url)}" alt="Captura ${esc(absTime(c.taken_at))}" loading="lazy">` : '<span class="muted small">cargando…</span>'}
                      </button>
                      <figcaption>
                        <span>${esc(absTime(c.taken_at))}</span>
                        <span class="mono">${esc(c.width ?? '?')}×${esc(c.height ?? '?')}</span>
                        <span class="mono">${esc(bytes(c.bytes))}</span>
                      </figcaption>
                    </figure>`;
                })
                .join('')
            : '<div class="empty-state">Sin capturas todavía. Usá «Capturar ahora».</div>'
        }
      </div>
    `;
    const toggle = el.querySelector('#watch-toggle');
    toggle.addEventListener('change', () => {
      watching = toggle.checked;
      if (watching) startWatching();
      else stopWatching();
      renderScreen();
    });
    el.querySelectorAll('[data-action="open-capture"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const path = btn.closest('.capture-card').dataset.path;
        openLightbox(captureUrls[path]);
      });
    });
  }

  function openLightbox(url) {
    if (!url) return;
    lightboxImg.src = url;
    lightbox.classList.remove('hidden');
  }
  function closeLightbox() {
    lightbox.classList.add('hidden');
    lightboxImg.src = '';
  }

  // ── Modo visor: mark_watching cada 15 s ────────────────────────────────
  let watchPoll = null;
  function startWatching() {
    if (watchPoll) return;
    watchPoll = poll(async () => {
      await setWatching(deviceId, 30);
      await refreshMain();
    }, 15000);
  }
  function stopWatching() {
    if (watchPoll) {
      watchPoll.stop();
      watchPoll = null;
    }
  }

  // ── Control ────────────────────────────────────────────────────────────
  function renderControl() {
    const el = panels.control;
    const cfg = configDraft ?? campaign?.config ?? {};
    const last = lastCapture;
    el.innerHTML = `
      <div class="control-grid">
        <section class="panel">
          <h3>Enviar comando</h3>
          <label class="field-label" for="cmd-type">Tipo</label>
          <select id="cmd-type" class="select">
            ${COMMAND_TYPES.map((t) => `<option value="${t}">${t}</option>`).join('')}
          </select>
          <div id="cmd-form" class="cmd-form"></div>
          <button class="btn primary" id="cmd-send">Enviar comando</button>
          <div id="cmd-status" class="small muted" role="status" aria-live="polite"></div>
        </section>
        <section class="panel">
          <h3>Comandos recientes</h3>
          <div id="cmd-list" class="cmd-list"></div>
        </section>
      </div>
    `;
    const typeSel = el.querySelector('#cmd-type');
    const formEl = el.querySelector('#cmd-form');
    const statusEl = el.querySelector('#cmd-status');

    function renderForm() {
      const type = typeSel.value;
      if (type === 'text') {
        formEl.innerHTML = `
          <label class="field-label" for="cmd-text">Texto</label>
          <input id="cmd-text" class="input" type="text" placeholder="texto a escribir" autocomplete="off">
        `;
      } else if (type === 'tap') {
        formEl.innerHTML = `
          <div class="tap-row">
            <div><label class="field-label" for="cmd-x">x</label><input id="cmd-x" class="input" type="number" min="0" step="1" value="${tapPoint?.x ?? ''}"></div>
            <div><label class="field-label" for="cmd-y">y</label><input id="cmd-y" class="input" type="number" min="0" step="1" value="${tapPoint?.y ?? ''}"></div>
          </div>
          <div class="tap-preview">
            ${
              last && captureUrls[last.path]
                ? `<img id="tap-img" src="${esc(captureUrls[last.path])}" alt="Última captura: clic para tomar coordenadas">`
                : '<span class="muted small">Sin captura para elegir coordenadas.</span>'
            }
          </div>
          <div class="small muted">Clic en la captura para tomar x/y escalados a ${esc(last?.width ?? '?')}×${esc(last?.height ?? '?')}.</div>
        `;
        const img = formEl.querySelector('#tap-img');
        if (img && last) {
          img.addEventListener('click', (ev) => {
            const rect = img.getBoundingClientRect();
            const rx = (ev.clientX - rect.left) / rect.width;
            const ry = (ev.clientY - rect.top) / rect.height;
            const x = Math.round(rx * (last.width || img.naturalWidth || 1));
            const y = Math.round(ry * (last.height || img.naturalHeight || 1));
            tapPoint = { x, y };
            formEl.querySelector('#cmd-x').value = x;
            formEl.querySelector('#cmd-y').value = y;
          });
        }
      } else if (type === 'config') {
        formEl.innerHTML = `
          <div class="config-grid">
            ${CONFIG_FIELDS.map(([key, hint, desc]) => {
              const val = cfg[key];
              const isBool = typeof val === 'boolean' || key === 'dns_qr';
              return `
                <label class="config-field">
                  <span class="field-label">${key} <em class="muted">(${esc(hint)})</em></span>
                  ${
                    isBool
                      ? `<select class="select" data-cfg="${key}">
                           <option value="true" ${val === true ? 'selected' : ''}>true</option>
                           <option value="false" ${val === false ? 'selected' : ''}>false</option>
                         </select>`
                      : `<input class="input" data-cfg="${key}" type="${key === 'quic_mode' ? 'text' : 'number'}" value="${esc(val ?? '')}">`
                  }
                  <span class="small muted">${esc(desc)}</span>
                </label>`;
            }).join('')}
          </div>
        `;
      } else {
        formEl.innerHTML = `<div class="small muted">Sin campos para <span class="mono">${esc(type)}</span>.</div>`;
      }
    }

    typeSel.addEventListener('change', renderForm);
    renderForm();

    el.querySelector('#cmd-send').addEventListener('click', async () => {
      const type = typeSel.value;
      let payload = {};
      if (type === 'text') {
        const text = formEl.querySelector('#cmd-text')?.value ?? '';
        if (!text) {
          statusEl.textContent = 'Escribí un texto.';
          return;
        }
        payload = { text };
      } else if (type === 'tap') {
        const x = Number(formEl.querySelector('#cmd-x')?.value);
        const y = Number(formEl.querySelector('#cmd-y')?.value);
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
          statusEl.textContent = 'Completá x e y.';
          return;
        }
        payload = { x, y };
      } else if (type === 'config') {
        const next = { ...(campaign?.config ?? {}) };
        formEl.querySelectorAll('[data-cfg]').forEach((inp) => {
          const key = inp.dataset.cfg;
          const raw = inp.value;
          if (inp.tagName === 'SELECT') next[key] = raw === 'true';
          else if (key === 'quic_mode') next[key] = raw;
          else next[key] = Number(raw);
        });
        configDraft = next;
        payload = next;
        try {
          await updateCampaign(campaign.id, { config: next });
          if (campaign) campaign.config = next;
        } catch (err) {
          statusEl.textContent = 'Error guardando config: ' + err.message;
          return;
        }
      }
      await sendCommand(type, payload);
    });

    renderCommandList();
  }

  function renderCommandList() {
    const listEl = panels.control?.querySelector('#cmd-list');
    if (!listEl) return;
    if (!commands.length) {
      listEl.innerHTML = '<div class="empty-state">Sin comandos todavía.</div>';
      return;
    }
    listEl.innerHTML = commands
      .slice(0, 12)
      .map((c) => commandEntryHtml(c))
      .join('');
  }

  function commandEntryHtml(c) {
    const fail = failureText(c);
    const step1 = 'done';
    const step2 = c.served_at ? 'done' : c.state === 'expired' ? 'fail' : 'pending';
    const step3 = c.state === 'acked' ? 'done' : c.state === 'failed' || c.state === 'expired' ? 'fail' : 'pending';
    const lat2 = c.served_at ? ` (+${latency(c.created_at, c.served_at)})` : '';
    const lat3 = c.acked_at ? ` (+${latency(c.served_at ?? c.created_at, c.acked_at)})` : '';
    return `
      <article class="cmd-entry ${c.state}">
        <header class="cmd-entry-head">
          <span class="mono">${esc(c.type)}</span>
          <span class="chip chip-cmd-${esc(c.state)}">${esc(c.state)}</span>
          <span class="muted small">${esc(clock(c.created_at))}</span>
        </header>
        <div class="steps" aria-label="Progreso del comando">
          <span class="step ${step1}"><i></i>creado</span>
          <span class="step-line"></span>
          <span class="step ${step2}"><i></i>entregado${esc(lat2)}</span>
          <span class="step-line"></span>
          <span class="step ${step3}"><i></i>ejecutado${esc(lat3)}</span>
        </div>
        ${fail ? `<div class="cmd-fail">${esc(fail)}</div>` : ''}
        <details class="cmd-details">
          <summary>resultado</summary>
          <pre class="mono">${esc(JSON.stringify(c.result ?? {}, null, 2))}</pre>
        </details>
      </article>`;
  }

  // ── Tráfico ────────────────────────────────────────────────────────────
  function renderTraffic() {
    const el = panels.traffic;
    const filtered = netEvents.filter((e) => {
      if (netFilterProto && e.proto !== netFilterProto) return false;
      if (netFilterText) {
        const hay = `${e.host ?? ''} ${e.sni ?? ''} ${e.qtype ?? ''}`.toLowerCase();
        if (!hay.includes(netFilterText.toLowerCase())) return false;
      }
      return true;
    });
    const udpCount = netEvents.filter((e) => e.proto === 'udp443_reject').length;
    const dnsSni = filtered.filter((e) => e.proto === 'dns' || e.proto === 'sni');
    const groups = new Map();
    for (const e of dnsSni) {
      const host = e.host || e.sni || '(sin host)';
      if (!groups.has(host)) groups.set(host, { host, count: 0, last: e.ts, events: [] });
      const g = groups.get(host);
      g.count += 1;
      if (new Date(e.ts) > new Date(g.last)) g.last = e.ts;
      g.events.push(e);
    }
    const groupList = [...groups.values()].sort((a, b) => new Date(b.last) - new Date(a.last));

    el.innerHTML = `
      <div class="traffic-filters">
        <select id="net-proto" class="select" aria-label="Filtrar por protocolo">
          <option value="">todos los protocolos</option>
          <option value="dns" ${netFilterProto === 'dns' ? 'selected' : ''}>dns</option>
          <option value="sni" ${netFilterProto === 'sni' ? 'selected' : ''}>sni</option>
          <option value="udp443_reject" ${netFilterProto === 'udp443_reject' ? 'selected' : ''}>udp443_reject</option>
        </select>
        <input id="net-text" class="search" type="search" placeholder="Filtrar host / sni…" value="${esc(netFilterText)}" aria-label="Filtrar por texto">
      </div>
      <section class="panel udp-block">
        <div class="udp-number">${udpCount}</div>
        <div class="small muted">${esc(STRINGS.udpNote)}</div>
      </section>
      <section class="panel">
        <h3>DNS / SNI por host</h3>
        ${
          netEvents.length === 0
            ? `<div class="empty-state">${esc(STRINGS.netEmpty)}</div>`
            : groupList.length === 0
              ? '<div class="empty-state">Sin eventos con ese filtro.</div>'
              : `<div class="host-list">${groupList
                  .map((g) => {
                    const open = expandedHosts.has(g.host);
                    return `
                      <div class="host-row">
                        <button class="host-head" data-host="${esc(g.host)}" aria-expanded="${open}">
                          <span class="mono host-name">${esc(g.host)}</span>
                          <span class="chip">×${g.count}</span>
                          <span class="muted small">${esc(relTime(g.last))}</span>
                          <span class="muted small">${open ? '▾' : '▸'}</span>
                        </button>
                        ${
                          open
                            ? `<div class="host-events">${g.events
                                .map(
                                  (e) => `
                                    <div class="host-event ${e.qr_flag ? 'qr' : ''}">
                                      <span class="mono">${esc(e.proto)}</span>
                                      <span class="mono">${esc(e.sni || e.host || '—')}</span>
                                      <span class="muted small">${esc(e.qtype ?? '')}</span>
                                      <span class="muted small">${esc(clock(e.ts))}</span>
                                      ${e.qr_flag ? '<span class="chip chip-qr">QR</span>' : ''}
                                    </div>`,
                                )
                                .join('')}</div>`
                            : ''
                        }
                      </div>`;
                  })
                  .join('')}</div>`
        }
      </section>
    `;
    el.querySelector('#net-proto').addEventListener('change', (ev) => {
      netFilterProto = ev.target.value;
      renderTraffic();
    });
    el.querySelector('#net-text').addEventListener('input', (ev) => {
      netFilterText = ev.target.value;
      renderTraffic();
    });
    el.querySelectorAll('.host-head').forEach((btn) => {
      btn.addEventListener('click', () => {
        const host = btn.dataset.host;
        if (expandedHosts.has(host)) expandedHosts.delete(host);
        else expandedHosts.add(host);
        renderTraffic();
      });
    });
  }

  // ── Historial ──────────────────────────────────────────────────────────
  function renderHistory() {
    const el = panels.history;
    if (!commands.length) {
      el.innerHTML = '<div class="empty-state">Sin comandos en el historial.</div>';
      return;
    }
    el.innerHTML = `
      <div class="table-wrap">
        <table class="dense">
          <thead>
            <tr><th>hora</th><th>tipo</th><th>estado</th><th>creado→entregado</th><th>entregado→ejecutado</th><th>resultado</th></tr>
          </thead>
          <tbody>
            ${commands
              .slice(0, 50)
              .map((c) => {
                const fail = failureText(c);
                return `
                  <tr>
                    <td class="mono">${esc(absTime(c.created_at))}</td>
                    <td class="mono">${esc(c.type)}</td>
                    <td><span class="chip chip-cmd-${esc(c.state)}">${esc(c.state)}</span>${fail ? `<div class="small cmd-fail">${esc(fail)}</div>` : ''}</td>
                    <td class="mono">${esc(latency(c.created_at, c.served_at))}</td>
                    <td class="mono">${esc(latency(c.served_at ?? c.created_at, c.acked_at))}</td>
                    <td>
                      <details>
                        <summary>ver</summary>
                        <pre class="mono">${esc(JSON.stringify(c.result ?? {}, null, 2))}</pre>
                      </details>
                    </td>
                  </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderTab() {
    if (activeTab === 'screen') renderScreen();
    if (activeTab === 'control') {
      if (panels.control.querySelector('#cmd-list')) renderCommandList();
      else renderControl();
    }
    if (activeTab === 'traffic') {
      const focused = document.activeElement;
      if (focused && panels.traffic.contains(focused) && focused.id === 'net-text') return;
      renderTraffic();
    }
    if (activeTab === 'history') renderHistory();
  }

  // ── Envío de comandos ──────────────────────────────────────────────────
  async function sendCommand(type, payload) {
    const statusEl = panels.control?.querySelector('#cmd-status');
    if (statusEl) statusEl.textContent = 'Enviando…';
    try {
      const res = await pushCommand(deviceId, type, payload);
      inFlight.add(res.command_id);
      if (statusEl) {
        statusEl.textContent = res.pushed
          ? 'Comando enviado por FCM.'
          : 'Sin FCM: el comando quedó en la tabla y el agente lo levanta en su próximo poll (hasta 300 s).';
      }
      await refreshMain();
      mainPoll?.now();
    } catch (err) {
      if (statusEl) statusEl.textContent = 'Error: ' + err.message;
    }
  }

  // ── Refrescos ──────────────────────────────────────────────────────────
  async function refreshMain() {
    const [dev, caps, cmds] = await Promise.all([
      getDevice(deviceId),
      listCaptures(deviceId, 20),
      listCommands(deviceId, 50),
    ]);
    if (destroyed) return;
    device = dev;
    captures = caps ?? [];
    commands = cmds ?? [];
    lastCapture = captures[0] ?? null;
    const paths = captures.map((c) => c.path);
    const urls = await signedUrls(paths, 60);
    if (destroyed) return;
    captureUrls = urls;
    for (const c of commands) {
      if (TERMINAL.has(c.state)) inFlight.delete(c.id);
    }
    lastRefresh = new Date();
    renderHeader();
    renderTab();
  }

  async function refreshTraffic() {
    const rows = await listNetEvents(deviceId, 200);
    if (destroyed) return;
    netEvents = rows ?? [];
    if (activeTab === 'traffic') {
      const focused = document.activeElement;
      if (focused && panels.traffic.contains(focused) && focused.id === 'net-text') return;
      renderTraffic();
    }
  }

  let trafficPoll = null;
  const mainPoll = poll(refreshMain, () => {
    if (watching) return 2000;
    if (inFlight.size > 0) return 1500;
    return 5000;
  });

  return {
    destroy() {
      destroyed = true;
      mainPoll.stop();
      if (trafficPoll) trafficPoll.stop();
      stopWatching();
      document.removeEventListener('keydown', onKeydown);
    },
  };
}
