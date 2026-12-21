// «Vaciar un campo opcional guarda vacío»: ningún paso del formulario al documento vuelve a poner un
// valor por defecto (el panel heredado guardaba «Verbal y escrita» si la modalidad quedaba vacía, y el
// sitio público lo mostraba como si la institución lo hubiera declarado). Se recorre cada campo
// opcional de cada módulo: entrada completa → se vacía ese campo → validar → documento.
import { describe, expect, it } from 'vitest';
import {
  ErrorDatos, LARGOS_CANAL, LARGOS_DIRECTORIO, canalADoc, canalValidadoARegistro, directorioSinEnlace, registroDirectorioADocs, registroInstitucionRiesgo,
  registroTablero, tableroADoc, institucionRiesgoADoc, validarCanal, validarDirectorio, validarInstitucionRiesgo,
  validarTablero, validarVehiculo, vehiculoADoc, type EntradaCanal, type EntradaDirectorio, type EntradaVehiculo
} from '../../src/admin';

type Obj = Record<string, unknown>;

describe('Canales: cada campo opcional vaciado se guarda vacío', () => {
  const llena: EntradaCanal = {
    institucion: 'Ministerio de Prueba', tipo: 'Ministerios', correo: 'denuncias@prueba.gob.gt', telefono: '1500',
    formulario: 'https://prueba.gob.gt/denuncias', tipocom: 'Verbal y escrita', otro: 'WhatsApp 5555-5555',
    direccion: 'Zona 1', ubicacion: 'Edificio central', horario: 'Lunes a viernes', protocolo: true
  };
  const doc = (e: EntradaCanal) => canalADoc(canalValidadoARegistro(1, validarCanal(e))).data as unknown as Obj;
  for (const campo of ['correo', 'telefono', 'formulario', 'tipocom', 'otro', 'direccion', 'ubicacion', 'horario'] as const) {
    it(campo, () => {
      expect(doc({ ...llena, [campo]: '' })[campo]).toBe('');
    });
  }
  it('protocolo desmarcado se guarda false', () => {
    expect(doc({ ...llena, protocolo: false }).protocolo_actuacion).toBe(false);
  });
  it('solo teléfono cuenta 1 canal (la modalidad vacía no suma)', () => {
    expect(doc({ institucion: 'Ministerio de Prueba', tipo: 'Ministerios', telefono: '1500', tipocom: '' }).canales).toBe(1);
  });
});

describe('Directorio: cada campo opcional vaciado se guarda vacío', () => {
  const llena: EntradaDirectorio = {
    nombre_institucion: 'Ministerio de Prueba', siglas: 'MP', sector: 'Ministerios', correo: 'uip@prueba.gob.gt',
    telefono: '2222-2222', direccion: 'Zona 1', horario_atencion: '8 a 16', sitio_web: 'https://prueba.gob.gt',
    solicitud_en_linea: true, informacion_publica_oficio: true,
    enlaces_solicitud: ['https://prueba.gob.gt/solicitud'], enlaces_oficio: ['https://prueba.gob.gt/oficio']
  };
  const padre = (e: EntradaDirectorio) =>
    registroDirectorioADocs({ id: 1, ...validarDirectorio(e), latitud: 0, longitud: 0, ultima_actualizacion: '2026-12-20' })[0].data as unknown as Obj;
  for (const campo of ['correo', 'telefono', 'direccion', 'horario_atencion', 'sitio_web'] as const) {
    it(campo, () => {
      expect(padre({ ...llena, [campo]: '' })[campo]).toBe('');
    });
  }
  it('sin enlaces y desmarcada: la casilla queda en no', () => {
    const d = padre({ ...llena, solicitud_en_linea: false, enlaces_solicitud: [] });
    expect(d.solicitud_en_linea).toBe(false);
  });
  it('marcada sin enlaces pero con sitio web: se guarda (el sitio público abre el sitio web)', () => {
    expect(padre({ ...llena, enlaces_solicitud: [] }).solicitud_en_linea).toBe(true);
  });
  it('marcada sin enlaces ni sitio web: no se guarda, con el error en la casilla', () => {
    let error: unknown;
    try {
      validarDirectorio({ ...llena, sitio_web: '', enlaces_solicitud: [], enlaces_oficio: [] });
    } catch (e) { error = e; }
    expect(error).toBeInstanceOf(ErrorDatos);
    expect(Object.keys((error as ErrorDatos).campos ?? {}).sort()).toEqual(['informacion_publica_oficio', 'solicitud_en_linea']);
  });
  it('directorioSinEnlace informa (sin corregir) los registros guardados así', () => {
    expect(directorioSinEnlace([
      { nombre_institucion: 'A', sitio_web: '', solicitud_en_linea: true, enlaces_solicitud: [] },
      { nombre_institucion: 'B', sitio_web: 'https://b.gob.gt', solicitud_en_linea: true, enlaces_solicitud: [] },
      { nombre_institucion: 'C', sitio_web: '', informacion_publica_oficio: true, enlaces_oficio: ['https://c.gob.gt'] }
    ])).toEqual(['A']);
  });
});

describe('Vehículos: cada campo opcional vaciado se guarda vacío', () => {
  const llena: EntradaVehiculo = {
    plate: 'O-123ABC', plateType: 'O', department: 'Ministerio de Educación', tipoInst: 'Ministerio', brand: 'Toyota',
    model: 'Hilux', color: 'Blanco', year: '2020', authorizedUse: 'Oficial', vehicleType: 'Pick-up', unidadEjecutora: 'UE 1'
  };
  const doc = (e: EntradaVehiculo) => vehiculoADoc({ ...validarVehiculo(e), lastUpdate: '2026-12-20' })?.data as unknown as Obj;
  const enDoc: Record<string, string> = {
    tipoInst: 'tipoInst', brand: 'brand', model: 'model', color: 'color', authorizedUse: 'authorizedUse', vehicleType: 'vehicleType',
    unidadEjecutora: 'unidadEjecutora'
  };
  for (const [campo, clave] of Object.entries(enDoc)) {
    it(campo, () => {
      const d = doc({ ...llena, [campo]: '' });
      expect(d[clave] ?? '').toBe('');
    });
  }
  it('year vacío no inventa un año', () => {
    expect(Number(doc({ ...llena, year: '' }).year ?? 0)).toBe(0);
  });
});

describe('Tableros y Riesgo: opcionales vaciados', () => {
  it('Tablero: siglas y dependencia', () => {
    const v = validarTablero({
      nombre_institucion: 'Ministerio de Prueba', siglas: '', tipo_dependencia: 'Ministerios', dependencia: '',
      link_tablero: 'https://prueba.gob.gt/tablero', descripcion: 'Tablero de prueba', estado: 'Disponible'
    });
    const d = tableroADoc(registroTablero(1, v, '2026-12-20') as unknown as Obj).data as unknown as Obj;
    expect(d.siglas).toBe('');
    expect(d.dependencia).toBe('');
  });
  it('Riesgo: siglas y verificación de la CGC', () => {
    const v = validarInstitucionRiesgo({
      siglas: '', nombre: 'Ministerio de Prueba', sector: 'Ministerios', estado: 'parcial', nivel: 'Básico',
      checks: { identificacion: false, analisis: false, presentacion: false }, buenasPracticas: false, verificacionCGC: ''
    });
    const d = institucionRiesgoADoc('2025', registroInstitucionRiesgo(1, v, '2026-12-20') as unknown as Obj).data as unknown as Obj;
    expect(d.siglas ?? '').toBe('');
    expect(d.verificacion_cgc ?? d.verificacionCGC ?? '').toBe('');
  });
});

describe('Textos largos: el límite del formulario es el de la validación', () => {
  const canal: EntradaCanal = { institucion: 'Ministerio de Prueba', tipo: 'Ministerios', telefono: '1500' };
  for (const [campo, max] of Object.entries(LARGOS_CANAL)) {
    it(`canal: ${campo} hasta ${max}`, () => {
      expect(() => validarCanal({ ...canal, [campo]: 'x'.repeat(max) })).not.toThrow();
      expect(() => validarCanal({ ...canal, [campo]: 'x'.repeat(max + 1) })).toThrow(ErrorDatos);
    });
  }
  const dir: EntradaDirectorio = { nombre_institucion: 'Ministerio de Prueba', siglas: 'MP', sector: 'Ministerios', correo: 'uip@prueba.gob.gt', telefono: '2222-2222' };
  for (const [campo, max] of Object.entries(LARGOS_DIRECTORIO)) {
    it(`directorio: ${campo} hasta ${max}`, () => {
      expect(() => validarDirectorio({ ...dir, [campo]: 'x'.repeat(max) })).not.toThrow();
      expect(() => validarDirectorio({ ...dir, [campo]: 'x'.repeat(max + 1) })).toThrow(ErrorDatos);
    });
  }
});
