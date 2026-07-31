import { render, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { SCENARIO } from '@/mocks/db/seed'
import { resetStore } from '@/mocks/db/store'
import { server } from '@/mocks/server'

import { App } from './app'
import { ErrorBoundary } from './providers/error-boundary'
import { queryClient } from './runtime'

/**
 * Общие состояния приложения: ошибки, которые не привязаны к одному экрану.
 *
 * 401 и падение отрисовки объединены в один файл, потому что проверяют одно и то же
 * свойство — приложение не показывает пустой экран и объясняет, что произошло.
 */

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
})

afterEach(() => {
  server.resetHandlers()
  resetStore()
  queryClient.clear()
  window.history.pushState({}, '', '/')
})

afterAll(() => {
  server.close()
})

describe('состояния ошибок приложения', () => {
  it('401 предлагает войти заново, а не повторить запрос', async () => {
    // Повтор при недействительном токене вернёт тот же 401 — кнопка была бы
    // обещанием, которое интерфейс не выполнит.
    window.history.pushState({}, '', `/auctions/${SCENARIO.alwaysUnauthorized}`)
    render(<App />)

    expect(await screen.findByText('Требуется вход')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'К списку' })).toBeInTheDocument()
  })

  it('ошибка отрисовки перехватывается границей, а не белым экраном', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    function Boom(): never {
      throw new Error('маппер получил неожиданные данные')
    }

    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    )

    expect(screen.getByText('Что-то пошло не так')).toBeInTheDocument()
    // Сообщение показывается: без него разбирать отчёт пользователя невозможно.
    expect(screen.getByText(/маппер получил неожиданные данные/u)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Перезагрузить страницу' })).toBeInTheDocument()

    consoleError.mockRestore()
  })

  it('первая ссылка на странице ведёт к содержимому', async () => {
    window.history.pushState({}, '', '/auctions')
    render(<App />)

    const skipLink = screen.getAllByRole('link')[0]
    expect(skipLink).toHaveAccessibleName('Перейти к содержимому')
    expect(skipLink).toHaveAttribute('href', '#main')

    // Цель ссылки существует и может принять фокус.
    await screen.findByRole('main')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main')
  })
})
