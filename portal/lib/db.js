// Capa de datos: TODAS las consultas a Supabase viven acá. No toca el DOM.
// Firma pública estable (ver docs/INTERFAZ.md): listDevices, getDevice,
// listCommands, listCaptures, listNetEvents, listObservations, pushCommand,
// setWatching.
import { getClient, getSession, FUNCTIONS_BASE, MOCK } from './sb.js';

const nowIso = () => new Date().toISOString();
const ago = (s) => new Date(Date.now() - s * 1000).toISOString();

// ── Mock (?mock=1): datos falsos, cero red ────────────────────────────────
const MOCK_CAMPAIGN = {
  id: 'camp-mock',
  name: 'piloto',
  active: true,
  config: {
    dns_qr: true,
    quic_mode: 'reject',
    idle_poll_s: 300,
    watch_poll_s: 2,
    watch_ttl_s: 30,
    max_net_events: 5000,
  },
};

const MOCK_DEVICES = [
  {
    id: 'dev-mock-1',
    campaign_id: 'camp-mock',
    install_id: 'a1b2c3d4e5f6',
    label: 'Pixel de prueba',
    model: 'Pixel 8',
    android: 14,
    app_version: '0.3.0',
    status: 'live',
    last_seen: ago(20),
    last_ip: '190.0.0.10',
    watching_until: null,
    fcm_token: 'fcm-mock',
    created_at: ago(86400),
  },
  {
    id: 'dev-mock-2',
    campaign_id: 'camp-mock',
    install_id: 'f6e5d4c3b2a1',
    label: 'Moto viejo',
    model: 'Moto G(60)',
    android: 13,
    app_version: '0.2.9',
    status: 'live',
    last_seen: ago(9 * 60),
    last_ip: '190.0.0.11',
    watching_until: null,
    fcm_token: null,
    created_at: ago(172800),
  },
  {
    id: 'dev-mock-3',
    campaign_id: 'camp-mock',
    install_id: '001122334455',
    label: 'Samsung perdido',
    model: 'SM-A546E',
    android: 14,
    app_version: '0.3.0',
    status: 'live',
    last_seen: ago(40 * 60),
    last_ip: '190.0.0.12',
    watching_until: null,
    fcm_token: 'fcm-mock',
    created_at: ago(259200),
  },
  {
    id: 'dev-mock-4',
    campaign_id: 'camp-mock',
    install_id: '998877665544',
    label: 'Revocado',
    model: 'Redmi Note 12',
    android: 13,
    app_version: '0.2.8',
    status: 'revoked',
    last_seen: ago(3 * 3600),
    last_ip: '190.0.0.13',
    watching_until: null,
    fcm_token: null,
    created_at: ago(345600),
  },
];

const MOCK_CAPTURES = [
  {
    id: 'cap-mock-1',
    device_id: 'dev-mock-1',
    path: 'mock/cap-1.png',
    taken_at: ago(120),
    width: 1080,
    height: 2400,
    bytes: 184320,
    sha256: 'a'.repeat(64),
  },
  {
    id: 'cap-mock-2',
    device_id: 'dev-mock-1',
    path: 'mock/cap-2.png',
    taken_at: ago(600),
    width: 1080,
    height: 2400,
    bytes: 176128,
    sha256: 'b'.repeat(64),
  },
  {
    id: 'cap-mock-3',
    device_id: 'dev-mock-2',
    path: 'mock/cap-3.png',
    taken_at: ago(900),
    width: 1080,
    height: 2400,
    bytes: 165000,
    sha256: 'c'.repeat(64),
  },
];

const MOCK_COMMANDS = [
  {
    id: 'cmd-mock-1',
    device_id: 'dev-mock-1',
    type: 'capture',
    payload: {},
    state: 'acked',
    created_by: 'mock-op',
    created_at: ago(125),
    served_at: ago(124),
    acked_at: ago(123),
    expires_at: ago(5),
    result: { path: 'mock/cap-1.png', width: 1080, height: 2400 },
  },
  {
    id: 'cmd-mock-2',
    device_id: 'dev-mock-1',
    type: 'capture',
    payload: {},
    state: 'failed',
    created_by: 'mock-op',
    created_at: ago(700),
    served_at: ago(699),
    acked_at: ago(698),
    expires_at: ago(580),
    result: { reason: 'no_projection', needs_consent: true },
  },
  {
    id: 'cmd-mock-3',
    device_id: 'dev-mock-2',
    type: 'ping',
    payload: {},
    state: 'expired',
    created_by: 'mock-op',
    created_at: ago(400),
    served_at: null,
    acked_at: null,
    expires_at: ago(280),
    result: null,
  },
  {
    id: 'cmd-mock-4',
    device_id: 'dev-mock-1',
    type: 'dump',
    payload: {},
    state: 'failed',
    created_by: 'mock-op',
    created_at: ago(900),
    served_at: ago(899),
    acked_at: ago(898),
    expires_at: ago(780),
    result: { reason: 'raro_xyz' },
  },
];

const MOCK_NET = [
  { id: 1, device_id: 'dev-mock-1', ts: ago(30), proto: 'dns', host: 'example.com', sni: null, qtype: 'A', qr_flag: true, bytes: 64, dst_port: 53 },
  { id: 2, device_id: 'dev-mock-1', ts: ago(28), proto: 'sni', host: 'example.com', sni: 'example.com', qtype: null, qr_flag: false, bytes: 512, dst_port: 443 },
  { id: 3, device_id: 'dev-mock-1', ts: ago(25), proto: 'udp443_reject', host: null, sni: null, qtype: null, qr_flag: false, bytes: 0, dst_port: 443 },
  { id: 4, device_id: 'dev-mock-1', ts: ago(20), proto: 'dns', host: 'example.com', sni: null, qtype: 'AAAA', qr_flag: false, bytes: 72, dst_port: 53 },
  { id: 5, device_id: 'dev-mock-1', ts: ago(18), proto: 'sni', host: 'cdn.example.com', sni: 'cdn.example.com', qtype: null, qr_flag: false, bytes: 480, dst_port: 443 },
];

const MOCK_FP = {
  canvas: 'a1b2c3d4e5f6',
  webglVendor: 'Google Inc. (ARM)',
  webglRenderer: 'Mali-G715',
  webglParams: '16384|16384|16384,16384',
  webglVersion: 'webgl2',
  webglError: null,
  webglExt: '42:1a2b3c4d',
  fonts: ['Arial', 'Courier New', 'Georgia'],
  ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
  lang: 'es-AR',
  langs: 'es-AR,es,en',
  plat: 'Linux armv8l',
  tz: 'America/Argentina/Buenos_Aires',
  tzOffset: 180,
  hc: 8,
  dm: 8,
  scr: '1080x2400',
  scrAvail: '1080x2400',
  dpr: 2.625,
  colorDepth: 24,
  touch: 5,
  dark: true,
  reduced: false,
  plugins: '0:',
  cookies: true,
  inWebview: false,
  spoof: false,
  vw: 412,
  vh: 915,
  ts: ago(60),
  ref: null,
  localId: '11111111-2222-3333-4444-555555555555',
  localIdSeen: true,
  audio: '124.04347527516074',
  uaData: { platform: 'Android', mobile: true, brands: 'Chromium/126,Google Chrome/126' },
  storage: 123456789,
};

const MOCK_OBS = [
  {
    id: 1,
    kind: 'web',
    fingerprint: MOCK_FP,
    ip: '190.0.0.20',
    asn: 7303,
    ua: MOCK_FP.ua,
    device_id: null,
    created_at: ago(60),
    target: 'link',
  },
  {
    id: 2,
    kind: 'web',
    fingerprint: { ...MOCK_FP, ts: ago(300) },
    ip: '190.0.0.20',
    asn: 7303,
    ua: MOCK_FP.ua,
    device_id: null,
    created_at: ago(300),
    target: 'link',
  },
  {
    id: 3,
    kind: 'ios',
    fingerprint: {
      ...MOCK_FP,
      webglVendor: 'WebKit',
      webglRenderer: 'WebKit',
      ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
      plat: 'iPhone',
      localId: null,
      localIdSeen: false,
      audio: null,
      uaData: null,
      storage: null,
    },
    ip: null,
    asn: null,
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
    device_id: null,
    created_at: ago(900),
    target: 'archivo',
  },
];

const MOCK_SECRETS = [
  {
    campaign_id: 'camp-mock',
    secret_hash: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
    valid_from: ago(86400),
    valid_until: null,
    note: 'piloto v1',
  },
];

const mockState = {
  devices: MOCK_DEVICES.map((d) => ({ ...d })),
  captures: MOCK_CAPTURES.map((c) => ({ ...c })),
  commands: MOCK_COMMANDS.map((c) => ({ ...c })),
  net: MOCK_NET.map((e) => ({ ...e })),
  obs: MOCK_OBS.map((o) => ({ ...o })),
  campaign: { ...MOCK_CAMPAIGN, config: { ...MOCK_CAMPAIGN.config } },
  secrets: MOCK_SECRETS.map((s) => ({ ...s })),
  watching: {},
};

// ?mock=1&empty=1 → campaña sin dispositivos, para revisar el vacío que enseña.
if (new URLSearchParams(location.search).get('empty') === '1') {
  mockState.devices = [];
}

function mockTick() {
  const now = Date.now();
  for (const c of mockState.commands) {
    if (c.state === 'pending' && now - new Date(c.created_at).getTime() > 1200) {
      c.state = 'served';
      c.served_at = nowIso();
    }
    if (c.state === 'served' && now - new Date(c.served_at).getTime() > 340) {
      c.state = 'acked';
      c.acked_at = nowIso();
      if (c.type === 'capture') {
        const path = `mock/cap-${c.id}.png`;
        c.result = { path, width: 1080, height: 2400 };
        mockState.captures.unshift({
          id: `cap-${c.id}`,
          device_id: c.device_id,
          path,
          taken_at: nowIso(),
          width: 1080,
          height: 2400,
          bytes: 180000,
          sha256: 'd'.repeat(64),
        });
      } else {
        c.result = { ok: true };
      }
    }
  }
  for (const d of mockState.devices) {
    const until = mockState.watching[d.id];
    d.watching_until = until && until > now ? new Date(until).toISOString() : null;
  }
}

const MOCK_SVG = (label) =>
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="270" height="600" viewBox="0 0 270 600">` +
      `<rect width="270" height="600" fill="#0d0d10"/>` +
      `<rect x="12" y="12" width="246" height="576" rx="18" fill="#17171c" stroke="#ff3548" stroke-opacity=".4"/>` +
      `<text x="135" y="300" fill="#e8e8ee" font-family="monospace" font-size="16" text-anchor="middle">${label}</text>` +
      `</svg>`,
  );

// ── Helpers reales ────────────────────────────────────────────────────────
async function sb() {
  return getClient();
}

function unwrap({ data, error }) {
  if (error) throw new Error(error.message || String(error));
  return data;
}

// ── Campaña ───────────────────────────────────────────────────────────────
export async function getActiveCampaign() {
  if (MOCK) return { ...mockState.campaign, config: { ...mockState.campaign.config } };
  const client = await sb();
  const { data, error } = await client
    .from('campaigns')
    .select('id,name,active,config')
    .eq('active', true)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  // Si la RLS/grant de campaigns no está aplicada, la consola sigue operando
  // con los dispositivos (que sí traen campaign_id).
  if (error) return null;
  return data;
}

export async function updateCampaign(id, patch) {
  if (MOCK) {
    Object.assign(mockState.campaign, patch);
    return { ...mockState.campaign };
  }
  const client = await sb();
  return unwrap(
    await client.from('campaigns').update(patch).eq('id', id).select('id,name,active,config').single(),
  );
}

export async function listSecrets(campaignId) {
  if (MOCK) return mockState.secrets.map((s) => ({ ...s }));
  if (!campaignId) return [];
  const client = await sb();
  const { data, error } = await client
    .from('campaign_secrets')
    .select('campaign_id,secret_hash,valid_from,valid_until,note')
    .eq('campaign_id', campaignId)
    .order('valid_from', { ascending: false });
  if (error) return [];
  return data ?? [];
}

// ── Dispositivos ──────────────────────────────────────────────────────────
export async function listDevices(campaignId) {
  if (MOCK) {
    mockTick();
    return mockState.devices
      .filter((d) => d.campaign_id === campaignId)
      .map((d) => ({ ...d }));
  }
  const client = await sb();
  let q = client
    .from('devices')
    .select(
      'id,campaign_id,install_id,label,model,android,app_version,status,last_seen,last_ip,watching_until,fcm_token,created_at',
    )
    .order('last_seen', { ascending: false, nullsFirst: false });
  if (campaignId) q = q.eq('campaign_id', campaignId);
  return unwrap(await q);
}

export async function getDevice(id) {
  if (MOCK) {
    mockTick();
    const d = mockState.devices.find((x) => x.id === id);
    return d ? { ...d } : null;
  }
  const client = await sb();
  return unwrap(
    await client
      .from('devices')
      .select(
        'id,campaign_id,install_id,label,model,android,app_version,status,last_seen,last_ip,watching_until,fcm_token,created_at',
      )
      .eq('id', id)
      .maybeSingle(),
  );
}

export async function renameDevice(id, label) {
  if (MOCK) {
    const d = mockState.devices.find((x) => x.id === id);
    if (d) d.label = label;
    return;
  }
  const client = await sb();
  unwrap(await client.from('devices').update({ label }).eq('id', id));
}

export async function revokeDevice(id) {
  if (MOCK) {
    const d = mockState.devices.find((x) => x.id === id);
    if (d) {
      d.status = 'revoked';
      d.token_hash = null;
    }
    return;
  }
  const client = await sb();
  unwrap(await client.from('devices').update({ status: 'revoked', token_hash: null }).eq('id', id));
}

// ── Comandos ──────────────────────────────────────────────────────────────
export async function listCommands(deviceId, limit = 50) {
  if (MOCK) {
    mockTick();
    return mockState.commands
      .filter((c) => c.device_id === deviceId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, limit)
      .map((c) => ({ ...c }));
  }
  const client = await sb();
  return unwrap(
    await client
      .from('commands')
      .select('id,device_id,type,payload,state,created_by,created_at,served_at,acked_at,expires_at,result')
      .eq('device_id', deviceId)
      .order('created_at', { ascending: false })
      .limit(limit),
  );
}

export async function pushCommand(deviceId, type, payload = {}) {
  if (MOCK) {
    mockTick();
    const cmd = {
      id: `cmd-${Date.now()}`,
      device_id: deviceId,
      type,
      payload,
      state: 'pending',
      created_by: 'mock-op',
      created_at: nowIso(),
      served_at: null,
      acked_at: null,
      expires_at: new Date(Date.now() + 120000).toISOString(),
      result: null,
    };
    mockState.commands.unshift(cmd);
    const dev = mockState.devices.find((d) => d.id === deviceId);
    return { command_id: cmd.id, pushed: Boolean(dev?.fcm_token) };
  }
  const session = await getSession();
  const res = await fetch(`${FUNCTIONS_BASE}/push`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${session?.access_token ?? ''}`,
    },
    body: JSON.stringify({ device_id: deviceId, type, payload }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `push ${res.status}`);
  return body;
}

export async function setWatching(deviceId, seconds = 30) {
  if (MOCK) {
    mockState.watching[deviceId] = Date.now() + seconds * 1000;
    return;
  }
  const client = await sb();
  unwrap(await client.rpc('mark_watching', { p_device: deviceId, p_seconds: seconds }));
}

// ── Capturas ──────────────────────────────────────────────────────────────
export async function listCaptures(deviceId, limit = 20) {
  if (MOCK) {
    mockTick();
    return mockState.captures
      .filter((c) => c.device_id === deviceId)
      .sort((a, b) => new Date(b.taken_at) - new Date(a.taken_at))
      .slice(0, limit)
      .map((c) => ({ ...c }));
  }
  const client = await sb();
  return unwrap(
    await client
      .from('captures')
      .select('id,device_id,path,taken_at,width,height,bytes,sha256')
      .eq('device_id', deviceId)
      .order('taken_at', { ascending: false })
      .limit(limit),
  );
}

// Última captura por dispositivo (para las miniaturas de la grilla).
export async function listLatestCaptures(deviceIds) {
  if (MOCK) {
    mockTick();
    const out = {};
    for (const c of mockState.captures) {
      if (!deviceIds.includes(c.device_id)) continue;
      if (!out[c.device_id] || new Date(c.taken_at) > new Date(out[c.device_id].taken_at)) {
        out[c.device_id] = { ...c };
      }
    }
    return out;
  }
  if (!deviceIds.length) return {};
  const client = await sb();
  const ids = [...new Set(deviceIds)];
  // Una consulta acotada por dispositivo: un límite global podía ocultar la
  // última captura de otros dispositivos cuando uno tenía muchas recientes.
  const results = await Promise.all(ids.map(async (id) => {
    const rows = unwrap(
      await client
        .from('captures')
        .select('id,device_id,path,taken_at,width,height,bytes')
        .eq('device_id', id)
        .order('taken_at', { ascending: false })
        .limit(1),
    );
    return [id, rows?.[0] ?? null];
  }));
  const out = {};
  for (const [id, row] of results) {
    if (row) out[id] = row;
  }
  return out;
}

// URLs firmadas con caché por expiración. Fallback: createSignedUrl de a una.
const signedCache = new Map();

export async function signedUrl(path, ttl = 60) {
  if (!path) return null;
  if (MOCK) return MOCK_SVG(path.split('/').pop() || 'captura');
  const hit = signedCache.get(path);
  if (hit && hit.exp > Date.now() + 5000) return hit.url;
  const client = await sb();
  const { data, error } = await client.storage.from('captures').createSignedUrl(path, ttl);
  if (error || !data?.signedUrl) return null;
  signedCache.set(path, { url: data.signedUrl, exp: Date.now() + ttl * 1000 });
  return data.signedUrl;
}

export async function signedUrls(paths, ttl = 60) {
  const out = {};
  const missing = [];
  for (const p of paths) {
    const hit = signedCache.get(p);
    if (hit && hit.exp > Date.now() + 5000) out[p] = hit.url;
    else missing.push(p);
  }
  if (MOCK) {
    for (const p of missing) out[p] = MOCK_SVG(p.split('/').pop() || 'captura');
    return out;
  }
  if (missing.length) {
    const client = await sb();
    const { data, error } = await client.storage.from('captures').createSignedUrls(missing, ttl);
    if (!error && Array.isArray(data)) {
      for (const row of data) {
        if (row.signedUrl) {
          out[row.path] = row.signedUrl;
          signedCache.set(row.path, { url: row.signedUrl, exp: Date.now() + ttl * 1000 });
        }
      }
    }
    for (const p of missing) {
      if (!out[p]) {
        const u = await signedUrl(p, ttl);
        if (u) out[p] = u;
      }
    }
  }
  return out;
}

// ── Tráfico ───────────────────────────────────────────────────────────────
export async function listNetEvents(deviceId, limit = 200) {
  if (MOCK) {
    mockTick();
    return mockState.net
      .filter((e) => e.device_id === deviceId)
      .sort((a, b) => new Date(b.ts) - new Date(a.ts))
      .slice(0, limit)
      .map((e) => ({ ...e }));
  }
  const client = await sb();
  return unwrap(
    await client
      .from('net_events')
      .select('id,device_id,ts,proto,host,sni,qtype,qr_flag,bytes,dst_port')
      .eq('device_id', deviceId)
      .order('ts', { ascending: false })
      .limit(limit),
  );
}

// ── Observaciones ─────────────────────────────────────────────────────────
export async function listObservations(limit = 500) {
  if (MOCK) {
    mockTick();
    return mockState.obs
      .slice()
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, limit)
      .map((o) => ({ ...o }));
  }
  const client = await sb();
  return unwrap(
    await client
      .from('observations')
      .select('id,kind,fingerprint,ip,asn,ua,device_id,created_at,target')
      .order('created_at', { ascending: false })
      .limit(limit),
  );
}
