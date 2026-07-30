import { Link, Outlet } from '@tanstack/react-router'

/** Каркас страницы: шапка и область содержимого. */
export function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            to="/auctions"

            className="text-base font-semibold tracking-tight text-slate-900"
          >
            Грузовые аукционы
          </Link>
          <span className="text-xs text-slate-500">Демо на моках · данные не настоящие</span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
