'use client';
// Gráfica comparativa en SVG (reemplaza a Chart.js del sitio heredado): barras horizontales,
// barras verticales, líneas, áreas y pastel. Los tamaños van en atributos SVG (no hay estilos en
// línea, por la CSP); los colores, en clases CSS (riesgo.css). Cada marca lleva un <title> con
// el dato (tooltip nativo) y debajo hay una tabla con los mismos datos para lectores de pantalla.
import { useTranslations } from 'next-intl';
import {
  arcoPastel, envolverTexto, estadoVisibleRiesgo, nivelVisibleRiesgo, porcionesPastel,
  type DatosComparacion, type Distribucion, type PuntoComparacion
} from '@pia/datos';

export type TipoGrafica = 'horizontalBar' | 'verticalBar' | 'line' | 'area' | 'pie';
export const TIPOS_GRAFICA: readonly TipoGrafica[] = ['horizontalBar', 'verticalBar', 'line', 'area', 'pie'];

/** Ancho del lienzo SVG: más angosto en teléfonos para que el texto no quede diminuto al escalar. */
const ANCHO_NORMAL = 800;
const ANCHO_COMPACTO = 340;
const MARCAS = [0, 25, 50, 75, 100];
/** Las barras con 0 % se dibujan con un 3 % para que se vean (como en el sitio heredado). */
const MINIMO_VISIBLE = 3;

interface Props {
  tipo: TipoGrafica;
  anios: readonly string[];
  /** Instituciones de la página actual. */
  instituciones: readonly string[];
  valores: DatosComparacion['valores'];
  /** Etiqueta corta (siglas) para el eje de las barras verticales y líneas. */
  etiquetaCorta: (nombre: string) => string;
  distribucion: Distribucion;
  /** Pantalla angosta: lienzo más estrecho y etiquetas más cortas. */
  compacta?: boolean;
}

export function GraficaComparacion(props: Props) {
  const t = useTranslations('riesgo.grafica');
  const { tipo, anios, instituciones, distribucion } = props;
  const vacia = tipo === 'pie' ? distribucion.total === 0 : instituciones.length === 0;
  if (vacia) return <p className="grafica-vacia">{t('vacia')}</p>;

  const titulo = tipo === 'pie'
    ? t('tituloPastel', { anio: anios[0] ?? '' })
    : t('titulo', { anios: anios.join(', ') });

  return (
    <figure className="grafica">
      <figcaption className="sr-only">{titulo}</figcaption>
      {tipo === 'pie' ? <Pastel distribucion={distribucion} /> : (
        <>
          <Leyenda anios={anios} />
          {tipo === 'horizontalBar' ? <BarrasHorizontales {...props} /> : <EjeCategorias {...props} />}
        </>
      )}
      <TablaDatos {...props} titulo={titulo} />
    </figure>
  );
}

function Leyenda({ anios }: { anios: readonly string[] }) {
  const t = useTranslations('riesgo.grafica');
  return (
    <ul className="grafica-leyenda" aria-hidden="true">
      {anios.map((a, i) => <li key={a}><span className={`grafica-muestra serie-${i}`} />{t('anio', { anio: a })}</li>)}
    </ul>
  );
}

/** Texto del tooltip de un punto (mismo formato que el sitio heredado). */
function useTextoPunto() {
  const t = useTranslations('riesgo');
  return (anio: string, p: PuntoComparacion | undefined) => {
    const serie = t('grafica.anio', { anio });
    if (!p) return t('grafica.sinDato', { serie });
    return t('grafica.valor', {
      serie, valor: p.pct, estado: t(`estados.${estadoVisibleRiesgo(p)}`), nivel: t(`niveles.${nivelVisibleRiesgo(p)}`)
    });
  };
}

function BarrasHorizontales({ anios, instituciones, valores, compacta }: Props) {
  const t = useTranslations('riesgo.grafica');
  const textoPunto = useTextoPunto();
  const ANCHO = compacta ? ANCHO_COMPACTO : ANCHO_NORMAL;
  const izquierda = compacta ? 120 : 290;
  const derecha = ANCHO - 20;
  const arriba = 24;
  const barra = 12;
  const grupo = anios.length * (barra + 2) + 14;
  const alto = arriba + instituciones.length * grupo + 34;
  const x = (pct: number) => izquierda + ((derecha - izquierda) * pct) / 100;

  return (
    <svg className="grafica-svg" viewBox={`0 0 ${ANCHO} ${alto}`} role="img" aria-hidden="true" focusable="false">
      {MARCAS.map((m) => (
        <g key={m}>
          <line className="grafica-rejilla" x1={x(m)} x2={x(m)} y1={arriba - 6} y2={alto - 30} />
          <text className="grafica-marca" x={x(m)} y={alto - 16} textAnchor="middle">{m}%</text>
        </g>
      ))}
      <text className="grafica-eje" x={(izquierda + derecha) / 2} y={alto - 2} textAnchor="middle">{t('porcentaje')}</text>
      {instituciones.map((nombre, i) => {
        const y0 = arriba + i * grupo;
        const lineas = envolverTexto(nombre, compacta ? 20 : 44, 2);
        const centro = y0 + (grupo - 14) / 2;
        return (
          <g key={nombre}>
            <text className="grafica-etiqueta" x={izquierda - 8} y={centro - (lineas.length - 1) * 6 + 4} textAnchor="end">
              <title>{nombre}</title>
              {lineas.map((l, k) => <tspan key={k} x={izquierda - 8} dy={k === 0 ? 0 : 12}>{l}</tspan>)}
            </text>
            {anios.map((a, j) => {
              const p = valores.get(nombre)?.[a];
              const pct = p?.pct ?? 0;
              return (
                <rect key={a} className={`serie-${j}`} x={izquierda} y={y0 + j * (barra + 2)} height={barra} rx={4}
                  width={Math.max(0, x(pct === 0 ? MINIMO_VISIBLE : pct) - izquierda)}>
                  <title>{`${nombre}\n${textoPunto(a, p)}`}</title>
                </rect>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

/** Barras verticales, líneas y áreas: instituciones en el eje horizontal. */
function EjeCategorias({ tipo, anios, instituciones, valores, etiquetaCorta, compacta }: Props) {
  const t = useTranslations('riesgo.grafica');
  const textoPunto = useTextoPunto();
  const ANCHO = compacta ? ANCHO_COMPACTO : ANCHO_NORMAL;
  const izquierda = 56;
  const derecha = ANCHO - 16;
  const arriba = 16;
  const abajo = 290;
  const alto = 340;
  const n = instituciones.length;
  const paso = (derecha - izquierda) / n;
  const cx = (i: number) => izquierda + paso * (i + 0.5);
  const y = (pct: number) => abajo - ((abajo - arriba) * pct) / 100;
  const ancho = Math.min(28, (paso * 0.7) / anios.length);
  const max = Math.max(4, Math.floor(paso / 7));

  return (
    <svg className="grafica-svg" viewBox={`0 0 ${ANCHO} ${alto}`} role="img" aria-hidden="true" focusable="false">
      {MARCAS.map((m) => (
        <g key={m}>
          <line className="grafica-rejilla" x1={izquierda} x2={derecha} y1={y(m)} y2={y(m)} />
          <text className="grafica-marca" x={izquierda - 6} y={y(m) + 4} textAnchor="end">{m}%</text>
        </g>
      ))}
      <text className="grafica-eje" x={14} y={(arriba + abajo) / 2} textAnchor="middle" transform={`rotate(-90 14 ${(arriba + abajo) / 2})`}>{t('porcentaje')}</text>
      {instituciones.map((nombre, i) => (
        <text key={nombre} className="grafica-etiqueta" x={cx(i)} y={abajo + 16} textAnchor="middle">
          <title>{nombre}</title>
          {envolverTexto(etiquetaCorta(nombre), max, 2).map((l, k) => <tspan key={k} x={cx(i)} dy={k === 0 ? 0 : 12}>{l}</tspan>)}
        </text>
      ))}
      {tipo === 'verticalBar' ? instituciones.map((nombre, i) => (
        <g key={nombre}>
          {anios.map((a, j) => {
            const p = valores.get(nombre)?.[a];
            const pct = p?.pct ?? 0;
            const alturaPct = pct === 0 ? MINIMO_VISIBLE : pct;
            return (
              <rect key={a} className={`serie-${j}`} x={cx(i) - (ancho * anios.length) / 2 + j * ancho} y={y(alturaPct)}
                width={Math.max(1, ancho - 2)} height={abajo - y(alturaPct)} rx={3}>
                <title>{`${nombre}\n${textoPunto(a, p)}`}</title>
              </rect>
            );
          })}
        </g>
      )) : anios.map((a, j) => {
        const puntos = instituciones.map((nombre, i) => ({ nombre, x: cx(i), p: valores.get(nombre)?.[a] }));
        const trazo = puntos.map((q) => `${q.x},${y(q.p?.pct ?? 0)}`).join(' ');
        const primero = puntos[0];
        const ultimo = puntos.at(-1);
        return (
          <g key={a}>
            {tipo === 'area' && primero && ultimo ? (
              <polygon className={`grafica-area serie-${j}`} points={`${primero.x},${abajo} ${trazo} ${ultimo.x},${abajo}`} />
            ) : null}
            <polyline className={`grafica-linea serie-${j}`} points={trazo} />
            {puntos.map((q) => (
              <circle key={q.nombre} className={`grafica-punto serie-${j}`} cx={q.x} cy={y(q.p?.pct ?? 0)} r={5}>
                <title>{`${q.nombre}\n${textoPunto(a, q.p)}`}</title>
              </circle>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

function Pastel({ distribucion }: { distribucion: Distribucion }) {
  const t = useTranslations('riesgo');
  const items = [
    { clave: 'cumple', valor: distribucion.cumple, clase: 'porcion-cumple' },
    { clave: 'parcial', valor: distribucion.parcial, clase: 'porcion-parcial' },
    { clave: 'no_cumple', valor: distribucion.enProceso, clase: 'porcion-proceso' }
  ] as const;
  const pct = (v: number) => (distribucion.total ? Math.round((v / distribucion.total) * 100) : 0);
  const texto = (clave: (typeof items)[number]['clave'], valor: number) =>
    t('grafica.porcion', { estado: t(`estados.${clave}`), valor, pct: pct(valor) });
  return (
    <div className="grafica-pastel">
      <ul className="grafica-leyenda" aria-hidden="true">
        {items.map((i) => <li key={i.clave}><span className={`grafica-muestra ${i.clase}`} />{t(`estados.${i.clave}`)}</li>)}
      </ul>
      <svg className="grafica-svg grafica-svg-pastel" viewBox="0 0 300 300" role="img" aria-hidden="true" focusable="false">
        {porcionesPastel(items).map((p) => (
          <path key={p.clave} className={p.clase} d={arcoPastel(150, 150, 130, p.desde, p.hasta)}>
            <title>{texto(p.clave, p.valor)}</title>
          </path>
        ))}
      </svg>
    </div>
  );
}

/** Los mismos datos en una tabla, para lectores de pantalla (en un div: una tabla no se encoge a 1 px). */
function TablaDatos({ tipo, anios, instituciones, valores, distribucion, titulo }: Props & { titulo: string }) {
  const t = useTranslations('riesgo');
  if (tipo === 'pie') {
    const filas = [['cumple', distribucion.cumple], ['parcial', distribucion.parcial], ['no_cumple', distribucion.enProceso]] as const;
    return (
      <div className="sr-only"><table>
        <caption>{titulo}</caption>
        <tbody>
          {filas.map(([e, v]) => <tr key={e}><th scope="row">{t(`estados.${e}`)}</th><td>{v}</td></tr>)}
        </tbody>
      </table></div>
    );
  }
  return (
    <div className="sr-only"><table>
      <caption>{titulo}</caption>
      <thead>
        <tr><th scope="col">{t('catalogo.columnas.institucion')}</th>{anios.map((a) => <th key={a} scope="col">{t('grafica.anio', { anio: a })}</th>)}</tr>
      </thead>
      <tbody>
        {instituciones.map((nombre) => (
          <tr key={nombre}>
            <th scope="row">{nombre}</th>
            {anios.map((a) => {
              const p = valores.get(nombre)?.[a];
              return <td key={a}>{p ? `${p.pct}% (${t(`estados.${estadoVisibleRiesgo(p)}`)}, ${t(`niveles.${nivelVisibleRiesgo(p)}`)})` : '—'}</td>;
            })}
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}
