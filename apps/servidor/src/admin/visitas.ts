// Visitas del sitio público en el panel (docs/arquitectura-autoalojada.md §5). Quién las lee y quién las
// borra lo decide rolVisitasEsperado con la cuenta como está en este momento.
import type { Request } from 'express';
import { ErrorDatos, MENSAJES, NOMBRES_PANTALLA, type PerfilOperador } from '@pia/datos/admin';
import { DIAS_MAXIMOS_CONSULTA, fechaDeDia, numeroDeClave, rolVisitasEsperado } from '@pia/datos/visitas';
import type pg from 'pg';
import { transaccionConSql } from '../bd/documentos';
import { depurarVisitas, leerDepuraciones, leerPaginaVisitas, listarDias, type CursorVisitas } from '../bd/visitas';
import { anotar, firma } from '../seguridad/bitacora';

function exigirLectura(p: PerfilOperador): void {
  if (!rolVisitasEsperado(p)) throw new ErrorDatos('permiso', MENSAJES.permiso);
}
function exigirAdministracion(p: PerfilOperador): void {
  if (rolVisitasEsperado(p) !== 'admin') throw new ErrorDatos('permiso', MENSAJES.permiso);
}

/** Número de día de la consulta: cinco cifras y nada más. */
function dia(v: unknown): number {
  if (typeof v !== 'string' || !/^\d{5}$/.test(v)) throw new ErrorDatos('validacion', 'El rango de fechas no es válido.');
  return Number(v);
}

/** Dónde siguió la página anterior: «día.clave», como lo devolvió `siguiente`. */
function cursor(v: unknown): CursorVisitas | null {
  if (v === undefined) return null;
  const [, d, id] = typeof v === 'string' ? /^(\d{5})\.([A-Za-z0-9_-]{20})$/.exec(v) ?? [] : [];
  if (!d || !id) throw new ErrorDatos('validacion', 'La página pedida de las visitas no es válida.');
  return { dia: Number(d), id };
}

function detalleDepuracion(borrados: readonly string[], antesDe: number): string {
  const fecha = (clave: string | undefined) => fechaDeDia(numeroDeClave(clave ?? '') ?? antesDe);
  return `Visitas depuradas: ${borrados.length} ${borrados.length === 1 ? 'día anterior' : 'días anteriores'} al ${fechaDeDia(antesDe)}` +
    ` (del ${fecha(borrados[0])} al ${fecha(borrados.at(-1))}).`;
}

export function crearVisitasPanel(pool: pg.Pool) {
  return {
    async eventos(p: PerfilOperador, consulta: Request['query']) {
      exigirLectura(p);
      const desde = dia(consulta.desde);
      const hasta = dia(consulta.hasta);
      if (hasta < desde) throw new ErrorDatos('validacion', 'El rango de fechas no es válido.');
      if (hasta - desde + 1 > DIAS_MAXIMOS_CONSULTA) throw new ErrorDatos('validacion', `El rango no puede pasar de ${DIAS_MAXIMOS_CONSULTA} días.`);
      const { eventos, siguiente } = await leerPaginaVisitas(pool, desde, hasta, { tras: cursor(consulta.tras) });
      return { eventos, siguiente: siguiente && `${siguiente.dia}.${siguiente.id}` };
    },
    async dias(p: PerfilOperador) {
      exigirLectura(p);
      return { dias: await listarDias(pool) };
    },
    async depuraciones(p: PerfilOperador) {
      exigirAdministracion(p);
      return { depuraciones: await leerDepuraciones(pool) };
    },
    /** Borra los días anteriores a `antesDe` y lo anota en la bitácora, en la misma transacción. */
    async depurar(p: PerfilOperador, antesDe: unknown) {
      exigirAdministracion(p);
      if (typeof antesDe !== 'number') throw new ErrorDatos('validacion', 'La fecha no es válida.');
      const dias = await transaccionConSql(pool, async (t, sql) => {
        const borrados = await depurarVisitas(sql, antesDe, p.uid);
        if (borrados.length) {
          anotar(t, firma(p), {
            action: 'DEPURACIÓN DE VISITAS', module: 'visitas', target: NOMBRES_PANTALLA.visitas, recordId: 'visitas',
            details: `${detalleDepuracion(borrados, antesDe)} Por ${p.nombre || p.email} (N.º ${p.indiceOperador}).`
          });
        }
        return borrados;
      });
      return { dias };
    }
  };
}
