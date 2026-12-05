import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { RouteHead } from './utils/seo.tsx'
import Clarity from '@microsoft/clarity'
import { registerSW } from 'virtual:pwa-register'

// Initialize Microsoft Clarity
Clarity.init('uewdm8zk19')

// Register service worker for PWA functionality
const updateSW = registerSW({
  onNeedRefresh() {
    if (confirm('New content available. Reload?')) {
      updateSW(true)
    }
  },
  onOfflineReady() {
    console.log('App ready to work offline')
  },
})

const container = document.getElementById('root')!
const app = (
  <StrictMode>
    <BrowserRouter>
      <RouteHead />
      <App />
    </BrowserRouter>
  </StrictMode>
)

if (container.hasChildNodes()) {
  hydrateRoot(container, app)
} else {
  createRoot(container).render(app)
}
