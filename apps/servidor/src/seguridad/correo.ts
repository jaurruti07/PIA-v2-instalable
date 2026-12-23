// Correo saliente por el SMTP de la institución (PIA_SMTP_URL). Solo texto y solo enlaces de contraseña.
import { createTransport } from 'nodemailer';
import type { Config } from '../config';

export interface Mensaje { para: string; asunto: string; texto: string }
/** Entrega el mensaje al SMTP; lanza si no lo acepta. */
export type EnviarCorreo = (m: Mensaje) => Promise<void>;

const ESPERA_MS = 10_000;

/** null si la institución no configuró SMTP: los enlaces los entrega quien administra. */
export function crearEnvioCorreo({ smtpUrl, correoRemitente }: Pick<Config, 'smtpUrl' | 'correoRemitente'>): EnviarCorreo | null {
  if (!smtpUrl || !correoRemitente) return null;
  const transporte = createTransport({
    url: smtpUrl, connectionTimeout: ESPERA_MS, greetingTimeout: ESPERA_MS, socketTimeout: ESPERA_MS,
    disableFileAccess: true, disableUrlAccess: true
  });
  return async ({ para, asunto, texto }) => {
    await transporte.sendMail({ from: correoRemitente, to: { name: '', address: para }, subject: asunto, text: texto });
  };
}

export function mensajeEnlace(para: string, enlace: string, tipo: 'alta' | 'restablecer'): Mensaje {
  const alta = tipo === 'alta';
  return {
    para,
    asunto: alta ? 'Su cuenta del panel del Portal de Integridad Activa' : 'Restablecer su contraseña del panel del Portal de Integridad Activa',
    texto: [
      alta
        ? 'Le crearon una cuenta en el panel de administración del Portal de Integridad Activa (PIA).'
        : 'Recibimos una solicitud para restablecer su contraseña del panel de administración del Portal de Integridad Activa (PIA).',
      '',
      `Para definir su contraseña abra este enlace. Sirve una sola vez y vence en ${alta ? '72 horas' : '1 hora'}:`,
      '',
      enlace,
      '',
      alta
        ? 'Si no esperaba este mensaje, ignórelo y avise a la administración del panel.'
        : 'Si usted no lo pidió, ignore este mensaje: su contraseña actual sigue funcionando.',
      '',
      'No comparta este enlace. Nadie del panel le pedirá su contraseña.'
    ].join('\n')
  };
}
