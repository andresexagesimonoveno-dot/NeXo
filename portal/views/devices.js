// Tarjetas de dispositivos (#/devices). No consulta Supabase: usa lib/db.js.
import { listDevices, listLatestCaptures, signedUrls, pushCommand, renameDevice } from '../lib/db.js';
import { poll } from '../lib/poll.js';
import { esc, relTime, clock, ip, shortId } from '../lib/fmt.js';
import { STRINGS } from '../lib/strings.js';

const LIVE_MS = 6 * 60 * 1000;
const SLOW_MS = 15 * 60 * 1000;

export function deviceStatus(d, now = Date.now()) {
  if (d.status === 'revoked') return { key: 'revoked', label: 'revocado' };
  if (d.watching_until && new Date(d.watching_until).getTime() > now) {
    return { key: 'watching', label: 'transmitiendo' };
  }
  const seen = d.last_seen ? new Date(d.last_seen).getTime() : 0;
  if (!seen) return { key: 'lost', label: 'perdido' };
  const age = now - seen;
  if (age <= LIVE_MS) return { key: 'live', label: 'en línea' };
  if (age <= SLOW_MS) return { key: 'slow', label: 'demorado' };
  return { key: 'lost', label: 'perdido' };
}

export function statusChip(d, now = Date.now()) {
  const s = deviceStatus(d, now);
  return `<span class="chip chip-${s.key}"><i class="dot"></i>${s.label}</span>`;
}

export function mount(root, ctx) {
  const campaign = ctx.campaign;
  let devices = [];
  let thumbs = {};
  let query = '';
  let lastRefresh = null;
  let destroyed = false;

  root.innerHTML = `
    <section class="view-head dashboard-head">
      <div class="dashboard-head-main">
        <div class="dashboard-head-copy">
          <span class="eyebrow dashboard-eyebrow">NEXO / BLACKHAT — OPERATIONS</span>
          <h1 class="dashboard-title">Centro de operaciones</h1>
          <p class="dashboard-description">${esc(campaign?.name ?? 'Campaña')} <span>/</span> Supervisión del inventario y actividad del laboratorio.</p>
        </div>
        <div class="dashboard-command-stamp" aria-label="Entorno de laboratorio uno">
          <span class="dashboard-stamp-label">ENVIRONMENT</span>
          <strong>LAB <i>01</i></strong>
          <span class="dashboard-stamp-status"><i></i> MONITORING</span>
        </div>
      </div>
      <div class="dashboard-controls">
        <div class="counters" id="dev-counters" aria-live="polite"></div>
        <div class="head-tools">
          <label class="dashboard-search" for="dev-search">
            <span>BUSCAR EQUIPO</span>
            <input id="dev-search" class="search" type="search" placeholder="Nombre, modelo, IP o ID…" aria-label="Buscar dispositivos">
          </label>
          <span class="dashboard-refresh" id="dev-refresh">Actualizando…</span>
        </div>
      </div>
    </section>
    <section class="dashboard-inventory">
      <div class="dashboard-section-heading">
        <div>
          <span class="eyebrow">ASSET INVENTORY / 01</span>
          <h2>Dispositivos</h2>
          <p>Selecciona un equipo para consultar su actividad, capturas y controles.</p>
        </div>
        <span class="dashboard-section-meta">AUTHORIZED DEVICES</span>
      </div>
      <div class="legend" aria-label="Leyenda de estados">
        <span class="chip chip-live"><i class="dot"></i>en línea</span>
        <span class="chip chip-slow"><i class="dot"></i>demorado</span>
        <span class="chip chip-lost"><i class="dot"></i>perdido</span>
        <span class="chip chip-watching"><i class="dot"></i>transmitiendo</span>
        <span class="chip chip-revoked"><i class="dot"></i>revocado</span>
      </div>
      <div id="dev-grid" class="dev-grid"></div>
    </section>
  `;

  const grid = root.querySelector('#dev-grid');
  const counters = root.querySelector('#dev-counters');
  const refreshEl = root.querySelector('#dev-refresh');
  const searchEl = root.querySelector('#dev-search');

  searchEl.addEventListener('input', () => {
    query = searchEl.value.trim().toLowerCase();
    render();
  });

  grid.addEventListener('click', async (ev) => {
    const card = ev.target.closest('.dev-card');
    if (!card) return;
    const id = card.dataset.id;

    const capBtn = ev.target.closest('[data-action="capture"]');
    if (capBtn) {
      ev.stopPropagation();
      capBtn.disabled = true;
      capBtn.textContent = 'Enviando…';
      try {
        const res = await pushCommand(id, 'capture', {});
        capBtn.textContent = res.pushed ? 'Enviado' : 'Encolado (sin FCM)';
        if (!res.pushed) {
          const note = card.querySelector('.dev-note');
          if (note) note.textContent = STRINGS.noFcm;
        }
        setTimeout(() => {
          if (!destroyed) {
            capBtn.disabled = false;
            capBtn.textContent = 'Capturar';
          }
        }, 2500);
      } catch (err) {
        capBtn.textContent = 'Error';
        capBtn.title = err.message;
        setTimeout(() => {
          if (!destroyed) {
            capBtn.disabled = false;
            capBtn.textContent = 'Capturar';
          }
        }, 2500);
      }
      return;
    }

    const labelBtn = ev.target.closest('[data-action="rename"]');
    if (labelBtn) {
      ev.stopPropagation();
      startRename(card, id);
      return;
    }

    ctx.navigate(`#/device/${id}`);
  });

  function startRename(card, id) {
    const holder = card.querySelector('.dev-label');
    const current = devices.find((d) => d.id === id)?.label ?? '';
    const input = document.createElement('input');
    input.className = 'inline-edit';
    input.value = current;
    input.setAttribute('aria-label', 'Renombrar dispositivo');
    holder.replaceWith(input);
    input.focus();
    input.select();
    let done = false;
    const finish = async (save) => {
      if (done) return;
      done = true;
      const value = input.value.trim();
      if (save && value !== current) {
        try {
          await renameDevice(id, value || null);
          const d = devices.find((x) => x.id === id);
          if (d) d.label = value || null;
        } catch (err) {
          console.error(err);
        }
      }
      render();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') finish(true);
      if (e.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));
  }

  function render() {
    const now = Date.now();
    const list = devices
      .filter((d) => {
        if (!query) return true;
        return `${d.label ?? ''} ${d.model ?? ''} ${d.last_ip ?? ''} ${d.id}`
          .toLowerCase()
          .includes(query);
      })
      .slice()
      .sort((a, b) => {
        const ar = a.status === 'revoked' ? 1 : 0;
        const br = b.status === 'revoked' ? 1 : 0;
        if (ar !== br) return ar - br;
        return new Date(b.last_seen ?? 0) - new Date(a.last_seen ?? 0);
      });

    const live = devices.filter((d) => deviceStatus(d, now).key === 'live').length;
    const slow = devices.filter((d) => deviceStatus(d, now).key === 'slow').length;
    const lost = devices.filter((d) => deviceStatus(d, now).key === 'lost').length;
    const watching = devices.filter((d) => deviceStatus(d, now).key === 'watching').length;
    const revoked = devices.filter((d) => deviceStatus(d, now).key === 'revoked').length;
    counters.innerHTML =
      `<span class="counter counter-total"><strong>${devices.length}</strong> equipos</span>` +
      `<span class="counter counter-live"><strong>${live}</strong> en línea</span>` +
      `<span class="counter counter-watching"><strong>${watching}</strong> transmitiendo</span>` +
      `<span class="counter counter-slow"><strong>${slow}</strong> demorados</span>` +
      `<span class="counter counter-lost"><strong>${lost}</strong> perdidos</span>` +
      `<span class="counter counter-revoked"><strong>${revoked}</strong> revocados</span>`;

    if (!devices.length) {
      grid.innerHTML = `<div class="empty-state">${esc(STRINGS.emptyDevices)}</div>`;
      return;
    }
    if (!list.length) {
      grid.innerHTML = `<div class="empty-state">Ningún dispositivo coincide con la búsqueda.</div>`;
      return;
    }

    grid.innerHTML = list
      .map((d) => {
        const st = deviceStatus(d, now);
        const thumb = thumbs[d.id];
        const name = d.label || d.model || shortId(d.id);
        return `
          <article class="dev-card" data-id="${esc(d.id)}" tabindex="0" role="link" aria-label="${esc(name)}">
            <header class="dev-card-head">
              <button class="dev-label" data-action="rename" title="Renombrar">${esc(name)}</button>
              ${statusChip(d, now)}
            </header>
            <div class="dev-meta">${esc(d.model ?? '—')} · Android ${esc(d.android ?? '?')} · v${esc(d.app_version ?? '?')}</div>
            <div class="dev-meta muted">${esc(relTime(d.last_seen, now))} · ${esc(ip(d.last_ip))}</div>
            <div class="dev-thumb">${
              thumb
                ? `<img src="${esc(thumb)}" alt="Última captura de ${esc(name)}" loading="lazy">`
                : `<span class="muted small">sin captura</span>`
            }</div>
            <div class="dev-foot">
              <button class="btn primary" data-action="capture">Capturar</button>
              <span class="dev-note muted small">${d.fcm_token ? '' : esc(STRINGS.noFcm)}</span>
            </div>
          </article>`;
      })
      .join('');
  }

  async function refresh() {
    const rows = await listDevices(campaign?.id ?? null);
    if (destroyed) return;
    devices = rows ?? [];
    const ids = devices.map((d) => d.id);
    const latest = await listLatestCaptures(ids);
    const paths = Object.values(latest).map((c) => c.path);
    const urls = await signedUrls(paths, 60);
    if (destroyed) return;
    thumbs = {};
    for (const [id, c] of Object.entries(latest)) {
      if (urls[c.path]) thumbs[id] = urls[c.path];
    }
    lastRefresh = new Date();
    refreshEl.textContent = `actualizado ${clock(lastRefresh.toISOString())}`;
    render();
  }

  const p = poll(refresh, 5000);
  render();

  return {
    destroy() {
      destroyed = true;
      p.stop();
    },
  };
}
