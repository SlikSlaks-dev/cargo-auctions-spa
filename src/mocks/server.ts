import { setupServer } from 'msw/node'

import { handlers } from './handlers'

/** Тот же набор хендлеров для тестов в Node — сеть не поднимается. */
export const server = setupServer(...handlers)
