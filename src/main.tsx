import '@fontsource/figtree/latin-400.css'
import '@fontsource/figtree/latin-600.css'
import '@fontsource/gabarito/latin-600.css'
import './ui/stil.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ladeSammlung } from './speicher'
import { App } from './ui/App'
import { zurStartseite } from './ui/route'

if (zurStartseite(window.location.hash, ladeSammlung())) window.history.replaceState(null, '', '#/start')

createRoot(document.getElementById('app')!).render(<StrictMode><App /></StrictMode>)
