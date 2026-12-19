// Descarga de un archivo generado en el navegador (sin abrir ventanas ni usar data: URLs).
export function descargarBlob(contenido: Blob, nombre: string): void {
  const url = URL.createObjectURL(contenido);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.rel = 'noopener';
  a.hidden = true;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Se libera después de que el navegador tome el archivo.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
