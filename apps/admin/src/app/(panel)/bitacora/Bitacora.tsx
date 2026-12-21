'use client';
// Bitácora de auditoría (inmutable: las reglas no permiten editar ni borrar entradas).
//
// - Filtros que consulta Firestore (no filtran solo lo cargado): pantalla, tipo de acción, cuenta
//   (correo exacto) y rango de fechas (hora de Guatemala). Orden: fecha del SERVIDOR (`updatedAt`),
//   de la más reciente a la más antigua; páginas de 100 con «Cargar entradas anteriores».
// - Tarjetas con el número de entradas de cada tipo en el rango filtrado (consultas de conteo).
// - «Ver cambios»: el antes y el después de cada campo que cambió (entradas desde 2026-12-20).
// - Exportar descarga TODO el rango filtrado (no solo lo cargado), hasta 5 000 entradas; la descarga
//   queda anotada en la bitácora. Imprimir usa la hoja de estilo de impresión.
//
// Costo en lecturas de Firestore (cuota gratuita: 50 000 al día): cada página cobra 1 lectura por
// entrada (100); cada tarjeta, 1 lectura por cada 1 000 entradas contadas (mínimo 1); exportar, 1 por
// entrada exportada. Por eso las tarjetas y la exportación se piden con un botón, no al abrir.
import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import {
  CONTEO_OTRAS_BITACORA, CONTEO_TOTAL_BITACORA, ENCABEZADOS_BITACORA, GRUPOS_ACCION_BITACORA, MAX_EXPORTACION_BITACORA, PANTALLAS_FILTRO_BITACORA, construirCsv,
  AVISO_APARIENCIA, MARCA_RECORTE, detalleBitacoraMarcado, documentoBitacora, etiquetaCampo, fechaHoraGuatemala, filaBitacora, moduloBitacoraVisible, nombreArchivoPantalla,
  registroBitacoraMarcado, registroBitacoraVisible, rolBitacoraVisible, tarjetasConteoBitacora, celdaCambio, tituloCambiosComprobados, valorCompletoVisible, type CeldaCambio, type EntradaBitacora, type FiltroBitacora, type Pagina
} from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { Dialogo } from '@/components/Dialogo';
import { Icono } from '@/components/Icono';
import { EncabezadoPagina } from '@/components/Pagina';
import { BotonFila, Tabla, type Columna } from '@/components/Tabla';
import { datos } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { mensajeError } from '@/lib/errores';
import { fecha } from '@/lib/formato';

const TAMANO = 100;
const TODAS = '';

interface Formulario { pantalla: string; grupo: string; usuario: string; desde: string; hasta: string }
const VACIO: Formulario = { pantalla: TODAS, grupo: TODAS, usuario: '', desde: '', hasta: '' };

function aFiltro(f: Formulario): FiltroBitacora {
  const pantalla = PANTALLAS_FILTRO_BITACORA.find((p) => p.etiqueta === f.pantalla);
  return {
    ...(pantalla ? { modulos: pantalla.modulos } : {}),
    ...(f.grupo ? { acciones: GRUPOS_ACCION_BITACORA[f.grupo] ?? [] } : {}),
    ...(f.usuario.trim() ? { usuario: f.usuario.trim().toLowerCase() } : {}),
    ...(f.desde ? { desde: f.desde } : {}),
    ...(f.hasta ? { hasta: f.hasta } : {})
  };
}

function describir(f: Formulario): string {
  const partes = [
    f.pantalla && `pantalla «${f.pantalla}»`, f.grupo && `tipo «${f.grupo}»`, f.usuario.trim() && `cuenta ${f.usuario.trim()}`,
    (f.desde || f.hasta) && `del ${f.desde || 'inicio'} al ${f.hasta || 'hoy'}`
  ].filter(Boolean);
  return partes.length ? partes.join(', ') : 'todas las entradas';
}

type Fila = [string, [string | null, string | null]];

/** Valor completo de un campo de primer nivel del documento principal, si se mostró recortado. */
function ValorCompleto({ valor }: { valor: unknown }) {
  const t = valorCompletoVisible(valor);
  if (t === null) return null;
  return (
    <details className="valor-completo">
      <summary>Ver el valor completo ({t.length} caracteres)</summary>
      <p>{t}</p>
    </details>
  );
}

/**
 * Valor de una celda con lo distinto resaltado: <del>/<ins> (semántica), subrayado y entre corchetes
 * (no solo color), y la nota con la posición y el código de cada carácter que cambió.
 */
function Celda({ celda, lado }: { celda: CeldaCambio; lado: 'antes' | 'despues' }) {
  const Marca = lado === 'antes' ? 'del' : 'ins';
  return (
    <span className="valor-cambio">
      {celda.inicio}
      {celda.distinto || celda.nota ? <Marca className="tramo-cambiado">[{celda.distinto}]</Marca> : null}
      {celda.fin}
      {celda.nota ? <span className="nota-diferencia">{celda.nota}</span> : null}
    </span>
  );
}

/** Tabla antes → después de un grupo de campos (en pantallas angostas, antes y después se apilan). */
function TablaCambios({ titulo, idTitulo, filas, valores }: { titulo?: string; idTitulo?: string; filas: Fila[]; valores?: EntradaBitacora['valores'] }) {
  // Un valor recortado o resumido del documento principal se puede desplegar entero (de `valores`).
  const largo = (t: string | null) => t !== null && (t.includes(MARCA_RECORTE) || t.includes('caracteres en total)'));
  return (
    <div className="tabla-contenedor">
      <table className="tabla tabla-cambios" aria-labelledby={idTitulo}>
        {titulo ? <caption className="solo-lectores">{titulo}</caption> : null}
        <thead><tr><th scope="col">Campo</th><th scope="col">Antes</th><th scope="col">Después</th></tr></thead>
        <tbody>
          {filas.map(([campo, [antes, despues]]) => {
            const enValores = valores && (campo in valores.antes || campo in valores.despues);
            return (
              <tr key={campo}>
                <th scope="row">{etiquetaCampo(campo)}</th>
                <td className="valor-antes" data-etiqueta="Antes">
                  <Celda celda={celdaCambio(antes, despues, 'antes', campo)} lado="antes" />
                  {enValores && largo(antes) ? <ValorCompleto valor={valores.antes[campo]} /> : null}
                </td>
                <td className="valor-despues" data-etiqueta="Después">
                  <Celda celda={celdaCambio(despues, antes, 'despues', campo)} lado="despues" />
                  {enValores && largo(despues) ? <ValorCompleto valor={valores.despues[campo]} /> : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Antes → después de cada campo de una entrada. Primero lo comprobado por las reglas (el documento
 * principal, de `valores`); aparte, lo que el navegador declaró sin que las reglas lo comprueben.
 */
function DetalleCambios({ entrada }: { entrada: EntradaBitacora }) {
  const idDeclarado = useId();
  const filas = Object.entries(entrada.cambios);
  const declaradas = Object.entries(entrada.cambiosDeclarados);
  if (!filas.length && !declaradas.length) {
    return <p>Esta entrada no guarda el detalle campo por campo (es anterior al 20/12/2026 o no cambió datos). Detalle: <span className="texto-exacto">{detalleBitacoraMarcado(entrada.details) || '—'}</span></p>;
  }
  const apariencia = [...filas, ...declaradas].some(([, [, d]]) => d?.includes(AVISO_APARIENCIA));
  return (
    <>
      {apariencia ? <p className="aviso-apariencia" role="note"><Icono nombre="alerta" /> {AVISO_APARIENCIA}: los caracteres que se ven iguales o no se ven van marcados con su código (por ejemplo «о [U+043E cirílica]» o «[U+200B espacio de ancho cero]»).</p> : null}
      {filas.length ? <TablaCambios titulo={tituloCambiosComprobados(entrada)} filas={filas} valores={entrada.valores} /> : null}
      {declaradas.length ? (
        <>
          <h3 className="titulo-bloque" id={idDeclarado}>Declarado por el panel, no comprobado</h3>
          <p className="tenue">Lo escribió el navegador junto con la entrada y las reglas no comparan estos valores con los documentos: normalmente son otros documentos guardados en el mismo cambio (enlaces, criterios, KPI…).</p>
          <TablaCambios idTitulo={idDeclarado} filas={declaradas} />
        </>
      ) : null}
    </>
  );
}

export function Bitacora() {
  const avisar = useAvisos();
  const idForm = useId();
  const idDialogo = useId();
  const [form, setForm] = useState<Formulario>(VACIO);
  const [aplicado, setAplicado] = useState<Formulario>(VACIO);
  const [pagina, setPagina] = useState<Pagina<EntradaBitacora> | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);
  const [conteos, setConteos] = useState<Record<string, number | null> | null>(null);
  const [contando, setContando] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [detalle, setDetalle] = useState<EntradaBitacora | null>(null);

  const consultar = useCallback(async (f: Formulario, antesDe: string | null) => {
    setCargando(true);
    setError('');
    try {
      const p = await datos().listarBitacora({ tamano: TAMANO, antesDe, filtro: aFiltro(f) });
      setPagina((x) => (antesDe && x ? { elementos: [...x.elementos, ...p.elementos], siguiente: p.siguiente } : p));
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }, []);

  // Primera página al abrir (sin filtros). Los estados se fijan solo cuando responde la consulta.
  useEffect(() => {
    let vigente = true;
    datos().listarBitacora({ tamano: TAMANO, filtro: {} }).then(
      (p) => { if (vigente) setPagina(p); },
      (e: unknown) => { if (vigente) setError(mensajeError(e)); }
    );
    return () => { vigente = false; };
  }, []);

  const aplicar = (e: FormEvent) => {
    e.preventDefault();
    if (form.desde && form.hasta && form.desde > form.hasta) {
      setError('La fecha «Desde» debe ser anterior o igual a «Hasta».');
      return;
    }
    setAplicado(form);
    setPagina(null);
    setConteos(null);
    void consultar(form, null);
  };

  const limpiar = () => {
    setForm(VACIO);
    setAplicado(VACIO);
    setPagina(null);
    setConteos(null);
    void consultar(VACIO, null);
  };

  const contar = async () => {
    setContando(true);
    try {
      const { acciones: _, ...base } = aFiltro(aplicado);
      // Sin filtro de tipo: también el total (acciones = []), para la tarjeta «Otras acciones».
      const grupos = aplicado.grupo
        ? { [aplicado.grupo]: GRUPOS_ACCION_BITACORA[aplicado.grupo] ?? [] }
        : { ...GRUPOS_ACCION_BITACORA, [CONTEO_TOTAL_BITACORA]: [] };
      setConteos(await datos().contarBitacora(base, grupos));
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setContando(false);
    }
  };

  const exportar = async (formato: 'csv' | 'json') => {
    setExportando(true);
    try {
      const r = await datos().exportarBitacora(aFiltro(aplicado), formato);
      if (formato === 'csv') {
        descargar(nombreArchivoPantalla('bitacora', 'csv'), construirCsv(r.entradas.map(filaBitacora), ENCABEZADOS_BITACORA), 'text/csv;charset=utf-8');
      } else {
        descargar(nombreArchivoPantalla('bitacora', 'json'), JSON.stringify(r.entradas, null, 2), 'application/json');
      }
      const tope = r.truncada
        ? ` El rango tiene más de ${MAX_EXPORTACION_BITACORA.toLocaleString('es-GT')} entradas: se exportaron las ${MAX_EXPORTACION_BITACORA.toLocaleString('es-GT')} más recientes. Acote las fechas y exporte por partes.`
        : '';
      const nota = r.anotada ? '' : ' Aviso: no se pudo anotar la exportación en la bitácora.';
      avisar(`Se exportaron ${r.entradas.length} entradas (${describir(aplicado)}).${tope}${nota}`, r.truncada || !r.anotada ? 'error' : 'exito');
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setExportando(false);
    }
  };

  const columnas: Columna<EntradaBitacora>[] = [
    { titulo: 'Fecha (hora de Guatemala)', celda: (e) => fechaHoraGuatemala(e.timestamp) },
    { titulo: 'Usuario', celda: (e) => <>{e.user}<br /><span className="tenue">{rolBitacoraVisible(e.userRole)}</span></> },
    { titulo: 'Acción', celda: (e) => e.action },
    { titulo: 'Pantalla', celda: (e) => moduloBitacoraVisible(e) },
    {
      titulo: 'Registro',
      celda: (e) => documentoBitacora(e)
        ? <><span className="texto-exacto">{registroBitacoraMarcado(e)}</span><br /><span className="tenue" title="Documento escrito (comprobado)">{documentoBitacora(e)}</span></>
        : <span className="texto-exacto">{registroBitacoraMarcado(e)}</span>
    },
    { titulo: 'Detalle', celda: (e) => detalleBitacoraMarcado(e.details), clase: 'celda-detalle' }
  ];

  const entradas = pagina?.elementos;
  const filtrado = describir(aplicado);
  const hayFiltro = JSON.stringify(aplicado) !== JSON.stringify(VACIO);

  return (
    <section className="seccion seccion-bitacora">
      <EncabezadoPagina
        titulo="Bitácora de auditoría"
        descripcion="Registro inmutable de cada cambio y cada ingreso al panel: quién, cuándo, en qué pantalla, qué registro y qué cambió."
        principal={<button type="button" className="boton secundario" onClick={() => window.print()}><Icono nombre="documento" /> Imprimir</button>}
        masAcciones={(
          <>
            <button type="button" className="opcion" onClick={() => { void exportar('csv'); }} disabled={exportando}>
              <Icono nombre="descargar" /> Exportar el rango filtrado (CSV)
            </button>
            <button type="button" className="opcion" onClick={() => { void exportar('json'); }} disabled={exportando}>
              <Icono nombre="descargar" /> Exportar el rango filtrado (JSON)
            </button>
          </>
        )}
      />
      <form className="filtros filtros-bitacora" onSubmit={aplicar} aria-labelledby={`${idForm}-t`} noValidate>
        <h2 id={`${idForm}-t`} className="solo-lectores">Filtrar la bitácora</h2>
        <div className="campo">
          <label htmlFor={`${idForm}-pantalla`}>Pantalla</label>
          <select id={`${idForm}-pantalla`} value={form.pantalla} onChange={(e) => setForm({ ...form, pantalla: e.target.value })}>
            <option value={TODAS}>Todas</option>
            {PANTALLAS_FILTRO_BITACORA.map((p) => <option key={p.etiqueta} value={p.etiqueta}>{p.etiqueta}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={`${idForm}-grupo`}>Tipo de acción</label>
          <select id={`${idForm}-grupo`} value={form.grupo} onChange={(e) => setForm({ ...form, grupo: e.target.value })}>
            <option value={TODAS}>Todas</option>
            {Object.keys(GRUPOS_ACCION_BITACORA).map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor={`${idForm}-usuario`}>Cuenta (correo exacto)</label>
          <input id={`${idForm}-usuario`} type="email" value={form.usuario} onChange={(e) => setForm({ ...form, usuario: e.target.value })} maxLength={254} autoComplete="off" />
        </div>
        <div className="campo">
          <label htmlFor={`${idForm}-desde`}>Desde</label>
          <input id={`${idForm}-desde`} type="date" value={form.desde} onChange={(e) => setForm({ ...form, desde: e.target.value })} />
        </div>
        <div className="campo">
          <label htmlFor={`${idForm}-hasta`}>Hasta</label>
          <input id={`${idForm}-hasta`} type="date" value={form.hasta} onChange={(e) => setForm({ ...form, hasta: e.target.value })} />
        </div>
        <div className="acciones-filtro">
          <button type="submit" className="boton primario" disabled={cargando}>Filtrar</button>
          {hayFiltro ? <button type="button" className="boton secundario" onClick={limpiar} disabled={cargando}>Quitar filtros</button> : null}
        </div>
      </form>
      <p className="solo-impresion">Filtro: {filtrado}. Impreso el {fecha(new Date().toISOString())}.</p>

      <div className="conteos-bitacora">
        {conteos ? (
          <ul className="tarjetas" aria-label={`Entradas por tipo (${filtrado})`}>
            {tarjetasConteoBitacora(conteos).map(([g, n]) => (
              <li key={g} className="tarjeta">
                <span className="tarjeta-valor">{n !== null ? n.toLocaleString('es-GT') : g === CONTEO_OTRAS_BITACORA ? 'Sin dato' : 'Más de 10 000'}</span>
                <span className="tarjeta-titulo">{g}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>
            <button type="button" className="boton secundario" onClick={() => { void contar(); }} disabled={contando}>
              {contando ? 'Contando…' : 'Contar entradas por tipo'}
            </button>{' '}
            <span className="ayuda">Cuesta 1 lectura por cada 1 000 entradas del rango.</span>
          </p>
        )}
      </div>

      <Tabla
        titulo="Entradas de la bitácora"
        columnas={columnas}
        filas={entradas}
        clave={(e) => e.id}
        unidad="entradas"
        contador={entradas ? `${entradas.length} entradas cargadas (${filtrado})${pagina?.siguiente ? '; hay más anteriores' : ''}.` : undefined}
        error={error}
        compacta
        acciones={(e) => (
          <BotonFila icono="ojo" texto="Ver cambios" etiqueta={`Ver cambios de ${e.action} · ${registroBitacoraVisible(e)} · ${fechaHoraGuatemala(e.timestamp)}`} onClick={() => setDetalle(e)} />
        )}
        vacio={{
          mensaje: hayFiltro ? 'Ninguna entrada coincide con el filtro.' : 'La bitácora no tiene entradas.',
          accion: hayFiltro ? <button type="button" className="boton secundario" onClick={limpiar}>Quitar filtros</button> : undefined
        }}
      />
      {entradas && pagina?.siguiente ? (
        <button type="button" className="boton secundario" onClick={() => { void consultar(aplicado, pagina.siguiente); }} disabled={cargando}>
          {cargando ? 'Cargando…' : 'Cargar entradas anteriores'}
        </button>
      ) : null}

      <Dialogo abierto={detalle !== null} onCerrar={() => setDetalle(null)} tituloId={idDialogo} className="dialogo-cambios">
        {detalle ? (
          <div className="dialogo-cuerpo">
            <h2 id={idDialogo}>Cambios: {detalle.action}</h2>
            <p className="cabecera-cambios">
              <span className="texto-exacto" title="Registro (texto escrito por el panel; letra que distingue I/l/1 y O/0)">{registroBitacoraMarcado(detalle)}</span>
              {documentoBitacora(detalle) ? <> (documento: <span className="texto-exacto">{documentoBitacora(detalle)}</span>)</> : null} · {moduloBitacoraVisible(detalle)} · {fechaHoraGuatemala(detalle.timestamp)} · {detalle.user} ({rolBitacoraVisible(detalle.userRole)})
            </p>
            <DetalleCambios entrada={detalle} />
            <div className="acciones">
              <button type="button" className="boton secundario" onClick={() => setDetalle(null)}>Cerrar</button>
            </div>
          </div>
        ) : null}
      </Dialogo>
    </section>
  );
}

