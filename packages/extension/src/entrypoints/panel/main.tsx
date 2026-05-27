import React from 'react'
import { createRoot } from 'react-dom/client'
import SidePanelApp from './App'
import '../../components/globals.css'

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SidePanelApp />
  </React.StrictMode>
)
