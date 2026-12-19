'use client';
// Tablero: conteos (el de vehículos es exacto, por consultas de agregación, sin descargar la flota),
// actividad reciente, «Republicar datos públicos» (solo administración) y «Exportar todo (.json)».
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { esAdmin, nombreArchivo, puedeGestionar, type ResumenTablero } from '@pia/datos/admin';
import { useAvisos } from '@/components/Avisos';
import { useConfirmar } from '@/components/Confirmar';
import { useSesion } from '@/components/Sesion';
import { datos } from '@/lib/datos';
import { descargar } from '@/lib/descargar';
import { mensajeError } from '@/lib/errores';
import { fecha, numero } from '@/lib/formato';
import { useCarga } from '@/lib/useCarga';

export function Tablero() {
  const estado = useSesion();
  const avisar = useAvisos();
  const confirmar = useConfirmar();
  const [ocupado, setOcupado] = useState<'' | 'publicar' | 'exportar'>('');
  const perfil = estado.tipo === 'activo' ? estado.perfil : null;

  const { valor: resumen, error, recargar } = useCarga<ResumenTablero>(useCallback(() => datos().resumen(), []));

  const republicar = async () => {
    const ok = await confirmar({
      titulo: 'Republicar datos públicos',
      mensaje: 'Se regenerarán los 15 paquetes que lee el sitio público a partir de los datos actuales (incluye recontar los vehículos de cada institución). Puede tardar un poco.',
      accion: 'Republicar'
    });
    if (!ok) return;
    setOcupado('publicar');
    try {
      const r = await datos().republicarTodo();
      avisar(r.pendientes.length ? `Se publicaron ${r.publicados.length} paquetes; ${r.pendientes.length} quedaron pendientes.` : `Se publicaron los ${r.publicados.length} paquetes.`, r.pendientes.length ? 'error' : 'exito');
      recargar();
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setOcupado('');
    }
  };

  const exportar = async () => {
    setOcupado('exportar');
    try {
      const contenido = await datos().exportarTodo();
      descargar(nombreArchivo(['pia', 'respaldo'], 'json'), JSON.stringify(contenido, null, 2), 'application/json');
      avisar('Respaldo descargado.', 'exito');
    } catch (e) {
      avisar(mensajeError(e), 'error');
    } finally {
      setOcupado('');
    }
  };

  const tarjetas: { titulo: string; valor: number | null | undefined; enlace?: string | undefined }[] = resumen ? [
    { titulo: 'Vehículos registrados', valor: resumen.vehiculos, enlace: puedeGestionar(perfil, 'vehiculos') ? '/vehiculos/' : undefined },
    { titulo: 'Instituciones vehiculares', valor: resumen.institucionesVehiculos, enlace: puedeGestionar(perfil, 'vehiculos') ? '/vehiculos/instituciones/' : undefined },
    { titulo: 'Directorio (instituciones)', valor: resumen.instituciones },
    { titulo: 'Canales de denuncia', valor: resumen.canales },
    { titulo: 'Tableros', valor: resumen.tableros },
    { titulo: 'Riesgo en la Mira (ciclo 2025)', valor: resumen.riesgo },
    ...(esAdmin(perfil) ? [{ titulo: 'Usuarios activos', valor: resumen.usuariosActivos, enlace: '/usuarios/' }] : [])
  ] : [];

  return (
    <section className="seccion">
      <div className="titulo-seccion">
        <h1>Tablero</h1>
        <div className="acciones">
          <button type="button" className="boton secundario" onClick={() => { void exportar(); }} disabled={ocupado !== ''}>
            {ocupado === 'exportar' ? 'Exportando…' : 'Exportar todo (.json)'}
          </button>
          {esAdmin(perfil) ? (
            <button type="button" className="boton primario" onClick={() => { void republicar(); }} disabled={ocupado !== ''}>
              {ocupado === 'publicar' ? 'Republicando…' : 'Republicar datos públicos'}
            </button>
          ) : null}
        </div>
      </div>
      {error ? <p className="error-formulario" role="alert">{error}</p> : null}
      {!resumen && !error ? <p role="status">Cargando…</p> : null}
      {resumen ? (
        <>
          <ul className="tarjetas" aria-label="Resumen">
            {tarjetas.map((t) => (
              <li key={t.titulo} className="tarjeta">
                <span className="tarjeta-valor" data-prueba={t.titulo}>{numero(t.valor)}</span>
                <span className="tarjeta-titulo">{t.enlace ? <Link href={t.enlace}>{t.titulo}</Link> : t.titulo}</span>
              </li>
            ))}
          </ul>
          {puedeGestionar(perfil, 'audit') ? (
            <>
              <h2>Actividad reciente</h2>
              {resumen.actividadReciente.length ? (
                <ul className="actividad">
                  {resumen.actividadReciente.map((a) => (
                    <li key={a.id}>
                      <strong>{a.action}</strong> · {a.module} · {a.recordId || '—'}
                      <span className="tenue"> — {a.user} · {fecha(a.timestamp)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="tenue">Sin actividad registrada.</p>}
              <p><Link href="/bitacora/">Ver la bitácora completa</Link></p>
            </>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
