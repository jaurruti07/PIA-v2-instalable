'use client';
// Enlace de un solo uso para definir la contraseña (cuenta nueva o contraseña restablecida): dice si el
// servidor lo mandó por correo y, si hay que entregarlo a mano, lo muestra UNA vez con «Copiar enlace».
import { useId } from 'react';
import type { EnlaceContrasena } from '@pia/datos/admin';
import { Icono } from '@/components/Icono';

export type Entrega = EnlaceContrasena & { email: string } & ({ tipo: 'alta'; indice: number } | { tipo: 'restablecer' });

interface Props {
  entrega: Entrega;
  tituloId: string;
  onCopiar: (enlace: string) => void;
  onCerrar: () => void;
}

export function EnlaceEntregado({ entrega, tituloId, onCopiar, onCerrar }: Props) {
  const idEnlace = useId();
  const { email, enlace, correoEnviado } = entrega;
  const alta = entrega.tipo === 'alta';
  return (
    <div className="dialogo-cuerpo" data-prueba={alta ? 'alta-resultado' : 'restablecer-resultado'}>
      <h2 id={tituloId}>{alta ? 'Usuario creado' : 'Enlace para restablecer la contraseña'}</h2>
      {alta
        ? <p role="status"><strong>{email}</strong> ya tiene cuenta en el panel (N.º de operador {entrega.indice}). Quedó anotado en la bitácora.</p>
        : <p role="status">Se creó un enlace para que <strong>{email}</strong> defina una contraseña nueva. Quedó anotado en la bitácora.</p>}
      {correoEnviado ? (
        <p data-prueba="correo-enviado">
          {enlace
            ? 'Se le envió por correo este mismo enlace. Si el correo le llega (que revise también el correo no deseado), no hace falta entregárselo.'
            : 'Se le envió por correo. Si no le llega (que revise también el correo no deseado), repita «Restablecer contraseña».'}
        </p>
      ) : <p className="aviso-fijo aviso-info" data-prueba="correo-no-enviado">No se envió ningún correo: entréguele usted este enlace para que defina su contraseña.</p>}
      {enlace ? (
        <>
          <div className="campo">
            <label htmlFor={idEnlace}>Enlace de un solo uso para definir la contraseña</label>
            <textarea id={idEnlace} className="enlace-alta" readOnly rows={3} value={enlace} onFocus={(e) => e.currentTarget.select()} />
          </div>
          <p className="aviso-fijo aviso-error" role="note">
            <Icono nombre="alerta" /> Quien tenga este enlace puede definir la contraseña de la cuenta: entréguelo solo a esa persona, por un medio
            seguro. Se muestra una sola vez, sirve una sola vez y vence en {alta ? '72 horas' : '1 hora'}. Si vence, use «Restablecer contraseña» en la lista.
          </p>
          <div className="dialogo-pie">
            <button type="button" className="boton secundario" onClick={() => onCopiar(enlace)}>Copiar enlace</button>
            <button type="button" className="boton primario" onClick={onCerrar}>Listo</button>
          </div>
        </>
      ) : (
        <>
          <p>El enlace sirve una sola vez y vence en 1 hora.</p>
          <div className="dialogo-pie"><button type="button" className="boton primario" onClick={onCerrar}>Listo</button></div>
        </>
      )}
    </div>
  );
}
