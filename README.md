# NEXO // BLACKHAT

**HACK · TEST · SECURE**

> Plataforma de observabilidad y diagnóstico para dispositivos Android y entornos de laboratorio autorizados. Integra una consola privada de operador, seguimiento de dispositivos, consulta de eventos y gestión de capturas de diagnóstico con control de acceso.

**Sitio público:** https://andresexagesimonoveno-dot.github.io/NeXo/  
**Consola de operador:** https://andresexagesimonoveno-dot.github.io/NeXo/portal/dashboard/index.html

NEXO reúne una página pública de presentación y una consola web para que operadores habilitados puedan consultar el estado de los dispositivos registrados, revisar información de actividad y gestionar acciones de diagnóstico sujetas a consentimiento.

> **Uso autorizado:** NEXO está pensado para dispositivos propios, laboratorios y entornos donde exista autorización explícita. No debe utilizarse para vigilar personas, acceder a dispositivos ajenos ni recopilar información sin conocimiento y consentimiento.

## Documentación

- [Guía técnica de la consola](docs/CONSOLE.md): autenticación, recursos consultados, flujo de captura, actualización y despliegue.
- [Política de seguridad](SECURITY.md): uso responsable y reporte privado de vulnerabilidades.

## ¿Qué es este repositorio?

Este es el **repositorio público de la parte web de NEXO**. Contiene únicamente los archivos estáticos que GitHub Pages publica:

| Archivo | Función |
| --- | --- |
| `index.html` | Landing pública de NEXO / BLACKHAT. Presenta el proyecto y enlaza con la consola. |
| `portal/dashboard/index.html` | Dashboard BLACKHAT operativo. Entrada oficial tras `portal/demo/`. |
| `portal/index.html` | Consola operativa anterior, conservada como alternativa. |
| `view.html` | Alias histórico que redirige al dashboard oficial. |
| `portal/app.js`, `portal/style.css`, `portal/lib/`, `portal/views/` | Módulos de la consola (router, estilos, datos, polling, vistas). |
| `README.md` | Descripción del proyecto, de la web y de su funcionamiento general. |

El código fuente de la aplicación Android y los componentes internos del proyecto se mantienen fuera de este repositorio público.

## Sitio web

- **Landing:** https://andresexagesimonoveno-dot.github.io/NeXo/
- **Consola de operador:** https://andresexagesimonoveno-dot.github.io/NeXo/portal/dashboard/index.html

La landing es pública. La consola también puede cargarse públicamente, pero sus datos y funciones requieren autenticación y permisos válidos.

## ¿Cómo funciona?

A grandes rasgos, el flujo es el siguiente:

1. Un dispositivo Android autorizado se registra y comunica información de estado al backend de NEXO.
2. La información operativa se almacena en Supabase, aplicando las políticas de acceso configuradas en el backend.
3. Un operador inicia sesión en la consola con su cuenta.
4. La consola verifica que la sesión tenga el rol de operador esperado antes de mostrar el panel.
5. El operador selecciona un dispositivo para consultar su estado, información general, capturas disponibles, eventos de red y observaciones.
6. Cuando corresponde y existe consentimiento en el dispositivo, el operador puede solicitar una captura de diagnóstico. La consola consulta el estado del comando y muestra el resultado si el dispositivo lo completa.

La consola consulta los datos mediante Supabase y utiliza actualizaciones periódicas (*polling*) para refrescar la lista de dispositivos. No depende de un proceso de compilación ni de un framework web: son páginas HTML estáticas.

## ¿Qué ofrece la consola?

- **Autenticación de operadores:** inicio y cierre de sesión mediante Supabase Auth.
- **Control de acceso:** solo se muestra el panel a cuentas con el rol de operador requerido.
- **Inventario de dispositivos:** listado, búsqueda y selección de dispositivos registrados.
- **Estado e información:** modelo, versión de Android, versión de la aplicación, estado y último contacto.
- **Capturas de diagnóstico:** visualización de capturas disponibles y solicitud de una nueva captura mediante un comando.
- **Eventos de red:** consulta de eventos registrados para el dispositivo seleccionado.
- **Observaciones:** consulta de registros de observación asociados al dispositivo.
- **Actualización periódica:** refresco de la lista y consulta manual de datos.

La disponibilidad de cada dato depende del dispositivo, de la conexión con el backend y de los permisos configurados.

## Arquitectura, a alto nivel

- **Web pública:** HTML, CSS y JavaScript estáticos publicados con GitHub Pages.
- **Consola:** cliente web que utiliza la biblioteca JavaScript de Supabase.
- **Autenticación y datos:** Supabase Auth, base de datos y Storage.
- **Dispositivos:** agentes Android autorizados que reportan estado y procesan las acciones permitidas.
- **Control de acceso:** políticas de seguridad del backend (RLS) y validación del rol de operador.

Este repositorio documenta la superficie web pública. No pretende publicar ni reproducir el código fuente de la aplicación Android, los procesos internos del agente o la configuración privada de infraestructura.

## Seguridad y privacidad

- Las credenciales de operador no forman parte de este repositorio.
- La consola utiliza una clave pública de cliente; esta clave **no sustituye** las políticas de seguridad. El acceso real a los datos debe estar protegido por RLS y por las reglas de autorización del backend.
- Nunca se deben subir claves `service_role`, secretos de servidor, contraseñas, tokens privados ni archivos de entorno.
- Las capturas y los datos de dispositivos deben estar protegidos por permisos adecuados. Los enlaces firmados a archivos deben tener una duración limitada.
- Las acciones sensibles deben ejecutarse únicamente en dispositivos autorizados, con consentimiento explícito y trazabilidad.
- Antes de desplegar cambios, revisa que no se hayan añadido secretos ni datos personales al repositorio.

## Publicación

GitHub Pages sirve el contenido de la rama principal (`main`). Al actualizar los archivos estáticos en esa rama, GitHub Pages inicia la publicación automáticamente. El tiempo de propagación puede variar.

No se requiere instalar dependencias ni ejecutar un proceso de build para esta web.

## Estado del proyecto

NEXO se encuentra en desarrollo. Las funciones visibles dependen de la versión del agente Android y de la configuración activa del backend. Este repositorio se centra exclusivamente en la landing y la consola web pública.

## Licencia y uso

Este repositorio no concede autorización para acceder a dispositivos, redes o datos de terceros. Utiliza NEXO únicamente en entornos propios o con permiso explícito. Si se incorpora una licencia formal al proyecto, sus términos prevalecerán sobre esta nota descriptiva.
