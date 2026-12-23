// importar-respaldo <respaldo.json> [<flota.json>] [--reemplazar]: lo que descarga «Exportar todo» y «Exportar flota».
import { readFile } from 'node:fs/promises';
import { decir, ejecutarComando } from '../bd/comando';
import { importarRespaldo, leerRespaldo } from '../bd/respaldo';

await ejecutarComando({
  uso: 'importar-respaldo <respaldo.json> [<flota.json>] [--reemplazar]', banderas: ['reemplazar'], archivos: [1, 2]
}, async (pool, { banderas, archivos }) => {
  const json = await Promise.all(archivos.map(async (a) => JSON.parse(await readFile(a, 'utf8')) as unknown));
  const r = await importarRespaldo(pool, leerRespaldo(json), { reemplazar: banderas.has('reemplazar') });
  for (const [coleccion, n] of r.importados) decir(`  ${coleccion.padEnd(40)} ${n}`);
  if (r.vehiculosSinVincular) decir(`Vehículos cuya institución no está en el catálogo (se importaron completos, sin vínculo con él): ${r.vehiculosSinVincular}`);
  const { nuevas, omitidas } = r.cuentas;
  if (omitidas.length) decir(`Cuentas que ya existían aquí y no se tocaron: ${omitidas.join(', ')}`);
  if (nuevas.length) decir(`Cuentas nuevas, sin contraseña hasta que les envíe su enlace (panel, Usuarios; o crear-usuario --restablecer): ${nuevas.join(', ')}`);
  if (r.distintos.length) decir(`AVISO: al convertirlos, estos conjuntos no quedaron idénticos al respaldo; revíselos en el panel: ${r.distintos.join(', ')}`);
  decir('Respaldo importado.');
});
