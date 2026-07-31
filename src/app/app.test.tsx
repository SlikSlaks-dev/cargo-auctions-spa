import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { resetStore } from '@/mocks/db/store'
import { server } from '@/mocks/server'

import { App } from './app'
import { queryClient } from './runtime'

/**
 * Дымовая проверка каркаса: приложение поднимается целиком и проходит всю цепочку —
 * адрес → разбор search-параметров → запрос → HTTP-клиент → перехват MSW → стор →
 * проекция → разбор ответа схемой → отрисовка.
 *
 * Проверяется именно связность, а не вёрстка: если разойдётся любое звено — путь
 * запроса, базовый URL, ключ кеша, схема разбора, — упадёт этот тест, а не десяток
 * модульных.
 */

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
})

afterEach(() => {
  server.resetHandlers()
  resetStore()
  // Кеш живёт на уровне модуля: без очистки данные предыдущего сценария
  // отдавались бы из него, и следующий тест проверял бы не то, что нужно.
  queryClient.clear()
  window.history.pushState({}, '', '/')
})

afterAll(() => {
  server.close()
})

describe('каркас приложения', () => {
  it('с корневого адреса перенаправляет на список и показывает аукционы из мока', async () => {
    render(<App />)

    // Заголовок и панель фильтров рисуются сразу, поэтому ждать нужно сам список:
    // до ответа мока на его месте skeleton.
    expect(await screen.findByRole('heading', { name: 'Аукционы' })).toBeInTheDocument()

    const list = await screen.findByRole('list')
    const items = within(list).getAllByRole('listitem')
    expect(items.length).toBeGreaterThan(0)

    // Адрес поменялся на список: сработал редирект с корня.
    expect(window.location.pathname).toBe('/auctions')
  })

  it('переход по карточке открывает детальную страницу', async () => {
    const user = userEvent.setup()
    render(<App />)

    const list = await screen.findByRole('list')
    const firstLink = within(list).getAllByRole('link')[0]
    expect(firstLink).toBeDefined()

    await user.click(firstLink!)

    expect(await screen.findByRole('heading', { name: /Заявка/u })).toBeInTheDocument()
    expect(window.location.pathname).toMatch(/^\/auctions\/[0-9a-f-]+$/u)
  })

  it('несуществующий аукцион показывает состояние «не найден», а не белый экран', async () => {
    window.history.pushState({}, '', '/auctions/00000000-0000-4000-8000-999999999999')
    render(<App />)

    expect(await screen.findByText('Аукцион не найден')).toBeInTheDocument()
  })
})
