import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import Clarity from '@microsoft/clarity'

// Initialize Microsoft Clarity
Clarity.init('uewdm8zk19')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
