// Correo que se parte en puntos sensatos: después de «@» y antes de cada «.» (<wbr>), nunca a mitad de
// palabra («uip@vicepresidencia.gob.gt» → «uip@» / «vicepresidencia.gob.gt»). Con la celda en
// `overflow-wrap: break-word` (admin.css/experiencia.css), solo un tramo más ancho que la celda se corta.
import { Fragment } from 'react';

export function Correo({ valor }: { valor: string }) {
  const partes = valor.split(/(?=\.)|(?<=@)/);
  return <span className="correo">{partes.map((p, i) => <Fragment key={i}>{i ? <wbr /> : null}{p}</Fragment>)}</span>;
}
