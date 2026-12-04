/**
 * App.tsx — raíz de SplitWallet
 * Rutas, hojas globales (botón +), avisos y tareas de arranque.
 */
import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { HojasGlobales } from './components/layout/HojasGlobales'
import { Avisos, Confirmaciones, avisar } from './components/ui/feedback'
import { PaginaInicio } from './features/inicio/PaginaInicio'
import { PaginaPersonal } from './features/personal/PaginaPersonal'
import { PaginaGrupos } from './features/groups/PaginaGrupos'
import { PaginaGrupo } from './features/groups/PaginaGrupo'
import { PaginaAjustes } from './features/ajustes/PaginaAjustes'
import { inicializarDatosDefecto } from './db'
import { procesarRecurrentes } from './features/personal/services/planService'
import { aplicarTema } from './lib/ajustes'
import { abrirHoja } from './lib/acciones'

function App() {
  useEffect(() => {
    aplicarTema()
    ;(async () => {
      await inicializarDatosDefecto()
      const n = await procesarRecurrentes()
      if (n > 0) avisar(n === 1 ? 'Se ha apuntado 1 movimiento recurrente' : `Se han apuntado ${n} movimientos recurrentes`)
    })()

    // Atajos del icono de la app (manifest shortcuts): /?accion=gasto
    const accion = new URLSearchParams(location.search).get('accion')
    if (accion === 'gasto' || accion === 'ingreso') abrirHoja({ tipo: 'movimiento', movimiento: accion })
    if (accion === 'grupo') abrirHoja({ tipo: 'gastoGrupo' })
  }, [])

  return (
    <BrowserRouter>
      <AppLayout>
        <Routes>
          <Route path="/" element={<PaginaInicio />} />
          <Route path="/personal" element={<PaginaPersonal />} />
          <Route path="/grupos" element={<PaginaGrupos />} />
          <Route path="/grupos/:id" element={<PaginaGrupo />} />
          <Route path="/ajustes" element={<PaginaAjustes />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppLayout>
      <HojasGlobales />
      <Avisos />
      <Confirmaciones />
    </BrowserRouter>
  )
}

export default App
