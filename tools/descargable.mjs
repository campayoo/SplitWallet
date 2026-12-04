/**
 * descargable.mjs — genera dist/SplitWallet.html, la app entera en UN solo archivo.
 *
 * Uso:  npm run build:descargable
 *
 * Toma el build normal de Vite (dist/) y mete dentro del HTML el JavaScript, el CSS
 * y los iconos. El resultado se abre con doble clic en Chrome, Edge o Firefox,
 * sin servidor y sin internet. Los datos se guardan en el navegador igual que en la web.
 *
 * Lo que se quita porque no funciona abriendo un archivo (file://):
 * - el service worker y el manifiesto de la PWA (para instalarla, usar la web)
 */
import fs from 'node:fs'
import path from 'node:path'

const DIST = path.resolve(process.argv[2] ?? 'dist')
const SALIDA = path.join(DIST, 'SplitWallet.html')

const leer = (ruta) => fs.readFileSync(path.join(DIST, ruta.replace(/^\.?\//, '')))
const existe = (ruta) => fs.existsSync(path.join(DIST, ruta.replace(/^\.?\//, '')))

if (!existe('index.html')) {
  console.error(`No encuentro ${path.join(DIST, 'index.html')}. Ejecuta antes "npm run build".`)
  process.exit(1)
}

let html = leer('index.html').toString('utf8')

// 1. Quitar PWA: manifiesto y registro del service worker
html = html.replace(/<link[^>]+rel="manifest"[^>]*>\s*/g, '')
html = html.replace(/<script[^>]+registerSW\.js[^>]*><\/script>\s*/g, '')

// 2. Hojas de estilo -> <style>, con las fuentes e imágenes que usan metidas como data URI
const TIPOS = { '.woff': 'font/woff', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' }
const incrustarUrls = (css) =>
  css.replace(/url\(\s*["']?(\/[^"')]+)["']?\s*\)/g, (todo, ruta) => {
    const tipo = TIPOS[path.extname(ruta)]
    return tipo && existe(ruta) ? `url("data:${tipo};base64,${leer(ruta).toString('base64')}")` : todo
  })
html = html.replace(/<link[^>]+rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, href) => `<style>\n${incrustarUrls(leer(href).toString('utf8'))}\n</style>`)
// La precarga de la fuente ya no hace falta (va dentro del CSS)
html = html.replace(/<link[^>]+rel="preload"[^>]*>\s*/g, '')

// 3. Scripts -> inline (escapando "</script" para no cerrar la etiqueta antes de tiempo)
let scripts = 0
html = html.replace(/<script([^>]*)\ssrc="([^"]+)"([^>]*)><\/script>/g, (_, antes, src, despues) => {
  scripts++
  const codigo = leer(src).toString('utf8').replace(/<\/script/gi, '<\\/script')
  const atributos = `${antes}${despues}`.replace(/\s*crossorigin/g, '')
  return `<script${atributos}>\n${codigo}\n</script>`
})
if (scripts === 0) {
  console.error('No he encontrado ningún <script src> en dist/index.html.')
  process.exit(1)
}

// Avisar si el build tiene trozos cargados aparte (import dinámico): no irían dentro
const trozos = fs.existsSync(path.join(DIST, 'assets')) ? fs.readdirSync(path.join(DIST, 'assets')).filter((f) => f.endsWith('.js')) : []
if (trozos.length > 1) console.warn(`Aviso: hay ${trozos.length} archivos JS en dist/assets; solo se incluye el principal.`)

// 4. Iconos -> data URI
html = html.replace(/(<link[^>]+rel="(?:icon|apple-touch-icon)"[^>]*href=")([^"]+)(")/g, (todo, a, href, c) => {
  if (!existe(href)) return todo
  const tipo = href.endsWith('.png') ? 'image/png' : href.endsWith('.svg') ? 'image/svg+xml' : 'image/x-icon'
  return `${a}data:${tipo};base64,${leer(href).toString('base64')}${c}`
})

fs.writeFileSync(SALIDA, html)
console.log(`✔ ${path.relative(process.cwd(), SALIDA)} (${(fs.statSync(SALIDA).size / 1024).toFixed(0)} KB)`)
