'use client';
// Aviso fijo de cuota agotada: la base de datos (Firestore, plan gratuito) respondió «resource-exhausted».
// Se muestra en el marco del panel mientras dure; desaparece con la primera operación que vuelva a
// funcionar. Dice cuándo se renueva (medianoche hora del Pacífico, en hora de Guatemala) y qué sigue
// funcionando.
import { useSyncExternalStore } from 'react';
import { horaGuatemala, proximaRenovacionCuota } from '@pia/datos/admin';
import { datos } from '@/lib/datos';

function useCuotaAgotada(activo: boolean): boolean {
  return useSyncExternalStore(
    (oyente) => (activo ? datos().alCambiarCuota(oyente) : () => undefined),
    () => activo && datos().estadoCuota().agotada,
    () => false
  );
}

export function AvisoCuota({ activo }: { activo: boolean }) {
  const agotada = useCuotaAgotada(activo);
  if (!agotada) return null;
  const renovacion = horaGuatemala(proximaRenovacionCuota());
  return (
    <div className="aviso-fijo aviso-error aviso-cuota" role="alert" data-prueba="aviso-cuota">
      <p>
        <strong>Se agotó la cuota diaria gratuita de la base de datos.</strong> Se renueva a la medianoche hora del
        Pacífico, a las {renovacion} hora de Guatemala.
      </p>
      <p>
        Hasta entonces no se pueden leer ni guardar datos: ni en el panel ni en el sitio público. Lo que ya está en
        pantalla se puede seguir viendo; no cierre formularios con cambios sin guardar, cópielos si los necesita.
        Si pasa seguido, avise al equipo de TI: el proyecto necesita el plan de pago o leer menos.
      </p>
    </div>
  );
}
