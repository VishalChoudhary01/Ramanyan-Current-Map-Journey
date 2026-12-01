import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { setWorkerUrl } from 'maplibre-gl'
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import './index.css'
import './i18n.css'
import { App } from './App.jsx'

// MapLibre GL JS v6 requires an explicit bundled worker URL when used with Vite.
// Register it before any component creates a map instance.
setWorkerUrl(maplibreWorkerUrl)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
