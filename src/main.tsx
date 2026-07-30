import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from '@/app/app'
import '@/app/styles/index.css'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Не найден корневой элемент #root — проверьте index.html')
}

/**
 * Моки запускаются всегда, а не только в режиме разработки: бэкенда у проекта нет,
 * и без service worker приложение не показало бы ни одного экрана. Приложение
 * монтируется только после старта воркера, иначе первые запросы уйдут мимо перехвата.
 */
async function startMocking(): Promise<void> {
  const { worker } = await import('@/mocks/browser')

  await worker.start({
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
    onUnhandledRequest: 'bypass',
    quiet: true,
  })
}

void startMocking().then(() => {
  createRoot(rootElement).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
