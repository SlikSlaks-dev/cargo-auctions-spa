import { ApiError, ContractError } from '../api/http'

import { Button } from './button'
import { StateMessage } from './state-message'

/**
 * Состояние неудачного запроса.
 *
 * Один компонент на все экраны: до него разбор ошибки был скопирован в список,
 * детальную и историю ставок, и любое новое состояние пришлось бы добавлять трижды.
 * А состояния разные по смыслу, и путать их нельзя:
 *
 *   401 — токен недействителен. Повтор бессмысленен, нужен вход заново.
 *   404 — ресурса нет. Повтор бессмысленен, предлагается вернуться к списку.
 *   503 — сервис не отвечает. Повтор осмыслен, он же выполняется автоматически.
 *   контракт — ответ не соответствует схеме. Повтор бессмысленен: придёт то же самое.
 *   прочее — сеть или неизвестный код.
 *
 * Кнопка «Повторить» показывается только там, где повтор что-то меняет: предлагать
 * её при 401 или при поломке контракта — обещание, которое интерфейс не выполнит.
 */

export type QueryErrorProps = {
  error: unknown
  /** Что не удалось загрузить, в винительном падеже: «список аукционов», «ставки». */
  subject: string
  /**
   * Заголовок для 404. Отдельным свойством, потому что род существительного
   * в русском не выводится из строки: «аукцион не найден», но «заявка не найдена».
   */
  notFoundTitle?: string
  onRetry?: () => void
  /** Действие вместо повтора — например, ссылка «К списку» при 404. */
  fallbackAction?: React.ReactNode
  className?: string
}

type ErrorShape = {
  title: string
  description: string | undefined
  retryable: boolean
}

function describeError(error: unknown, subject: string, notFoundTitle: string): ErrorShape {
  if (error instanceof ContractError) {
    return {
      title: 'Ответ сервиса не соответствует контракту',
      description:
        'Данные пришли в неожиданном формате. Повтор запроса не поможет — нужна проверка на стороне сервиса.',
      retryable: false,
    }
  }

  if (error instanceof ApiError) {
    if (error.status === 401) {
      return {
        title: 'Требуется вход',
        description:
          'Сессия недействительна или истекла. Войдите в систему заново, после этого данные загрузятся.',
        retryable: false,
      }
    }

    if (error.isNotFound) {
      return { title: notFoundTitle, description: error.message, retryable: false }
    }

    if (error.status === 503) {
      return {
        title: 'Сервис временно недоступен',
        description: 'Сервис аукционов не отвечает. Повтор уже выполнялся автоматически.',
        retryable: true,
      }
    }

    if (error.status === 0) {
      return {
        title: 'Нет связи с сервисом',
        description: 'Проверьте подключение к сети и повторите запрос.',
        retryable: true,
      }
    }

    return {
      title: `Не удалось загрузить: ${subject}`,
      description: error.message,
      retryable: true,
    }
  }

  return {
    title: `Не удалось загрузить: ${subject}`,
    description: error instanceof Error ? error.message : undefined,
    retryable: true,
  }
}

export function QueryError({
  error,
  subject,
  notFoundTitle = 'Ничего не найдено',
  onRetry,
  fallbackAction,
  className,
}: QueryErrorProps) {
  const { title, description, retryable } = describeError(error, subject, notFoundTitle)
  const canRetry = retryable && onRetry !== undefined

  return (
    <StateMessage
      tone="danger"
      title={title}
      description={description}
      className={className}
      action={
        canRetry ? (
          <Button variant="secondary" onClick={onRetry}>
            Повторить
          </Button>
        ) : (
          fallbackAction
        )
      }
    />
  )
}
