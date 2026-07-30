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
   */
  loader: async ({ context, params }) => {
    // Именно `prefetchQuery`, а не `ensureQueryData`: первый никогда не отклоняется.
    // Ошибку должен показать сам экран своим состоянием — если бы её бросил загрузчик,
    // роутер перехватил бы её раньше и вместо «аукцион не найден» показал бы
    // общую страницу ошибки, потеряв контекст.
    await context.queryClient.prefetchQuery(auctionDetailQuery(params.auctionUuid))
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
