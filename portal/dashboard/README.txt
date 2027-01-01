NEXO — CONSOLA OPERATIVA BLACKHAT

Integración
- La portada está en /nexo-web/.
- El login de Supabase está en /portal/demo/.
- Tras autenticarse con un usuario cuyo app_metadata.nexo_role sea "op", el login abre /portal/dashboard/.
- El dashboard comprueba de nuevo el rol de operador y permite cerrar sesión.

Alcance
- Inventario real de dispositivos de la campaña activa.
- Capturas mediante MediaProjection y URLs firmadas de Storage.
- Control remoto: captura, dump, texto, toques, eventos de red y ping.
- Modo visor, observaciones web/iOS, eventos de red e historial de comandos.
- Configuración real de campaña y consulta de secretos de enrolamiento.
- Logo y fuentes incluidas con sus licencias.

Funcionamiento
- Consulta tablas, RPC y Storage mediante portal/lib/db.js.
- Los comandos se crean mediante la Edge Function push y pueden entregarse por FCM o polling.
- Un comando pendiente o entregado no está confirmado hasta recibir el ACK del agente.
- La consola se actualiza cada 15 segundos; los errores de Supabase se muestran al operador.
- El portal operativo anterior continúa disponible en /portal/index.html.

Vista local desde la raíz del repositorio
1. Ejecuta: py -m http.server 8000
2. Abre: http://localhost:8000/nexo-web/
3. Entra con una cuenta de operador válida.
4. El login redirige automáticamente al dashboard conectado.
5. Cierra la sesión desde el botón superior "Cerrar sesión".

Para detener el servidor: Ctrl+C.
