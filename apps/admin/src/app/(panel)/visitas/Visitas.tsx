'use client';
// Auditoría de visitas del sitio público (docs/auditoria-de-visitas.md). Los eventos están en Realtime
// Database, un nodo por día de Guatemala; esta pantalla descarga los días del rango elegido (una lectura
// por día, hasta DIAS_MAXIMOS_CONSULTA) y calcula todo en el navegador: totales, páginas, procedencia,
// equipos, placas consultadas, placas con intención de denuncia y el recorrido de cada sesión.
//
// Quién lee lo deciden las reglas (database.rules.json) con la lista /visitas_acceso, no los roles de
// Firestore. Al abrir la pantalla, un administrador reconcilia esa lista con los usuarios del panel.
// Exportar y depurar quedan anotados en la bitácora; depurar es solo de administración, pide escribir
// una palabra y nunca toca los últimos DIAS_PROTEGIDOS días (las reglas tampoco lo permiten).
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { nombreArchivoPantalla } from '@pia/datos/admin';
import {
  DIAS_MAXIMOS_CONSULTA, DIAS_PROTEGIDOS, csvEventos, diaDeFecha, fechaDeDia, fechaHoraGuatemala, numeroDeClave,
  numeroDia, recorridoSesion, resumirVisitas, SIN_PROCEDENCIA, type Cuenta, type CuentaAccion, type Depuracion,
  type EventoLeido, type OrigenLeido, type PlacaConsultada, type PlacaDenunciada, type ResumenSesion, type RolVisitas
} from '@pia/datos/visitas';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { Dialogo, useDialogo } from '@/components/Dialogo';
import { Icono } from '@/components/Icono';
import { BotonesExportar, EncabezadoPagina, Pastilla } from '@/components/Pagina';
import { Pestanas, idPanel, idPestana } from '@/components/Pestanas';
import { useSesion } from '@/components/Sesion';
import { Tabla, type Columna } from '@/components/Tabla';
import { datos, visitas } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { mensajeError } from '@/lib/errores';
import { numero, plural } from '@/lib/formato';
import './visitas.css';

type Pestana = 'resumen' | 'placas' | 'procedencia' | 'sesiones' | 'datos';
type Acceso = { tipo: 'cargando' } | { tipo: 'sin-configurar' } | { tipo: 'sin-acceso'; detalle: string } | { tipo: 'ok'; rol: RolVisitas };

/** Por encima de esto se pide confirmar antes de descargar (cada día es una lectura completa del día). */
const DIAS_AVISO = 31;
const SESIONES_MOSTRADAS = 300;
const PALABRA_DEPURAR = 'DEPURAR';

const NOMBRES_TIPO: Readonly<Record<string, string>> = {
  vista: 'Abrió la página', salida: 'Dejó la página', busqueda: 'Buscó una placa', denuncia: 'Pulsó «Reportar»',
  canal: 'Abrió un canal de denuncia', enlace_denuncia: 'Abrió Vigilando la Integridad', recorrido: 'Recorrido guiado',
  instalar: 'Instalar la aplicación', descarga: 'Descargó un archivo', idioma: 'Cambió el idioma'
};
const NOMBRES_RESULTADO: Readonly<Record<string, string>> = { encontrada: 'Encontrada', no_encontrada: 'No encontrada', error: 'Error al consultar' };
const NOMBRES_DETALLE: Readonly<Record<string, string>> = {
  telefono: 'teléfono', correo: 'correo', formulario: 'formulario', vigilando: 'Vigilando la Integridad',
  automatico: 'se abrió solo, primera visita a la página', abierto: 'abierto por la persona', terminado: 'terminado',
  aceptada: 'aceptada', rechazada: 'rechazada', guia: 'guía de instalación', 'en-aplicacion': 'ya instalada'
};
const NOMBRES_DISPOSITIVO: Readonly<Record<string, string>> = { movil: 'Teléfono', tableta: 'Tableta', escritorio: 'Computadora', desconocido: 'Desconocido' };
const NOMBRES_ORIGEN: Readonly<Record<OrigenLeido, string>> = { texto: 'escrita', ejemplo: 'ejemplo', voz: 'voz', escaner: 'escáner', sin_dato: 'sin dato' };
const procedencia = (r: string) => (r === SIN_PROCEDENCIA ? 'Directa o sin dato' : r);
/** Nombre legible de una acción («tipo» o «tipo:detalle»; el detalle puede llevar «:», como el idioma «es:en»). */
function nombreAccion(clave: string): string {
  const i = clave.indexOf(':');
  const tipo = i < 0 ? clave : clave.slice(0, i);
  const detalle = i < 0 ? '' : clave.slice(i + 1);
  return `${NOMBRES_TIPO[tipo] ?? tipo}${detalle ? ` (${NOMBRES_DETALLE[detalle] ?? detalle})` : ''}`;
}

const CRITERIO_SESION = '«Sesiones»: sesiones que llegaron así (lo dice su primera página). «Páginas vistas»: todas las páginas vistas en esas sesiones.';

const hoy = () => numeroDia(Date.now());
const duracion = (ms: number | null | undefined) => {
  if (typeof ms !== 'number') return '—';
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
};
const kb = (bytes: number) => (bytes < 1024 * 1024 ? `${numero(Math.ceil(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
const corto = (id: string) => id.slice(0, 6);

function TonoResultado({ r }: { r: string }) {
  return <Pastilla tono={r === 'encontrada' ? 'verde' : r === 'no_encontrada' ? 'ambar' : 'rojo'}>{NOMBRES_RESULTADO[r] ?? r}</Pastilla>;
}

/** Barra proporcional en SVG (sin estilos en línea: el ancho es un atributo). */
function Barra({ valor, maximo }: { valor: number; maximo: number }) {
  const ancho = maximo > 0 ? Math.max(1, Math.round((valor / maximo) * 100)) : 0;
  return (
    <svg className="barra-visitas" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <rect width="100" height="10" className="fondo" />
      <rect width={ancho} height="10" className="valor" />
    </svg>
  );
}

/**
 * Tabla de vistas y sesiones. `criterio` explica qué cuenta cada columna en esa tabla (la procedencia
 * y el equipo son de la sesión; el idioma, de cada vista). La proporción es de las sesiones.
 */
function TablaCuentas({ titulo, filas, nombre, criterio }: { titulo: string; filas: readonly Cuenta[]; nombre?: (clave: string) => string; criterio: string }) {
  const maximo = Math.max(0, ...filas.map((c) => c.sesiones));
  const columnas: Columna<Cuenta>[] = [
    { titulo, celda: (c) => (nombre ? nombre(c.clave) : c.clave) || '—' },
    { titulo: 'Sesiones', celda: (c) => numero(c.sesiones), clase: 'numero' },
    { titulo: 'Páginas vistas', celda: (c) => numero(c.vistas), clase: 'numero' },
    { titulo: 'Proporción de sesiones', celda: (c) => <Barra valor={c.sesiones} maximo={maximo} /> }
  ];
  return (
    <div className="tabla-con-criterio">
      <Tabla titulo={titulo} columnas={columnas} filas={filas} clave={(c) => c.clave} unidad="filas" compacta
        contador={`${plural(filas.length, 'fila', 'filas')}.`} vacio={{ mensaje: 'Sin datos en el rango.' }} />
      <p className="tenue criterio-tabla">{criterio}</p>
    </div>
  );
}

/** Tabla de acciones: veces que ocurrió y sesiones distintas. */
function TablaAcciones({ filas }: { filas: readonly CuentaAccion[] }) {
  const maximo = Math.max(0, ...filas.map((c) => c.veces));
  return (
    <div className="tabla-con-criterio">
      <Tabla titulo="Otras acciones" unidad="acciones" compacta filas={filas} clave={(c) => c.clave}
        contador={`${plural(filas.length, 'acción distinta', 'acciones distintas')}.`} vacio={{ mensaje: 'Sin acciones en el rango.' }}
        columnas={[
          { titulo: 'Acción', celda: (c) => nombreAccion(c.clave) },
          { titulo: 'Veces', celda: (c) => numero(c.veces), clase: 'numero' },
          { titulo: 'Sesiones', celda: (c) => numero(c.sesiones), clase: 'numero' },
          { titulo: 'Proporción', celda: (c) => <Barra valor={c.veces} maximo={maximo} /> }
        ]} />
      <p className="tenue criterio-tabla">«Veces»: cuántas veces ocurrió la acción. «Sesiones»: en cuántas sesiones ocurrió al menos una vez.</p>
    </div>
  );
}

export function Visitas() {
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  const sesionActual = useSesion();
  const perfil = sesionActual.tipo === 'activo' ? sesionActual.perfil : null;
  const idDesde = useId();
  const idHasta = useId();
  const [acceso, setAcceso] = useState<Acceso>(() => (visitas().configurada ? { tipo: 'cargando' } : { tipo: 'sin-configurar' }));
  const [desde, setDesde] = useState(() => fechaDeDia(hoy() - 6));
  const [hasta, setHasta] = useState(() => fechaDeDia(hoy()));
  const [eventos, setEventos] = useState<EventoLeido[] | null>(null);
  const [consultado, setConsultado] = useState<{ desde: number; hasta: number; bytes: number; ahora: number } | null>(null);
  const [avance, setAvance] = useState<{ hechos: number; total: number; bytes: number } | null>(null);
  const [error, setError] = useState('');
  const [pestana, setPestana] = useState<Pestana>('resumen');
  const [filtroSesion, setFiltroSesion] = useState('');
  const [sesionAbierta, setSesionAbierta] = useState<string | null>(null);
  const [depurar, setDepurar] = useState(false);
  const [versionDepuraciones, setVersionDepuraciones] = useState(0);
  const cancelar = useRef<AbortController | null>(null);

  const consultar = useCallback(async (d: number, h: number) => {
    cancelar.current?.abort();
    const c = new AbortController();
    cancelar.current = c;
    setError('');
    setAvance({ hechos: 0, total: h - d + 1, bytes: 0 });
    try {
      const r = await visitas().leerDias(d, h, { senal: c.signal, alAvanzar: setAvance });
      if (c.signal.aborted) return;
      setEventos(r.eventos);
      setConsultado({ desde: d, hasta: h, bytes: r.bytes, ahora: Date.now() });
      setSesionAbierta(null);
    } catch (e) {
      if (!c.signal.aborted) setError(mensajeError(e));
    } finally {
      if (cancelar.current === c) {
        cancelar.current = null;
        setAvance(null);
      }
    }
  }, []);

  useEffect(() => () => cancelar.current?.abort(), []);

  // Acceso: entrada propia en /visitas_acceso; un administrador reconcilia la lista con los usuarios.
  // Con acceso, primera consulta: los últimos 7 días.
  useEffect(() => {
    const v = visitas();
    if (!perfil || !v.configurada) return;
    let vivo = true;
    void (async () => {
      try {
        const rol = await v.miAcceso();
        if (!vivo) return;
        if (!rol) {
          setAcceso({ tipo: 'sin-acceso', detalle: perfil.rol === 'admin'
            ? 'Su cuenta de administración todavía no está en la lista de lectores de visitas. Otro administrador la agrega al abrir esta pantalla, o el equipo técnico con «npm run visitas:acceso».'
            : 'Su cuenta todavía no está en la lista de lectores de visitas. Se agrega cuando un administrador abre esta pantalla.' });
          return;
        }
        setAcceso({ tipo: 'ok', rol });
        void consultar(hoy() - 6, hoy());
        if (rol === 'admin' && perfil.rol === 'admin') {
          try {
            const r = await v.reconciliarAcceso(await datos().listarUsuarios(), perfil.uid);
            if (vivo && r.puestos + r.quitados > 0) {
              avisar(`Acceso a «Visitas» actualizado: ${plural(r.puestos, 'cuenta agregada o cambiada', 'cuentas agregadas o cambiadas')}, ${plural(r.quitados, 'quitada', 'quitadas')}.`, 'exito');
            }
          } catch (e) {
            if (vivo) avisar(`No se pudo revisar la lista de lectores de visitas: ${mensajeError(e)}`, 'error');
          }
        }
      } catch (e) {
        if (vivo) setAcceso({ tipo: 'sin-acceso', detalle: mensajeError(e) });
      }
    })();
    return () => { vivo = false; };
  }, [perfil, avisar, consultar]);

  const dDesde = diaDeFecha(desde);
  const dHasta = diaDeFecha(hasta);
  const dias = dDesde !== null && dHasta !== null ? dHasta - dDesde + 1 : 0;
  const errorRango = dDesde === null || dHasta === null ? 'Escriba las dos fechas.'
    : dias < 1 ? '«Desde» debe ser anterior o igual a «Hasta».'
      : dias > DIAS_MAXIMOS_CONSULTA ? `El rango no puede pasar de ${DIAS_MAXIMOS_CONSULTA} días.`
        : dHasta > hoy() ? '«Hasta» no puede ser una fecha futura.' : '';


  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (errorRango || dDesde === null || dHasta === null) return;
    if (dias > DIAS_AVISO && !await confirmar({
      titulo: 'Rango amplio',
      mensaje: `Va a descargar ${dias} días de visitas (una lectura por día). Con mucho tráfico puede tardar y gastar parte de la cuota mensual de descarga de la base. ¿Continuar?`,
      accion: 'Consultar'
    })) return;
    void consultar(dDesde, dHasta);
  };

  const resumen = useMemo(() => (eventos && consultado ? resumirVisitas(eventos, consultado.ahora) : null), [eventos, consultado]);
  const recorrido = useMemo(() => (eventos && sesionAbierta ? recorridoSesion(eventos, sesionAbierta) : []), [eventos, sesionAbierta]);

  const rango = consultado ? `${fechaDeDia(consultado.desde)} al ${fechaDeDia(consultado.hasta)}` : '';

  const exportar = (formato: 'csv' | 'json') => {
    if (!eventos || !consultado) return;
    const ordenados = [...eventos].sort((a, b) => a.ts - b.ts);
    const extra = [fechaDeDia(consultado.desde), fechaDeDia(consultado.hasta)];
    if (formato === 'csv') descargar(nombreArchivoPantalla('visitas', 'csv', extra), csvEventos(ordenados), 'text/csv;charset=utf-8');
    else descargar(nombreArchivoPantalla('visitas', 'json', extra), JSON.stringify(ordenados, null, 2), 'application/json');
    const que = `Visitas exportadas en ${formato.toUpperCase()}: ${ordenados.length} eventos del ${rango}.`;
    void datos().registrarExportacion('visitas', que).then((ok) => {
      avisar(ok ? `Se exportaron ${ordenados.length} eventos.` : `Se exportaron ${ordenados.length} eventos. Aviso: no se pudo anotar la exportación en la bitácora.`, ok ? 'exito' : 'error');
    }, () => avisar(`Se exportaron ${ordenados.length} eventos. Aviso: no se pudo anotar la exportación en la bitácora.`, 'error'));
  };

  const esAdminVisitas = acceso.tipo === 'ok' && acceso.rol === 'admin';
  const pestanas = [
    { id: 'resumen' as const, nombre: 'Resumen', icono: 'cifras' as const },
    { id: 'placas' as const, nombre: 'Placas', icono: 'vehiculo' as const },
    { id: 'procedencia' as const, nombre: 'Procedencia y equipos', icono: 'enlace' as const },
    { id: 'sesiones' as const, nombre: 'Sesiones', icono: 'usuario' as const },
    ...(esAdminVisitas ? [{ id: 'datos' as const, nombre: 'Conservación', icono: 'papelera' as const }] : [])
  ];

  const encabezado = (
    <EncabezadoPagina
      titulo="Visitas del sitio público"
      descripcion="Auditoría de uso del portal ciudadano: páginas, placas consultadas, placas con intención de denuncia y recorrido de cada sesión. Sin nombres, correos ni direcciones IP."
      sitioPublico={false}
      masAcciones={resumen ? <BotonesExportar onExportar={exportar} deshabilitado={!eventos?.length} unidad="eventos" /> : undefined}
    />
  );

  if (acceso.tipo !== 'ok') {
    return (
      <section className="seccion visitas">
        {encabezado}
        {acceso.tipo === 'cargando' ? <p className="tenue" role="status">Comprobando el acceso…</p> : null}
        {acceso.tipo === 'sin-configurar' ? (
          <div className="panel aviso-visitas" role="status">
            <h2>La auditoría de visitas no está configurada en este entorno</h2>
            <p>Falta la base de Realtime Database (<code>databaseURL</code> en la configuración del entorno). El sitio público no registra visitas hasta que se configure; el resto del panel funciona igual. Pasos en <code>docs/auditoria-de-visitas.md</code>.</p>
          </div>
        ) : null}
        {acceso.tipo === 'sin-acceso' ? (
          <div className="panel aviso-visitas" role="alert">
            <h2>Sin acceso a las visitas</h2>
            <p>{acceso.detalle}</p>
          </div>
        ) : null}
      </section>
    );
  }

  return (
    <section className="seccion visitas">
      {encabezado}
      <form className="filtros filtros-visitas" onSubmit={(e) => { void enviar(e); }} noValidate>
        <div className="campo">
          <label htmlFor={idDesde}>Desde</label>
          <input id={idDesde} type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor={idHasta}>Hasta</label>
          <input id={idHasta} type="date" value={hasta} min={desde || undefined} max={fechaDeDia(hoy())} onChange={(e) => setHasta(e.target.value)} />
        </div>
        <div className="acciones-rango">
          <button type="submit" className="boton primario" disabled={Boolean(errorRango) || avance !== null}>
            <Icono nombre="buscar" />{avance ? 'Consultando…' : 'Consultar'}
          </button>
          {avance ? <button type="button" className="boton secundario" onClick={() => cancelar.current?.abort()}>Detener</button> : null}
        </div>
        <p className={`nota-rango${errorRango ? ' error-formulario' : ' tenue'}`} aria-live="polite">
          {errorRango || `${dias} ${dias === 1 ? 'día' : 'días'} = ${dias} ${dias === 1 ? 'lectura' : 'lecturas'} (máximo ${DIAS_MAXIMOS_CONSULTA}). Fechas en hora de Guatemala.`}
        </p>
      </form>
      {avance ? (
        <div className="progreso-visitas" role="status">
          <progress max={avance.total} value={avance.hechos} aria-label="Días descargados" />
          <span>{avance.hechos} de {avance.total} días · {kb(avance.bytes)} descargados</span>
        </div>
      ) : null}
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {consultado && resumen ? (
        <p className="tenue resumen-consulta" data-prueba="consulta-visitas">
          Del {rango}: {numero(resumen.eventos)} eventos · {kb(consultado.bytes)} descargados.
        </p>
      ) : null}

      {resumen ? (
        <>
          <ul className="tarjetas tarjetas-visitas" aria-label="Totales del rango">
            <li className="tarjeta"><span className="tarjeta-valor" data-prueba="vistas">{numero(resumen.vistas)}</span><span className="tarjeta-titulo">Páginas vistas</span></li>
            <li className="tarjeta"><span className="tarjeta-valor" data-prueba="sesiones">{numero(resumen.sesiones)}</span><span className="tarjeta-titulo">Sesiones</span></li>
            <li className="tarjeta"><span className="tarjeta-valor" data-prueba="visitantes">{numero(resumen.visitantes)}</span><span className="tarjeta-titulo">Visitantes (navegadores)</span></li>
            <li className="tarjeta"><span className="tarjeta-valor" data-prueba="nuevos">{numero(resumen.nuevos)}</span><span className="tarjeta-titulo">Visitantes nuevos</span></li>
            <li className="tarjeta"><span className="tarjeta-valor" data-prueba="recurrentes">{numero(resumen.recurrentes)}</span><span className="tarjeta-titulo">Visitantes que volvieron</span></li>
            <li className="tarjeta"><span className="tarjeta-valor" data-prueba="vistas-hoy">{numero(resumen.vistasHoy)}</span><span className="tarjeta-titulo">Páginas vistas hoy</span></li>
            <li className="tarjeta"><span className="tarjeta-valor" data-prueba="busquedas">{numero(resumen.busquedas)}</span><span className="tarjeta-titulo">Búsquedas de placa <span className="tarjeta-detalle" data-prueba="busquedas-ejemplo">({plural(resumen.busquedasEjemplo, 'con placa de ejemplo', 'con placa de ejemplo')})</span></span></li>
            <li className="tarjeta"><span className="tarjeta-valor" data-prueba="denuncias">{numero(resumen.denuncias)}</span><span className="tarjeta-titulo">Clics en «Reportar»</span></li>
          </ul>
          <p className="tenue definiciones-visitas">
            Un visitante es un navegador, no una persona (si el navegador borró su identificador a mitad de una visita, cuenta como otro, igual que en los datos crudos). «Nuevos»: su primera visita en ese navegador fue en el rango.
            «Volvieron»: tuvieron en el rango al menos una sesión que no fue la primera; quien llegó por primera vez y volvió
            dentro del rango cuenta en los dos, por eso no suman el total.
          </p>
          <p className="tenue definiciones-visitas" data-prueba="nota-google-analytics">
            Esta pantalla es la auditoría propia del portal: cuenta a todos los visitantes y es el registro oficial. El sitio público
            también envía a Google Analytics, solo de quienes lo aceptan y sin placas, las páginas y las acciones; sus informes están
            en <a href="https://analytics.google.com/" target="_blank" rel="noopener noreferrer">Google Analytics</a> (o en la consola de
            Firebase → Analytics). Sus cifras serán menores y no coincidirán con estas: ver docs/google-analytics.md.
          </p>

          <Pestanas pestanas={pestanas} activa={pestana} onCambiar={setPestana} etiqueta="Vistas de la auditoría" prefijo="visitas" />
          <div role="tabpanel" id={idPanel('visitas', pestana)} aria-labelledby={idPestana('visitas', pestana)} className="panel-visitas">
            {pestana === 'resumen' ? (
              <>
                <Tabla titulo="Visitas por día" unidad="días" compacta filas={resumen.porDia} clave={(d) => d.dia}
                  contador={`${plural(resumen.porDia.length, 'día', 'días')} con visitas.`} vacio={{ mensaje: 'No hay visitas en el rango.' }}
                  columnas={[
                    { titulo: 'Día', celda: (d) => fechaDeDia(numeroDeClave(d.dia) ?? 0) },
                    { titulo: 'Vistas', celda: (d) => numero(d.vistas), clase: 'numero' },
                    { titulo: 'Sesiones', celda: (d) => numero(d.sesiones), clase: 'numero' },
                    { titulo: 'Proporción', celda: (d) => <Barra valor={d.vistas} maximo={Math.max(...resumen.porDia.map((x) => x.vistas))} /> }
                  ]} />
                <div className="tabla-con-criterio">
                  <Tabla titulo="Páginas más vistas" unidad="páginas" compacta filas={resumen.porPagina} clave={(p) => p.clave}
                    contador={`${plural(resumen.porPagina.length, 'página', 'páginas')}.`} vacio={{ mensaje: 'No hay vistas en el rango.' }}
                    columnas={[
                      { titulo: 'Página', celda: (p) => <code>{p.clave}</code> },
                      { titulo: 'Páginas vistas', celda: (p) => numero(p.vistas), clase: 'numero' },
                      { titulo: 'Sesiones', celda: (p) => numero(p.sesiones), clase: 'numero' },
                      { titulo: 'Tiempo promedio', celda: (p) => duracion(p.msPromedio) },
                      { titulo: 'Vistas con tiempo', celda: (p) => `${numero(p.conTiempo)} de ${numero(p.vistas)}`, clase: 'numero' }
                    ]} />
                  <p className="tenue criterio-tabla">
                    Tiempo promedio entre las vistas con tiempo medido. El tiempo de una vista llega al pasar a otra página del
                    sitio; la última página de cada sesión puede quedar sin tiempo, porque al cerrar la pestaña o salir del sitio
                    el navegador no siempre entrega el aviso.
                  </p>
                </div>
                <TablaAcciones filas={resumen.porAccion} />
              </>
            ) : null}

            {pestana === 'placas' ? (
              <PestanaPlacas placas={resumen.placas} placasConEjemplos={resumen.placasConEjemplos} denunciadas={resumen.placasDenunciadas} />
            ) : null}

            {pestana === 'procedencia' ? (
              <div className="rejilla-visitas">
                <TablaCuentas titulo="Sitio de procedencia" filas={resumen.porReferente} nombre={procedencia} criterio={CRITERIO_SESION} />
                <TablaCuentas titulo="Campaña (utm fuente / medio / campaña)" filas={resumen.porCampana} criterio={`${CRITERIO_SESION} Solo sesiones que llegaron con parámetros utm.`} />
                <TablaCuentas titulo="Tipo de equipo" filas={resumen.porDispositivo} nombre={(c) => NOMBRES_DISPOSITIVO[c] ?? c} criterio={CRITERIO_SESION} />
                <TablaCuentas titulo="Navegador" filas={resumen.porNavegador} criterio={CRITERIO_SESION} />
                <TablaCuentas titulo="Sistema" filas={resumen.porSistema} criterio={CRITERIO_SESION} />
                <TablaCuentas titulo="Idioma del sitio" filas={resumen.porIdioma}
                  criterio="«Páginas vistas»: vistas en ese idioma. «Sesiones»: sesiones que vieron al menos una página en ese idioma (quien cambia de idioma cuenta en los dos)." />
              </div>
            ) : null}

            {pestana === 'sesiones' ? (
              <PestanaSesiones sesiones={resumen.sesionesLista} filtro={filtroSesion} onFiltro={setFiltroSesion}
                abierta={sesionAbierta} onAbrir={setSesionAbierta} recorrido={recorrido} />
            ) : null}

            {pestana === 'datos' && esAdminVisitas ? (
              <div className="panel">
                <h2>Conservación de los datos</h2>
                <p>Las visitas se guardan hasta que alguien las depure. Depurar borra para siempre los días más antiguos que el plazo que usted elija (de {MESES[0]} a {MESES[MESES.length - 1]} meses): los últimos {MESES[0]} meses se conservan siempre, y aunque alguien saltara el panel, las reglas de la base impiden borrar los últimos {DIAS_PROTEGIDOS} días. Antes de depurar, exporte el rango si lo necesita conservar.</p>
                <button type="button" className="boton peligro" onClick={() => setDepurar(true)}><Icono nombre="papelera" />Depurar visitas antiguas…</button>
                <ListaDepuraciones version={versionDepuraciones} />
              </div>
            ) : null}
          </div>
        </>
      ) : null}

      <Dialogo abierto={depurar} onCerrar={() => setDepurar(false)} tituloId="titulo-depurar" className="dialogo-confirmar">
        {depurar ? <FormularioDepurar onTerminar={() => { setDepurar(false); setVersionDepuraciones((v) => v + 1); }} /> : null}
      </Dialogo>
    </section>
  );
}

interface PropsPlacas {
  placas: readonly PlacaConsultada[];
  placasConEjemplos: readonly PlacaConsultada[];
  denunciadas: readonly PlacaDenunciada[];
}

/** «escrita 2 · voz 1». */
function origenes(p: PlacaConsultada): string {
  return (Object.entries(p.porOrigen) as [OrigenLeido, number][]).map(([o, n]) => `${NOMBRES_ORIGEN[o]} ${numero(n)}`).join(' · ');
}

function PestanaPlacas({ placas, placasConEjemplos, denunciadas }: PropsPlacas) {
  const [filtro, setFiltro] = useState('');
  const [conEjemplos, setConEjemplos] = useState(false);
  const q = filtro.trim().toUpperCase();
  const consultadas = conEjemplos ? placasConEjemplos : placas;
  const visibles = q ? consultadas.filter((p) => p.placa.includes(q)) : consultadas;
  const denunciadasVisibles = q ? denunciadas.filter((p) => p.placa.includes(q)) : denunciadas;
  return (
    <>
      <div className="filtros">
        <div className="campo">
          <label htmlFor="filtro-placa-visitas">Filtrar por placa</label>
          <input id="filtro-placa-visitas" type="search" value={filtro} maxLength={12} autoCapitalize="characters" onChange={(e) => setFiltro(e.target.value)} />
        </div>
        <label className="casilla">
          <input type="checkbox" checked={conEjemplos} onChange={(e) => setConEjemplos(e.target.checked)} />
          <span>Incluir las placas de ejemplo de la página</span>
        </label>
      </div>
      <div className="panel nota-visitas">
        <h2>Placas con intención de denuncia</h2>
        <p>
          Cuenta los clics en «Reportar» del resultado de una búsqueda. «Canales» y «Vigilando» son clics posteriores, en la misma
          sesión y en menos de 30 minutos, en un teléfono, correo o formulario de denuncia, o en la plataforma Vigilando la Integridad.
          <strong> No prueba que se haya presentado una denuncia</strong>, ni que fuera sobre esa placa: lo que se envía por esos canales no pasa por este portal.
        </p>
      </div>
      <Tabla titulo="Placas con intención de denuncia" unidad="placas" compacta filas={denunciadasVisibles} clave={(p) => p.placa}
        total={denunciadas.length} vacio={{ mensaje: q ? 'Ninguna placa coincide.' : 'Nadie pulsó «Reportar» en el rango.' }}
        columnas={[
          { titulo: 'Placa', celda: (p) => <span className="placa">{p.placa}</span> },
          { titulo: 'Clics en «Reportar»', celda: (p) => numero(p.clics), clase: 'numero' },
          { titulo: 'Sesiones', celda: (p) => numero(p.sesiones), clase: 'numero' },
          { titulo: 'Canales', celda: (p) => numero(p.canales), clase: 'numero' },
          { titulo: 'Vigilando', celda: (p) => numero(p.vigilando), clase: 'numero' },
          { titulo: 'En la base', celda: (p) => <TonoResultado r={p.resultado} /> },
          { titulo: 'Última vez', celda: (p) => fechaHoraGuatemala(p.ultima) }
        ]} />
      <div className="tabla-con-criterio">
        <Tabla titulo="Placas más consultadas" unidad="placas" compacta filas={visibles} clave={(p) => p.placa}
          total={consultadas.length} vacio={{ mensaje: q ? 'Ninguna placa coincide.' : 'No hubo búsquedas en el rango.' }}
          columnas={[
            { titulo: 'Placa', celda: (p) => <span className="placa">{p.placa}</span> },
            { titulo: 'Consultas', celda: (p) => numero(p.consultas), clase: 'numero' },
            { titulo: 'Sesiones', celda: (p) => numero(p.sesiones), clase: 'numero' },
            { titulo: 'Cómo se consultó', celda: origenes },
            { titulo: 'Último resultado', celda: (p) => <TonoResultado r={p.ultimoResultado} /> },
            { titulo: 'No encontrada', celda: (p) => numero(p.noEncontrada), clase: 'numero' },
            { titulo: 'Última vez', celda: (p) => fechaHoraGuatemala(p.ultima) }
          ]} />
        <p className="tenue criterio-tabla">
          «Cómo se consultó»: escrita en el buscador, pulsando una placa de ejemplo de la página, por voz o con el escáner.
          {conEjemplos ? ' Se incluyen las búsquedas de ejemplo.' : ' Sin las búsquedas de placas de ejemplo (marque la casilla para verlas).'}
        </p>
      </div>
    </>
  );
}

interface PropsSesiones {
  sesiones: readonly ResumenSesion[];
  filtro: string;
  onFiltro: (v: string) => void;
  abierta: string | null;
  onAbrir: (s: string | null) => void;
  recorrido: readonly EventoLeido[];
}

function PestanaSesiones({ sesiones, filtro, onFiltro, abierta, onAbrir, recorrido }: PropsSesiones) {
  const q = filtro.trim().toLowerCase();
  // Se busca en lo que muestra la tabla (nombres legibles) y en los valores guardados.
  const filtradas = q
    ? sesiones.filter((s) => [
      s.sesion, s.visitante, s.referente, procedencia(s.referente), s.campana, s.dispositivo, NOMBRES_DISPOSITIVO[s.dispositivo] ?? '', ...s.placas
    ].some((x) => x.toLowerCase().includes(q)))
    : sesiones;
  const visibles = filtradas.slice(0, SESIONES_MOSTRADAS);
  const detalle = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (abierta) detalle.current?.focus();
  }, [abierta]);
  return (
    <>
      <div className="filtros">
        <div className="campo">
          <label htmlFor="filtro-sesion-visitas">Filtrar por placa, procedencia, campaña, equipo o identificador</label>
          <input id="filtro-sesion-visitas" type="search" value={filtro} maxLength={60} onChange={(e) => onFiltro(e.target.value)} />
        </div>
      </div>
      {abierta ? (
        <div className="panel recorrido-sesion" ref={detalle} tabIndex={-1} aria-labelledby="titulo-recorrido">
          <div className="recorrido-encabezado">
            <h2 id="titulo-recorrido">Recorrido de la sesión {corto(abierta)}</h2>
            <button type="button" className="boton secundario pequeno" onClick={() => onAbrir(null)}>Cerrar recorrido</button>
          </div>
          <ol className="linea-tiempo">
            {recorrido.map((e) => (
              <li key={e.id}>
                <span className="hora">{fechaHoraGuatemala(e.ts).slice(11)}</span>
                <span className="que">
                  <strong>{NOMBRES_TIPO[e.tipo] ?? e.tipo}</strong>{' '}
                  <code>{e.ruta}</code>
                  {e.placa ? <> · <span className="placa">{e.placa}</span></> : null}
                  {e.resultado ? <> · {NOMBRES_RESULTADO[e.resultado]}</> : null}
                  {e.detalle ? <> · {NOMBRES_DETALLE[e.detalle] ?? e.detalle}</> : null}
                  {typeof e.ms === 'number' ? <> · {duracion(e.ms)} en la página</> : null}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
      <Tabla titulo="Sesiones" unidad="sesiones" compacta filas={visibles} clave={(s) => s.sesion} total={sesiones.length}
        contador={`Mostrando ${numero(visibles.length)} de ${numero(filtradas.length)} sesiones${filtradas.length > SESIONES_MOSTRADAS ? ' (las más recientes; afine el filtro)' : ''}.`}
        vacio={{ mensaje: q ? 'Ninguna sesión coincide.' : 'No hay sesiones en el rango.' }}
        acciones={(s) => (
          <button type="button" className="boton secundario pequeno" onClick={() => onAbrir(s.sesion)} aria-label={`Ver el recorrido de la sesión ${corto(s.sesion)}`}>
            Ver recorrido
          </button>
        )}
        columnas={[
          { titulo: 'Inicio', celda: (s) => fechaHoraGuatemala(s.inicio) },
          { titulo: 'Duración', celda: (s) => duracion(s.fin - s.inicio) },
          { titulo: 'Páginas', celda: (s) => numero(s.paginas), clase: 'numero' },
          { titulo: 'Eventos', celda: (s) => numero(s.eventos), clase: 'numero' },
          { titulo: 'Visitante', celda: (s) => <>{corto(s.visitante)} {s.nuevo ? <Pastilla tono="azul">Nuevo</Pastilla> : null}</> },
          { titulo: 'Equipo', celda: (s) => NOMBRES_DISPOSITIVO[s.dispositivo] ?? (s.dispositivo || '—') },
          { titulo: 'Procedencia', celda: (s) => procedencia(s.referente) },
          { titulo: 'Campaña', celda: (s) => s.campana || '—' },
          { titulo: 'Placas', celda: (s) => (s.placas.length ? s.placas.join(', ') : '—') }
        ]} />
    </>
  );
}

/**
 * Días depurados: la base guarda una marca por día (quién y cuándo) en la misma escritura que lo borra,
 * y las reglas no dejan borrar sin ella ni quitarla después. Así queda rastro aunque el borrado se haga
 * por la API, fuera de esta pantalla (la bitácora solo anota lo que pasa por el panel).
 */
function ListaDepuraciones({ version }: { version: number }) {
  const [lista, setLista] = useState<Depuracion[] | null>(null);
  const [correos, setCorreos] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  useEffect(() => {
    let vivo = true;
    visitas().depuraciones().then((d) => { if (vivo) setLista(d); }, (e: unknown) => { if (vivo) setError(mensajeError(e)); });
    datos().listarUsuarios().then((u) => { if (vivo) setCorreos(Object.fromEntries(u.map((x) => [x.uid, x.email]))); }, () => undefined);
    return () => { vivo = false; };
  }, [version]);
  return (
    <Tabla titulo="Días depurados" unidad="días" compacta filas={lista ?? []} clave={(d) => d.dia} error={error || undefined}
      contador={lista ? `${plural(lista.length, 'día depurado', 'días depurados')}.` : 'Cargando…'}
      vacio={{ mensaje: 'No se ha depurado ningún día.' }}
      columnas={[
        { titulo: 'Día borrado', celda: (d) => fechaDeDia(numeroDeClave(d.dia) ?? 0) },
        { titulo: 'Cuándo', celda: (d) => fechaHoraGuatemala(d.ts) },
        { titulo: 'Quién', celda: (d) => correos[d.por] ?? `cuenta ${d.por}` }
      ]} />
  );
}

const MESES = [2, 3, 6, 12, 24] as const;

/** Primer día que se conserva al depurar «más de N meses» (nunca dentro de los días protegidos). */
function corteDe(meses: number): number {
  const d = new Date(`${fechaDeDia(hoy())}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - meses);
  return Math.min(diaDeFecha(d.toISOString().slice(0, 10)) ?? 0, hoy() - DIAS_PROTEGIDOS);
}

function FormularioDepurar({ onTerminar }: { onTerminar: () => void }) {
  const avisar = useAvisos();
  const guardia = useDialogo();
  const [meses, setMeses] = useState<number>(12);
  const [palabra, setPalabra] = useState('');
  const [dias, setDias] = useState<string[] | null>(null);
  const [error, setError] = useState('');
  const [trabajando, setTrabajando] = useState(false);

  useEffect(() => {
    let vivo = true;
    visitas().diasGuardados().then((d) => { if (vivo) setDias(d); }, (e: unknown) => { if (vivo) setError(mensajeError(e)); });
    return () => { vivo = false; };
  }, []);

  const corte = corteDe(meses);
  const aBorrar = (dias ?? []).filter((k) => (numeroDeClave(k) ?? Infinity) < corte);
  const cerrar = guardia ? guardia.pedirCierre : onTerminar;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (palabra.trim() !== PALABRA_DEPURAR || !aBorrar.length) return;
    setTrabajando(true);
    setError('');
    try {
      const borrados = await visitas().purgarAntesDe(corte);
      const primero = borrados[0];
      const ultimo = borrados.at(-1);
      const detalle = `Visitas depuradas: ${borrados.length} ${borrados.length === 1 ? 'día anterior' : 'días anteriores'} al ${fechaDeDia(corte)}${primero && ultimo ? ` (del ${fechaDeDia(numeroDeClave(primero) ?? 0)} al ${fechaDeDia(numeroDeClave(ultimo) ?? 0)})` : ''}.`;
      const ok = await datos().registrarAccion('visitas', 'DEPURACIÓN DE VISITAS', detalle).catch(() => false);
      avisar(ok ? `${detalle}` : `${detalle} Aviso: no se pudo anotar en la bitácora.`, ok ? 'exito' : 'error');
      onTerminar();
    } catch (err) {
      setError(mensajeError(err));
      setTrabajando(false);
    }
  };

  return (
    <form className="dialogo-cuerpo" onSubmit={(e) => { void enviar(e); }} noValidate>
      <h2 id="titulo-depurar">Depurar visitas antiguas</h2>
      <div className="campo">
        <label htmlFor="meses-depurar">Borrar las visitas de hace más de</label>
        <select id="meses-depurar" value={meses} onChange={(e) => setMeses(Number(e.target.value))} disabled={trabajando}>
          {MESES.map((m) => <option key={m} value={m}>{m} meses</option>)}
        </select>
      </div>
      <p aria-live="polite">
        {dias === null && !error ? 'Contando los días guardados…'
          : aBorrar.length ? <>Se borrará{aBorrar.length === 1 ? '' : 'n'} <strong>{plural(aBorrar.length, 'día', 'días')}</strong> (anteriores al {fechaDeDia(corte)}). <strong>No se puede deshacer.</strong></>
            : `No hay días guardados anteriores al ${fechaDeDia(corte)}.`}
      </p>
      <div className="campo">
        <label htmlFor="palabra-depurar">Para confirmar escriba {PALABRA_DEPURAR}</label>
        <input id="palabra-depurar" value={palabra} onChange={(e) => setPalabra(e.target.value)} autoComplete="off" spellCheck={false} disabled={trabajando} />
      </div>
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      <div className="acciones">
        <button type="button" className="boton secundario" onClick={cerrar} disabled={trabajando}>Cancelar</button>
        <button type="submit" className="boton peligro" disabled={trabajando || palabra.trim() !== PALABRA_DEPURAR || !aBorrar.length}>
          {trabajando ? 'Depurando…' : 'Depurar'}
        </button>
      </div>
    </form>
  );
}
