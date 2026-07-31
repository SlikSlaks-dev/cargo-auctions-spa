import type { QueryClient } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  createRoute,
  createRouter,
  redirect,
} from '@tanstack/react-router'

import { auctionDetailQuery } from '@/entities/auction/api/auction-queries'
import { AuctionDetailPage } from '@/pages/auction-detail/ui/auction-detail-page'
import { AuctionListPage } from '@/pages/auction-list/ui/auction-list-page'
import { auctionListSearchSchema } from '@/pages/auction-list/model/search-params'
import { PlaceBetPage } from '@/pages/place-bet/ui/place-bet-page'

import { AppLayout } from '../layout/app-layout'
import { NotFound } from './not-found'

/**
 * Маршруты заданы кодом, а не файловой структурой.
 *
 * File-based routing у TanStack Router требует собственного расположения файлов
 * и конфликтует со слоем `pages` в FSD: пришлось бы либо ломать слой, либо держать
 * маршруты вне его. Здесь тонкие описания маршрутов живут в слое `app` и делегируют
 * в страницы — типизация путей и параметров при этом сохраняется полностью.
 */

export type RouterContext = { queryClient: QueryClient }

const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: AppLayout,
  notFoundComponent: NotFound,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: () => {
    // Значения пагинации подставит сама страница: адрес остаётся чистым.
    //
    // `redirect()` возвращает не Error, а служебный объект, который перехватывает сам
    // роутер, — это его штатный способ управления потоком. Правило про выброс ошибок
    // здесь неприменимо.
    // eslint-disable-next-line @typescript-eslint/only-throw-error
    throw redirect({ to: '/auctions' })
  },
})

const auctionListRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auctions',
  // Разбор адреса через Zod: значения приходят от пользователя и могут быть любыми,
  // поэтому у каждого поля есть безопасный откат, а не исключение.
  validateSearch: (search: Record<string, unknown>) => auctionListSearchSchema.parse(search),
  component: AuctionListPage,
})

const auctionDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auctions/$auctionUuid',
  /**
   * Загрузчик прогревает кеш запроса, а не хранит данные сам. В связке
   * с `defaultPreload: 'intent'` это и даёт требуемый заданием префетч по наведению:
   * наведение на ссылку запускает загрузчик, тот кладёт ответ в кеш TanStack Query,
   * и переход на страницу происходит уже без ожидания.
   *
   * **Загрузчик не дожидается запроса.** Это не оптимизация, а условие живучести:
   * пока загрузчик не завершится, роутер держит маршрут в состоянии `pending`
   * и не отрисовывает вообще ничего — ни шапку, ни скелет. Запрос же завершается
   * не всегда: при обрыве связи TanStack Query переводит попытку в `fetchStatus:
   * 'paused'` и ждёт возвращения сети, а `prefetchQuery` в этот момент просто не
   * резолвится. Ожидание такого запроса означало пустой экран без конца.
   *
   * Здесь загрузчик только запускает прогрев и сразу отдаёт управление. Страница
   * монтируется мгновенно и показывает своё состояние сама: скелет, пока данных нет,
   * и разбор ошибки, когда запрос отвалился. `prefetchQuery` при этом никогда
   * не отклоняется, поэтому необработанного отказа промиса здесь возникнуть не может.
   */
  loader: ({ context, params }) => {
    const query = auctionDetailQuery(params.auctionUuid)

    /*
     * Уже отказавший запрос повторно не прогревается.
     *
     * `prefetchQuery` пропускает загрузку, пока данные свежие, — но у запроса,
     * закончившегося ошибкой, данных нет вовсе, и `staleTime` его не сдерживает.
     * Поэтому каждое наведение на карточку недоступного аукциона отправляло новый
     * запрос: провести мышью вдоль списка — значит получить столько же отказов,
     * сколько было карточек.
     *
     * Повтор здесь и не нужен: страница сама перезапросит данные при открытии
     * и сама предложит «Повторить» там, где повтор осмыслен.
     */
    if (context.queryClient.getQueryState(query.queryKey)?.status === 'error') return

    void context.queryClient.prefetchQuery(query)
  },
  component: AuctionDetailPage,
})

const placeBetRoute = createRoute({
  getParentRoute: () => auctionDetailRoute,
  path: 'bet',
  component: PlaceBetPage,
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  auctionListRoute,
  auctionDetailRoute.addChildren([placeBetRoute]),
])

export function createAppRouter(queryClient: QueryClient) {
  return createRouter({
    routeTree,
    context: { queryClient },
    // Префетч по намерению: наведение курсора или фокус с клавиатуры.
    defaultPreload: 'intent',
    // Свежесть данных определяет TanStack Query, а не роутер: иначе получилось бы
    // два независимых кеша с разными правилами устаревания.
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
