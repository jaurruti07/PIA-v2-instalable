import Link from 'next/link';

export default function NoEncontrada() {
  return (
    <main id="contenido" className="pagina-simple">
      <h1>Página no encontrada</h1>
      <p>La dirección no corresponde a ninguna pantalla del panel.</p>
      <p><Link href="/">Ir al tablero</Link></p>
    </main>
  );
}
