# SplitWallet 💳

> Gestor de gastos inteligente con dos modos: finanzas personales y reparto de cuentas en viajes con amigos. Diseñado como **Progressive Web App (PWA)** de alto rendimiento optimizada para iOS y Android.

Proyecto desarrollado por **Pablo** como parte del portfolio para el ciclo formativo (SMR / DAM) y movilidad **Erasmus+**.

| | |
|---|---|
| 📱 **App** (instalable en el móvil) | https://split-wallet-ten.vercel.app |
| 📖 **Guía y documentación** | https://campayoo.github.io/SplitWallet/ |
| ⬇️ **Versión descargable** (un solo archivo, sin internet) | [SplitWallet.html](https://campayoo.github.io/SplitWallet/SplitWallet.html) · [Releases](https://github.com/campayoo/SplitWallet/releases) |

---

## ✨ Qué hace (versión 2.0)

### 💶 Finanzas personales
- **Gastos e ingresos** con categorías editables (icono y color), método de pago, nota y sugerencias de conceptos ya usados.
- **Movimientos**: lista por días, buscador (también en todos los meses), filtros por tipo, categoría y método de pago, y **exportación a CSV** lista para Excel.
- **Análisis**: donut por categoría, comparativa con el mes anterior, gasto diario sin fijos con previsión de fin de mes, evolución de 6 meses y reparto por método de pago.
- **Presupuestos**: límite global y **por categoría**, avisos al 80 % y al pasarse, y copia de los límites del mes anterior.
- **Recurrentes**: nómina, alquiler o suscripciones se apuntan solos el día que toca (semanal, mensual o anual).
- **Huchas**: metas de ahorro con fecha límite; la app calcula cuánto apartar al mes.
- **Calendario de gastos**: cada día coloreado según lo gastado; toca un día para ver o añadir movimientos.
- **Estadísticas** por día, semana, mes y año, y qué día de la semana gastas más.
- **Informe del mes en PDF** (página imprimible, sin librerías).
- **Gastos en otra moneda** con el cambio oficial del BCE (o manual sin conexión).
- **Foto del ticket** en gastos personales y de grupo.
- **Editar con seguridad**: panel distinto con el original, «Restaurar» y «Duplicar»; deslizar para borrar con «Deshacer».

### 👥 Grupos (estilo Splitwise)
- Grupos para viajes, piso o cenas, con icono, color y personas.
- Gastos compartidos con reparto **a partes iguales, por importes exactos o por partes**.
- Saldos de cada persona y **simplificación de deudas** (el mínimo de pagos para quedar en paz).
- Registrar pagos («Saldar»), anularlos, **compartir el resumen por WhatsApp**, exportar CSV, archivar y borrar.
- Opción de llevar «mi parte» de un gasto compartido a los gastos personales.

### ⚙️ Ajustes
- Nombre, tema **automático / claro / oscuro**, moneda y modo «ocultar importes».
- **Bloqueo con PIN y huella / Face ID** (WebAuthn) al abrir o volver a la app.
- **Copia de seguridad** (exportar / restaurar JSON) y borrado de datos.
- Datos de ejemplo para probar la app en un clic.

### 📲 App instalable (PWA)
- Botón **Instalar** en Android / Chrome y guía para iPhone.
- Funciona **sin conexión** (service worker con precache y rutas offline).
- Accesos directos al mantener pulsado el icono: *Nuevo gasto*, *Nuevo ingreso*, *Gasto compartido*.
- Diseño nativo: pantalla de carga, barra inferior con botón + central, hojas inferiores, título compacto al hacer scroll, vibración al guardar, safe areas de iOS y modo oscuro.
- Fuente DM Sans incluida en la app (funciona sin conexión).

Todos los datos se guardan **solo en el dispositivo** (IndexedDB con Dexie).

---

## 🛠️ Stack Tecnológico

- **Frontend**: React 19 + TypeScript + Vite
- **Estilos**: Tailwind CSS v4 + variables CSS (tema claro/oscuro)
- **Datos**: IndexedDB con Dexie.js
- **Gráficas**: Recharts
- **Tests**: Vitest (lógica de presupuestos, grupos, recurrentes y metas)
- **Iconografía**: Lucide React
- **Navegación**: React Router DOM v7
- **PWA**: vite-plugin-pwa + Workbox
- **Despliegue**: Vercel con HTTPS automático

---

## 🚀 Cómo ejecutar en local

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor de desarrollo
npm run dev

# 3. Compilar para producción y verificar PWA
npm run build
npm run preview

# 4. App en un solo archivo (dist/SplitWallet.html)
npm run build:descargable
```

### Subir cambios a GitHub
Doble clic en **`subir-a-github.bat`**: comprueba que compila, hace el commit, sube a GitHub y, si quieres, publica una versión descargable.
Vercel actualiza la app y GitHub Actions publica la web de guía (`docs/`).

> Una sola vez: en GitHub, *Settings → Pages → Source: GitHub Actions*.

---

## 🌐 Cómo desplegar en Vercel paso a paso (Gratuito con HTTPS)

Para que iOS permita instalar una PWA en la pantalla de inicio, es **obligatorio que la web se sirva con HTTPS**. Vercel lo proporciona automáticamente con certificados SSL gestionados.

### Opción A: Mediante GitHub (Recomendada)
1. Crea un nuevo repositorio en tu GitHub: `https://github.com/new` (ej. `SplitWallet`).
2. Sube este proyecto:
   ```bash
   git remote add origin https://github.com/TU_USUARIO/SplitWallet.git
   git push -u origin main
   ```
3. Ve a [vercel.com](https://vercel.com) e inicia sesión con tu cuenta de GitHub.
4. Pulsa **"Add New..."** > **"Project"**.
5. Selecciona el repositorio `SplitWallet` y pulsa **"Import"**.
6. Vercel detectará automáticamente que es un proyecto **Vite**.
7. Pulsa **"Deploy"**. En menos de 1 minuto tendrás una URL pública con HTTPS (ej. `https://splitwallet.vercel.app`).

---

## 📲 Cómo instalarla en tu iPhone paso a paso

Una vez desplegada en Vercel:

1. Abre **Safari** en tu iPhone y entra en la URL de tu app en Vercel (ej. `https://splitwallet.vercel.app`).
2. Toca el botón **Compartir** (el icono del cuadrado con una flecha hacia arriba en la barra inferior de Safari).
3. Desliza hacia abajo en el menú y selecciona **"Añadir a pantalla de inicio"** (o *"Add to Home Screen"*).
4. Verás el icono nativo de SplitWallet y el nombre ya preconfigurado. Toca **"Añadir"** en la esquina superior derecha.
5. ¡Listo! Vuelve a tu pantalla de inicio: ahora verás el icono de **SplitWallet**. Al pulsarlo se abrirá a pantalla completa sin barra de navegación de Safari, comportándose exactamente igual que una app descargada de la App Store.
