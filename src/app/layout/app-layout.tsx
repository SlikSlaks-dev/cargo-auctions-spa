import { Link, Outlet } from '@tanstack/react-router'

/** Каркас страницы: шапка и область содержимого. */
export function AppLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      {/*
        Ссылка «к содержимому» — первое, что получает фокус на странице. Шапка
        и панель фильтров занимают полтора десятка табов, и без неё клавиатурный
        пользователь проходит их заново при каждом переходе.
      */}
      <a
        href="#main"
        className="sr-only rounded-md bg-slate-900 px-3 py-2 text-sm text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-70"
      >
        Перейти к содержимому
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/auctions" className="text-base font-semibold tracking-tight text-slate-900">
            Грузовые аукционы
          </Link>
          <span className="text-xs text-slate-500">Демо на моках · данные не настоящие</span>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
