import { setupWorker } from 'msw/browser'

import { handlers } from './handlers'

/**
 * Service worker для браузера.
 *
 * Бэкенда у проекта нет вовсе, поэтому моки работают и в дежурной сборке, а не только
 * в режиме разработки: без них приложение не показало бы ни одного экрана.
 */
export const worker = setupWorker(...handlers)
