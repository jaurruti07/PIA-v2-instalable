// Página puente de rutas heredadas sin idioma (/vehiculos/ → /<idioma>/vehiculos/; / → /<idioma>/).
// Archivo externo (no script en línea) para cumplir la CSP. Si la persona eligió antes un idioma
// válido, se respeta; si no, español. Conserva la consulta y el ancla de la URL.
(function () {
  'use strict';
  var IDIOMAS = ['es', 'en', 'quc', 'kek', 'cak', 'mam', 'tzj', 'poh'];
  var actual = document.currentScript;
  var ruta = actual && actual.getAttribute('data-ruta');
  // data-ruta="" es la portada (/ → /<idioma>/).
  if (ruta === null || (ruta !== '' && !/^[a-z0-9_-]+$/.test(ruta))) return;
  var idioma = 'es';
  try {
    var guardado = window.localStorage.getItem('pia_idioma');
    if (guardado && IDIOMAS.indexOf(guardado) !== -1) idioma = guardado;
  } catch (e) { /* almacenamiento deshabilitado */ }
  window.location.replace('/' + idioma + '/' + (ruta ? ruta + '/' : '') + window.location.search + window.location.hash);
})();
