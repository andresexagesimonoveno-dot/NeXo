// Campaña (#/campaign): nombre, active, config editable y secretos.
// No consulta Supabase: usa lib/db.js.
import { getActiveCampaign, updateCampaign, listSecrets } from '../lib/db.js';
import { esc, absTime, clock } from '../lib/fmt.js';

const CONFIG_FIELDS = [
  ['quic_mode', 'reject | relay', 'Rechazar UDP/443 (reject) o relayarlo (relay).'],
  ['idle_poll_s', 'número', 'Segundos entre polls en reposo (respaldo sin FCM).'],
  ['watch_poll_s', 'número', 'Segundos entre polls en modo visor.'],
  ['watch_ttl_s', 'número', 'Segundos que dura la ventana de observación.'],
  ['dns_qr', 'true | false', 'Incluir query/response DNS en net_events.'],
  ['max_net_events', 'número', 'Tope de eventos de red por dispositivo.'],
];

export function mount(root, ctx) {
  let campaign = ctx.campaign;
  let secrets = [];
  let destroyed = false;
  let rotate = null;

  root.innerHTML = `
    <section class="view-head">
      <div>
        <h2 class="view-title">Campaña</h2>
        <div class="small muted" id="camp-sub">—</div>
      </div>
    </section>
    <div class="campaign-grid">
      <section class="panel">
        <h3>Datos</h3>
        <label class="field-label" for="camp-name">Nombre</label>
        <input id="camp-name" class="input" type="text" value="${esc(campaign?.name ?? '')}">
        <label class="check" style="margin-top:12px">
          <input id="camp-active" type="checkbox" ${campaign?.active ? 'checked' : ''}>
          <span>Activa</span>
        </label>
        <h3 style="margin-top:20px">Config</h3>
        <div class="config-grid" id="camp-config"></div>
        <div class="row" style="margin-top:14px">
          <button class="btn primary" id="camp-save">Guardar campaña</button>
          <span class="small muted" id="camp-status" role="status" aria-live="polite"></span>
        </div>
      </section>
      <section class="panel">
        <h3>Secretos de enrolamiento</h3>
        <div class="table-wrap">
          <table class="dense">
            <thead><tr><th>hash</th><th>desde</th><th>hasta</th><th>nota</th></tr></thead>
            <tbody id="secrets-body"></tbody>
          </table>
        </div>
        <div class="row" style="margin-top:14px">
          <button class="btn" id="rotate-btn">Rotar secreto</button>
        </div>
        <div id="rotate-box" class="rotate-box hidden"></div>
      </section>
    </div>
  `;

  const subEl = root.querySelector('#camp-sub');
  const configEl = root.querySelector('#camp-config');
  const statusEl = root.querySelector('#camp-status');
  const secretsBody = root.querySelector('#secrets-body');
  const rotateBox = root.querySelector('#rotate-box');

  function renderConfig() {
    const cfg = campaign?.config ?? {};
    configEl.innerHTML = CONFIG_FIELDS.map(([key, hint, desc]) => {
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
    }).join('');
  }

  function renderSecrets() {
    if (!secrets.length) {
      secretsBody.innerHTML = '<tr><td colspan="4">Sin secretos.</td></tr>';
      return;
    }
    secretsBody.innerHTML = secrets
      .map(
        (s) => `
          <tr>
            <td class="mono">${esc(String(s.secret_hash).slice(0, 16))}…</td>
            <td class="mono">${esc(absTime(s.valid_from))}</td>
            <td class="mono">${esc(s.valid_until ? absTime(s.valid_until) : 'vigente')}</td>
            <td>${esc(s.note ?? '—')}</td>
          </tr>`,
      )
      .join('');
  }

  function renderRotate() {
    if (!rotate) {
      rotateBox.classList.add('hidden');
      rotateBox.innerHTML = '';
      return;
    }
    rotateBox.classList.remove('hidden');
    rotateBox.innerHTML = `
      <div class="small muted">Secreto generado (guardalo en el APK / build). SHA-256 para insertar en <span class="mono">campaign_secrets</span>:</div>
      <div class="mono rotate-secret">${esc(rotate.secret)}</div>
      <div class="mono rotate-hash">${esc(rotate.hash)}</div>
      <pre class="mono sql-block">${esc(rotate.sql)}</pre>
      <div class="row">
        <button class="btn ghost" id="rotate-copy">Copiar SQL</button>
        <button class="btn ghost" id="rotate-close">Cerrar</button>
      </div>
    `;
    rotateBox.querySelector('#rotate-copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(rotate.sql);
        rotateBox.querySelector('#rotate-copy').textContent = 'Copiado';
      } catch {
        rotateBox.querySelector('#rotate-copy').textContent = 'No se pudo copiar';
      }
    };
    rotateBox.querySelector('#rotate-close').onclick = () => {
      rotate = null;
      renderRotate();
    };
  }

  async function generateSecret() {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    const secret = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
    const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
    const sql =
      `insert into public.campaign_secrets (campaign_id, secret_hash, note)\n` +
      `select id, '${hash}', 'rotado ${new Date().toISOString().slice(0, 10)}'\n` +
      `  from public.campaigns where name = '${String(campaign?.name ?? '').replace(/'/g, "''")}';\n\n` +
      `update public.campaign_secrets\n` +
      `   set valid_until = now() + interval '48 hours'\n` +
      ` where campaign_id = (select id from public.campaigns where name = '${String(campaign?.name ?? '').replace(/'/g, "''")}')\n` +
      `   and valid_until is null\n` +
      `   and secret_hash <> '${hash}';`;
    rotate = { secret, hash, sql };
    renderRotate();
  }

  root.querySelector('#camp-save').addEventListener('click', async () => {
    const name = root.querySelector('#camp-name').value.trim();
    const active = root.querySelector('#camp-active').checked;
    const config = { ...(campaign?.config ?? {}) };
    configEl.querySelectorAll('[data-cfg]').forEach((inp) => {
      const key = inp.dataset.cfg;
      if (inp.tagName === 'SELECT') config[key] = inp.value === 'true';
      else if (key === 'quic_mode') config[key] = inp.value;
      else config[key] = Number(inp.value);
    });
    statusEl.textContent = 'Guardando…';
    try {
      const updated = await updateCampaign(campaign.id, { name, active, config });
      campaign = updated;
      if (ctx.campaign) Object.assign(ctx.campaign, updated);
      statusEl.textContent = 'Guardado ' + clock(new Date().toISOString());
      renderConfig();
    } catch (err) {
      statusEl.textContent = 'Error: ' + err.message;
    }
  });

  root.querySelector('#rotate-btn').addEventListener('click', generateSecret);

  async function refresh() {
    const camp = await getActiveCampaign();
    if (destroyed) return;
    if (camp) {
      campaign = camp;
      if (ctx.campaign) Object.assign(ctx.campaign, camp);
    }
    const secs = campaign?.id ? await listSecrets(campaign.id) : [];
    if (destroyed) return;
    secrets = secs ?? [];
    subEl.textContent = campaign
      ? `${campaign.name ?? '—'} · ${campaign.active ? 'activa' : 'inactiva'}`
      : 'sin acceso a campaigns (revisar grants)';
    renderConfig();
    renderSecrets();
  }

  refresh();

  return {
    destroy() {
      destroyed = true;
    },
  };
}
