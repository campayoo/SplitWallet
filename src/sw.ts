/// <reference lib="webworker" />
/**
 * Service worker de SplitWallet
 * - Precachea todos los archivos de la app: abre al instante y funciona sin conexión
 * - Cualquier ruta (/personal, /grupos/123…) sirve index.html también offline
 */
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { clientsClaim } from 'workbox-core'

declare const self: ServiceWorkerGlobalScope

self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()

// self.__WB_MANIFEST lo rellena VitePWA al compilar
precacheAndRoute(self.__WB_MANIFEST)

registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html')))
