import { createQueryClient } from './providers/query-client'
import { createAppRouter } from './routes/router'

/**
 * Клиент запросов и роутер создаются один раз на модуль, а не внутри компонента:
 * пересоздание клиента при перерисовке обнулило бы кеш, а роутера — историю навигации.
 * Роутер получает клиент через контекст, чтобы загрузчики маршрутов прогревали кеш.
 *
 * Отдельный модуль, а не файл компонента: так тесты могут очистить кеш между
 * сценариями, а react-refresh не ругается на экспорт не-компонентов рядом с компонентом.
 */
export const queryClient = createQueryClient()
export const router = createAppRouter(queryClient)
