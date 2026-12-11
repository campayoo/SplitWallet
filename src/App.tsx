/**
 * App.tsx — raíz de SplitWallet
 * Rutas, hojas globales (botón +), avisos y tareas de arranque.
 */
import { useEffect } from 'react'
import { BrowserRouter, HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { HojasGlobales } from './components/layout/HojasGlobales'
import { PantallaBloqueo } from './components/layout/PantallaBloqueo'
import { Avisos, Confirmaciones, avisar } from './components/ui/feedback'
import { PaginaInicio } from './features/inicio/PaginaInicio'
import { PaginaPersonal } from './features/personal/PaginaPersonal'
import { PaginaGrupos } from './features/groups/PaginaGrupos'
import { PaginaGrupo } from './features/groups/PaginaGrupo'
import { PaginaAjustes } from './features/ajustes/PaginaAjustes'
import { PaginaInforme } from './features/informe/PaginaInforme'
import { PaginaPerfil } from './features/perfil/PaginaPerfil'
import { recogerRedireccion, sesionValida } from './lib/cuenta'
import { inicializarDatosDefecto } from './db'
import { procesarRecurrentes } from './features/personal/services/planService'
import { aplicarTema } from './lib/ajustes'
import { abrirHoja } from './lib/acciones'

// Abierta como archivo descargado (doble clic, file://) no hay servidor que
// devuelva index.html en cada ruta: se usan rutas con # (#/personal).
const Router = location.protocol === 'file:' ? HashRouter : BrowserRouter

function App() {
  useEffect(() => {
    aplicarTema()
    // cuenta: recoge la sesión al volver de Google y renueva la guardada
    recogerRedireccion().then(() => sesionValida())
    ;(async () => {
      await inicializarDatosDefecto()
      const n = await procesarRecurrentes()
      if (n > 0) avisar(n === 1 ? 'Se ha apuntado 1 movimiento recurrente' : `Se han apuntado ${n} movimientos recurrentes`)
    })()

    // Atajos del icono de la app (manifest shortcuts): /?accion=gasto
    const accion = new URLSearchParams(location.search).get('accion')
    // (en la versión descargable no hay accesos directos del icono)
    if (accion === 'gasto' || accion === 'ingreso') abrirHoja({ tipo: 'movimiento', movimiento: accion })
    if (accion === 'grupo') abrirHoja({ tipo: 'gastoGrupo' })
  }, [])

  return (
    <Router>
      <AppLayout>
        <Routes>
          <Route path="/" element={<PaginaInicio />} />
          <Route path="/personal" element={<PaginaPersonal />} />
          <Route path="/grupos" element={<PaginaGrupos />} />
          <Route path="/grupos/:id" element={<PaginaGrupo />} />
          <Route path="/ajustes" element={<PaginaAjustes />} />
          <Route path="/perfil" element={<PaginaPerfil />} />
          <Route path="/informe" element={<PaginaInforme />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppLayout>
      <HojasGlobales />
      <Avisos />
      <Confirmaciones />
      <PantallaBloqueo />
    </Router>
  )
}

export default App
