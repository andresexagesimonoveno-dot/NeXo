# Guía técnica de la consola NEXO

La consola oficial está implementada en `portal/dashboard/index.html` como una página HTML estática; `view.html` se conserva como alias de compatibilidad. El recorrido público entra por `nexo-web/`, continúa a `portal/demo/` y después al dashboard BLACKHAT. No requiere Node.js, un bundler ni un servidor de aplicación propio. GitHub Pages entrega los archivos; las operaciones autenticadas se realizan desde el navegador contra el proyecto Supabase configurado.

## Acceso y sesión

1. El operador introduce correo y contraseña mediante Supabase Auth.
2. La consola comprueba que `session.user.app_metadata.nexo_role` sea `op`.
3. Si el rol no coincide, se rechaza el acceso al panel y, durante el inicio de sesión, se cierra la sesión.
4. Las consultas a tablas, RPC y Storage deben estar protegidas también en Supabase mediante RLS y políticas de Storage. La comprobación del rol en JavaScript solo controla la interfaz: **no es una barrera de seguridad del backend**.

Las cuentas de operador deben aprovisionarse y revocarse desde un canal administrativo seguro. No se deben añadir credenciales al HTML, al repositorio ni a parámetros de URL.

## Datos consultados

La consola utiliza el cliente JavaScript de Supabase y consulta estos recursos:

| Recurso | Uso en la interfaz |
| --- | --- |
| `devices` | Inventario, estado, modelo, versión Android, último contacto e IP. |
| `commands` | Inserción y seguimiento de solicitudes de captura. |
| `captures` | Metadatos e historial de capturas por dispositivo. |
| `net_events` | Eventos de red registrados para el dispositivo. |
| `observations` | Observaciones registradas para el dispositivo. |
| Storage `captures` | Lectura temporal de imágenes mediante URL firmada. |
| RPC `mark_watching` | Registra una ventana de observación para la solicitud de captura. |

Los campos exactos solicitados por la interfaz pueden consultarse en `lib/db.js` (`listDevices`, `getDevice`, `listCommands`, `listCaptures`, `listNetEvents`, `listObservations`, `pushCommand`, `setWatching`). Los cambios de esquema deben coordinarse con el cliente y las políticas del backend.

## Flujo de captura de diagnóstico

La acción solo debe utilizarse en un dispositivo propio o expresamente autorizado, y cuando el consentimiento requerido esté activo en el dispositivo.

1. La consola crea un registro en `commands` con `type: 'capture'` y un `payload` vacío.
2. Solicita a la RPC `mark_watching` una ventana de 30 segundos.
3. Consulta el estado del comando cada 500 ms, hasta un máximo aproximado de 30 segundos.
4. Si el comando queda en `acked` y devuelve `result.path`, solicita una URL firmada de Storage con vigencia de 300 segundos.
5. Si el agente informa `failed` con `needs_consent`, la interfaz indica que se debe rearmar la captura desde la aplicación del dispositivo.
6. Si el comando expira o no responde dentro del límite, la consola informa el fallo y no presenta la captura como completada.

La consola no debe utilizarse para eludir el consentimiento, ocultar la actividad al usuario del dispositivo ni recopilar datos fuera del alcance autorizado.

## Actualización y comportamiento

- La lista de dispositivos se refresca automáticamente cada 15 segundos.
- La consola utiliza polling para consultar el resultado de comandos; no implementa Supabase Realtime.
- La selección de dispositivo puede reflejarse en el parámetro `d` de la URL. Ese identificador no concede permisos: el backend debe comprobar el acceso a cada fila.
- La consola muestra hasta 12 capturas recientes, 100 eventos de red y 50 observaciones en sus consultas actuales.
- Las URL firmadas de capturas tienen una vigencia solicitada de cinco minutos.

## Despliegue

1. Modificar y revisar `portal/index.html`, `portal/app.js`, `portal/style.css`, `portal/lib/` o `portal/views/` en una rama de trabajo. Mantener `view.html` como alias.
2. Comprobar que no se incluyan contraseñas, tokens privados, claves administrativas ni datos reales de dispositivos.
3. Validar inicio/cierre de sesión, rol de operador, permisos RLS, consultas sin resultados y errores de red.
4. Probar la captura únicamente en un dispositivo de laboratorio con consentimiento activo.
5. Integrar el cambio en `main` y comprobar la versión publicada en GitHub Pages.

## Lista de comprobación operativa

- [ ] RLS habilitado en todas las tablas expuestas al cliente.
- [ ] Políticas limitan filas y acciones a operadores autorizados.
- [ ] Storage `captures` es privado y las políticas limitan lectura y escritura.
- [ ] La RPC `mark_watching` valida identidad, rol y acceso al dispositivo.
- [ ] Las cuentas de operador usan contraseñas robustas y MFA cuando esté disponible.
- [ ] Las capturas y los registros tienen retención y eliminación definidas.
- [ ] Las pruebas se realizan con dispositivos de laboratorio y consentimiento explícito.
- [ ] Se revisan los cambios antes de publicarlos.

> Esta guía describe el comportamiento observado en la consola web. No sustituye una auditoría de las políticas SQL, funciones, configuración de Auth ni código del agente Android.
