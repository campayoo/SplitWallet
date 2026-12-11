/**
 * qr.ts — generador de códigos QR sin dependencias (modo byte, corrección M, versiones 1-10).
 * Basado en el algoritmo de referencia de Project Nayuki (licencia MIT).
 * qr('https://…') devuelve una matriz de booleanos (true = módulo negro).
 */

const ECC_POR_BLOQUE = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26]
const BLOQUES = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5]

function modulosDatos(v: number): number {
  let r = (16 * v + 128) * v + 64
  if (v >= 2) {
    const n = Math.floor(v / 7) + 2
    r -= (25 * n - 10) * n - 55
    if (v >= 7) r -= 36
  }
  return r
}
const capacidad = (v: number) => Math.floor(modulosDatos(v) / 8) - ECC_POR_BLOQUE[v] * BLOQUES[v]

// ---------- Reed-Solomon ----------
function mult(x: number, y: number): number {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z & 0xff
}
function divisor(grado: number): number[] {
  const r = new Array(grado).fill(0)
  r[grado - 1] = 1
  let raiz = 1
  for (let i = 0; i < grado; i++) {
    for (let j = 0; j < r.length; j++) {
      r[j] = mult(r[j], raiz)
      if (j + 1 < r.length) r[j] ^= r[j + 1]
    }
    raiz = mult(raiz, 0x02)
  }
  return r
}
function resto(datos: number[], div: number[]): number[] {
  const r = div.map(() => 0)
  for (const b of datos) {
    const f = b ^ (r.shift() as number)
    r.push(0)
    div.forEach((c, i) => (r[i] ^= mult(c, f)))
  }
  return r
}

export function qr(texto: string): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(texto))
  // Versión mínima que cabe (4 bits modo + 8/16 bits longitud + datos)
  let v = 1
  for (; v <= 10; v++) {
    const bitsLong = v < 10 ? 8 : 16
    if (4 + bitsLong + bytes.length * 8 <= capacidad(v) * 8) break
  }
  if (v > 10) throw new Error('Texto demasiado largo para el QR')

  // ---- Bits de datos ----
  const bits: number[] = []
  const poner = (val: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1)
  }
  poner(0b0100, 4)
  poner(bytes.length, v < 10 ? 8 : 16)
  bytes.forEach((b) => poner(b, 8))
  const capBits = capacidad(v) * 8
  poner(0, Math.min(4, capBits - bits.length))
  poner(0, (8 - (bits.length % 8)) % 8)
  for (let relleno = 0xec; bits.length < capBits; relleno ^= 0xec ^ 0x11) poner(relleno, 8)
  const datos: number[] = []
  for (let i = 0; i < bits.length; i += 8) datos.push(parseInt(bits.slice(i, i + 8).join(''), 2))

  // ---- Bloques + corrección de errores, intercalados ----
  const nBloques = BLOQUES[v]
  const eccLen = ECC_POR_BLOQUE[v]
  const total = Math.floor(modulosDatos(v) / 8)
  const cortos = nBloques - (total % nBloques)
  const largoCorto = Math.floor(total / nBloques)
  const div = divisor(eccLen)
  const bloques: number[][] = []
  for (let i = 0, k = 0; i < nBloques; i++) {
    const n = largoCorto - eccLen + (i < cortos ? 0 : 1)
    const d = datos.slice(k, k + n)
    k += n
    const ecc = resto(d, div)
    if (i < cortos) d.push(0)
    bloques.push(d.concat(ecc))
  }
  const final: number[] = []
  for (let i = 0; i < bloques[0].length; i++) {
    bloques.forEach((b, j) => {
      if (i !== largoCorto - eccLen || j >= cortos) final.push(b[i])
    })
  }

  // ---- Matriz ----
  const tam = v * 4 + 17
  const m: boolean[][] = Array.from({ length: tam }, () => new Array(tam).fill(false))
  const fijo: boolean[][] = Array.from({ length: tam }, () => new Array(tam).fill(false))
  const set = (x: number, y: number, negro: boolean) => {
    m[y][x] = negro
    fijo[y][x] = true
  }
  // Patrones de temporización
  for (let i = 0; i < tam; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  // Buscadores
  const buscador = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy))
        const x = cx + dx
        const y = cy + dy
        if (x >= 0 && x < tam && y >= 0 && y < tam) set(x, y, d !== 2 && d !== 4)
      }
  }
  buscador(3, 3)
  buscador(tam - 4, 3)
  buscador(3, tam - 4)
  // Alineación
  if (v > 1) {
    const n = Math.floor(v / 7) + 2
    const paso = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2
    const pos = [6]
    for (let p = tam - 7; pos.length < n; p -= paso) pos.splice(1, 0, p)
    pos.forEach((y, i) =>
      pos.forEach((x, j) => {
        if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) return
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
      }),
    )
  }
  // Formato (reservado) y versión
  const formato = (mascara: number) => {
    const datosF = (0b00 << 3) | mascara // nivel M = 00
    let r = datosF
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537)
    const b = ((datosF << 10) | r) ^ 0x5412
    const bit = (i: number) => ((b >>> i) & 1) !== 0
    for (let i = 0; i <= 5; i++) set(8, i, bit(i))
    set(8, 7, bit(6))
    set(8, 8, bit(7))
    set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) set(tam - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) set(8, tam - 15 + i, bit(i))
    set(8, tam - 8, true)
  }
  formato(0)
  if (v >= 7) {
    let r = v
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25)
    const b = (v << 12) | r
    for (let i = 0; i < 18; i++) {
      const negro = ((b >>> i) & 1) !== 0
      const a = tam - 11 + (i % 3)
      const c = Math.floor(i / 3)
      set(a, c, negro)
      set(c, a, negro)
    }
  }
  // Datos en zigzag
  let i = 0
  for (let der = tam - 1; der >= 1; der -= 2) {
    if (der === 6) der = 5
    for (let vert = 0; vert < tam; vert++)
      for (let j = 0; j < 2; j++) {
        const x = der - j
        const subiendo = ((der + 1) & 2) === 0
        const y = subiendo ? tam - 1 - vert : vert
        if (!fijo[y][x] && i < final.length * 8) {
          m[y][x] = ((final[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0
          i++
        }
      }
  }

  // ---- Máscara con menos penalización ----
  const aplicar = (k: number) => {
    for (let y = 0; y < tam; y++)
      for (let x = 0; x < tam; x++) {
        if (fijo[y][x]) continue
        const inv = [(x + y) % 2 === 0, y % 2 === 0, x % 3 === 0, (x + y) % 3 === 0, (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, ((x * y) % 2) + ((x * y) % 3) === 0, (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (((x + y) % 2) + ((x * y) % 3)) % 2 === 0][k]
        if (inv) m[y][x] = !m[y][x]
      }
  }
  let mejor = 0
  let menor = Infinity
  for (let k = 0; k < 8; k++) {
    aplicar(k)
    formato(k)
    const p = penalizacion(m)
    if (p < menor) {
      menor = p
      mejor = k
    }
    aplicar(k)
  }
  aplicar(mejor)
  formato(mejor)
  return m
}

function penalizacion(m: boolean[][]): number {
  const n = m.length
  let p = 0
  const filas = (get: (a: number, b: number) => boolean) => {
    for (let a = 0; a < n; a++) {
      let racha = 1
      for (let b = 1; b <= n; b++) {
        if (b < n && get(a, b) === get(a, b - 1)) racha++
        else {
          if (racha >= 5) p += racha - 2
          racha = 1
        }
      }
      // patrón parecido a un buscador
      for (let b = 0; b + 10 < n; b++) {
        const s = Array.from({ length: 11 }, (_, k) => (get(a, b + k) ? '1' : '0')).join('')
        if (s === '10111010000' || s === '00001011101') p += 40
      }
    }
  }
  filas((y, x) => m[y][x])
  filas((x, y) => m[y][x])
  for (let y = 0; y + 1 < n; y++) for (let x = 0; x + 1 < n; x++) if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3
  const negros = m.flat().filter(Boolean).length
  p += Math.floor(Math.abs(negros * 20 - n * n * 10) / (n * n)) * 10
  return p
}

/** Dibuja el QR como camino SVG (un cuadrado por módulo) */
export function qrSvgPath(matriz: boolean[][]): string {
  let d = ''
  matriz.forEach((fila, y) => fila.forEach((negro, x) => negro && (d += `M${x} ${y}h1v1h-1z`)))
  return d
}
