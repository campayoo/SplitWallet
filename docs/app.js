/* SplitWallet · web de documentación
   - Portada: el ticket se rompe en cuatro trozos según bajas (--p y --t)
   - Recorrido: el móvil se queda fijo y cambia de pantalla con cada capítulo
   - Ordenador: la captura se endereza y crece al bajar (--o)
   - Barra: color según la sección, progreso de lectura y sección activa
   - Pestañas de instalación y simulador de reparto (mismo algoritmo que la app) */

const raiz = document.documentElement
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))

// ---------- Elementos ----------
const barra = document.querySelector('.barra')
const portada = document.querySelector('.portada')
const recibo = document.getElementById('recibo')
const ordenador = document.querySelector('.ordenador')
const capitulos = [...document.querySelectorAll('.capitulo')]
const pantallas = [...document.querySelectorAll('#pantallas img')]
const nota = document.getElementById('nota')
const notaTexto = document.getElementById('nota-texto')
const recorrido = document.querySelector('.recorrido')
const indice = document.getElementById('indice')
const oscuras = [...document.querySelectorAll('.portada, .ordenador, .reparto, .oscura, .final')]

// Índice lateral del recorrido
capitulos.forEach((c, i) => {
  const li = document.createElement('li')
  li.innerHTML = '<span></span>'
  li.firstChild.textContent = c.dataset.indice
  li.addEventListener('click', () => c.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'center' }))
  indice.append(li)
})
const puntos = [...indice.children]

// ---------- Capítulo activo ----------
let actual = -1
function activar(i) {
  if (i === actual) return
  const antes = actual
  actual = i
  capitulos.forEach((c, k) => c.classList.toggle('activo', k === i))
  puntos.forEach((p, k) => p.classList.toggle('activo', k === i))
  pantallas.forEach((img, k) => {
    img.classList.toggle('activa', k === i)
    img.classList.toggle('sale', k === antes)
  })
  const tono = capitulos[i].dataset.tono
  recorrido.style.setProperty('--tono', tono)
  recorrido.style.setProperty('--tono-texto', tono === '#0b1026' ? '#4a5170' : tono === '#F5B82E' ? '#b07d06' : tono)
  // la nota sale, cambia el texto y vuelve a entrar
  nota.classList.add('cambiando')
  clearTimeout(activar.t)
  activar.t = setTimeout(() => {
    notaTexto.textContent = capitulos[i].dataset.nota
    nota.classList.remove('cambiando')
  }, quieto ? 0 : 260)
}

// ---------- Todo lo que depende del scroll, en un solo frame ----------
let pendiente = false
function alBajar() {
  pendiente = false
  const alto = innerHeight
  const movil = innerWidth <= 980

  // Portada: 0 arriba, 1 cuando se acaba la parte fija
  const rp = portada.getBoundingClientRect()
  const p = limitar(-rp.top / (rp.height - alto))
  portada.style.setProperty('--p', p.toFixed(4))
  // el ticket se reparte entre el 8 % y el 55 % del recorrido de la portada
  const t = limitar((p - 0.08) / 0.47)
  recibo.style.setProperty('--t', (quieto ? (t > 0.5 ? 1 : 0) : 1 - Math.pow(1 - t, 3)).toFixed(4))

  // Ordenador
  const ro = ordenador.getBoundingClientRect()
  const o = limitar((alto * 0.6 - ro.top) / (ro.height - alto * 0.4))
  ordenador.style.setProperty('--o', (1 - Math.pow(1 - o, 2)).toFixed(4))

  if (movil) {
    // Móvil: el teléfono se queda arriba; manda el capítulo cuyo final está cerca del borde de abajo
    let mejor = 0
    let distancia = Infinity
    capitulos.forEach((c, k) => {
      const d = Math.abs(c.getBoundingClientRect().bottom - alto * 0.97)
      if (d < distancia) { distancia = d; mejor = k }
    })
    activar(mejor)
  } else {
    moverMovil(alto)
  }

  // Barra: oscura o clara según lo que tenga debajo
  const debajo = oscuras.some((s) => { const r = s.getBoundingClientRect(); return r.top <= 30 && r.bottom > 30 })
  barra.classList.toggle('clara', !debajo)
  barra.classList.toggle('oscura-fondo', debajo && scrollY > 10)
  barra.style.setProperty('--avance', (scrollY / (document.body.scrollHeight - alto)).toFixed(4))
}
// ---------- Escritorio: el móvil cruza de lado a lado girando en 3D ----------
const escenario = document.querySelector('.escenario')
const portador = document.getElementById('portador')
const suave = (x) => x * x * x * (x * (x * 6 - 15) + 10) // smootherstep
function moverMovil(alto) {
  // f = capítulo «continuo»: 2 = centrado en el tercero, 2.5 = a medio camino hacia el cuarto
  const centros = capitulos.map((c) => { const r = c.getBoundingClientRect(); return r.top + r.height / 2 })
  const mitad = alto / 2
  let k = 0
  while (k < centros.length - 1 && centros[k + 1] <= mitad) k++
  let frac = 0
  if (k < centros.length - 1 && centros[k] < mitad) frac = (mitad - centros[k]) / (centros[k + 1] - centros[k])
  // se queda quieto mientras lees y cruza en el tramo central
  const g = quieto ? Math.round(frac) : suave(limitar((frac - 0.22) / 0.56))
  const lado = Math.cos(Math.PI * (k + g)) // 1 = derecha, -1 = izquierda
  const giro = Math.sin(Math.PI * g) // 0 en reposo, 1 a mitad del cruce
  const sentido = k % 2 === 0 ? -1 : 1 // hacia dónde va: de derecha a izquierda o al revés
  // que el móvil y su nota quepan siempre en la pantalla
  const distancia = Math.min(innerWidth * 0.23, innerWidth / 2 - portador.offsetWidth / 2 - 200)
  const x = lado * Math.max(140, distancia)
  portador.style.setProperty('--x', x.toFixed(3))
  const m = portador.querySelector('.movil')
  m.style.setProperty('--ry', (-lado * 16 + giro * sentido * 62).toFixed(2))
  m.style.setProperty('--rx', (4 + giro * 10).toFixed(2))
  m.style.setProperty('--rz', (-lado * 2 + giro * sentido * -7).toFixed(2))
  m.style.setProperty('--s', (1 - giro * 0.1).toFixed(4))
  m.style.setProperty('--brillo', g.toFixed(3))
  m.style.setProperty('--brillo-o', (giro * 0.9).toFixed(3))
  escenario.classList.toggle('izquierda', lado < 0)
  const nota = document.getElementById('nota')
  nota.style.opacity = String(1 - giro * 1.6)
  activar(Math.min(capitulos.length - 1, Math.round(k + g)))
}

function pedirFrame() {
  if (!pendiente) { pendiente = true; requestAnimationFrame(alBajar) }
}
addEventListener('scroll', pedirFrame, { passive: true })
addEventListener('resize', pedirFrame)
alBajar()

// ---------- Menú del móvil ----------
const boton = document.querySelector('.menu-movil')
const nav = document.getElementById('nav')
boton.addEventListener('click', () => {
  const abierto = nav.classList.toggle('abierto')
  boton.setAttribute('aria-expanded', String(abierto))
  boton.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú')
})
nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => {
  nav.classList.remove('abierto')
  boton.setAttribute('aria-expanded', 'false')
}))

// Sección activa en el menú
const enlaces = [...nav.querySelectorAll('a[href^="#"]')]
document.querySelectorAll('main section[id]').forEach((s) => {
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) enlaces.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === `#${s.id}`)))
  }, { rootMargin: '-45% 0px -50% 0px' }).observe(s)
})

// ---------- Pestañas de instalación ----------
const pestanas = [...document.querySelectorAll('.pestanas [role="tab"]')]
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

const copiar = document.getElementById('copiar')
copiar.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(copiar.dataset.url)
    copiar.textContent = 'Enlace copiado'
  } catch {
    copiar.textContent = copiar.dataset.url
  }
  setTimeout(() => (copiar.textContent = 'Copiar enlace para el móvil'), 2500)
})

// ---------- Simulador de reparto ----------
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
  const personas = filas.map((f, k) => {
    const [nombre, importe] = f.querySelectorAll('input')
    return { nombre: nombre.value.trim() || `Persona ${k + 1}`, pago: leer(importe.value) }
  })
  const total = personas.reduce((s, p) => s + p.pago, 0)
  const toca = partes(total, personas.length)
  const saldos = personas.map((p, k) => ({ nombre: p.nombre, v: p.pago - toca[k] }))
  const pagos = simplificar(saldos)

  document.getElementById('sim-total').textContent = total > 0
    ? `Total ${euros.format(total / 100)}: le toca ${euros.format(toca[toca.length - 1] / 100)} a cada uno.`
    : 'Escribe cuánto adelantó cada uno.'

  salida.replaceChildren(...(pagos.length
    ? pagos.map((p) => {
        const d = document.createElement('div')
        d.className = 'pago'
        const quien = document.createElement('span')
        quien.append(p.de, Object.assign(document.createElement('i'), { textContent: 'paga a' }), p.a)
        const cuanto = Object.assign(document.createElement('b'), { textContent: euros.format(p.c / 100) })
        d.append(quien, cuanto)
        return d
      })
    : [Object.assign(document.createElement('p'), { className: 'en-paz', textContent: total > 0 ? 'Nadie debe nada. Cuentas claras.' : 'Aún no hay gastos.' })]))
  const maximo = (personas.length * (personas.length - 1)) / 2
  document.getElementById('sim-nota').textContent = pagos.length
    ? `${pagos.length} ${pagos.length === 1 ? 'pago' : 'pagos'} en lugar de hasta ${maximo} si cada uno pagara a cada uno lo suyo.`
    : ''
  // el troquel del ticket va justo encima de los pagos
  form.style.setProperty('--corte', `${form.offsetHeight - form.querySelector('.troquel').offsetTop}px`)
}
form.addEventListener('input', calcular)
form.addEventListener('submit', (e) => e.preventDefault())
calcular()
