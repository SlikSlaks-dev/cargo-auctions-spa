import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { App } from '@/app/app'
import { queryClient } from '@/app/runtime'
import { resetStore } from '@/mocks/db/store'
import { server } from '@/mocks/server'
import { CITIES } from '@/shared/config/cities'

/**
 * Фильтры целиком: форма → адрес → тело запроса → мок → список.
 *
 * Единицы логики — разбор адреса и билдер запроса — закрыты своими тестами. Здесь
 * проверяется то, что модульными тестами не проверяется в принципе: что эти части
 * соединены между собой и что адрес остаётся источником правды в обе стороны.
 */

/**
 * Тела запросов списка. Читаются из событий MSW, а не подменой хендлера: подмена
 * заставила бы тест самому собирать ответ, и проверка «что ушло на бэкенд» смешалась
 * бы с выдумыванием того, что пришло обратно.
 */
const listRequests: unknown[] = []

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
  server.events.on('request:start', ({ request }) => {
    if (!request.url.includes('/auctions/list')) return
    void request
      .clone()
      .json()
      .then((body: unknown) => {
        listRequests.push(body)
      })
  })
})

afterEach(() => {
  server.resetHandlers()
  resetStore()
  queryClient.clear()
  listRequests.length = 0
  window.history.pushState({}, '', '/')
})

afterAll(() => {
  server.close()
})

function searchParam(name: string): string | null {
  return new URLSearchParams(window.location.search).get(name)
}

function sentRequests(): Record<string, unknown>[] {
  return listRequests.filter(
    (body): body is Record<string, unknown> => typeof body === 'object' && body !== null,
  )
}

/** Ожидание отрисованного списка: до ответа мока на его месте skeleton. */
async function waitForList(): Promise<void> {
  await screen.findByText(/(из\s\d+|Ничего не найдено)/u)
}

describe('фильтры списка аукционов', () => {
  it('применение фильтра кладёт его в адрес и уходит в тело запроса', async () => {
    const user = userEvent.setup()
    window.history.pushState({}, '', '/auctions')
    render(<App />)

    await waitForList()

    await user.selectOptions(screen.getByLabelText('Погрузка'), 'Казань')
    await user.click(screen.getByRole('checkbox', { name: 'На повышение' }))
    await user.click(screen.getByRole('button', { name: 'Показать' }))

    expect(searchParam('load_city')).toBe('Казань')
    // Незаполненные поля не должны становиться фильтрами: пустое число — это
    // отсутствие границы, а не ноль.
    expect(searchParam('price_from')).toBeNull()
    expect(searchParam('price_to')).toBeNull()

    const kazan = CITIES.find((city) => city.name === 'Казань')

    // Проверяется именно тело запроса: между формой и сетью лежат разбор адреса,
    // билдер и ключ кеша, и разойтись может любое из трёх звеньев.
    await waitFor(() => {
      expect(sentRequests()).toContainEqual(
        expect.objectContaining({
          load_city: 'Казань',
          load_gc_id: kazan?.gcId,
          auc_type: ['Up'],
          page: 1,
        }),
      )
    })
  })

  it('адрес читается обратно в форму: ссылкой можно поделиться', async () => {
    window.history.pushState({}, '', '/auctions?load_city=Казань&is_available=true')
    render(<App />)

    await waitForList()

    expect(await screen.findByLabelText('Погрузка')).toHaveValue('Казань')
    expect(screen.getByLabelText('Доступен для ставки')).toBeChecked()
  })

  it('незнакомое значение в адресе не мешает остальным фильтрам', async () => {
    // Ссылка могла прийти из старой версии интерфейса — падать на ней нельзя.
    window.history.pushState({}, '', '/auctions?load_city=Хогсмид&auc_type=%5B%22Up%22%5D')
    render(<App />)

    await waitForList()

    expect(await screen.findByLabelText('Погрузка')).toHaveValue('')
    expect(screen.getByRole('checkbox', { name: 'На повышение' })).toBeChecked()
  })

  it('сброс очищает и форму, и адрес', async () => {
    const user = userEvent.setup()
    window.history.pushState({}, '', '/auctions?load_city=Казань')
    render(<App />)

    await waitForList()
    await user.click(screen.getByRole('button', { name: 'Сбросить' }))

    expect(searchParam('load_city')).toBeNull()
    expect(await screen.findByLabelText('Погрузка')).toHaveValue('')
  })

  it('смена фильтра возвращает на первую страницу', async () => {
    const user = userEvent.setup()
    // Третья страница отфильтрованного списка почти наверняка пуста, поэтому
    // применение фильтра обязано сбрасывать пагинацию.
    window.history.pushState({}, '', '/auctions?page=3&perPage=2')
    render(<App />)

    await waitForList()
    await user.click(screen.getByRole('checkbox', { name: 'Я участвую в торгах' }))
    await user.click(screen.getByRole('button', { name: 'Показать' }))

    expect(searchParam('is_bidder')).toBe('true')
    expect(searchParam('page')).toBeNull()
  })
})
