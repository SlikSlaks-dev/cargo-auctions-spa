import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { App } from '@/app/app'
import { queryClient } from '@/app/runtime'
import { SCENARIO } from '@/mocks/db/seed'
import { findRecord, resetStore } from '@/mocks/db/store'
import { server } from '@/mocks/server'
import { useToastStore } from '@/shared/lib/toast-store'

/**
 * Полный путь ставки: форма → `POST` → мок меняет состояние → инвалидация кеша →
 * обновлённые цифры на экране.
 *
 * Второй интеграционный тест из плана. Правило допустимой цены закрыто юнит-тестами
 * схемы; здесь проверяется то, что тестами схемы не проверить — что мутация,
 * инвалидация и обновление трёх экранов действительно связаны.
 */

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
})

afterEach(() => {
  server.resetHandlers()
  resetStore()
  queryClient.clear()
  useToastStore.getState().clear()
  window.history.pushState({}, '', '/')
})

afterAll(() => {
  server.close()
})

/**
 * Открывает форму так, как её открывает прямая ссылка: единственная запись в истории.
 *
 * Индекс проставляется явно. Роутер судит о том, есть ли куда возвращаться, по своему
 * ключу в состоянии истории и при загрузке страницы сам проставляет ноль; но `pushState`
 * из теста этот ключ не создаёт, и признак «есть предыдущая страница» срабатывал ложно —
 * закрытие окна уводило в никуда вместо детальной.
 */
function openBetForm(uuid: string) {
  window.history.replaceState({ __TSR_index: 0 }, '', `/auctions/${uuid}/bet`)
  render(<App />)
}

function priceField() {
  return screen.getByLabelText(/Ваша цена/u)
}

describe('установка ставки', () => {
  it('режим открывается по прямой ссылке', async () => {
    // Требование задания: режим ставки шарится ссылкой, а не живёт в состоянии.
    openBetForm(SCENARIO.upUserLeading)

    // Окно появляется сразу, не дожидаясь страницы под ним, и показывает своё состояние
    // загрузки — поэтому поле цены ждём отдельно, а не проверяем синхронно следом.
    expect(await screen.findByRole('dialog', { name: 'Ставка по аукциону' })).toBeInTheDocument()
    expect(await screen.findByLabelText(/Ваша цена/u)).toBeInTheDocument()
  })

  it('окно не ждёт страницу под собой', async () => {
    /*
     * Вложенный маршрут ставки монтируется независимо от того, дорисовалась ли детальная.
     * Пока состояния загрузки и ошибки возвращались раньше `<Outlet />`, переход из списка
     * по кнопке «Сделать ставку» показывал скелет чужой страницы вместо окна, а при ошибке
     * детальной окно не открывалось вовсе.
     */
    server.use(
      http.get('*/api/v1/auctions/:auctionUuid', async () => {
        await delay(400)
        return HttpResponse.json(
          { code: 'service_unavailable', title: 'Недоступно', message: 'Сервис не отвечает' },
          { status: 503 },
        )
      }),
    )

    openBetForm(SCENARIO.upUserLeading)

    // Окно на месте, хотя данных под ним нет и не будет.
    expect(await screen.findByRole('dialog', { name: 'Ставка по аукциону' })).toBeInTheDocument()
  })

  it('401 в окне объясняется входом, а не общим сбоем загрузки', async () => {
    /*
     * Окно открывается по прямой ссылке, значит все состояния детальной доходят и до него.
     * Пока окно разбирало ошибку само, 401 внутри читался как «не удалось загрузить»,
     * тогда как страница под ним писала «Требуется вход»: два объяснения одного отказа
     * на одном экране. Проверка идёт внутри окна — снаружи тот же заголовок покажет
     * детальная, и без сужения тест прошёл бы, ничего не проверив.
     */
    openBetForm(SCENARIO.alwaysUnauthorized)

    const dialog = await screen.findByRole('dialog', { name: 'Ставка по аукциону' })

    await waitFor(() => {
      expect(within(dialog).getByText('Требуется вход')).toBeInTheDocument()
    })
    // Повтор с недействительным токеном вернёт тот же ответ — кнопки здесь быть не должно.
    expect(within(dialog).queryByRole('button', { name: 'Повторить' })).not.toBeInTheDocument()
  })

  it('404 в окне называет аукцион, а не «ничего не найдено»', async () => {
    // Заголовок 404 задаёт вызывающий экран: род существительного из строки не выводится.
    // Окно обязано передавать его так же, как детальная, иначе прямая ссылка на удалённый
    // аукцион объясняется двумя разными фразами в зависимости от того, открыта ли форма.
    openBetForm(SCENARIO.alwaysNotFound)

    const dialog = await screen.findByRole('dialog', { name: 'Ставка по аукциону' })

    await waitFor(() => {
      expect(within(dialog).getByText('Аукцион не найден')).toBeInTheDocument()
    })
  })

  it('поле предзаполнено ближайшей допустимой ценой', async () => {
    openBetForm(SCENARIO.upUserLeading)

    const record = findRecord(SCENARIO.upUserLeading)
    const expected = (record?.price.current ?? 0) + (record?.price.step ?? 0)

    await waitFor(() => {
      expect(priceField()).toHaveValue(expected)
    })
  })

  it('принятая ставка обновляет цену на детальной и показывает тост', async () => {
    const user = userEvent.setup()
    openBetForm(SCENARIO.upUserLeading)

    const record = findRecord(SCENARIO.upUserLeading)
    const next = (record?.price.current ?? 0) + (record?.price.step ?? 0) * 2

    await waitFor(() => {
      expect(priceField()).toBeEnabled()
    })
    await user.clear(priceField())
    await user.type(priceField(), String(next))
    await user.click(screen.getByRole('button', { name: 'Подтвердить ставку' }))

    // Успех закрывает окно и сообщает тостом.
    expect(await screen.findByText('Ставка принята')).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    // Инвалидация: детальная перезапрашивается и показывает новую цену.
    const trading = await screen.findByRole('heading', { name: 'Торги' })
    const block = trading.closest('section')
    await waitFor(() => {
      expect(within(block!).getByText(/Текущая цена/u)).toBeInTheDocument()
    })
    await waitFor(() => {
      expect(block!.textContent.replace(/\s/gu, '')).toContain(String(next))
    })

    // И состояние мока действительно изменилось, а не только экран.
    expect(findRecord(SCENARIO.upUserLeading)?.price.current).toBe(next)
  })

  it('ставка в неверную сторону не уходит на сервер — форма сообщает сама', async () => {
    const user = userEvent.setup()
    openBetForm(SCENARIO.upUserLeading)

    const record = findRecord(SCENARIO.upUserLeading)
    const priceBefore = record?.price.current
    // Цена внутри min/max, но ниже текущей: проверяется именно направление торгов,
    // а не границы — иначе сработало бы более раннее правило «ниже минимума».
    const tooLow = (priceBefore ?? 0) - (record?.price.step ?? 0)

    await waitFor(() => {
      expect(priceField()).toBeEnabled()
    })
    await user.clear(priceField())
    await user.type(priceField(), String(tooLow))
    await user.click(screen.getByRole('button', { name: 'Подтвердить ставку' }))

    expect(await screen.findByText(/выше текущей цены на шаг/u)).toBeInTheDocument()
    expect(findRecord(SCENARIO.upUserLeading)?.price.current).toBe(priceBefore)
  })

  it('422 сервера раскладывается по полям формы', async () => {
    // Клиентская проверка — догадка о правиле, которого в контракте нет. Если сервер
    // не согласен, пользователь обязан увидеть формулировку сервера, а не свою.
    server.use(
      http.post('*/api/v1/auctions/:auctionUuid/bets', () =>
        HttpResponse.json(
          {
            code: 'validation_failed',
            title: 'Ошибка валидации',
            message: 'Проверьте правильность заполнения полей',
            trace_id: 'test-422',
            errors: [{ field: 'price', message: 'Цена уже перебита другим участником' }],
          },
          { status: 422 },
        ),
      ),
    )

    const user = userEvent.setup()
    openBetForm(SCENARIO.upUserLeading)

    await waitFor(() => {
      expect(priceField()).toBeEnabled()
    })
    await user.click(screen.getByRole('button', { name: 'Подтвердить ставку' }))

    expect(await screen.findByText('Цена уже перебита другим участником')).toBeInTheDocument()
    // Окно остаётся открытым: значение не потеряно, повтор возможен.
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('закрытые ставки объясняются текстом, а не пустой формой', async () => {
    openBetForm(SCENARIO.betsForbidden)

    expect(await screen.findByText('Ставки по этому аукциону закрыты')).toBeInTheDocument()
    expect(screen.queryByLabelText(/Ваша цена/u)).not.toBeInTheDocument()
  })

  it('Esc закрывает окно и возвращает на детальную', async () => {
    const user = userEvent.setup()
    openBetForm(SCENARIO.upUserLeading)

    await screen.findByRole('dialog', { name: 'Ставка по аукциону' })
    await user.keyboard('{Escape}')

    await waitFor(() => {
      expect(window.location.pathname).toBe(`/auctions/${SCENARIO.upUserLeading}`)
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
