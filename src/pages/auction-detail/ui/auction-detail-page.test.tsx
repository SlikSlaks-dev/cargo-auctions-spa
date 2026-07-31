import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { App } from '@/app/app'
import { queryClient } from '@/app/runtime'
import { SCENARIO } from '@/mocks/db/seed'
import { resetStore } from '@/mocks/db/store'
import { server } from '@/mocks/server'

/**
 * Детальная страница на данных мока.
 *
 * Маппер закрыт своими тестами; здесь проверяется то, что видно только на собранной
 * странице: что флаги ограничений действительно закрывают данные, что состояния
 * ошибок различаются, и что возврат к списку не теряет фильтры.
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

function openAuction(uuid: string) {
  window.history.pushState({}, '', `/auctions/${uuid}`)
  render(<App />)
}

/**
 * Отключение повторов на один сценарий. 503 объявлен повторяемым, и с реальными
 * задержками откат занимает около шести секунд — ждать их ради проверки текста
 * состояния бессмысленно. Сама политика повторов задана декларативно в query-client.
 */
function disableRetries(): () => void {
  const original = queryClient.getDefaultOptions()
  queryClient.setDefaultOptions({ ...original, queries: { ...original.queries, retry: false } })
  return () => {
    queryClient.setDefaultOptions(original)
  }
}

describe('детальная страница аукциона', () => {
  it('показывает основные блоки заявки', async () => {
    openAuction(SCENARIO.upUserLeading)

    expect(await screen.findByRole('heading', { name: /Заявка/u })).toBeInTheDocument()

    for (const block of ['Торги', 'Маршрут', 'Груз и транспорт', 'Оплата', 'Организатор']) {
      expect(screen.getByRole('heading', { name: block })).toBeInTheDocument()
    }
  })

  it('скрытая цена груза подписана, а не показана прочерком', async () => {
    // Прочерк здесь читался бы как «бесплатно», а не как «организатор не показывает».
    openAuction(SCENARIO.cargoPriceHidden)

    const cargo = await screen.findByRole('heading', { name: 'Груз и транспорт' })
    const block = cargo.closest('section')
    expect(block).not.toBeNull()
    expect(within(block!).getByText('Скрыта организатором')).toBeInTheDocument()
  })

  it('скрытые контакты убирают адреса точек, но оставляют города', async () => {
    openAuction(SCENARIO.contactsHidden)

    expect(await screen.findByText(/Адреса точек и контакты скрыты/u)).toBeInTheDocument()
    expect(screen.getByText('Контакты скрыты организатором')).toBeInTheDocument()

    const route = screen.getByRole('heading', { name: 'Маршрут' }).closest('section')
    // Маршрут остаётся читаемым: флаг закрывает адрес, а не саму заявку.
    expect(within(route!).getAllByRole('listitem').length).toBeGreaterThan(0)
  })

  it('несуществующий аукцион показывает «не найден», а не белый экран', async () => {
    openAuction(SCENARIO.alwaysNotFound)

    expect(await screen.findByText('Аукцион не найден')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'К списку' })).toBeInTheDocument()
  })

  it('недоступный сервис отличается от отсутствующего аукциона и даёт повтор', async () => {
    const restoreRetries = disableRetries()

    try {
      openAuction(SCENARIO.alwaysUnavailable)

      expect(await screen.findByText('Сервис временно недоступен')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument()
    } finally {
      restoreRetries()
    }
  })

  it('возврат к списку сохраняет фильтры', async () => {
    // Ключевая причина, по которой «К списку» — шаг назад по истории, а не переход
    // на `/auctions`: фильтры живут в адресе списка, детальная о них не знает.
    const user = userEvent.setup()
    window.history.pushState({}, '', '/auctions?load_city=Казань')
    render(<App />)

    const firstLink = within(await screen.findByRole('list')).getAllByRole('link')[0]
    await user.click(firstLink!)

    await screen.findByRole('heading', { name: /Заявка/u })
    await user.click(screen.getByRole('button', { name: '← К списку' }))

    expect(await screen.findByRole('list')).toBeInTheDocument()
    expect(new URLSearchParams(window.location.search).get('load_city')).toBe('Казань')
  })
})
