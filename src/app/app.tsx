/**
 * Заглушка корневого компонента на время настройки окружения.
 * Роутер, провайдеры и layout появляются на этапе «каркас».
 */
export function App() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-3 px-4">
      <h1 className="text-2xl font-semibold tracking-tight">Грузовые аукционы</h1>
      <p className="text-slate-600">
        Окружение настроено. Следующий шаг — слой контракта: типы из OpenAPI, таблицы enum-значений
        и схемы разбора ответов.
      </p>
    </main>
  )
}
