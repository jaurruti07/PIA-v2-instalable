// Genera docs/manual-de-usuario.md a partir de la ayuda del panel (apps/admin/src/lib/ayuda.ts): la
// misma fuente que el recorrido guiado de cada pantalla y la página Ayuda (/ayuda/). Así el
// manual formal y la ayuda dentro del panel nunca dicen cosas distintas.
//
//   npm run manual:generar              escribe docs/manual-de-usuario.md
//   npm run manual:generar -- --revisar  falla (salida 1) si el archivo está desactualizado
//
// Se corre con tsx (importa TypeScript). tests/unit/manual-usuario.test.mjs genera en memoria y falla
// si el archivo del repositorio no coincide.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  AYUDA_PANTALLAS, CUANDO_SE_VE_PAQUETES, GLOSARIO_AYUDA, GUIAS_TAREAS, MODULOS_AYUDA, ROLES_AYUDA
} from '../../apps/admin/src/lib/ayuda.ts';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DESTINO = path.join(RAIZ, 'docs', 'manual-de-usuario.md');

/** Escapa lo que Markdown interpretaría como formato o HTML (p. ej. «<b>…</b>» o el asterisco). */
function md(texto) {
  return texto.replace(/\\/g, '\\\\').replace(/</g, '\\<').replace(/\*/g, '\\*').replace(/_/g, '\\_');
}

function lista(items, numerada) {
  return items.map((t, i) => `${numerada ? `${i + 1}.` : '-'} ${md(t)}`).join('\n');
}

/** Sección de una pantalla en el manual. */
function pantalla(a) {
  const salida = [
    `### ${md(a.titulo)}`, '',
    md(a.tarea), '',
    `**Quién la ve:** ${md(a.quien)}`, '',
    lista(a.pasos, true), ''
  ];
  if (a.notas?.length) salida.push('Tenga en cuenta:', '', lista(a.notas, false), '');
  salida.push(`**Cuándo lo ve el público:** ${md(a.cuandoLoVe)}`, '');
  return salida;
}

/** Texto completo del manual (determinista: sin fechas, para poder compararlo). */
export function generarManual() {
  const partes = [];
  const pantallas = Object.values(AYUDA_PANTALLAS);
  const deTodos = pantallas.filter((a) => !a.administracion);
  const deAdministracion = pantallas.filter((a) => a.administracion);
  partes.push(
    '# Manual de usuario del panel de administración del PIA',
    '',
    '<!-- Archivo generado por scripts/admin/generar-manual.mjs desde apps/admin/src/lib/ayuda.ts.',
    '     No lo edite a mano: cambie ayuda.ts y corra `npm run manual:generar`. -->',
    '',
    'Este manual es para el personal de la Comisión Nacional contra la Corrupción que mantiene al día el',
    'Portal de Integridad Activa (PIA) desde su panel de administración. Explica las tareas de todos los',
    'días, pantalla por pantalla. El mismo contenido está dentro del panel: en el menú «Ayuda» y en el',
    'recorrido guiado de cada pantalla: el esencial se abre solo la primera vez y se repite con el botón',
    '«Cómo funciona esta pantalla»; el botón «Todas las opciones» explica cada configuración.',
    '',
    '## Contenido',
    '',
    '1. [Antes de empezar](#antes-de-empezar)',
    '2. [Roles y módulos](#roles-y-módulos)',
    '3. [Tareas frecuentes](#tareas-frecuentes)',
    '4. [Pantalla por pantalla](#pantalla-por-pantalla)',
    '5. [Solo administración](#solo-administración)',
    '6. [Glosario](#glosario)',
    '',
    '## Antes de empezar',
    '',
    '- El panel se usa desde un navegador web actualizado; no hay que instalar nada.',
    '- Cada persona entra con su propia cuenta (correo institucional y contraseña). No comparta su cuenta.',
    '- Cada cambio que guarda queda anotado en la bitácora con su nombre, la fecha y el registro.',
    `- ${md(CUANDO_SE_VE_PAQUETES)} La sección «Cuándo lo ve el público» de cada pantalla da el detalle.`,
    '- Este manual trae todo, para todos los roles. Dentro del panel, la Ayuda y los recorridos muestran',
    '  solo lo que su cuenta puede hacer. Lo que empieza con «Solo administración» lo hace únicamente la',
    '  administración.',
    '',
    '## Roles y módulos',
    '',
    lista(ROLES_AYUDA.map((r) => `${r.rol}: ${r.descripcion}`), false),
    '',
    'Módulos que la administración puede asignar a una cuenta (así aparecen en la pantalla «Usuarios»):',
    '',
    lista(MODULOS_AYUDA, false),
    '',
    'Para pedir una cuenta o un módulo más, vea [Pedir una cuenta o un módulo](#pedir-una-cuenta-o-un-módulo).',
    '',
    '## Tareas frecuentes',
    ''
  );
  for (const g of GUIAS_TAREAS) {
    partes.push(`### ${md(g.titulo)}`, '', md(g.resumen), '', `**Quién puede:** ${md(g.quien)}`, '', lista(g.pasos, true), '');
    if (g.notas?.length) partes.push('Tenga en cuenta:', '', lista(g.notas, false), '');
  }
  partes.push('## Pantalla por pantalla', '');
  for (const a of deTodos) partes.push(...pantalla(a));
  partes.push(
    '## Solo administración', '',
    'Estas pantallas son de la administración. Bitácora y Visitas también las ven las cuentas a las que se',
    'asignó ese módulo («todos los módulos» no incluye Visitas). Las demás cuentas no las ven en el menú ni en',
    'la Ayuda del panel.', ''
  );
  for (const a of deAdministracion) partes.push(...pantalla(a));
  partes.push('## Glosario', '');
  for (const g of GLOSARIO_AYUDA) partes.push(`- **${md(g.termino)}:** ${md(g.definicion)}`);
  partes.push('');
  return partes.join('\n');
}

function principal() {
  const revisar = process.argv.includes('--revisar');
  const nuevo = generarManual();
  const actual = fs.existsSync(DESTINO) ? fs.readFileSync(DESTINO, 'utf8') : '';
  if (revisar) {
    if (actual !== nuevo) {
      console.error('docs/manual-de-usuario.md está desactualizado: corra `npm run manual:generar`.');
      process.exit(1);
    }
    console.log('docs/manual-de-usuario.md está al día.');
    return;
  }
  if (actual === nuevo) {
    console.log('docs/manual-de-usuario.md ya estaba al día.');
    return;
  }
  fs.writeFileSync(DESTINO, nuevo);
  console.log('Escrito docs/manual-de-usuario.md.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) principal();
