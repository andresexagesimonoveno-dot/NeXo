// reason → frase accionable. Las claves las escribe el agente en result.reason.
export const REASONS = {
  no_projection_needs_consent:
    'El teléfono pide consentimiento de captura (Android 14 lo pide por sesión). Pedile que abra la app y toque «Permitir captura».',
  no_projection: 'La captura no está armada en el dispositivo.',
  unknown_type: 'El APK es viejo, no conoce ese comando. Actualizalo.',
  no_fcm: 'Sin FCM: el comando puede tardar hasta 5 min.',
  expired: 'El dispositivo no respondió en 2 min.',
  served_no_ack: 'El comando llegó y no volvió la respuesta (se colgó la app).',
  default: 'Motivo desconocido: {reason}',
};

export function reasonText(reason) {
  if (reason == null || reason === '') return null;
  const key = String(reason);
  const text = Object.prototype.hasOwnProperty.call(REASONS, key)
    ? REASONS[key]
    : REASONS.default;
  return text.replace('{reason}', key);
}

// El agente manda reason='no_projection' + needs_consent=true.
export function failureText(cmd) {
  if (!cmd) return null;
  if (cmd.state === 'expired') return reasonText('expired');
  if (cmd.state !== 'failed') return null;
  const r = cmd.result || {};
  if (r.reason === 'no_projection' && r.needs_consent) {
    return reasonText('no_projection_needs_consent');
  }
  if (r.reason) return reasonText(r.reason);
  return 'El comando falló sin motivo reportado.';
}
