import { Component, type ErrorInfo, type ReactNode } from 'react'

import { Button } from '@/shared/ui/button'
import { StateMessage } from '@/shared/ui/state-message'

/**
 * Граница ошибок приложения.
 *
 * Ошибки запросов ловит TanStack Query и показывает состояниями экранов — сюда
 * попадает только то, что сломалось при отрисовке: обращение к полю, которого
 * не оказалось, ошибка в мапперe на неожиданных данных. Без границы такая ошибка
 * даёт белый экран, а он неотличим от «приложение не загрузилось».
 *
 * Классовый компонент — не выбор стиля: перехват ошибок отрисовки в React
 * до сих пор доступен только через `componentDidCatch` / `getDerivedStateFromError`.
 *
 * Сброс — перезагрузка страницы, а не `setState({ error: null })`: после ошибки
 * отрисовки часть дерева осталась в неизвестном состоянии, и «попробовать ещё раз»
 * тем же деревом чаще всего роняет приложение повторно.
 */
type ErrorBoundaryProps = { children: ReactNode }
type ErrorBoundaryState = { error: Error | null }

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // В настоящем приложении здесь стоял бы отправитель в систему мониторинга.
    console.error('Ошибка отрисовки:', error, info.componentStack)
  }

  override render(): ReactNode {
    const { error } = this.state

    if (error === null) return this.props.children

    return (
      <div className="mx-auto max-w-2xl p-6">
        <StateMessage
          tone="danger"
          title="Что-то пошло не так"
          description={
            <>
              <p>Страница не смогла отрисоваться. Это ошибка приложения, а не данных.</p>
              <p className="mt-2 font-mono text-xs break-words text-slate-500">{error.message}</p>
            </>
          }
          action={
            <Button
              variant="secondary"
              onClick={() => {
                window.location.reload()
              }}
            >
              Перезагрузить страницу
            </Button>
          }
        />
      </div>
    )
  }
}
