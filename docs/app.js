/* SplitWallet · web de documentación
   - Menú móvil y sección activa en la barra
   - Ticket de la portada que se reparte al cargar
   - Pestañas de instalación (elige sola Android / iPhone / ordenador)
   - Simulador de reparto: mismo algoritmo que groupService.ts */

// ---------- Menú ----------
const boton = document.querySelector('.menu-movil')
const nav = document.getElementById('nav')
boton.addEventListener('click', () => {
  const abierto = nav.classList.toggle('abierto')
  boton.setAttribute('aria-expanded', String(abierto))
  boton.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú')
})
nav.querySelectorAll('a').forEach((a) =>
  a.addEventListener('click', () => {
    nav.classList.remove('abierto')
    boton.setAttribute('aria-expanded', 'false')
  }),
)

const barra = document.querySelector('.barra')
addEventListener('scroll', () => barra.classList.toggle('con-borde', scrollY > 8), { passive: true })

// Sección activa
const enlaces = [...nav.querySelectorAll('a[href^="#"]')]
const observador = new IntersectionObserver(
  (entradas) => {
    entradas.forEach((e) => {
      if (!e.isIntersecting) return
      enlaces.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === `#${e.target.id}`)))
    })
  },
  { rootMargin: '-45% 0px -50% 0px' },
)
document.querySelectorAll('main section[id]').forEach((s) => observador.observe(s))

// ---------- Ticket de la portada ----------
const recibo = document.getElementById('recibo')
setTimeout(() => recibo.classList.add('repartido'), 700)

// ---------- Pestañas de instalación ----------
const pestanas = [...document.querySelectorAll('.plataformas [role="tab"]')]
function elegir(id) {
  pestanas.forEach((t) => {
    const activa = t.id === id
    t.setAttribute('aria-selected', String(activa))
    t.tabIndex = activa ? 0 : -1
    document.getElementById(t.getAttribute('aria-controls')).hidden = !activa
  })
}
pestanas.forEach((t, i) => {
  t.addEventListener('click', () => elegir(t.id))
  t.addEventListener('keydown', (e) => {
    const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!paso) return
    const siguiente = pestanas[(i + paso + pestanas.length) % pestanas.length]
    elegir(siguiente.id)
    siguiente.focus()
  })
})
const ua = navigator.userAgent
if (/iphone|ipad|ipod/i.test(ua)) elegir('t-iphone')
else if (/android/i.test(ua)) elegir('t-android')
else elegir('t-pc')

// Copiar enlace
const copiar = document.getElementById('copiar')
copiar.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(copiar.dataset.url)
    copiar.textContent = 'Enlace copiado'
  } catch {
    copiar.textContent = copiar.dataset.url
  }
  setTimeout(() => (copiar.textContent = 'Copiar enlace'), 2500)
})

// ---------- Simulador ----------
const euros = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' })
const form = document.getElementById('sim')
const salida = document.getElementById('sim-pagos')

function leer(texto) {
  const n = parseFloat(String(texto).replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0 // en céntimos
}

/** Reparte el total a partes iguales en céntimos enteros */
function partes(totalCent, n) {
  const base = Math.floor(totalCent / n)
  return Array.from({ length: n }, (_, i) => base + (i < totalCent - base * n ? 1 : 0))
}

/** Mismo algoritmo que simplificarDeudas() de la app */
function simplificar(saldos) {
  const deudores = saldos.filter((s) => s.v < 0).map((s) => ({ ...s, v: -s.v })).sort((a, b) => b.v - a.v)
  const acreedores = saldos.filter((s) => s.v > 0).map((s) => ({ ...s })).sort((a, b) => b.v - a.v)
  const pagos = []
  let i = 0
  let j = 0
  while (i < deudores.length && j < acreedores.length) {
    const c = Math.min(deudores[i].v, acreedores[j].v)
    pagos.push({ de: deudores[i].nombre, a: acreedores[j].nombre, c })
    deudores[i].v -= c
    acreedores[j].v -= c
    if (deudores[i].v === 0) i++
    if (acreedores[j].v === 0) j++
  }
  return pagos
}

function calcular() {
  const filas = [...form.querySelectorAll('.sim-fila:not(.sim-cabecera)')]
  const personas = filas
    .map((f, k) => {
      const [nombre, importe] = f.querySelectorAll('input')
      return { nombre: nombre.value.trim() || `Persona ${k + 1}`, pago: leer(importe.value) }
    })
  const total = personas.reduce((s, p) => s + p.pago, 0)
  const toca = partes(total, personas.length)
  const saldos = personas.map((p, k) => ({ nombre: p.nombre, v: p.pago - toca[k] }))
  const pagos = simplificar(saldos)

  document.getElementById('sim-total').textContent =
    total > 0 ? `Total ${euros.format(total / 100)}: le toca ${euros.format(toca[toca.length - 1] / 100)} a cada uno.` : 'Escribe cuánto adelantó cada uno.'

  salida.replaceChildren(
    ...(pagos.length
      ? pagos.map((p) => {
          const d = document.createElement('div')
          d.className = 'pago'
          d.innerHTML = `<span></span><b>${euros.format(p.c / 100)}</b>`
          d.querySelector('span').append(p.de, Object.assign(document.createElement('i'), { textContent: 'paga a' }), p.a)
          return d
        })
      : [Object.assign(document.createElement('p'), { className: 'en-paz', textContent: total > 0 ? 'Nadie debe nada. ¡Cuentas claras!' : 'Aún no hay gastos.' })]),
  )
  const maximo = (personas.length * (personas.length - 1)) / 2
  document.getElementById('sim-nota').textContent = pagos.length
    ? `${pagos.length} ${pagos.length === 1 ? 'pago' : 'pagos'} en lugar de hasta ${maximo} si cada uno pagara a cada uno lo suyo.`
    : ''
}

form.addEventListener('input', calcular)
form.addEventListener('submit', (e) => e.preventDefault())
calcular()
