'use client';
// Marco del panel (todas las pantallas salvo el ingreso): guardia de ruta, encabezado, menú
// filtrado por rol y módulos, aviso de publicación pendiente y cierre por inactividad.
//
// La guardia es de INTERFAZ: evita mostrar pantallas que la cuenta no puede usar. La protección real
// está en firestore.rules (cada lectura y escritura se autoriza allí con el rol de pia_users_roles).
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ETIQUETAS_ROL, NOMBRES_PAQUETE, puedeVerPantalla } from '@pia/datos/admin';
import type { BundleKey } from '@pia/datos';
import { datos, NOMBRE_ENTORNO, sesion } from '@/lib/datos';
import { mensajeError } from '@/lib/errores';
import { RUTAS, RUTA_CONTRASENA, RUTA_INGRESO, rutaDe } from '@/lib/rutas';
import { useAvisos } from './Avisos';
import { useCierrePorInactividad, useSesion } from './Sesion';

/** Paquetes públicos con publicación pendiente (la instantánea es un texto para que sea estable). */
function usePendientes(activo: boolean): BundleKey[] {
  const texto = useSyncExternalStore(
    (oyente) => (activo ? datos().alCambiarPendientes(oyente) : () => undefined),
    () => (activo ? datos().pendientes().join(',') : ''),
    () => ''
  );
  return texto ? (texto.split(',') as BundleKey[]) : [];
}

export function Marco({ children }: { children: ReactNode }) {
  const estado = useSesion();
  const router = useRouter();
  const pathname = usePathname();
  const avisar = useAvisos();
  const activo = estado.tipo === 'activo';
  const pendientes = usePendientes(activo);
  const [publicando, setPublicando] = useState(false);
  useCierrePorInactividad(activo);

  const ruta = rutaDe(pathname);
  const forzarCambio = activo && estado.debeCambiarContrasena && ruta?.ruta !== RUTA_CONTRASENA;

  useEffect(() => {
    if (estado.tipo === 'anonimo') router.replace(RUTA_INGRESO);
    else if (forzarCambio) router.replace(RUTA_CONTRASENA);
  }, [estado.tipo, forzarCambio, router]);

  if (estado.tipo !== 'activo' || forzarCambio) {
    return <div className="cargando-pantalla" role="status" aria-live="polite">Verificando la sesión…</div>;
  }

  const perfil = estado.perfil;
  const permitido = ruta ? puedeVerPantalla(perfil, ruta.pantalla) : true;
  const menu = RUTAS.filter((r) => r.enMenu && puedeVerPantalla(perfil, r.pantalla));

  const reintentar = async () => {
    setPublicando(true);
    try {
      const r = await datos().publicar(pendientes);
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
      <header className="encabezado">
        <div className="marca">
          <span className="marca-titulo">PIA · Panel de administración</span>
          <span className="marca-entorno">Entorno: {NOMBRE_ENTORNO}</span>
        </div>
        <div className="usuario">
          <span className="usuario-nombre">{perfil.nombre || perfil.email}</span>
          <span className="usuario-rol">{ETIQUETAS_ROL[perfil.rol]}</span>
          <Link href={RUTA_CONTRASENA} className="enlace">Cambiar contraseña</Link>
          <button type="button" className="boton secundario" onClick={() => { void sesion().cerrar(); }}>Cerrar sesión</button>
        </div>
      </header>
      <div className="cuerpo">
        <nav className="menu" aria-label="Secciones del panel">
          <ul>
            {menu.map((r) => (
              <li key={r.ruta}>
                <Link href={r.ruta} aria-current={ruta?.ruta === r.ruta ? 'page' : undefined}>{r.titulo}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <main id="contenido" className="contenido" tabIndex={-1}>
          {pendientes.length ? (
            <div className="aviso-fijo aviso-error" role="alert">
              <p>
                Los cambios se guardaron, pero no se pudieron publicar en el sitio público:{' '}
                {pendientes.map((k) => NOMBRES_PAQUETE[k]).join(', ')}.
              </p>
              <button type="button" className="boton primario" onClick={() => { void reintentar(); }} disabled={publicando}>
                {publicando ? 'Publicando…' : 'Reintentar publicación'}
              </button>
            </div>
          ) : null}
          {permitido ? children : (
            <section className="sin-acceso">
              <h1>Sin acceso</h1>
              <p>Su cuenta no tiene asignado este módulo. Si lo necesita, pídalo a un administrador.</p>
              <p><Link href="/">Volver al tablero</Link></p>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
