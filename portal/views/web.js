// Observaciones web/iOS (#/web). No consulta Supabase: usa lib/db.js.
import { listObservations } from '../lib/db.js';
import { poll } from '../lib/poll.js';
import { esc, relTime, absTime, clock, ip, uaShort, fmtNum } from '../lib/fmt.js';
import { STRINGS } from '../lib/strings.js';

const GROUP_MODES = [
  ['ip', 'por IP'],
  ['localId', 'por localId'],
  ['fp', 'por huella'],
];

function fpCount(fp) {
  if (!fp || typeof fp !== 'object') return 0;
  return Object.keys(fp).length;
}

function fpHash(fp) {
  const s = JSON.stringify(fp ?? {});
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  return (h >>> 0).toString(16);
}

function groupKey(o, mode) {
  const fp = o.fingerprint || {};
  if (mode === 'localId') return fp.localId ? `lid:${fp.localId}` : `ip:${o.ip ?? 'null'}`;
  if (mode === 'fp') return `fp:${fpHash(fp)}`;
  return `ip:${o.ip ?? 'null'}`;
}

export function mount(root, ctx) {
  let observations = [];
  let groupMode = 'ip';
  let selectedId = null;
  let destroyed = false;
  let lastRefresh = null;

  root.innerHTML = `
    <section class="view-head">
      <div>
        <h2 class="view-title">Visitas web</h2>
        <div class="counters" id="web-counters"></div>
      </div>
      <div class="head-tools">
        <div class="segmented" role="group" aria-label="Agrupar visitas">
          ${GROUP_MODES.map(
            ([k, label]) =>
              `<button data-group="${k}" class="${k === groupMode ? 'on' : ''}">${label}</button>`,
          ).join('')}
        </div>
        <button class="btn ghost" id="web-refresh">Actualizar</button>
        <span class="muted small" id="web-refresh-time">—</span>
      </div>
    </section>
    <div class="ios-note small">${esc(STRINGS.iosNote)}</div>
    <div class="web-layout">
      <div class="table-wrap web-table-wrap">
        <table class="dense web-table">
          <thead>
            <tr>
              <th>hora</th><th>kind</th><th>target</th><th>IP</th><th>UA</th><th>campos</th><th>visitante</th>
            </tr>
          </thead>
          <tbody id="web-body"></tbody>
        </table>
      </div>
      <aside id="web-panel" class="side-panel hidden" aria-label="Detalle de la visita"></aside>
    </div>
  `;

  const body = root.querySelector('#web-body');
  const counters = root.querySelector('#web-counters');
  const refreshTime = root.querySelector('#web-refresh-time');
  const panel = root.querySelector('#web-panel');
  const layout = root.querySelector('.web-layout');

  root.querySelectorAll('[data-group]').forEach((btn) => {
    btn.addEventListener('click', () => {
      groupMode = btn.dataset.group;
      root.querySelectorAll('[data-group]').forEach((b) => b.classList.toggle('on', b === btn));
      render();
    });
  });
  root.querySelector('#web-refresh').addEventListener('click', () => refresh());

  body.addEventListener('click', (ev) => {
    const row = ev.target.closest('tr[data-id]');
    if (!row) return;
    selectedId = Number(row.dataset.id);
    render();
  });

  panel.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-action="close-panel"]')) {
      selectedId = null;
      render();
    }
  });

  function render() {
    const now = Date.now();
    const uniqueVisitors = new Set(observations.map((o) => groupKey(o, 'localId'))).size;
    counters.innerHTML =
      `<span class="counter">${fmtNum(observations.length)} visitas</span>` +
      `<span class="counter">${fmtNum(uniqueVisitors)} visitantes únicos</span>`;

    const groups = new Map();
    for (const o of observations) {
      const key = groupKey(o, groupMode);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o);
    }
    const rows = [...groups.values()].map((items) => ({
      items,
      latest: items[0],
      count: items.length,
    }));
    rows.sort((a, b) => new Date(b.latest.created_at) - new Date(a.latest.created_at));

    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="7"><div class="empty-state">Sin observaciones todavía.</div></td></tr>';
    } else {
      body.innerHTML = rows
        .map(({ items, latest, count }) => {
          const fp = latest.fingerprint || {};
          const visitor =
            groupMode === 'localId'
              ? fp.localId
                ? String(fp.localId).slice(0, 8)
                : 'sin localId'
              : groupMode === 'fp'
                ? fpHash(fp)
                : ip(latest.ip);
          return `
            <tr data-id="${latest.id}" class="${latest.id === selectedId ? 'sel' : ''}">
              <td class="mono" title="${esc(absTime(latest.created_at))}">${esc(relTime(latest.created_at, now))}</td>
              <td><span class="chip chip-kind-${esc(latest.kind)}">${esc(latest.kind)}</span></td>
              <td><span class="chip chip-target">${esc(latest.target ?? '—')}</span></td>
              <td class="mono">${esc(ip(latest.ip))}</td>
              <td class="ua-cell" title="${esc(latest.ua ?? '')}">${esc(uaShort(latest.ua))}</td>
              <td class="mono">${fpCount(fp)}</td>
              <td class="mono">${esc(visitor)}${count > 1 ? ` <span class="chip chip-repeat">×${count}</span>` : ''}</td>
            </tr>`;
        })
        .join('');
    }

    renderPanel();
  }

  function renderPanel() {
    if (selectedId == null) {
      panel.classList.add('hidden');
      panel.innerHTML = '';
      layout.classList.remove('has-panel');
      return;
    }
    const obs = observations.find((o) => o.id === selectedId);
    if (!obs) {
      panel.classList.add('hidden');
      layout.classList.remove('has-panel');
      return;
    }
    const fp = obs.fingerprint || {};
    const entries = Object.entries(fp);
    panel.classList.remove('hidden');
    layout.classList.add('has-panel');
    panel.innerHTML = `
      <header class="side-panel-head">
        <div>
          <h3>Visita #${esc(obs.id)}</h3>
          <div class="small muted">${esc(absTime(obs.created_at))} · ${esc(obs.kind)} · ${esc(obs.target ?? '—')} · ${esc(ip(obs.ip))}</div>
        </div>
        <button class="btn ghost" data-action="close-panel" aria-label="Cerrar panel">×</button>
      </header>
      <div class="fp-grid">
        ${entries
          .map(([k, v]) => {
            const isNull = v === null || v === undefined;
            const val = isNull ? 'null' : typeof v === 'object' ? JSON.stringify(v) : String(v);
            return `
              <div class="fp-row ${isNull ? 'is-null' : ''}">
                <span class="fp-key mono">${esc(k)}</span>
                <span class="fp-val mono">${esc(val)}</span>
              </div>`;
          })
          .join('')}
      </div>
    `;
  }

  async function refresh() {
    const rows = await listObservations(500);
    if (destroyed) return;
    observations = rows ?? [];
    lastRefresh = new Date();
    refreshTime.textContent = `actualizado ${clock(lastRefresh.toISOString())}`;
    render();
  }

  const p = poll(refresh, 15000);
  render();

  return {
    destroy() {
      destroyed = true;
      p.stop();
    },
  };
}
