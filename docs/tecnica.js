/* SplitWallet · documentación técnica: menú del móvil, progreso de lectura e índice activo */
const barra = document.querySelector('.barra')
const boton = document.querySelector('.menu-movil')
const nav = document.getElementById('nav')
boton.addEventListener('click', () => {
  const abierto = nav.classList.toggle('abierto')
  boton.setAttribute('aria-expanded', String(abierto))
  boton.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú')
})

let pendiente = false
addEventListener('scroll', () => {
  if (pendiente) return
  pendiente = true
  requestAnimationFrame(() => {
    pendiente = false
    barra.style.setProperty('--avance', (scrollY / (document.body.scrollHeight - innerHeight)).toFixed(4))
  })
}, { passive: true })

const enlaces = [...document.querySelectorAll('#toc a')]
const secciones = enlaces.map((a) => document.querySelector(a.getAttribute('href')))
const visibles = new Set()
const io = new IntersectionObserver((entradas) => {
  entradas.forEach((e) => (e.isIntersecting ? visibles.add(e.target) : visibles.delete(e.target)))
  const primera = secciones.find((s) => visibles.has(s))
  if (!primera) return
  enlaces.forEach((a) => a.classList.toggle('activo', a.getAttribute('href') === `#${primera.id}`))
}, { rootMargin: '-80px 0px -55% 0px' })
secciones.forEach((s) => io.observe(s))
