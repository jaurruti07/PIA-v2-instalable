'use client';
// Definir la contraseña con el enlace de un solo uso (cuenta nueva o contraseña restablecida), sin sesión.
// El código viene en el fragmento de la dirección (`#token=…`), que el navegador nunca manda al servidor
// ni a los registros de un intermediario; se lee una vez y se quita enseguida de la barra y del historial.
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { LARGO_MINIMO_CONTRASENA, MENSAJES_SESION } from '@pia/datos/admin';
import { Campo, ErrorFormulario } from '@/components/Campo';
import { MarcoIngreso } from '@/components/MarcoIngreso';
import { sesion } from '@/lib/datos';
import { camposError, mensajeError } from '@/lib/errores';
import { RUTA_INGRESO } from '@/lib/rutas';

/** El código del enlace; null si la dirección no trae ninguno. */
function sacarToken(): string | null {
  const { pathname, search, hash } = window.location;
  const token = new URLSearchParams(hash.slice(1)).get('token');
  if (hash) window.history.replaceState(window.history.state, '', `${pathname}${search}`);
  return token;
}

export function DefinirContrasena() {
  /** null = todavía no se leyó la dirección; '' = el enlace no está completo. */
  const [token, setToken] = useState<string | null>(null);
  const [lista, setLista] = useState(false);
  const [nueva, setNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState('');
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    // Un segundo efecto (modo estricto) o quitar el fragmento no borran el código ya leído.
    const leer = () => setToken((antes) => sacarToken() ?? antes ?? '');
    leer();
    // Pegar otro enlace en la misma pestaña solo cambia el fragmento: la página no se recarga.
    window.addEventListener('hashchange', leer);
    return () => window.removeEventListener('hashchange', leer);
  }, []);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setCampos({});
    if (nueva !== confirmacion) {
      setCampos({ confirmacion: 'La confirmación no coincide con la nueva contraseña.' });
      return;
    }
    setEnviando(true);
    try {
      await sesion().definirContrasena(token, nueva);
      setNueva(''); setConfirmacion('');
      setLista(true);
    } catch (err) {
      setError(mensajeError(err));
      setCampos(camposError(err));
    } finally {
      setEnviando(false);
    }
  };

  const ingresar = <p><Link href={RUTA_INGRESO} className="boton primario ancho">Ir a ingresar</Link></p>;

  return (
    <MarcoIngreso>
      {token === null ? <p role="status">Leyendo el enlace…</p> : lista ? (
        <section>
          <h2>Contraseña guardada</h2>
          <p className="aviso-fijo aviso-exito" role="status">Su contraseña quedó guardada. El enlace ya no se puede volver a usar.</p>
          {ingresar}
        </section>
      ) : !token ? (
        <section>
          <h2>Definir contraseña</h2>
          <p className="aviso-fijo aviso-error" role="alert">{MENSAJES_SESION.enlace}</p>
          {ingresar}
        </section>
      ) : (
        <form onSubmit={(e) => { void enviar(e); }} noValidate>
          <h2>Definir contraseña</h2>
          <ErrorFormulario mensaje={error} />
          <Campo etiqueta="Nueva contraseña" type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} obligatorio error={campos.nueva} maxLength={128}
            ayuda={`Al menos ${LARGO_MINIMO_CONTRASENA} caracteres, con letras y números, y sin su usuario de correo.`} />
          <Campo etiqueta="Confirmar nueva contraseña" type="password" autoComplete="new-password" value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} obligatorio error={campos.confirmacion} maxLength={128} />
          <button type="submit" className="boton primario ancho" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar contraseña'}</button>
          <p className="ayuda">El enlace sirve una sola vez y vence. Al guardar se cierran las sesiones que su cuenta tenga abiertas.</p>
        </form>
      )}
    </MarcoIngreso>
  );
}
