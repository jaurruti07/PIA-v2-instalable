// Migración de los textos heredados (scripts/firebase/migracion-textos.mjs, lógica pura).
import { describe, expect, it } from 'vitest';
import { aIcuPlano, huellaTexto, problemaMarcadores } from '../../src/textos-i18n';
import { aIcu, huella, paqueteDe, planMigracion } from '../../../../scripts/firebase/migracion-textos.mjs';

const catalogos = {
  es: {
    comun: { 'editables.header.pia_name': 'Portal de Integridad', 'editables.footer.texto': 'Pie' },
    inicio: { 'editables.hero.title': 'Bienvenida', 'ui.total': 'Total {n}' },
    directorio: { 'editables.hero.lema': 'Lema', 'editables.header.pia_name': 'x' }
  },
  quc: { comun: { 'editables.header.pia_name': 'Portal de Integridad' }, inicio: {}, directorio: {} }
};

describe('plan de migración', () => {
  it('ediciones del heredado: portal al encabezado común o a la portada; páginas a su espacio', () => {
    const { sobrescrituras, omitidos } = planMigracion({
      sitio: [
        { module_key: 'portal', text_key: 'header.pia_name', text_value: "Portal K'iche' {nuevo}" },
        { module_key: 'portal', text_key: 'hero.title', text_value: 'Bienvenida' },
        { module_key: 'directorio', text_key: 'hero.lema', text_value: '  Lema nuevo ' },
        { module_key: 'directorio', text_key: 'header.pia_name', text_value: 'Otro' },
        { module_key: 'riesgo', text_key: 'no.existe', text_value: 'x' },
        { module_key: 'portal', text_key: '__proto__', text_value: 'x' }
      ],
      diccionario: { kiche: { 'Pie': "Ri'", 'Total {n}': 'no', __proto__: 'x' } },
      catalogos
    });
    expect(sobrescrituras).toEqual([
      { idioma: 'es', espacio: 'comun', clave: 'editables.header.pia_name', valor: "Portal K''iche'' '{'nuevo'}'", estado: 'revisado', fuenteEs: "Portal K''iche'' '{'nuevo'}'" },
      { idioma: 'es', espacio: 'directorio', clave: 'editables.hero.lema', valor: 'Lema nuevo', estado: 'revisado', fuenteEs: 'Lema nuevo' },
      { idioma: 'quc', espacio: 'comun', clave: 'editables.footer.texto', valor: "Ri''", estado: 'borrador', fuenteEs: 'Pie' }
    ]);
    expect(omitidos.join('\n')).toMatch(/portal:hero.title \(igual al original\)/);
    expect(omitidos.join('\n')).toMatch(/directorio:header.pia_name \(encabezado o pie propio/);
    expect(omitidos.join('\n')).toMatch(/riesgo:no.existe \(el sitio nuevo no tiene/);
    for (const s of sobrescrituras) expect(problemaMarcadores(s.fuenteEs, s.valor)).toBeNull();
  });

  it('no pisa una traducción del catálogo con el diccionario predeterminado; sí con uno personalizado', () => {
    const cats = { es: { comun: { 'editables.a': 'Inicio', 'editables.b': 'Pie' } }, quc: { comun: { 'editables.a': 'Tikb\'al', 'editables.b': 'Pie' } } };
    const predeterminado = { kiche: { Inicio: 'Viejo', Pie: 'Raqan' } };
    const plan = (dic: Record<string, string>) => planMigracion({ sitio: [], diccionario: { kiche: dic }, catalogos: cats, predeterminado }).sobrescrituras.map((s: { clave: string; valor: string }) => `${s.clave}=${s.valor}`);
    // «Inicio»: el catálogo ya traduce y el término es el predeterminado -> se respeta el catálogo.
    // «Pie»: el catálogo no traduce (igual al español) -> se migra aunque sea el predeterminado.
    expect(plan({ Inicio: 'Viejo', Pie: 'Raqan' })).toEqual(['editables.b=Raqan']);
    // Término personalizado en el panel: se migra como borrador.
    expect(plan({ Inicio: 'Nuevo', Pie: 'Raqan' })).toEqual(['editables.a=Nuevo', 'editables.b=Raqan']);
  });

  it('mismo escape y huella que @pia/datos; paquete por idioma y grupo', () => {
    for (const t of ["Je'", "a {b} c'", "''", 'sin nada']) expect(aIcu(t)).toBe(aIcuPlano(t));
    for (const t of ['', 'Página {numero}', "Je''"]) expect(huella(t)).toBe(huellaTexto(t));
    expect(paqueteDe('es', 'escaner')).toBe('i18n_es_vehiculos');
    expect(paqueteDe('es', 'comun')).toBe('i18n_es_portal');
    expect(paqueteDe('kek', 'riesgo')).toBe('i18n_kek');
  });
});
