// /js/pia-data.js
// Punto único de acceso a datos del sitio público (rama Firebase).
//
// - Script CLÁSICO: define window.PIA_DATA de forma síncrona para que los scripts en línea de las
//   páginas lo usen sin esperar módulos. El SDK de Firebase se carga bajo demanda con import()
//   desde /js/firebase/app.js (único archivo que importa la CDN).
// - La rama "autoalojada" reemplaza SOLO este archivo por uno que llama a la API REST, con la misma
//   interfaz. Las páginas nunca deben importar Firebase directamente.
// - Caché: los paquetes públicos (published_data/{clave}) se guardan en memoria y en sessionStorage
//   por 5 minutos, así navegar entre páginas no repite lecturas. Las consultas de vehículos solo se
//   guardan en memoria (nunca en sessionStorage).
(function (window) {
  'use strict';

  var TTL_MS = 5 * 60 * 1000;
  var TIMEOUT_MS = 12000;
  var STORAGE_PREFIX = 'pia_data_v1:';

  var memBundles = Object.create(null);   // clave -> { t, v }
  var inflight = Object.create(null);     // clave -> Promise
  var memVehicles = new Map();            // placa normalizada -> vehículo | null
  var modulePromise = null;

  function loadBackend() {
    if (!modulePromise) {
      modulePromise = import('/js/firebase/app.js');
      modulePromise.catch(function () { modulePromise = null; });
    }
    return modulePromise;
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () {
        reject(new Error('Tiempo de espera agotado al consultar los datos.'));
      }, ms);
      promise.then(function (v) { clearTimeout(timer); resolve(v); },
        function (e) { clearTimeout(timer); reject(e); });
    });
  }

  function readSession(key) {
    try {
      var raw = window.sessionStorage.getItem(STORAGE_PREFIX + key);
      if (!raw) return undefined;
      var entry = JSON.parse(raw);
      if (!entry || typeof entry.t !== 'number' || Date.now() - entry.t > TTL_MS) {
        window.sessionStorage.removeItem(STORAGE_PREFIX + key);
        return undefined;
      }
      return entry;
    } catch (_) {
      return undefined;
    }
  }

  function writeSession(key, entry) {
    try {
      window.sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
    } catch (_) {
      // Cuota llena o almacenamiento deshabilitado: basta la caché en memoria.
    }
  }

  function clone(v) {
    return v === null || v === undefined ? v : JSON.parse(JSON.stringify(v));
  }

  /**
   * Valor en caché (memoria o sessionStorage vigente) de un paquete, sin leer la red.
   * Devuelve undefined si no hay copia vigente; null si el paquete no existe.
   */
  function peekBundle(key) {
    var m = memBundles[key];
    if (m && Date.now() - m.t <= TTL_MS) return clone(m.v);
    var s = readSession(key);
    if (s) {
      memBundles[key] = s;
      return clone(s.v);
    }
    return undefined;
  }

  /**
   * Lee un paquete público (una lectura de Firestore como máximo cada 5 minutos por clave).
   * Resuelve con el payload (arreglo u objeto) o null si no existe; rechaza si no hay conexión.
   * @param {string} key clave de published_data (portal, canales, directorio, ...)
   * @param {{fresh?: boolean}} [opts] fresh: ignora la caché
   */
  function getBundle(key, opts) {
    var fresh = Boolean(opts && opts.fresh);
    if (!fresh) {
      var cached = peekBundle(key);
      if (cached !== undefined) return Promise.resolve(cached);
      if (inflight[key]) return inflight[key].then(clone);
    }
    var p = withTimeout(loadBackend().then(function (mod) { return mod.getBundle(key); }), TIMEOUT_MS)
      .then(function (value) {
        var entry = { t: Date.now(), v: value === undefined ? null : value };
        memBundles[key] = entry;
        writeSession(key, entry);
        return entry.v;
      });
    inflight[key] = p;
    p.then(function () { delete inflight[key]; }, function () { delete inflight[key]; });
    return p.then(clone);
  }

  /**
   * Placa canónica TIPO-123ABC (o TIPO-123456 heredada); '' si el texto no es una placa válida.
   * Acepta la forma de SAT con el tipo seguido de un cero (O0-648BCB -> O-648BCB).
   * Copia síncrona de normalizePlate de /js/firebase/model.js: mantener ambas iguales.
   */
  function normalizePlate(raw) {
    var clean = String(raw === null || raw === undefined ? '' : raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return '';
    var std = clean.match(/^([A-Z]{1,3})(\d{3})([A-Z]{3})$/);
    if (std) return std[1] + '-' + std[2] + std[3];
    var sat = clean.match(/^([A-Z]{1,3})0(\d{3})([A-Z]{3})$/);
    if (sat) return sat[1] + '-' + sat[2] + sat[3];
    var legacy = clean.match(/^([A-Z]{1,3})(\d{3,6})$/);
    if (legacy) return legacy[1] + '-' + legacy[2];
    return '';
  }

  /**
   * Placas a consultar en orden (M <-> MO con el mismo número); [] si no es una placa válida.
   * Copia síncrona de plateCandidates de /js/firebase/model.js: mantener ambas iguales.
   */
  function plateCandidates(raw) {
    var plate = normalizePlate(raw);
    if (!plate) return [];
    var dash = plate.indexOf('-');
    var type = plate.slice(0, dash);
    var number = plate.slice(dash + 1);
    if (type === 'M') return [plate, 'MO-' + number];
    if (type === 'MO') return [plate, 'M-' + number];
    return [plate];
  }

  /**
   * Busca un vehículo por placa exacta: una lectura por placa (dos si una M/MO se resuelve con el
   * otro tipo); las búsquedas repetidas se sirven de memoria. La caché se indexa por la placa
   * normalizada que se buscó; el vehículo devuelto trae la placa con la que está registrado.
   * Resuelve con el vehículo o null (placa inválida o no registrada); rechaza si no hay conexión.
   * @param {string} rawPlate
   * @param {{catalogInstituciones?: object[]}} [opts]
   */
  function getVehicleByPlate(rawPlate, opts) {
    var plate = normalizePlate(rawPlate);
    if (!plate) return Promise.resolve(null);
    if (memVehicles.has(plate)) return Promise.resolve(clone(memVehicles.get(plate)));
    return withTimeout(loadBackend().then(function (mod) {
      return mod.getVehicleByPlate(plate, opts || {});
    }), TIMEOUT_MS).then(function (v) {
      var value = v || null;
      memVehicles.set(plate, value);
      // Si se resolvió con el otro tipo (M/MO), una búsqueda posterior de la placa real también es acierto.
      if (value && value.plate && value.plate !== plate) memVehicles.set(value.plate, value);
      return clone(value);
    });
  }

  window.PIA_DATA = {
    backend: 'firebase',
    getBundle: getBundle,
    peekBundle: peekBundle,
    getVehicleByPlate: getVehicleByPlate,
    normalizePlate: normalizePlate,
    plateCandidates: plateCandidates
  };
})(window);
