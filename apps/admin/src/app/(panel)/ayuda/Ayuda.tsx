'use client';
// Ayuda del panel para quienes lo usan a diario: guías por tarea, la ayuda de cada pantalla, roles y
// glosario. Todo sale de @/lib/ayuda (la misma fuente que el recorrido guiado de cada pantalla y que
// docs/manual-de-usuario.md). La ven todas las cuentas, pero cada una solo ve lo que puede hacer: las
// pantallas de su menú (puedeVerPantalla, como el menú), las guías de esas pantallas y, si no
// administra, sin los pasos «Solo administración». El manual (para todos los roles) lo trae todo.
// Cada pantalla trae «Ver el recorrido», que la abre con su recorrido guiado (?recorrido=1).
// «Imprimir» usa la hoja de impresión (el marco y los botones se ocultan en admin.css y ayuda.css).
import Link from 'next/link';
import { esAdmin, puedeVerPantalla, type Pantalla } from '@pia/datos/admin';
import { EncabezadoPagina } from '@/components/Pagina';
import { useSesion } from '@/components/Sesion';
import {
  AYUDA_PANTALLAS, GUIAS_TAREAS, ROLES_AYUDA, glosarioVisible, guiaVisible, quienVisible, recorridoVisible, textosVisibles, type AyudaPantallaTextos
} from '@/lib/ayuda';
import { RUTAS } from '@/lib/rutas';
import { PARAMETRO_RECORRIDO } from '@/components/Recorrido';

const PANTALLAS = Object.entries(AYUDA_PANTALLAS) as [Pantalla, AyudaPantallaTextos][];
const RUTA_DE = new Map(RUTAS.map((r) => [r.pantalla, r.ruta]));

export function Ayuda() {
  const estado = useSesion();
  const perfil = estado.tipo === 'activo' ? estado.perfil : null;
  const admin = esAdmin(perfil);
  const pantallas = PANTALLAS.filter(([p]) => puedeVerPantalla(perfil, p));
  const guias = GUIAS_TAREAS.filter((g) => guiaVisible(g, perfil));
  const glosario = glosarioVisible(perfil);

  return (
    <section className="seccion ayuda">
      <EncabezadoPagina titulo="Ayuda" sitioPublico={false}
        descripcion={`Cómo hacer las tareas de todos los días en el panel. Cada pantalla tiene además su recorrido guiado: el botón «Cómo funciona esta pantalla» (lo esencial) y el botón «Todas las opciones» (cada configuración).${admin ? '' : ' Aquí solo aparece lo que su cuenta puede hacer.'}`}
        principal={<button type="button" className="boton secundario" onClick={() => window.print()}>Imprimir</button>} />

      <nav className="ayuda-indice" aria-labelledby="ayuda-indice-titulo">
        <h2 id="ayuda-indice-titulo">Contenido</h2>
        <ol>
          <li>
            <a href="#tareas">Tareas frecuentes</a>
            <ol>{guias.map((g) => <li key={g.id}><a href={`#${g.id}`}>{g.titulo}</a></li>)}</ol>
          </li>
          <li>
            <a href="#pantallas">Pantalla por pantalla</a>
            <ol>{pantallas.map(([p, a]) => <li key={p}><a href={`#pantalla-${p}`}>{a.titulo}</a></li>)}</ol>
          </li>
          <li><a href="#roles">Roles y módulos</a></li>
          <li><a href="#glosario">Glosario</a></li>
        </ol>
      </nav>

      <h2 id="tareas">Tareas frecuentes</h2>
      {guias.map((g) => {
        const notas = textosVisibles(g.notas, perfil);
        return (
          <article key={g.id} className="ayuda-tarjeta" aria-labelledby={g.id} data-prueba={`guia-${g.id}`}>
            <h3 id={g.id}>{g.titulo}</h3>
            <p className="ayuda-resumen">{g.resumen}</p>
            <p className="ayuda-quien"><strong>Quién puede:</strong> {quienVisible(textosVisibles([g.quien], perfil)[0] ?? g.quien, perfil)}</p>
            <ol className="pasos-ayuda">{textosVisibles(g.pasos, perfil).map((p) => <li key={p}>{p}</li>)}</ol>
            {notas.length ? <ul className="ayuda-notas">{notas.map((n) => <li key={n}>{n}</li>)}</ul> : null}
            <p className="ayuda-volver"><a href="#ayuda-indice-titulo">Volver al contenido</a></p>
          </article>
        );
      })}

      <h2 id="pantallas">Pantalla por pantalla</h2>
      {pantallas.map(([p, a]) => {
        const notas = textosVisibles(a.notas, perfil);
        return (
          <article key={p} className="ayuda-tarjeta" aria-labelledby={`pantalla-${p}`} data-prueba={`pantalla-${p}`}>
            <h3 id={`pantalla-${p}`}>{a.titulo}</h3>
            <p className="ayuda-resumen">{a.tarea}</p>
            <p className="ayuda-quien"><strong>Quién la ve:</strong> {quienVisible(a.quien, perfil)}</p>
            <ol className="pasos-ayuda">{textosVisibles(a.pasos, perfil).map((t) => <li key={t}>{t}</li>)}</ol>
            {notas.length ? <ul className="ayuda-notas">{notas.map((n) => <li key={n}>{n}</li>)}</ul> : null}
            <p className="cuando-lo-ve"><strong>Cuándo lo ve el público:</strong> {a.cuandoLoVe}</p>
            <p className="ayuda-volver">
              {RUTA_DE.has(p) && p !== 'ayuda' ? <><Link href={`${RUTA_DE.get(p) ?? '/'}?${PARAMETRO_RECORRIDO}=1`}>Ver el recorrido de {a.titulo}</Link>{' · '}</> : null}
              {RUTA_DE.has(p) && p !== 'ayuda' && recorridoVisible(a, perfil, 'completo').length > 1 ? (
                <><Link href={`${RUTA_DE.get(p) ?? '/'}?${PARAMETRO_RECORRIDO}=completo`}>Todas las opciones de {a.titulo}</Link>{' · '}</>
              ) : null}
              <a href="#ayuda-indice-titulo">Volver al contenido</a>
            </p>
          </article>
        );
      })}

      <h2 id="roles">Roles y módulos</h2>
      <ul>
        {ROLES_AYUDA.filter((r) => admin || !r.administracion).map((r) => <li key={r.rol}><strong>{r.rol}:</strong> {r.descripcion}</li>)}
      </ul>
      <p>¿Necesita una cuenta o un módulo más? Vea <a href="#pedir-cuenta">Pedir una cuenta o un módulo</a>.</p>

      <h2 id="glosario">Glosario</h2>
      <dl className="ayuda-glosario">
        {glosario.map((g) => (
          <div key={g.termino}>
            <dt>{g.termino}</dt>
            <dd>{g.definicion}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
