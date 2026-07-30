import '@testing-library/jest-dom/vitest'

import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

/**
 * Автоматическая очистка DOM между тестами. Testing Library вешает её сама только
 * при включённых глобалах Vitest; здесь они выключены намеренно — импорты `describe`
 * и `it` видны в каждом файле, — поэтому очистку регистрируем руками. Без неё
 * компоненты предыдущих тестов остаются в документе и запросы находят дубликаты.
 */
afterEach(() => {
  cleanup()
})

/**
 * jsdom не реализует `window.scrollTo`, а роутер вызывает его при восстановлении
 * позиции прокрутки. Без заглушки каждый переход печатает предупреждение и мешает
 * читать вывод тестов.
 */
Object.defineProperty(window, 'scrollTo', { value: () => undefined, writable: true })
