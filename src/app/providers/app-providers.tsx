import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import type { ReactNode } from 'react'

import { ToastViewport } from '@/shared/ui/toast-viewport'

import { ErrorBoundary } from './error-boundary'

export function AppProviders({
  queryClient,
  children,
}: {
  queryClient: QueryClient
  children: ReactNode
}) {
  return (
    <QueryClientProvider client={queryClient}>
      {/* Граница внутри провайдера запросов: экран ошибки тоже вправе работать
          с кешем, а тосты должны переживать падение дерева страницы. */}
      <ErrorBoundary>{children}</ErrorBoundary>
      {/* Один на приложение: тост переживает закрытие модалки, которая его вызвала. */}
      <ToastViewport />
      <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left" />
    </QueryClientProvider>
  )
}
