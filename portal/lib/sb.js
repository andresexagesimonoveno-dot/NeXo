// Cliente Supabase, sesión y guard is_op. Único lugar que conoce la URL/key.
// En modo mock (?mock=1) no se importa supabase-js ni se hace ninguna request.
export const SUPABASE_URL = 'https://gmctdalicudzlztimvun.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_nJL_eX-nLizps8Lj3ykG3g_rX3oxPQN';
export const FUNCTIONS_BASE = `${SUPABASE_URL}/functions/v1`;

export const MOCK = new URLSearchParams(location.search).get('mock') === '1';

let clientPromise = null;

export function getClient() {
  if (MOCK) return Promise.resolve(null);
  if (!clientPromise) {
    clientPromise = import('https://esm.sh/@supabase/supabase-js@2').then(({ createClient }) =>
      createClient(SUPABASE_URL, SUPABASE_KEY),
    );
  }
  return clientPromise;
}

export function isOp(session) {
  return session?.user?.app_metadata?.nexo_role === 'op';
}

const MOCK_SESSION = {
  access_token: 'mock-token',
  user: { id: 'mock-op', email: 'operador@mock', app_metadata: { nexo_role: 'op' } },
};

// ?mock=1&norole=1 → sesión sin nexo_role, para revisar el banner de no-operador.
if (new URLSearchParams(location.search).get('norole') === '1') {
  MOCK_SESSION.user.app_metadata = {};
}

export async function getSession() {
  if (MOCK) return MOCK_SESSION;
  const sb = await getClient();
  const { data } = await sb.auth.getSession();
  return data.session ?? null;
}

export async function signIn(email, password) {
  if (MOCK) return { session: MOCK_SESSION, error: null };
  const sb = await getClient();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  return { session: data?.session ?? null, error };
}

export async function signOut() {
  if (MOCK) return;
  const sb = await getClient();
  await sb.auth.signOut();
}

export async function onAuthChange(cb) {
  if (MOCK) return () => {};
  const sb = await getClient();
  const { data } = sb.auth.onAuthStateChange((_event, session) => cb(session));
  return () => data.subscription.unsubscribe();
}
