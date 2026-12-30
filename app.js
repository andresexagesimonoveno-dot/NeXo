// Router por hash, sesión y arranque. Único lugar que conoce las rutas.
import { STRINGS } from './lib/strings.js';
import { getSession, signIn, signOut, isOp, onAuthChange } from './lib/sb.js';
import { getActiveCampaign } from './lib/db.js';
import { esc } from './lib/fmt.js';
import * as devicesView from './views/devices.js';
import * as deviceView from './views/device.js';
import * as webView from './views/web.js';
import * as campaignView from './views/campaign.js';

const ROUTES = [
  { re: /^#\/devices\/?$/, view: devicesView, nav: 'devices' },
  { re: /^#\/device\/([^/]+)\/?$/, view: deviceView, nav: 'devices', params: (m) => ({ id: decodeURIComponent(m[1]) }) },
  { re: /^#\/web\/?$/, view: webView, nav: 'web' },
  { re: /^#\/campaign\/?$/, view: campaignView, nav: 'campaign' },
];

const $ = (id) => document.getElementById(id);
let current = null;
let campaign = null;
let session = null;
let booted = false;

function setHeader() {
  $('brand-name').textContent = STRINGS.name;
  $('brand-sub').textContent = STRINGS.subtitle;
  document.title = `${STRINGS.name} // ${STRINGS.subtitle} — ${STRINGS.tagline}`;
  $('nav-devices').textContent = STRINGS.nav.devices;
  $('nav-web').textContent = STRINGS.nav.web;
  $('nav-campaign').textContent = STRINGS.nav.campaign;
}

function showLogin(message = '') {
  $('login').classList.remove('hidden');
  $('app').classList.add('hidden');
  $('logout').classList.add('hidden');
  $('who').textContent = '';
  $('login-msg').textContent = message;
  $('login-msg').className = 'status' + (message ? ' bad' : '');
}

function showApp() {
  $('login').classList.add('hidden');
  $('app').classList.remove('hidden');
  $('logout').classList.remove('hidden');
  $('who').textContent = session?.user?.email ?? 'operador';
}

function parseRoute() {
  const hash = location.hash || '#/devices';
  for (const r of ROUTES) {
    const m = hash.match(r.re);
    if (m) return { route: r, params: r.params ? r.params(m) : {} };
  }
  return { route: ROUTES[0], params: {} };
}

function setNav(nav) {
  document.querySelectorAll('.nav a').forEach((a) => {
    a.classList.toggle('on', a.dataset.nav === nav);
  });
}

async function renderRoute() {
  if (!session) return;
  const { route, params } = parseRoute();
  if (current) {
    current.destroy?.();
    current = null;
  }
  setNav(route.nav);
  const viewEl = $('view');
  viewEl.innerHTML = '';
  try {
    current = route.view.mount(viewEl, {
      params,
      campaign,
      navigate: (hash) => {
        if (location.hash === hash) renderRoute();
        else location.hash = hash;
      },
    });
  } catch (err) {
    console.error(err);
    viewEl.innerHTML = `<div class="empty-state">Error al montar la vista: ${esc(err.message)}</div>`;
  }
}

async function bootApp() {
  if (booted) return;
  booted = true;
  try {
    campaign = await getActiveCampaign();
  } catch (err) {
    console.error(err);
    campaign = null;
  }
  showApp();
  if (!location.hash) history.replaceState(null, '', '#/devices');
  await renderRoute();
}

async function boot() {
  setHeader();
  $('login-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const email = $('login-email').value.trim();
    const password = $('login-pass').value;
    $('login-submit').disabled = true;
    $('login-submit').textContent = STRINGS.login.checking;
    $('login-msg').textContent = '';
    try {
      const { session: s, error } = await signIn(email, password);
      if (error) {
        $('login-msg').textContent = error.message || STRINGS.login.invalid;
        $('login-msg').className = 'status bad';
        return;
      }
      if (!isOp(s)) {
        await signOut();
        $('login-msg').textContent = STRINGS.login.notOp;
        $('login-msg').className = 'status bad';
        return;
      }
      session = s;
      await bootApp();
    } finally {
      $('login-submit').disabled = false;
      $('login-submit').textContent = STRINGS.login.submit;
    }
  });

  $('logout').addEventListener('click', async () => {
    await signOut();
    session = null;
    booted = false;
    if (current) {
      current.destroy?.();
      current = null;
    }
    $('view').innerHTML = '';
    showLogin();
  });

  window.addEventListener('hashchange', () => {
    if (session) renderRoute();
  });

  const s = await getSession();
  if (s && isOp(s)) {
    session = s;
    await bootApp();
  } else if (s && !isOp(s)) {
    showLogin(STRINGS.login.notOp);
  } else {
    showLogin();
  }

  onAuthChange((next) => {
    if (!next) {
      session = null;
      booted = false;
      showLogin();
    }
  });
}

boot();
