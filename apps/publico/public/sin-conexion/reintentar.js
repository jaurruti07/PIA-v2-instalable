// Página «Sin conexión» (la sirve el service worker cuando no hay red): «Reintentar» recarga la
// dirección que se pidió. Archivo externo para cumplir la CSP (sin scripts en línea).
(function () {
  'use strict';
  var boton = document.getElementById('reintentar');
  if (boton) boton.addEventListener('click', function () { window.location.reload(); });
})();
