// Textos y nombre de la consola. Cambiar acá, no en las views.
export const STRINGS = {
  name: 'NEXO',
  subtitle: 'BLACKHAT',
  tagline: 'Consola de operador',
  nav: {
    devices: 'Dispositivos',
    web: 'Web',
    campaign: 'Campaña',
  },
  login: {
    title: 'Acceso de operador',
    intro: 'Autenticá tu identidad para ingresar a la consola.',
    email: 'Correo electrónico',
    password: 'Contraseña',
    submit: 'Continuar',
    checking: 'Verificando…',
    invalid: 'Credenciales inválidas.',
    notOp: 'Esta cuenta no es operador (re-loguearse)',
  },
  emptyDevices:
    'Ningún dispositivo enrolado. Instalá el APK y tocá «4. Activar enlace» en la app.',
  noFcm: 'sin FCM: hasta 5 min',
  watchingHint: 'el sondeo del dispositivo pasa a 2 s',
  iosNote:
    "iOS: la IP puede venir de proxy; webglVendor/Renderer pueden caer a 'WebKit'",
  netEmpty: 'sin eventos (¿el módulo `net-ingest` está desplegado?)',
  udpNote:
    'el dispositivo intentó UDP/443 y lo rechazamos, forzando TCP (así vemos el SNI)',
};
