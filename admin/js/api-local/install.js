// install.js - Adaptador de API local del panel (rama Firebase).
//
// La versión Firebase no tiene servidor: las llamadas `fetch('/api/...')` que ya hace el panel
// se atienden aquí, en el navegador, contra Firestore (router.js y handlers/).
// Este script clásico se carga PRIMERO en admin/index.html, reemplaza window.fetch de forma
// síncrona y carga el enrutador bajo demanda con import() la primera vez que se necesita.
// Solo intercepta solicitudes al mismo origen cuya ruta empieza por /api/; todo lo demás pasa
// sin cambios al fetch original. Ninguna solicitud /api/ llega a la red.
(function () {
    'use strict';
    if (window.__piaApiLocalInstalled) return;
    window.__piaApiLocalInstalled = true;

    var originalFetch = window.fetch.bind(window);
    var routerUrl = new URL('./router.js', document.currentScript.src).href;
    var routerPromise = null;

    function loadRouter() {
        if (!routerPromise) routerPromise = import(routerUrl);
        return routerPromise;
    }

    function isLocalApi(url) {
        return url.origin === window.location.origin && url.pathname.indexOf('/api/') === 0;
    }

    window.fetch = function (input, init) {
        var url;
        try {
            url = new URL(typeof input === 'string' || input instanceof URL ? String(input) : input.url, window.location.href);
        } catch (_) {
            return originalFetch(input, init);
        }
        if (!isLocalApi(url)) return originalFetch(input, init);
        var request = new Request(url.href, input instanceof Request ? input : init);
        if (input instanceof Request && init) request = new Request(request, init);
        return loadRouter().then(function (mod) { return mod.handleRequest(request); });
    };
})();
