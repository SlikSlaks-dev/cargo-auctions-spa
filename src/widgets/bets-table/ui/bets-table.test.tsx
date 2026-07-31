import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { App } from '@/app/app'
import { queryClient } from '@/app/runtime'
import { SCENARIO } from '@/mocks/db/seed'
import { resetStore } from '@/mocks/db/store'
import { server } from '@/mocks/server'

/**
 * История ставок на детальной странице.
 *
 * Маппер закрыт своими тестами. Здесь проверяется поведение блока: что скрытая
 * история не запрашивается вовсе, что отменённые приходят отдельным запросом
 * с `all=true`, и что состояния «пусто» и «места скрыты» различимы.
 */

/** Адреса запросов ставок: по ним видно, ушёл ли запрос и с каким параметром. */
const betRequests: string[] = []

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'GET' && request.url.includes('/bets')) betRequests.push(request.url)
  })
})

afterEach(() => {
  server.resetHandlers()
  resetStore()
  queryClient.clear()
  betRequests.length = 0
  window.history.pushState({}, '', '/')
})

afterAll(() => {
  server.close()
})

function openAuction(uuid: string) {
  window.history.pushState({}, '', `/auctions/${uuid}`)
  render(<App />)
}

function betsBlock() {
  const heading = screen.getByRole('heading', { name: 'Ставки' })
  const block = heading.closest('section')
  expect(block).not.toBeNull()
  return block!
}

describe('история ставок', () => {
  it('показывает участников и ставки, отсортированные по месту', async () => {
    openAuction(SCENARIO.downUserLosing)

    expect(await screen.findByText(/Участников:/u)).toBeInTheDocument()

    const rows = within(betsBlock()).getAllByRole('row').slice(1)
    expect(rows.length).toBeGreaterThan(0)

    const firstPlaceCell = within(rows[0]!).getAllByRole('cell')[0]
    expect(firstPlaceCell?.textContent.trim()).toMatch(/^1/u)
  })

  it('скрытая история не отправляет запрос вовсе', async () => {
    // Данные, которые организатор закрыл, не должны оказаться ни в кеше, ни в панели сети.
    openAuction(SCENARIO.betsHistoryHidden)

    expect(await screen.findByText('История ставок скрыта')).toBeInTheDocument()
    expect(betRequests).toHaveLength(0)
  })

  it('отменённые ставки запрашиваются отдельно, параметром all=true', async () => {
    const user = userEvent.setup()
    openAuction(SCENARIO.withRejectedBets)

    await screen.findByText(/Участников:/u)
    expect(betRequests.every((url) => !url.includes('all=true'))).toBe(true)
    expect(screen.queryByText('Отменена')).not.toBeInTheDocument()

    await user.click(screen.getByLabelText('Показать отменённые'))

    await waitFor(() => {
      expect(betRequests.some((url) => url.includes('all=true'))).toBe(true)
    })
    expect((await screen.findAllByText('Отменена')).length).toBeGreaterThan(0)
  })

  it('аукцион без ставок показывает пустое состояние', async () => {
    openAuction(SCENARIO.fixPriceNoBets)

    expect(await screen.findByText('Ставок пока нет')).toBeInTheDocument()
  })

  it('при скрытых местах колонка «Место» не показывается', async () => {
    openAuction(SCENARIO.placesHidden)

    expect(await screen.findByText(/места скрыты организатором/u)).toBeInTheDocument()
    expect(
      within(betsBlock()).queryByRole('columnheader', { name: 'Место' }),
    ).not.toBeInTheDocument()
  })

  it('признак победителя переживает скрытие мест', async () => {
    /*
     * Место в рейтинге и признак победителя — два независимых требования задания.
     * Пока бейдж «Победитель» жил внутри ячейки места, он исчезал вместе с колонкой
     * при `hide_places`, то есть скрытие одного поля молча уносило другое.
     */
    openAuction(SCENARIO.placesHiddenWinnerDecided)

    expect(await screen.findByText(/места скрыты организатором/u)).toBeInTheDocument()
    expect(
      within(betsBlock()).queryByRole('columnheader', { name: 'Место' }),
    ).not.toBeInTheDocument()
    expect(within(betsBlock()).getByText('Победитель')).toBeInTheDocument()
  })
})
