/* Autenticación de NEXO: Supabase Auth v2 (supabase.js 2.121.0, incluido en esta carpeta).
   Solo entran cuentas con app_metadata.nexo_role === "op".
   La clave es la publicable, hecha para el navegador. Nunca pongas aquí una service_role. */
(() => {
  const SUPABASE_URL = 'https://gmctdalicudzlztimvun.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_nJL_eX-nLizps8Lj3ykG3g_rX3oxPQN';

  const SESION = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`; // nombre por defecto de Supabase

  const SIN_CONEXION = 'Sin conexión con el servidor. Intenta otra vez.';
  const MENSAJES = {
    invalid_credentials: 'Correo o contraseña incorrectos.',
    email_not_confirmed: 'Falta confirmar este correo.',
    user_banned: 'Esta cuenta está suspendida.',
    over_request_rate_limit: 'Demasiados intentos. Espera un momento.'
  };
  const explicar = error => {
    if (error?.name === 'AuthRetryableFetchError') return SIN_CONEXION;
    if (error?.status === 429) return MENSAJES.over_request_rate_limit;
    if (/invalid login credentials/i.test(error?.message)) return MENSAJES.invalid_credentials; // servidores sin código de error
    return MENSAJES[error?.code] || 'No se pudo iniciar sesión. Intenta otra vez.';
  };

  // Persistencia y nombre de sesión por defecto: el portal la recupera en el mismo dominio
  const cliente = window.supabase?.createClient(SUPABASE_URL, SUPABASE_KEY);

  // → { ok: true }  |  { ok: false, message }
  window.NEXO_autenticar = async ({ email, password }) => {
    if (!cliente) return { ok: false, message: 'No cargó el servicio de acceso. Recarga la página.' };
    try {
      const { data, error } = await cliente.auth.signInWithPassword({ email, password });
      if (error) { console.warn('NEXO acceso:', error.code || error.name, error.status); return { ok: false, message: explicar(error) }; }

      // Cuenta válida pero sin rol de operador: se cierra su sesión y no entra
      if (data?.session?.user?.app_metadata?.nexo_role !== 'op') {
        try { await cliente.auth.signOut(); } catch { /* aunque falle el cierre, no se concede acceso */ }
        try { localStorage.removeItem(SESION); } catch {} // y si falló por red, no queda guardada aquí
        return { ok: false, message: 'Esta cuenta no tiene permisos de operador.' };
      }
      return { ok: true };
    } catch { return { ok: false, message: SIN_CONEXION }; }
  };

  // Verifica de nuevo el rol del usuario autenticado antes de mostrar el dashboard de diseño.
  window.NEXO_comprobarOperador = async () => {
    if (!cliente) return false;
    try {
      const { data, error } = await cliente.auth.getUser();
      if (error || !data?.user || data.user.app_metadata?.nexo_role !== 'op') {
        try { await cliente.auth.signOut(); } catch {}
        return false;
      }
      return true;
    } catch {
      return false;
    }
  };

  // Cierre de sesión compartido por las vistas del portal.
  window.NEXO_cerrarSesion = async () => {
    if (!cliente) throw new Error('El servicio de acceso no está disponible.');
    const { error } = await cliente.auth.signOut();
    if (error) throw error;
  };
})();
