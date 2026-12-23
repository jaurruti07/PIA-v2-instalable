'use client';
// Cambio de contraseña propio, con la contraseña actual  y cierre de las demás sesiones de
// la cuenta (lo hace el servidor).
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useCambiosSinGuardar } from '@/components/CambiosPendientes';
import { LARGO_MINIMO_CONTRASENA } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { Campo, ErrorFormulario } from '@/components/Campo';
import { sesion } from '@/lib/datos';
import { camposError, mensajeError } from '@/lib/errores';
import { EncabezadoPagina } from '@/components/Pagina';

export function CambioContrasena() {
  const router = useRouter();
  const avisar = useAvisos();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState('');
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  // Contraseñas a medio escribir: salir de la pantalla pregunta antes (./CambiosPendientes.tsx).
  useCambiosSinGuardar(!enviando && (actual !== '' || nueva !== '' || confirmacion !== ''));

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setCampos({});
    if (nueva !== confirmacion) {
      setCampos({ confirmacion: 'La confirmación no coincide con la nueva contraseña.' });
      return;
    }
    setEnviando(true);
    try {
      await sesion().cambiarContrasena(actual, nueva);
      setActual(''); setNueva(''); setConfirmacion('');
      avisar('Contraseña actualizada. Si su cuenta estaba abierta en otros equipos o navegadores, allí se cerró la sesión.', 'exito');
      router.replace('/');
    } catch (err) {
      setError(mensajeError(err));
      setCampos(camposError(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className="seccion angosta">
      <EncabezadoPagina titulo="Cambiar contraseña" sitioPublico={false} />
      <form onSubmit={(e) => { void enviar(e); }} noValidate>
        <ErrorFormulario mensaje={error} />
        <Campo etiqueta="Contraseña actual" type="password" autoComplete="current-password" value={actual} onChange={(e) => setActual(e.target.value)} obligatorio error={campos.actual} maxLength={128} />
        <Campo etiqueta="Nueva contraseña" type="password" autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} obligatorio error={campos.nueva} maxLength={128}
          ayuda={`Al menos ${LARGO_MINIMO_CONTRASENA} caracteres, con letras y números, y sin su usuario de correo.`} />
        <Campo etiqueta="Confirmar nueva contraseña" type="password" autoComplete="new-password" value={confirmacion} onChange={(e) => setConfirmacion(e.target.value)} obligatorio error={campos.confirmacion} maxLength={128} />
        <div className="acciones">
          <button type="submit" className="boton primario" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar contraseña'}</button>
        </div>
      </form>
    </section>
  );
}
