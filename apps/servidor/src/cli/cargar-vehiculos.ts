// cargar-vehiculos <vehiculos_publicos.json> [--reemplazar]: flota completa, en una transacción.
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { decir, ejecutarComando } from '../bd/comando';
import { cargarFlota, leerExportacionFlota } from '../bd/flota';

const deMayorAMenor = (m: ReadonlyMap<string, number>) => [...m].sort((a, b) => b[1] - a[1]);

await ejecutarComando({
  uso: 'cargar-vehiculos <vehiculos_publicos.json> [--reemplazar]', banderas: ['reemplazar'], archivos: [1, 1]
}, async (pool, { banderas, archivos: [archivo = ''] }) => {
  const ruta = resolve(archivo);
  const exportacion = leerExportacionFlota(JSON.parse(await readFile(ruta, 'utf8')) as unknown);
  const reemplazar = banderas.has('reemplazar');
  // El respaldo queda junto al archivo de entrada.
  const r = await cargarFlota(pool, exportacion, { reemplazar, carpetaRespaldo: dirname(ruta) });
  const { parejas, porInstitucion, omitidos, documentos, sinVincular, porTipo, banderas: avisos } = r.preparada;

  decir(`Archivo: ${ruta} (generado ${exportacion.generado})\n`);
  decir('Instituciones de la base de vehículos -> catálogo del portal:');
  const filas = [...parejas.values()].sort((a, b) => a.exportada.sigla.localeCompare(b.exportada.sigla, 'es'));
  for (const { exportada, catalogada, criterio } of filas) {
    const n = String(porInstitucion.get(exportada.sigla) ?? 0).padStart(5);
    decir(`  ${exportada.sigla.padEnd(16)} ${(criterio ?? '—').padEnd(7)} ${n}  ${catalogada?.nombre ?? `(SIN PAREJA) ${exportada.nombre}`}`);
  }
  const usos = filas.flatMap((f) => (f.catalogada ? [f.catalogada.nombre] : []));
  const repetidas = [...new Set(usos.filter((n, i) => usos.indexOf(n) !== i))];
  if (repetidas.length) decir(`AVISO: varias instituciones de la base apuntan a la misma del catálogo: ${repetidas.join(', ')}`);
  if (r.sinFlota.length) decir(`Instituciones del catálogo sin vehículos en el archivo (${r.sinFlota.length}): ${r.sinFlota.join(', ')}`);

  const totalOmitidos = [...omitidos.values()].reduce((a, b) => a + b, 0);
  decir(`\nLeídos del archivo:        ${exportacion.vehiculos.length}`);
  decir(`Cargados:                  ${documentos.length}`);
  decir(`Omitidos:                  ${totalOmitidos}`);
  for (const [motivo, n] of deMayorAMenor(omitidos)) decir(`  ${motivo.padEnd(38)} ${n}`);
  decir(`Sin institución vinculada: ${sinVincular}`);
  decir(`Por tipo de placa:         ${deMayorAMenor(porTipo).map(([k, n]) => `${k} ${n}`).join(', ')}`);
  decir(`Banderas (no se publican): ${deMayorAMenor(avisos).map(([k, n]) => `${k} ${n}`).join(', ') || 'ninguna'}`);
  decir(`Había antes:               ${r.anteriores}${reemplazar ? ' (reemplazados)' : ' (se conservan los que no vienen en el archivo)'}`);
  if (r.respaldo) decir(`Respaldo de lo anterior:   ${r.respaldo}`);
  decir(`Quedan en la base:         ${r.total} (${r.sumaPaquete} contados en el paquete público de instituciones)`);
});
