NEXO — PAQUETE DE REVISION UI/UX DEL DASHBOARD

Proposito
Este paquete conserva la estructura de presentacion del dashboard existente en la rama design/blackhat-uiux-review para permitir una revision visual aislada.

Alcance
- Centro de operaciones e inventario.
- Vista de detalle con las pestañas Pantalla, Control, Trafico e Historial.
- Vista Web con tabla agrupable y panel de detalle.
- Vista Campaña con campos de configuracion y tabla de registros de muestra.
- Hoja de estilos original del portal, mas estilos auxiliares especificos del prototipo.

Aislamiento
- No incluye autenticacion ni codigo cliente de Supabase.
- No incluye bibliotecas de acceso a datos, claves, endpoints ni servicios remotos.
- No realiza solicitudes de red.
- No ejecuta acciones sobre dispositivos ni cambia datos persistentes.
- Los registros, nombres, direcciones, fechas y capturas son sinteticos.
- Los controles solo producen cambios temporales en la interfaz local.

Como visualizar
1. Abrir una terminal en esta carpeta.
2. Ejecutar: py -m http.server 8000
3. Abrir en el navegador: http://localhost:8000/
4. Para detener el servidor, volver a la terminal y pulsar Ctrl+C.

Este paquete es una demostracion de presentacion, no una version operativa ni una sustitucion del dashboard original.
