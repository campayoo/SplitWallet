/**
 * main.tsx — Punto de entrada de SplitWallet
 * 
 * Este archivo:
 * 1. Importa los estilos globales (Tailwind + variables de tema)
 * 2. Renderiza el componente raíz <App /> en el DOM
 * 
 * React.StrictMode: activa comprobaciones adicionales en desarrollo
 * (como detectar efectos secundarios inesperados). No afecta en producción.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Quitar la pantalla de carga cuando la app ya está pintada.
// Se deja al menos 0,9 s para que la animación del logo se vea entera.
const carga = document.getElementById('carga')
if (carga) {
  const espera = Math.max(0, 900 - performance.now())
  setTimeout(() => {
    carga.classList.add('fuera')
    setTimeout(() => carga.remove(), 400)
  }, espera)
}
