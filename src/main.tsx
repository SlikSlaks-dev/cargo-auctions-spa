import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from '@/app/app.component'
import '@/app/styles/index.css'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Не найден корневой элемент #root — проверьте index.html')
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
