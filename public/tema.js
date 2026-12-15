// Aplica el tema guardado antes de pintar nada (evita el destello blanco en modo oscuro).
// Va en un archivo aparte para que la política de seguridad (CSP) no tenga que permitir scripts en línea.
try {
  var t = JSON.parse(localStorage.getItem('splitwallet:ajustes') || '{}').tema || 'sistema'
  var oscuro = t === 'oscuro' || (t === 'sistema' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.theme = oscuro ? 'dark' : 'light'
} catch (e) {}
