'use client';
// Marco del panel (todas las pantallas salvo el ingreso): guardia de ruta, menú lateral institucional
// filtrado por rol y módulos (cajón <dialog> por debajo de 1024 px), barra superior con el título o las
// migas, la cuenta y «Mi cuenta», aviso de publicación pendiente y cierre de sesión por inactividad (con
// aviso fijo «Seguir conectado» dos minutos antes) o por el límite de 12 horas. Cerrar la sesión desde
// «Mi cuenta» pregunta antes si hay cambios sin guardar (./CambiosPendientes.tsx).
//
// La guardia es de INTERFAZ: evita mostrar pantallas que la cuenta no puede usar. La protección real
// está en firestore.rules (cada lectura y escritura se autoriza allí con el rol de pia_users_roles).
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ETIQUETAS_ROL, NOMBRES_PAQUETE, puedeVerPantalla, type PerfilOperador, type PublicacionPendiente } from '@pia/datos/admin';
import { datos, ETIQUETA_ENTORNO, sesion } from '@/lib/datos';
import { mensajeError } from '@/lib/errores';
import { fecha } from '@/lib/formato';
import { GRUPOS_MENU, RUTAS, RUTA_CONTRASENA, RUTA_INGRESO, rutaDe, type Ruta } from '@/lib/rutas';
import { urlSitioPublico } from '@/lib/sitioPublico';
import { useAvisos, ZonaAvisos } from './Avisos';
import { AvisoCuota } from './AvisoCuota';
import { useConfirmarSalida } from './CambiosPendientes';
import { Dialogo } from './Dialogo';
import { Desplegable } from './Desplegable';
import { Icono } from './Icono';
import { ProveedorRecorrido } from './Recorrido';
import { MOTIVO_SESION_CERRADA, useCierrePorInactividad, useSesion } from './Sesion';

/**
 * Paquetes públicos con publicación pendiente: los de esta pestaña y las marcas guardadas en Firestore
 * (pia_publicacion_pendiente) que esta cuenta puede publicar. La instantánea es un texto (estable).
 */
function usePendientes(activo: boolean): PublicacionPendiente[] {
  const texto = useSyncExternalStore(
    (oyente) => (activo ? datos().alCambiarPendientes(oyente) : () => undefined),
    () => (activo ? JSON.stringify(datos().publicacionesPendientes()) : ''),
    () => ''
  );
  return texto ? (JSON.parse(texto) as PublicacionPendiente[]) : [];
}

/** «Directorio (desde el 20/12/2026 10:15, admin@…)». */
function textoPendiente(p: PublicacionPendiente): string {
  const nombre = NOMBRES_PAQUETE[p.clave];
  const partes = [p.desde ? `desde ${fecha(p.desde)}` : '', p.por].filter(Boolean);
  return partes.length ? `${nombre} (${partes.join(', ')})` : nombre;
}

/** Marca, menú agrupado y enlace al portal público (se dibuja en la barra lateral y en el cajón). */
function MenuLateral({ perfil, actual }: { perfil: PerfilOperador; actual: Ruta | undefined }) {
  const id = useId();
  const activa = actual?.padre ?? actual?.ruta;
  const portal = urlSitioPublico('es');
  return (
    <>
      <div className="lateral-marca">
        <img src="/img/L1.webp" alt="Gobierno de la República de Guatemala" width={160} height={64} />
        <p className="marca-panel">Panel PIA</p>
        {ETIQUETA_ENTORNO ? <p className="pastilla-entorno" data-prueba="entorno">{ETIQUETA_ENTORNO}</p> : null}
      </div>
      <nav className="menu" aria-label="Secciones del panel">
        {GRUPOS_MENU.map((grupo, i) => {
          const items = RUTAS.filter((r) => r.menu && r.grupo === grupo && puedeVerPantalla(perfil, r.pantalla));
          if (!items.length) return null;
          const idGrupo = `${id}-grupo-${i}`;
          return (
            <div key={grupo || 'inicio'} className="menu-bloque">
              {grupo ? <p className="menu-grupo" id={idGrupo}>{grupo}</p> : null}
              <ul aria-labelledby={grupo ? idGrupo : undefined}>
                {items.map((r) => (
                  <li key={r.ruta}>
                    <Link href={r.ruta} aria-current={activa === r.ruta ? 'page' : undefined}>
                      {r.icono ? <Icono nombre={r.icono} /> : null}<span>{r.menu}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
      {portal ? (
        <a className="menu-portal" href={portal} target="_blank" rel="noopener noreferrer">
          <Icono nombre="externo" /><span>Ver portal público</span><span className="solo-lectores"> (se abre en otra pestaña)</span>
        </a>
      ) : null}
    </>
  );
}

export function Marco({ children }: { children: ReactNode }) {
  const estado = useSesion();
  const router = useRouter();
  const pathname = usePathname();
  const avisar = useAvisos();
  const activo = estado.tipo === 'activo';
  const pendientes = usePendientes(activo);
  const [publicando, setPublicando] = useState(false);
  const cajon = useRef<HTMLDialogElement>(null);
  const inactividad = useCierrePorInactividad(activo);
  const confirmarSalida = useConfirmarSalida();
  const idAvisoInactividad = useId();

  const ruta = rutaDe(pathname);
  const forzarCambio = activo && estado.debeCambiarContrasena && ruta?.ruta !== RUTA_CONTRASENA;

  useEffect(() => {
    if (estado.tipo === 'anonimo') router.replace(RUTA_INGRESO);
    else if (forzarCambio) router.replace(RUTA_CONTRASENA);
  }, [estado.tipo, forzarCambio, router]);

  // Al cambiar de pantalla el cajón (móvil) se cierra.
  useEffect(() => { cajon.current?.close(); }, [pathname]);

  if (estado.tipo !== 'activo' || forzarCambio) {
    return <div className="cargando-pantalla" role="status" aria-live="polite">Verificando la sesión…</div>;
  }

  const perfil = estado.perfil;
  const permitido = ruta ? puedeVerPantalla(perfil, ruta.pantalla) : true;
  const padre = ruta?.padre ? rutaDe(ruta.padre) : undefined;

  const cerrarSesion = async () => {
    if (!(await confirmarSalida())) return;
    await sesion().cerrar(MOTIVO_SESION_CERRADA);
  };

  const reintentar = async () => {
    setPublicando(true);
    try {
      const r = await datos().publicar(pendientes.map((p) => p.clave));
      avisar(r.pendientes.length ? 'Algunos datos públicos siguen sin publicarse. Intente más tarde.' : 'Datos públicos actualizados.', r.pendientes.length ? 'error' : 'exito');
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setPublicando(false);
    }
  };

  return (
    <div className="marco">
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <div className="lateral">
        <MenuLateral perfil={perfil} actual={ruta} />
      </div>
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- clic en el fondo del <dialog> cierra el cajón; Esc y «Cerrar menú» son el equivalente de teclado */}
      <dialog ref={cajon} className="cajon" aria-label="Menú del panel" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="lateral">
          <button type="button" className="cajon-cerrar" onClick={() => cajon.current?.close()} aria-label="Cerrar menú"><Icono nombre="cerrar" /></button>
          <MenuLateral perfil={perfil} actual={ruta} />
        </div>
      </dialog>
      <div className="area">
        <header className="barra-superior">
          <button type="button" className="boton secundario boton-menu" onClick={() => cajon.current?.showModal()} aria-haspopup="dialog">
            <Icono nombre="menu" /> Menú
          </button>
          <div className="barra-titulo">
            {padre && ruta ? (
              <nav aria-label="Ruta de navegación" className="migas">
                <ol>
                  <li><Link href={padre.ruta}>{padre.titulo}</Link></li>
                  <li aria-current="page">{ruta.titulo}</li>
                </ol>
              </nav>
            ) : <p className="titulo-pantalla">{ruta?.titulo ?? 'Panel PIA'}</p>}
          </div>
          <div className="usuario">
            <span className="usuario-nombre">{perfil.nombre || perfil.email}</span>
            <span className="pastilla pastilla-azul usuario-rol">{ETIQUETAS_ROL[perfil.rol]}</span>
            <Desplegable className="mi-cuenta" etiqueta={<><Icono nombre="usuario" /> <span className="texto-mi-cuenta">Mi cuenta</span> <Icono nombre="flecha" /></>}>
              <p className="mi-cuenta-correo">{perfil.email}</p>
              <Link href={RUTA_CONTRASENA} className="opcion"><Icono nombre="candado" /> Cambiar contraseña</Link>
              <button type="button" className="opcion" onClick={() => { void cerrarSesion(); }}><Icono nombre="salir" /> Cerrar sesión</button>
            </Desplegable>
          </div>
          <ZonaAvisos />
        </header>
        <main id="contenido" className="contenido" tabIndex={-1}>
          <AvisoCuota activo={activo} />
          {pendientes.length ? (
            <div className="aviso-fijo aviso-error" role="alert" data-prueba="publicacion-pendiente">
              <p>
                Hay cambios guardados que todavía no se ven en el sitio público:{' '}
                {pendientes.map(textoPendiente).join('; ')}.
              </p>
              <button type="button" className="boton primario" onClick={() => { void reintentar(); }} disabled={publicando}>
                {publicando ? 'Publicando…' : 'Reintentar publicación'}
              </button>
            </div>
          ) : null}
          {permitido ? <ProveedorRecorrido pantalla={ruta?.pantalla} perfil={perfil}>{children}</ProveedorRecorrido> : (
            <section className="sin-acceso">
              <h1>Sin acceso</h1>
              <p>Su cuenta no tiene asignado este módulo. Si lo necesita, pídalo a un administrador.</p>
              <p><Link href="/">Volver al inicio</Link></p>
            </section>
          )}
        </main>
      </div>
      {/* Aviso de inactividad: diálogo modal para que se vea aunque haya un formulario abierto (WCAG 2.2.1). */}
      <Dialogo abierto={inactividad.aviso} onCerrar={inactividad.seguir} tituloId={idAvisoInactividad} className="dialogo-confirmar">
        <div className="dialogo-cuerpo" data-prueba="aviso-inactividad">
          <h2 id={idAvisoInactividad}>¿Sigue trabajando?</h2>
          <p>Su sesión se cerrará en 2 minutos por inactividad. Lo que no haya guardado se perderá.</p>
          <div className="acciones">
            {/* eslint-disable-next-line jsx-a11y/no-autofocus -- única acción del aviso de tiempo límite */}
            <button type="button" className="boton primario" onClick={inactividad.seguir} autoFocus>Seguir conectado</button>
          </div>
        </div>
      </Dialogo>
    </div>
  );
}
