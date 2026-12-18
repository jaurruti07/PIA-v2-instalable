// data-service-register.js - Desregistro de Service Workers legados (conserva /sw.js global de PIA PWA)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach(r => {
      const scriptUrl = (r.active && r.active.scriptURL) || (r.waiting && r.waiting.scriptURL) || (r.installing && r.installing.scriptURL) || '';
      if (scriptUrl.endsWith('/sw.js')) return;
      r.unregister().catch(() => {});
    });
  }).catch(() => {});
}

// Función para actualizar datos mock (usada desde el módulo administrativo)
function updateMockData(path, data) {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: 'UPDATE_MOCK_DATA',
        payload: { [path]: data }
      });
    } else {
      // Fallback: guardar en localStorage
      const mockData = JSON.parse(localStorage.getItem('pia_mock_data') || '{}');
      if (data !== undefined) {
        mockData[path] = data;
      } else {
        delete mockData[path];
      }
      localStorage.setItem('pia_mock_data', JSON.stringify(mockData));
    }
  }
  
  // Exponer función globalmente
  window.updateMockData = updateMockData;
