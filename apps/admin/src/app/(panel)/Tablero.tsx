'use client';
// Inicio «Mi trabajo»: lo que la persona hace en el panel, según sus módulos.
// - Una tarjeta por módulo (cantidad publicada, «actualizado hace N días», Abrir / Nuevo / Ver en el sitio).
// - «Pendientes»: publicación pendiente, páginas ocultas, observaciones de calidad en Canales,
//   instituciones vehiculares sin vehículos o sin cambios en 6 meses, traducciones en borrador y, para
//   administración, cuentas desactivadas y el estado del portal.
// - Barato en lecturas: solo los paquetes públicos de SUS módulos (una lectura cada uno) más una
//   consulta de instituciones sin cambios; nada de contar la flota. Se guarda en sessionStorage para la
//   sesión (volver al inicio no lee nada) y «Actualizar» vuelve a leer. Ver lib/miTrabajo.ts.
// - Republicar (administración) y las exportaciones siguen aquí, en «Más acciones».
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  conjuntosExportables, esAdmin, moduloBitacoraVisible, nombreArchivo, puedeGestionar, registroBitacoraVisible, rolBitacoraVisible,
  NOMBRES_PAQUETE, type PerfilOperador, type PublicacionPendiente, type ResultadoVerificacion
} from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { useReautenticar } from '@/components/Reautenticar';
import { EnlaceSitioPublico } from '@/components/EnlaceSitioPublico';
import { Icono, type NombreIcono } from '@/components/Icono';
import { EncabezadoPagina, Pastilla } from '@/components/Pagina';
import { useSesion } from '@/components/Sesion';
import { datos, lecturas } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { mensajeError } from '@/lib/errores';
import { fecha, numero, plural } from '@/lib/formato';
import {
  MESES_SIN_CAMBIOS, armarMiTrabajo, haceDias, paquetesNecesarios,
  type ClaveTarjeta, type LecturaMiTrabajo, type Pendiente
} from '@/lib/miTrabajo';
import { guardarCacheMiTrabajo, leerCacheMiTrabajo, olvidarMiTrabajo, type CacheMiTrabajo as Cache } from '@/lib/cacheMiTrabajo';
import '@/styles/experiencia.css';

type ParteSitio = keyof typeof NOMBRES_PAQUETE;
/** Diferencias que se ven sin desplegar (todas están en «Ver las N diferencias»). */
const DIFERENCIAS_VISIBLES = 5;
/** Partes del sitio público que se pueden verificar una por una. */
const PARTES_SITIO = Object.keys(NOMBRES_PAQUETE) as ParteSitio[];
/** Costo medido de verificar todo (emulador con los datos de prueba: 1 680 lecturas, 20/12/2026). */
const COSTO_VERIFICAR_TODO = 'Verificar todo el sitio lee todas las colecciones públicas: unas 1 700 lecturas de la cuota diaria con los datos actuales (medido), más un conteo de vehículos por institución.';

const ICONOS: Readonly<Record<ClaveTarjeta, NombreIcono>> = {
  vehiculos: 'vehiculo', directorio: 'libro', canales: 'megafono', tableros: 'grafica', riesgo: 'alerta', metricas: 'cifras'
};

async function leerMiTrabajo(perfil: PerfilOperador): Promise<LecturaMiTrabajo> {
  const claves = paquetesNecesarios(perfil);
  const limite = new Date();
  limite.setMonth(limite.getMonth() - MESES_SIN_CAMBIOS);
  const [{ datos: paquetes, conError: paquetesConError }, sinCambios, usuarios, actividad] = await Promise.all([
    lecturas().paquetes(claves),
    puedeGestionar(perfil, 'vehiculos') ? lecturas().institucionesVehicularesSinCambios(limite.toISOString()).catch(() => null) : Promise.resolve(null),
    esAdmin(perfil)
      ? datos().listarUsuarios().then((l) => l.map((u) => ({ nombre: u.nombre, email: u.email, estado: u.estado }))).catch(() => null)
      : Promise.resolve(null),
    // Error ≠ vacío: si la bitácora no se pudo leer (p. ej. cuota agotada) se guarda el motivo.
    puedeGestionar(perfil, 'audit')
      ? datos().listarBitacora({ tamano: 7 }).then((r) => ({ entradas: r.elementos, error: '' }), (e: unknown) => ({ entradas: [], error: mensajeError(e) }))
      : Promise.resolve({ entradas: [], error: '' })
  ]);
  // Lecturas facturables: una por paquete, una por documento devuelto (mínimo una por consulta).
  const lecturasHechas = claves.length + (sinCambios ? Math.max(1, sinCambios.length) : 0) + (usuarios ? Math.max(1, usuarios.length) : 0)
    + (puedeGestionar(perfil, 'audit') ? Math.max(1, actividad.entradas.length) : 0);
  return { paquetes, paquetesConError, sinCambios, usuarios, actividad: actividad.entradas, actividadError: actividad.error, lecturas: lecturasHechas };
}

export function Tablero() {
  const estado = useSesion();
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  const reautenticar = useReautenticar();
  const perfil = estado.tipo === 'activo' ? estado.perfil : null;
  const admin = esAdmin(perfil);
  const [ocupado, setOcupado] = useState<'' | 'publicar' | 'exportar' | 'flota' | 'leer' | 'verificar'>('');
  const [verificacion, setVerificacion] = useState<ResultadoVerificacion | null>(null);
  // Panel «Verificar publicación»: se abre desde «Más acciones» y deja elegir qué parte verificar.
  const [verificarAbierto, setVerificarAbierto] = useState(false);
  const [parteVerificar, setParteVerificar] = useState<ParteSitio | ''>('');
  const [cache, setCache] = useState<Cache | null>(null);
  const [error, setError] = useState('');
  // Publicaciones pendientes: la misma fuente que el aviso de Marco (marcas guardadas en Firestore, con
  // desde cuándo y quién), así el inicio y el aviso dicen lo mismo; se actualiza al cambiar.
  const [pendientesPub, setPendientesPub] = useState<PublicacionPendiente[]>(() => datos().publicacionesPendientes());
  const [ahora, setAhora] = useState(() => new Date());
  // true tras pulsar «Actualizar»: el estado dice que los datos se acaban de leer.
  const [recienActualizado, setRecienActualizado] = useState(false);

  const leer = useCallback(async (forzar: boolean) => {
    if (!perfil) return;
    const previa = forzar ? null : leerCacheMiTrabajo(perfil.uid);
    if (previa) { setCache(previa); return; }
    setOcupado('leer');
    setError('');
    try {
      // «Actualizar» también vuelve a leer las marcas de publicación pendiente.
      if (forzar) await datos().actualizarPendientes().catch(() => undefined);
      const nueva: Cache = { uid: perfil.uid, leido: new Date().toISOString(), lectura: await leerMiTrabajo(perfil) };
      guardarCacheMiTrabajo(nueva);
      setCache(nueva);
      setAhora(new Date());
      setRecienActualizado(forzar);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setOcupado('');
    }
  }, [perfil]);

  // Primera lectura (o la caché de la sesión) al abrir: la actualización del estado ocurre al terminar
  // la lectura asíncrona, no dentro del efecto.
  useEffect(() => {
    const t = window.setTimeout(() => { void leer(false); }, 0);
    return () => window.clearTimeout(t);
  }, [leer]);

  // Si se publicó algo pendiente desde cualquier lugar (el aviso del marco o «Pendientes»), lo leído antes
  // ya no vale: se vuelve a leer, así «No se pudieron revisar…» o una cifra vieja no se quedan.
  const leerVigente = useRef(leer);
  useEffect(() => { leerVigente.current = leer; }, [leer]);
  const cuantasPendientes = useRef(pendientesPub.length);
  useEffect(() => datos().alCambiarPendientes(() => {
    const nuevas = datos().publicacionesPendientes();
    const bajaron = nuevas.length < cuantasPendientes.current;
    cuantasPendientes.current = nuevas.length;
    setPendientesPub(nuevas);
    if (bajaron) {
      olvidarMiTrabajo();
      void leerVigente.current(true);
    }
  }), []);

  const vista = useMemo(() => (cache ? armarMiTrabajo(perfil, cache.lectura, pendientesPub) : null), [cache, perfil, pendientesPub]);

  const reintentar = async () => {
    setOcupado('publicar');
    try {
      const r = await datos().publicar(pendientesPub.map((p) => p.clave));
      avisar(r.pendientes.length ? 'Todavía no se pudo actualizar el sitio público. Intente de nuevo en unos minutos.' : 'El sitio público quedó actualizado.', r.pendientes.length ? 'error' : 'exito');
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setOcupado('');
    }
    // Se publicó: lo leído antes ya no vale (las cifras y observaciones salen de los paquetes). Si la
    // lista de pendientes bajó, alCambiarPendientes ya lo pidió; leer otra vez no cuesta de más (caché).
    olvidarMiTrabajo();
    await leer(true);
  };

  const republicar = async () => {
    const ok = await confirmar({
      titulo: 'Republicar datos públicos',
      mensaje: 'Se volverá a generar todo lo que muestra el sitio público con los datos actuales del panel (también se recuentan los vehículos de cada institución). Úselo si el sitio muestra datos viejos. Puede tardar un minuto.',
      accion: 'Republicar'
    });
    if (!ok || !(await reautenticar('Republicar todos los datos públicos'))) return;
    setOcupado('publicar');
    try {
      const r = await datos().republicarTodo();
      avisar(r.pendientes.length
        ? `Se actualizó el sitio público, pero ${plural(r.pendientes.length, 'parte no se pudo', 'partes no se pudieron')} publicar. Intente de nuevo.`
        : 'El sitio público quedó actualizado con todos los datos.', r.pendientes.length ? 'error' : 'exito');
      olvidarMiTrabajo();
      void leer(true);
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setOcupado('');
    }
  };

  // «Verificar publicación» (administración): recalcula los paquetes públicos sin escribirlos y los
  // compara con lo publicado (un paquete escrito a mano o un cambio sin publicar se ve aquí).
  const verificar = async () => {
    const parte = parteVerificar;
    const ok = await confirmar({
      titulo: 'Verificar publicación',
      mensaje: parte
        ? `Se recalcula «${NOMBRES_PAQUETE[parte]}» desde los datos del panel, SIN publicar nada, y se compara con lo publicado. Lee las colecciones de esa parte (una lectura por registro${parte === 'vehiculos_instituciones' ? ', más un conteo de vehículos por institución' : ''}); el resultado dice cuántas fueron. Queda anotado en la bitácora.`
        : `Se recalcula todo lo que muestra el sitio público desde los datos del panel, SIN publicar nada, y se compara con lo publicado. ${COSTO_VERIFICAR_TODO} Para gastar menos, elija una sola parte. Queda anotado en la bitácora.`,
      accion: 'Verificar'
    });
    if (!ok) return;
    setOcupado('verificar');
    try {
      const r = await datos().verificarPublicacion(parte ? [parte] : undefined);
      setVerificacion(r);
      const distintos = r.paquetes.filter((x) => x.estado !== 'igual').length;
      avisar(distintos ? `${plural(distintos, 'parte del sitio público no coincide', 'partes del sitio público no coinciden')} con los datos del panel.` : 'Todo el sitio público coincide con los datos del panel.', distintos ? 'error' : 'exito');
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setOcupado('');
    }
  };

  const textoExportar = admin ? 'Exportar todo (.json)' : 'Exportar mis módulos (.json)';

  const exportar = async () => {
    if (!perfil) return;
    const contenido = conjuntosExportables(perfil).map((c) => c.nombre);
    const ok = await confirmar({
      titulo: admin ? 'Exportar todo' : 'Exportar mis módulos',
      mensaje: `El archivo JSON incluirá: ${contenido.join('; ')}. ${admin ? 'Guárdelo en un lugar seguro: lleva datos internos (cuentas del panel).' : 'Solo lleva los módulos que usted puede administrar.'} La descarga queda anotada en la bitácora.`,
      accion: 'Descargar'
    });
    if (!ok) return;
    setOcupado('exportar');
    try {
      const datosRespaldo = await datos().exportarTodo();
      descargar(nombreArchivo(admin ? ['pia', 'respaldo', 'completo'] : ['pia', 'respaldo', 'mis', 'modulos'], 'json'), JSON.stringify(datosRespaldo, null, 2), 'application/json');
      avisar('Respaldo descargado.', 'exito');
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setOcupado('');
    }
  };

  // Flota completa (solo administración; exportarTodo ya no la incluye): cuesta una lectura por vehículo.
  const descargarFlota = async () => {
    const ok = await confirmar({
      titulo: 'Exportar la flota completa',
      mensaje: 'La flota completa son unas 4 700 placas: descargarla cuesta una lectura por vehículo (~9 % de la cuota diaria gratuita de Firestore, que se renueva a la medianoche hora del Pacífico, 01:00–02:00 en Guatemala). Úsela solo para respaldos. El archivo no lleva chasis, motor ni nombres: el portal no los guarda. La descarga queda registrada en la bitácora.',
      accion: 'Descargar'
    });
    if (!ok) return;
    setOcupado('flota');
    try {
      const flota = await datos().exportarFlota();
      descargar(nombreArchivo(['pia', 'flota', 'completa'], 'json'), JSON.stringify(flota, null, 2), 'application/json');
      avisar('Flota descargada.', 'exito');
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setOcupado('');
    }
  };

  const nombre = perfil?.nombre ? `${perfil.nombre}: ` : '';
  return (
    <section className="seccion">
      <EncabezadoPagina
        titulo="Mi trabajo"
        descripcion={`${nombre}sus módulos del Portal de Integridad Activa y lo que tiene pendiente. Los números son los que ve la ciudadanía.`}
        principal={admin ? (
          <button type="button" className="boton primario" onClick={() => { void republicar(); }} disabled={ocupado !== ''}>
            {ocupado === 'publicar' ? 'Republicando…' : 'Republicar datos públicos'}
          </button>
        ) : undefined}
        secundarias={(
          <button type="button" className="boton secundario" onClick={() => { void leer(true); }} disabled={ocupado !== ''} data-prueba="actualizar-inicio">
            {ocupado === 'leer' ? 'Actualizando…' : 'Actualizar'}
          </button>
        )}
        masAcciones={(
          <>
            <button type="button" className="opcion" onClick={() => { void exportar(); }} disabled={ocupado !== ''}>
              <Icono nombre="descargar" /> {ocupado === 'exportar' ? 'Exportando…' : textoExportar}
            </button>
            {admin ? (
              <button type="button" className="opcion" onClick={() => setVerificarAbierto(true)} disabled={ocupado !== ''} data-prueba="verificar-publicacion">
                <Icono nombre="info" /> Verificar publicación
              </button>
            ) : null}
            {admin ? (
              <button type="button" className="opcion" onClick={() => { void descargarFlota(); }} disabled={ocupado !== ''}>
                <Icono nombre="descargar" /> {ocupado === 'flota' ? 'Exportando…' : 'Exportar la flota completa (.json)'}
              </button>
            ) : null}
          </>
        )}
      />
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {admin && verificarAbierto ? (
        <section aria-labelledby="titulo-verificar" data-prueba="panel-verificacion">
          <h2 className="titulo-bloque" id="titulo-verificar">Verificar publicación</h2>
          <p className="tenue">Compara lo que muestra el sitio público con lo que dan hoy los datos del panel, sin publicar nada. {COSTO_VERIFICAR_TODO} Una sola parte lee solo sus colecciones.</p>
          <form className="filtros" onSubmit={(e) => { e.preventDefault(); void verificar(); }}>
            <div className="campo">
              <label htmlFor="parte-verificar">Qué verificar</label>
              <select id="parte-verificar" value={parteVerificar} onChange={(e) => setParteVerificar(e.target.value as ParteSitio | '')}>
                <option value="">Todo el sitio público (unas 1 700 lecturas)</option>
                {PARTES_SITIO.map((k) => <option key={k} value={k}>{NOMBRES_PAQUETE[k]}</option>)}
              </select>
            </div>
            <button type="submit" className="boton primario" disabled={ocupado !== ''}>{ocupado === 'verificar' ? 'Verificando…' : 'Verificar'}</button>
            <button type="button" className="boton secundario" onClick={() => setVerificarAbierto(false)} disabled={ocupado !== ''}>Cerrar</button>
          </form>
        </section>
      ) : null}
      {verificacion ? (
        <section aria-labelledby="titulo-verificacion" data-prueba="resultado-verificacion">
          <h2 className="titulo-bloque" id="titulo-verificacion">Verificación de la publicación</h2>
          <p className="tenue">
            {plural(verificacion.lecturas, 'lectura', 'lecturas')} de la cuota diaria.{' '}
            {verificacion.anotada ? 'Anotada en la bitácora.' : 'No se pudo anotar en la bitácora.'}{' '}
            «No coincide» = el sitio muestra algo distinto de lo que dan los datos del panel: un cambio sin publicar o un paquete escrito fuera del panel. «Republicar datos públicos» lo corrige; la bitácora dice quién publicó cada parte.
          </p>
          <div className="tabla-contenedor">
            <table className="tabla">
              <thead><tr><th scope="col">Parte del sitio</th><th scope="col">Estado</th><th scope="col">Elementos (publicados / datos)</th><th scope="col">Diferencia</th></tr></thead>
              <tbody>
                {verificacion.paquetes.map((x) => (
                  <tr key={x.clave}>
                    <td>{NOMBRES_PAQUETE[x.clave]}</td>
                    <td>
                      {x.estado === 'igual' ? <Pastilla tono="verde">Coincide</Pastilla>
                        : x.estado === 'distinto' ? <Pastilla tono="rojo">No coincide</Pastilla>
                        : x.estado === 'sin-publicar' ? <Pastilla tono="ambar">Sin publicar</Pastilla>
                        : <Pastilla tono="neutro">No se pudo verificar</Pastilla>}
                    </td>
                    <td>{x.publicados ?? '—'} / {x.recalculados ?? '—'}</td>
                    <td data-etiqueta="Diferencia">
                      {x.detalle || '—'}
                      {x.diferencias.length ? (
                        <>
                          <ul className="lista-diferencias">
                            {x.diferencias.slice(0, DIFERENCIAS_VISIBLES).map((d) => <li key={d}>{d}</li>)}
                          </ul>
                          {x.diferencias.length > DIFERENCIAS_VISIBLES ? (
                            <details>
                              <summary>Ver las {x.diferencias.length} diferencias</summary>
                              <ul className="lista-diferencias">{x.diferencias.map((d) => <li key={d}>{d}</li>)}</ul>
                            </details>
                          ) : null}
                        </>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      <p className="tenue estado-lectura" role="status" data-prueba="estado-inicio">
        {cache
          ? `${recienActualizado ? 'Datos actualizados' : 'Datos leídos'} el ${fecha(cache.leido).replace(/\.$/, '')}.${admin && cache.lectura.lecturas ? ` Esta consulta usó ${plural(cache.lectura.lecturas, 'lectura', 'lecturas')} de la cuota diaria de la base de datos.` : ''} Se guardan mientras dure la sesión; use «Actualizar» para leer de nuevo.`
          : ocupado === 'leer' ? 'Cargando…' : ''}
      </p>

      {vista?.portal ? (
        <p className="estado-portal" data-prueba="estado-portal">
          <Icono nombre="info" />
          <span>
            <strong>Estado del portal:</strong>{' '}
            {vista.portal.paginasOcultas.length
              ? `${plural(vista.portal.paginasOcultas.length, 'página oculta', 'páginas ocultas')} (${vista.portal.paginasOcultas.join(', ')})`
              : 'todas las páginas visibles'}
            {' · '}
            {vista.portal.ultimoRespaldo
              ? `último respaldo completo: ${fecha(vista.portal.ultimoRespaldo)}`
              : 'no hay un respaldo completo en la actividad reciente'}
            .
          </span>
        </p>
      ) : null}

      <h2 className="titulo-bloque">Mis módulos</h2>
      {!vista ? (
        <ul className="tarjetas-modulo" aria-hidden="true">
          {[0, 1, 2].map((i) => <li key={i} className="tarjeta-modulo"><span className="esqueleto" /><span className="esqueleto" /></li>)}
        </ul>
      ) : vista.tarjetas.length ? (
        <ul className="tarjetas-modulo" aria-label="Mis módulos">
          {vista.tarjetas.map((t) => (
            <li key={t.clave} className="tarjeta-modulo" data-prueba={`tarjeta-${t.clave}`}>
              <div className="tarjeta-modulo-cabecera">
                <span className="tarjeta-icono"><Icono nombre={ICONOS[t.clave]} /></span>
                <h3>{t.titulo}</h3>
                {t.oculta ? <Pastilla tono="neutro">Oculta</Pastilla> : null}
              </div>
              <p className="tarjeta-modulo-cifra">
                <span className="tarjeta-valor" data-prueba="total">{numero(t.total)}</span> <span>{t.unidad}</span>
              </p>
              {t.error
                ? <p className="pendiente-error" role="alert">No se pudo leer el dato; pulse «Actualizar».</p>
                : <p className="tenue">{t.total === null ? 'Sin datos publicados todavía' : haceDias(t.actualizado, ahora)}</p>}
              <div className="tarjeta-modulo-acciones">
                <Link className="boton primario pequeno" href={t.ruta} aria-label={`Abrir ${t.titulo}`}>Abrir</Link>
                <Link className="boton secundario pequeno" href={`${t.ruta}?nuevo=1`}>{t.nuevo}</Link>
                <EnlaceSitioPublico ruta={t.publica} texto="Ver en el sitio" />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="tenue">Su cuenta no tiene módulos de contenido. Use el menú para ir a sus pantallas.</p>
      )}

      <div className="panel">
        <h2>Pendientes</h2>
        {!vista ? <p className="tenue">Revisando…</p> : vista.pendientes.length ? (
          <ul className="pendientes" data-prueba="pendientes">
            {vista.pendientes.map((p) => <FilaPendiente key={p.id} p={p} ocupado={ocupado !== ''} onReintentar={() => { void reintentar(); }} />)}
          </ul>
        ) : vista?.incompleto
          ? <p className="tenue" data-prueba="pendientes-incompletos">No se pudieron revisar todos sus módulos; pulse «Actualizar».</p>
          : <p data-prueba="sin-pendientes"><Icono nombre="escudo" /> Nada pendiente en sus módulos.</p>}
        {vista && perfil && puedeGestionar(perfil, 'vehiculos') && cache?.lectura.sinCambios === null ? (
          <p className="tenue">No se pudo revisar qué instituciones vehiculares llevan más de {MESES_SIN_CAMBIOS} meses sin cambios.</p>
        ) : null}
      </div>

      {perfil && puedeGestionar(perfil, 'audit') && cache ? (
        <div className="panel">
          <h2>Actividad reciente</h2>
          {cache.lectura.actividadError ? (
            <p className="pendiente-error" role="alert">No se pudo leer la actividad reciente: {cache.lectura.actividadError}</p>
          ) : cache.lectura.actividad.length ? (
            <ul className="actividad">
              {cache.lectura.actividad.map((a) => (
                <li key={a.id}>
                  <strong>{a.action}</strong> · {moduloBitacoraVisible(a)} · {registroBitacoraVisible(a)}
                  <span className="tenue"> — {a.user} ({rolBitacoraVisible(a.userRole)}) · {fecha(a.timestamp)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="tenue">Sin actividad registrada.</p>}
          <p><Link href="/bitacora/">Ver la bitácora completa</Link></p>
        </div>
      ) : null}
    </section>
  );
}

function FilaPendiente({ p, ocupado, onReintentar }: { p: Pendiente; ocupado: boolean; onReintentar: () => void }) {
  return (
    <li className={`pendiente pendiente-${p.tono}`}>
      <span>
        {p.texto}
        {p.detalle ? <span className="tenue pendiente-detalle">{p.detalle}</span> : null}
      </span>
      {p.accion === 'reintentar-publicacion' ? (
        <button type="button" className="boton secundario pequeno" onClick={onReintentar} disabled={ocupado}>Reintentar publicación</button>
      ) : p.enlace ? <Link className="boton secundario pequeno" href={p.enlace.ruta}>{p.enlace.texto}</Link> : null}
    </li>
  );
}
