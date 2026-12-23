// Archivos de los dos sitios. express.static resuelve las rutas dentro de la carpeta (no se puede salir
// con «..»), redirige `/ruta` a `/ruta/` y sirve su index.html; los archivos que empiezan con punto no
// existen para él. Lo que no está responde 404 con la página del sitio.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import express, { type RequestHandler, type Response } from 'express';
import type { Sitio } from './encabezados';

const SIEMPRE_REVISAR = 'public, max-age=0, must-revalidate';
const UNA_SEMANA = 'public, max-age=604800';
const PARA_SIEMPRE = 'public, max-age=31536000, immutable';
const IMAGEN_O_FUENTE = /\.(gif|jpe?g|png|svg|webp|avif|ico|woff2?)$/;
/** El lector de placas corre en un Worker con WebAssembly: su propia política, sin nada más. */
const CSP_TESSERACT = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

/** Encabezados de un archivo del sitio público, por su ruta (`/vendor/…`). */
function encabezadosPublico(ruta: string): Record<string, string> {
  if (ruta === '/sw.js') return { 'Cache-Control': 'no-cache' };
  if (ruta === '/manifest.webmanifest') return { 'Cache-Control': 'no-cache', 'Content-Type': 'application/manifest+json; charset=utf-8' };
  if (ruta.startsWith('/_next/static/')) return { 'Cache-Control': PARA_SIEMPRE };
  if (ruta.startsWith('/vendor/tesseract/')) return { 'Cache-Control': UNA_SEMANA, 'Content-Security-Policy': CSP_TESSERACT };
  if (ruta.startsWith('/vendor/') || IMAGEN_O_FUENTE.test(ruta)) return { 'Cache-Control': UNA_SEMANA };
  return { 'Cache-Control': SIEMPRE_REVISAR };
}

function encabezadosPanel(ruta: string): Record<string, string> {
  return { 'Cache-Control': ruta.startsWith('/_next/static/') ? PARA_SIEMPRE : 'no-store' };
}

/** Lanza si la carpeta no tiene un sitio compilado: mejor no arrancar que servir 404. */
export function comprobarCarpeta(carpeta: string, variable: string): void {
  if (!existsSync(resolve(carpeta, 'index.html'))) throw new Error(`${variable}: la carpeta no tiene index.html (¿falta compilar el sitio?).`);
}

export function estaticos(carpeta: string, sitio: Sitio): RequestHandler[] {
  const raiz = resolve(carpeta);
  const de = sitio === 'publico' ? encabezadosPublico : encabezadosPanel;
  const archivos = express.static(raiz, {
    dotfiles: 'ignore',
    index: 'index.html',
    redirect: true,
    cacheControl: false,
    setHeaders(res: Response, archivo: string) {
      res.set(de(archivo.slice(raiz.length).replaceAll('\\', '/')));
    }
  });
  const noEncontrado: RequestHandler = (_req, res) => {
    res.status(404).set('Cache-Control', 'no-cache')
      .sendFile('404.html', { root: raiz, cacheControl: false }, (err: unknown) => {
        if (err && !res.headersSent) res.type('text/plain; charset=utf-8').send('Página no encontrada.');
      });
  };
  return [archivos, noEncontrado];
}
