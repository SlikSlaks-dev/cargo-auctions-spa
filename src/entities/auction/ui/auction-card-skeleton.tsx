import { Skeleton } from '@/shared/ui/skeleton'

/**
 * Скелет повторяет геометрию карточки: те же отступы, та же высота блоков, то же
 * расположение на мобильном и на десктопе. Иначе при появлении данных список
 * подпрыгивает, а это заметнее, чем само ожидание.
 */
export function AuctionCardSkeleton() {
  return (
    <article className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-5 w-24 rounded-md" />
          <Skeleton className="h-5 w-20 rounded-md" />
        </div>
        <Skeleton className="h-5 w-64" />
        <Skeleton className="h-5 w-72" />
      </div>

      <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
        <div className="flex gap-4">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-20" />
        </div>
        <Skeleton className="h-8 w-32 rounded-md" />
      </div>
    </article>
  )
}
