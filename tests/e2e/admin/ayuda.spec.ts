// La ayuda del panel dice la verdad: cada etiqueta que cita entre «comillas latinas» (apps/admin/src/lib/
// ayuda.ts: pasos y notas de cada pantalla y de cada guía) existe en la pantalla, y cada cuenta ve en la
// Ayuda solo lo que puede hacer.
//
// Cómo se verifica:
// - Se entra con una cuenta de administración y con un operador limitado (cuentas desechables) y se
//   recorre cada pantalla que esa cuenta ve en el menú (puedeVerPantalla). En cada una se juntan los
//   textos visibles y los nombres accesibles (aria-label, title, placeholder, opciones de listas) con
//   todos los <details> abiertos («Más acciones», «Mi cuenta»), SIN la ayuda misma (página Ayuda; el
//   recorrido guiado está cerrado). Los controles que señala cada paso del recorrido se prueban en
//   recorridos.spec.ts. Después se hacen las acciones documentadas en
//   ACCIONES (abrir el formulario de alta, recorrer las pestañas, escribir una placa de SAT…) y se
//   juntan los textos que aparecen. Nada se guarda: los diálogos se cierran sin guardar.
// - Una cita se da por buena si está en su pantalla, o en otra pantalla de la misma cuenta (referencia
//   cruzada: «Inicio» → «Más acciones» …). Las citas con «…» se buscan por partes, en orden.
// - Las guías (tareas frecuentes) se buscan en todo lo recorrido por las dos cuentas y la pantalla de
//   ingreso.
// - Lo que no se puede ver sin cambiar datos o esperar queda en NO_VERIFICABLES, con su motivo, y se
//   informa al final como «no verificado».
import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { puedeVerPantalla, type Pantalla, type PerfilOperador } from '../../../packages/datos/src/admin/permisos';
import { AYUDA_PANTALLAS, GUIAS_TAREAS, PREFIJO_SOLO_ADMIN, guiaVisible, textosVisibles } from '../../../apps/admin/src/lib/ayuda';
import { borrarEventos, cargarReglasVisitas, darAccesoVisitas, escribirEvento, respaldarAcceso } from '../rtdb';
import { crearCuenta, db, ingresar, limpiar } from './apoyo-admin';

test.describe.configure({ mode: 'serial' });

/** Ruta de cada pantalla (las mismas de apps/admin/src/lib/rutas.ts). */
const RUTA: Readonly<Record<Pantalla, string>> = {
  tablero: '/', vehiculos: '/vehiculos/', 'vehiculos-instituciones': '/vehiculos/instituciones/', directorio: '/directorio/',
  canales: '/canales/', tableros: '/tableros/', riesgo: '/riesgo/', metricas: '/metricas/', paginas: '/paginas/', textos: '/textos/',
  apariencia: '/apariencia/', 'guia-multilingue': '/guia-multilingue/', usuarios: '/usuarios/', bitacora: '/bitacora/',
  visitas: '/visitas/', ayuda: '/ayuda/', 'guia-tecnica': '/guia-tecnica/', cuenta: '/cuenta/contrasena/'
};

/**
 * Citas que no son controles de una pantalla (lista corta y explicada). Se aceptan sin buscarlas.
 */
const NO_SON_CONTROLES = new Set([
  // Títulos de otras guías de la misma Ayuda (referencias internas).
  'Buscar un registro', 'Pedir una cuenta o un módulo',
  // Ejemplo de marca de carácter invisible y referencia a una sección de «Ver cambios» (en minúsculas).
  '[U+200B espacio de ancho cero]', 'declarado por el panel',
  // Ejemplos de lo que el panel escribe con la placa del momento: se verifican con la placa de ejemplo
  // en ACCIONES (O0-123ABC, M0-123ABC, 0-123ABC); la forma genérica no está tal cual.
  '¿Quiso decir O-…?',
  // Ejemplos de cómo se escribe un teléfono (Qué valores rechaza el formulario), no textos del panel.
  '2230-5000 ext. 123 al 125', 'Tel. 2411-1111'
]);

/** Citas que existen, pero solo en una situación que la prueba no provoca. Motivo de cada una. */
const NO_VERIFICABLES: Readonly<Record<string, string>> = {
  'Seguir conectado': 'aviso de inactividad: aparece a los 28 minutos sin uso',
  'Ver todas las opciones': 'botón del último paso del recorrido esencial (dentro del recorrido)',
  'Crear usuario': 'botón del diálogo «Nuevo usuario» (solo con la función de alta desplegada)',
  'EXPORTACIÓN': 'acción de una entrada que solo existe después de exportar la bitácora',
  'Comprobado por': 'columna de la exportación CSV de la bitácora',
  'Campos que cambiaron (comprobados por las reglas)': 'dentro de «Ver cambios» de una entrada con detalle por campo',
  'Declarado por el panel, no comprobado': 'dentro de «Ver cambios» de una entrada con documentos secundarios',
  'Hay cambios guardados que todavía no se ven en el sitio público': 'solo si falla la publicación de un paquete',
  'Reintentar publicación': 'solo si hay una publicación pendiente',
  'Cargar entradas anteriores': 'solo si la bitácora tiene más de 100 entradas con el filtro',
  'Aplicar N cambios': 'solo después de importar un Excel con cambios',
  'Deshacer': 'Textos: aparece al escribir en un texto',
  'Restaurar': 'Textos: aparece en un texto con sobrescritura guardada',
  'Marcar como revisado': 'Textos: aparece en un texto traducido en borrador',
  'Corregir': 'Canales: en el detalle de la auditoría, solo si hay observaciones',
  'Limpiar búsqueda': 'solo cuando una búsqueda no da resultados',
  'Activar': 'Usuarios: el botón dice «Activar» solo en una cuenta desactivada',
  'Días depurados': 'Visitas: título de la tabla de depuraciones, que solo aparece cuando ya se depuró algún día',
  'Contraseña actualizada.': 'aviso después de cambiar la contraseña (no se cambia en la prueba)',
  'Oculta (en preparación)': 'franja de una página oculta (en la semilla todas las páginas están visibles)',
  'Eliminando…': 'solo mientras dura la eliminación de un registro',
  'En línea: sí (sitio web)': 'Directorio: solo con la solicitud en línea marcada y sin enlaces de solicitud',
  'Qué verificar': 'Inicio: aparece al abrir «Verificar publicación» en «Más acciones»',
  'N de M caracteres': 'forma general del contador (N y M son cifras)',
  'Se recortó a M caracteres': 'forma general del aviso al pegar de más (M es una cifra)'
};

/**
 * Citas que dependen de los módulos de la cuenta (la tarjeta o el botón solo existe si tiene ese
 * módulo): para el operador limitado no se exigen; la cuenta de administración sí las ve todas.
 */
const SEGUN_MODULOS = new Set(['Nuevo vehículo', 'Nuevo registro', 'Nuevo tablero', 'Nueva institución', 'Nueva métrica', 'Textos e idiomas',
  'Visibilidad de páginas', 'Páginas del Portal (Visibilidad)']);

interface Cuenta {
  nombre: string;
  email: string;
  perfil: PerfilOperador;
}

const cuentas: Cuenta[] = [];
/** Textos recogidos: cuenta → pantalla → textos. */
const recogido = new Map<string, Map<string, string>>();
/** Informe: una línea por cita revisada. */
const informe: string[] = [];
const fallas: string[] = [];
/** Eventos de visitas de la prueba (para que la pantalla Visitas tenga tablas que mostrar). */
const eventos: string[] = [];
let restaurarAcceso: (() => Promise<void>) | null = null;

/** uid de una cuenta desechable (crearCuenta guarda su rol en pia_users_roles/{uid}). */
async function uidDe(correo: string): Promise<string> {
  const q = await db.collection('pia_users_roles').where('email', '==', correo).limit(1).get();
  const uid = q.docs[0]?.id;
  if (!uid) throw new Error(`No se encontró la cuenta ${correo}`);
  return uid;
}

test.beforeAll(async () => {
  test.setTimeout(60_000);
  const definiciones: [string, 'admin' | 'data_operator', string[]][] = [
    ['ayuda-admin', 'admin', []],
    ['ayuda-operador', 'data_operator', ['vehiculos', 'directorio']]
  ];
  for (const [nombre, rol, modulos] of definiciones) {
    const email = await crearCuenta(nombre, rol, modulos);
    cuentas.push({ nombre, email, perfil: { uid: nombre, email, nombre, rol, modulos, estado: 'active', indiceOperador: 1 } });
  }
  // Visitas: la cuenta de administración en la lista de lectores y una búsqueda con «Reportar».
  await cargarReglasVisitas();
  restaurarAcceso = await respaldarAcceso();
  await darAccesoVisitas(await uidDe(cuentas[0]!.email), 'admin');
  const base = { visitante: 'E2eVisitanteAyuda00001', sesion: 'E2eSesionAyuda00000001', idioma: 'es', ruta: '/es/vehiculos/' };
  eventos.push(
    await escribirEvento({ ...base, tipo: 'vista', n: 1, nuevo: true, dispositivo: 'movil', navegador: 'chrome', sistema: 'android' }),
    await escribirEvento({ ...base, tipo: 'busqueda', n: 2, placa: 'P-999ZZZ', resultado: 'no_encontrada', origen: 'texto' }),
    await escribirEvento({ ...base, tipo: 'denuncia', n: 3, placa: 'P-999ZZZ', resultado: 'no_encontrada' })
  );
});

test.afterAll(async () => {
  test.setTimeout(60_000);
  await borrarEventos(eventos);
  await restaurarAcceso?.();
  await limpiar();
});

/** Textos visibles y nombres accesibles de la página, sin la ayuda misma. */
async function textos(page: Page): Promise<string> {
  return page.evaluate(() => {
    // Se abren todos los <details> para leerlos y se dejan como estaban (un menú abierto taparía botones).
    const cerrados = Array.from(document.querySelectorAll('details')).filter((d) => !d.open);
    for (const d of cerrados) d.open = true;
    // La ayuda misma (la página Ayuda) se oculta mientras se lee el texto visible.
    const ayuda = Array.from(document.querySelectorAll<HTMLElement>('.seccion.ayuda'));
    for (const e of ayuda) e.style.setProperty('display', 'none', 'important');
    const partes = [document.body.innerText];
    for (const e of ayuda) e.style.removeProperty('display');
    for (const e of Array.from(document.body.querySelectorAll('[aria-label], [title], [placeholder], input[type="submit"]'))) {
      if (e.closest('.seccion.ayuda')) continue;
      for (const a of ['aria-label', 'title', 'placeholder', 'value']) {
        const v = e.getAttribute(a);
        if (v) partes.push(v);
      }
    }
    // Opciones de las listas desplegables (innerText no siempre las incluye).
    for (const o of Array.from(document.body.querySelectorAll('option'))) partes.push(o.textContent ?? '');
    for (const d of cerrados) d.open = false;
    return partes.join(' ').replace(/\s+/g, ' ');
  });
}

/**
 * La cita está en el texto (las partes separadas por «…», en orden). Sin distinguir mayúsculas:
 * innerText devuelve el texto como se ve, y algunos encabezados de tabla van en mayúsculas por CSS.
 */
function contiene(textoOriginal: string, cita: string): boolean {
  const texto = textoOriginal.toLocaleLowerCase('es');
  const partes = cita.toLocaleLowerCase('es').split('…').map((p) => p.trim()).filter(Boolean);
  let desde = 0;
  for (const p of partes) {
    const i = texto.indexOf(p, desde);
    if (i < 0) return false;
    desde = i + p.length;
  }
  return true;
}

const citas = (t: string) => [...t.matchAll(/«([^»]+)»/g)].map((m) => m[1]!.replace(/\s+/g, ' ').trim());

async function esperarCalma(page: Page) {
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.waitForTimeout(300);
}

/** Cierra el diálogo abierto sin guardar (Esc; si pregunta por cambios, «Descartar cambios»). */
async function cerrarDialogo(page: Page, junta: (t: string) => void) {
  await page.keyboard.press('Escape');
  const pregunta = page.getByRole('dialog', { name: 'Hay cambios sin guardar' });
  if (await pregunta.isVisible().catch(() => false)) {
    junta(await textos(page));
    await pregunta.getByRole('button', { name: 'Descartar cambios' }).click();
  }
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** Abre un diálogo con el botón, junta sus textos y lo cierra sin guardar. */
async function verDialogo(page: Page, boton: RegExp | string, junta: (t: string) => void) {
  const b = page.getByRole('button', { name: boton }).first();
  if (!(await b.isVisible().catch(() => false))) return;
  await b.click();
  await expect(page.getByRole('dialog').first()).toBeVisible();
  await esperarCalma(page);
  junta(await textos(page));
  await cerrarDialogo(page, junta);
}

/** Recorre las pestañas del contenido (no las del menú) y vuelve a la primera. */
async function recorrerPestanas(page: Page, junta: (t: string) => void) {
  const pestanas = page.locator('main [role="tab"]');
  const n = await pestanas.count();
  for (let i = 0; i < n; i++) {
    await pestanas.nth(i).click();
    await esperarCalma(page);
    junta(await textos(page));
  }
  if (n) await pestanas.first().click();
}

/** Acciones documentadas por pantalla para que aparezcan los controles que no están a la vista. */
const ACCIONES: Partial<Record<Pantalla, (page: Page, junta: (t: string) => void) => Promise<void>>> = {
  async vehiculos(page, junta) {
    // Sugerencia «¿Quiso decir O-123ABC (letra O)?» al buscar con un cero.
    await page.getByLabel('Placa (o su inicio)').fill('0-123ABC');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await esperarCalma(page);
    junta(await textos(page));
    // Formulario: placas de SAT y la pregunta M / MO.
    await page.getByRole('button', { name: /Nuevo vehículo/ }).click();
    const dialogo = page.getByRole('dialog', { name: 'Nuevo vehículo' });
    await expect(dialogo).toBeVisible();
    await dialogo.getByLabel(/^Placa/).first().fill('O0-123ABC');
    junta(await textos(page));
    await dialogo.getByLabel(/^Placa/).first().fill('M0-123ABC');
    junta(await textos(page));
    // Una moto M existente: registrar la MO del mismo número pregunta «¿Es el mismo vehículo?».
    const m = await db.collection('pia_vehiculos').orderBy('__name__').startAt('veh_M-').endAt('veh_M-\uf8ff').limit(1).get();
    if (!m.empty) {
      const placa = m.docs[0]!.id.slice(4);
      await dialogo.getByLabel(/^Placa/).first().fill(`MO-${placa.slice(2)}`);
      await dialogo.getByLabel(/^Institución/).fill('Institución E2E ayuda');
      await dialogo.getByRole('button', { name: 'Guardar', exact: true }).click();
      const pregunta = page.getByRole('dialog', { name: '¿Es el mismo vehículo?' });
      await expect(pregunta).toBeVisible();
      junta(await textos(page));
      await pregunta.getByRole('button', { name: 'Volver al formulario' }).click();
    }
    await cerrarDialogo(page, junta);
    await recorrerPestanas(page, junta);
  },
  async 'vehiculos-instituciones'(page, junta) { await verDialogo(page, /Nueva institución/, junta); },
  async directorio(page, junta) { await verDialogo(page, /Nuevo registro/, junta); await recorrerPestanas(page, junta); },
  async canales(page, junta) {
    await verDialogo(page, /Nuevo registro/, junta);
    const detalle = page.getByRole('button', { name: 'Ver detalle' });
    if (await detalle.isVisible().catch(() => false)) {
      await detalle.click();
      await esperarCalma(page);
      junta(await textos(page));
      await page.keyboard.press('Escape');
    }
    await recorrerPestanas(page, junta);
  },
  async tableros(page, junta) { await verDialogo(page, /Nuevo tablero/, junta); await recorrerPestanas(page, junta); },
  async riesgo(page, junta) { await verDialogo(page, /Nueva institución/, junta); await recorrerPestanas(page, junta); },
  async metricas(page, junta) { await verDialogo(page, /Nueva métrica/, junta); },
  async paginas(page, junta) {
    // Apagar un interruptor pide confirmar «Ocultar página»; se cancela (no cambia nada).
    const encendido = page.locator('input[role="switch"]:checked').first();
    if (await encendido.isVisible().catch(() => false)) {
      await encendido.click();
      await expect(page.getByRole('dialog')).toBeVisible();
      junta(await textos(page));
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
  },
  async apariencia(page, junta) {
    await verDialogo(page, /Nuevo KPI/, junta);
    await verDialogo(page, /Agregar imagen/, junta);
  },
  async textos(page, junta) {
    // Los estados de traducción solo se ofrecen en un idioma distinto del español.
    await page.getByLabel('Idioma', { exact: true }).selectOption('en');
    await esperarCalma(page);
    junta(await textos(page));
  },
  async 'guia-multilingue'(page, junta) {
    // «Guardar diccionario» aparece con un cambio pendiente; se descarta sin guardar.
    const termino = page.getByLabel(/^Texto en español/);
    if (await termino.isVisible().catch(() => false)) {
      await termino.fill('Texto E2E de la ayuda');
      await page.getByLabel(/^Traducción en/).fill('E2E');
      await page.getByRole('button', { name: 'Agregar a la lista' }).click();
      junta(await textos(page));
      await page.getByRole('button', { name: 'Descartar', exact: true }).click();
    }
    await recorrerPestanas(page, junta);
  },
  async usuarios(page, junta) {
    // El formulario de un operador muestra «Módulos asignados».
    await verDialogo(page, `Editar ${cuentas[1]!.email}`, junta);
  },
  async visitas(page, junta) {
    // Al abrir, la pantalla consulta los últimos 7 días sola.
    await expect(page.locator('[data-prueba="consulta-visitas"]')).toBeVisible({ timeout: 20_000 });
    junta(await textos(page));
    await recorrerPestanas(page, junta);
  }
};

async function recorrerCuenta(page: Page, cuenta: Cuenta) {
  const porPantalla = new Map<string, string>();
  recogido.set(cuenta.nombre, porPantalla);
  await ingresar(page, cuenta.email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  for (const pantalla of Object.keys(AYUDA_PANTALLAS) as Pantalla[]) {
    if (!puedeVerPantalla(cuenta.perfil, pantalla)) continue;
    await page.goto(RUTA[pantalla]);
    await expect(page.locator('h1').first()).toBeVisible();
    await esperarCalma(page);
    let todo = await textos(page);
    const junta = (t: string) => { todo += ` ${t}`; };
    await ACCIONES[pantalla]?.(page, junta);
    porPantalla.set(pantalla, todo);
  }
  // «Sin acceso»: lo que ve una cuenta en una pantalla que no tiene.
  if (!puedeVerPantalla(cuenta.perfil, 'usuarios')) {
    await page.goto(RUTA.usuarios);
    await expect(page.getByRole('heading', { name: 'Sin acceso', level: 1 })).toBeVisible();
    porPantalla.set('sin-acceso', await textos(page));
  }
}

/** Revisa una cita: en su pantalla, en otra de la misma cuenta, o en las listas explicadas. */
function revisar(cita: string, dondeTexto: string, otrasTexto: string, contexto: string, cuenta: Cuenta | null) {
  if (NO_SON_CONTROLES.has(cita)) { informe.push(`  - «${cita}» — no es un control (referencia)`); return; }
  if (contiene(dondeTexto, cita)) { informe.push(`  ✓ «${cita}»`); return; }
  if (contiene(otrasTexto, cita)) { informe.push(`  ✓ «${cita}» (en otra pantalla)`); return; }
  if (cita in NO_VERIFICABLES) { informe.push(`  ? «${cita}» — no verificado: ${NO_VERIFICABLES[cita]}`); return; }
  if (cuenta?.perfil.rol === 'data_operator' && SEGUN_MODULOS.has(cita)) { informe.push(`  - «${cita}» — depende de los módulos de la cuenta`); return; }
  informe.push(`  ✗ «${cita}» NO ESTÁ`);
  fallas.push(`${contexto}: «${cita}»`);
}

for (const indice of [0, 1]) {
  test(`cada cita de la ayuda existe en su pantalla (${indice === 0 ? 'administración' : 'operador limitado'})`, async ({ page }) => {
    test.setTimeout(240_000);
    const cuenta = cuentas[indice]!;
    await recorrerCuenta(page, cuenta);
    const porPantalla = recogido.get(cuenta.nombre)!;
    const todas = [...porPantalla.values()].join(' ');
    informe.push(`\n## ${cuenta.nombre} (${cuenta.perfil.rol}${cuenta.perfil.modulos.length ? `: ${cuenta.perfil.modulos.join(', ')}` : ''})`);
    for (const [pantalla, ayuda] of Object.entries(AYUDA_PANTALLAS) as [Pantalla, NonNullable<(typeof AYUDA_PANTALLAS)[Pantalla]>][]) {
      if (!puedeVerPantalla(cuenta.perfil, pantalla)) continue;
      informe.push(`### ${ayuda.titulo} (${RUTA[pantalla]})`);
      const lineas = [...textosVisibles(ayuda.pasos, cuenta.perfil), ...textosVisibles(ayuda.notas, cuenta.perfil)];
      for (const cita of new Set(lineas.flatMap(citas))) revisar(cita, porPantalla.get(pantalla) ?? '', todas, `${cuenta.nombre} · ${ayuda.titulo}`, cuenta);
    }
    // La Ayuda de esta cuenta: solo sus pantallas y guías, sin pasos de administración si no administra.
    await page.goto(RUTA.ayuda);
    await expect(page.getByRole('heading', { name: 'Tareas frecuentes' })).toBeVisible();
    for (const [pantalla] of Object.entries(AYUDA_PANTALLAS) as [Pantalla, unknown][]) {
      await expect(page.locator(`[data-prueba="pantalla-${pantalla}"]`), pantalla).toHaveCount(puedeVerPantalla(cuenta.perfil, pantalla) ? 1 : 0);
    }
    for (const g of GUIAS_TAREAS) {
      await expect(page.locator(`[data-prueba="guia-${g.id}"]`), g.id).toHaveCount(guiaVisible(g, cuenta.perfil) ? 1 : 0);
    }
    const ayudaTexto = await page.locator('main').innerText();
    expect(ayudaTexto.includes(PREFIJO_SOLO_ADMIN.trim())).toBe(cuenta.perfil.rol === 'admin');
    // Recorrido de Inicio: el paso de administración solo para administración.
    await page.goto('/');
    await page.locator('[data-prueba="abrir-recorrido"]').click();
    const dlg = page.locator('[data-prueba="recorrido"]');
    const progreso = dlg.locator('[data-prueba="recorrido-progreso"]');
    await expect(progreso).toHaveText(/^1 de \d+$/);
    const total = Number((await progreso.textContent())?.split(' de ')[1]);
    let pasos = '';
    for (let i = 1; i <= total; i++) {
      await expect(progreso).toHaveText(`${i} de ${total}`);
      pasos += ` ${await dlg.locator('.recorrido-cuerpo').innerText()}`;
      if (i < total) await page.keyboard.press('ArrowRight');
    }
    await page.keyboard.press('Escape');
    expect(pasos.includes('Republicar datos públicos')).toBe(cuenta.perfil.rol === 'admin');
  });
}

test('las guías de tareas citan controles reales', async ({ page }) => {
  test.setTimeout(60_000);
  // Pantalla de ingreso y «¿Olvidó su contraseña?» (sin sesión).
  await page.goto('/ingresar/');
  await expect(page.getByLabel('Correo institucional')).toBeVisible();
  let ingreso = await textos(page);
  await page.getByRole('button', { name: '¿Olvidó su contraseña?' }).click();
  await esperarCalma(page);
  ingreso += ` ${await textos(page)}`;
  const todo = [...recogido.values()].flatMap((m) => [...m.values()]).join(' ') + ` ${ingreso}`;
  informe.push('\n## Guías de tareas (todas las cuentas y la pantalla de ingreso)');
  for (const g of GUIAS_TAREAS) {
    informe.push(`### ${g.titulo}`);
    for (const cita of new Set([...g.pasos, ...(g.notas ?? [])].flatMap(citas))) revisar(cita, todo, '', `guía ${g.id}`, null);
  }
  const salida = test.info().outputPath('ayuda-citas.md');
  fs.writeFileSync(salida, `${informe.join('\n')}\n`);
  console.log(`${informe.join('\n')}\n\nInforme: ${salida}`);
  expect(fallas, `Citas de la ayuda que no están en el panel:\n${fallas.join('\n')}`).toEqual([]);
});

// Ronda 6 (María): la Ayuda de un operador no nombra lo que solo hace la administración (Usuarios,
// «Nuevo usuario», la flota completa, la guía técnica ni el rol de administración).
test('la Ayuda de un operador no muestra lo que solo hace la administración', async ({ page }) => {
  const operador = cuentas[1]!;
  await ingresar(page, operador.email);
  await expect(page.getByRole('heading', { name: 'Mi trabajo', level: 1 })).toBeVisible();
  await page.goto('/ayuda/');
  await expect(page.getByRole('heading', { name: 'Glosario' })).toBeVisible();
  const texto = await page.locator('main').innerText();
  for (const prohibido of ['Nuevo usuario', '«Usuarios»', 'Administrador(a)', 'Exportar la flota completa', 'ofrece solo a la administración', 'guía técnica', 'Guía técnica']) {
    expect(texto, `«${prohibido}» en la Ayuda del operador`).not.toContain(prohibido);
  }
  expect(texto).toContain('Operador(a) de datos');
});
