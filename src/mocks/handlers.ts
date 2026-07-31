import { delay, http, HttpResponse } from 'msw'

import type { components } from '@/shared/contract/generated'

import { API_BASE, LATENCY_MS, USE_LATENCY } from './config'
import { selectAuctions } from './db/filter'
import { listQuerySchema, setBetSchema } from './db/request'
import { toBetItems, toDetail, toListItem } from './db/project'
import { findRecord, allRecords, placeBet, type ValidationViolation } from './db/store'

/**
 * Хендлеры MSW.
 *
 * Базовый путь взят из `servers` схемы — `/api/v1/`. Слэш на конце там есть, и наивная
 * склейка дала бы `/api/v1//auctions/list`, на который ни один хендлер не сматчится.
 *
 * Ответы собираются проекциями из общего стора, поэтому после установки ставки список,
 * детальная и история ставок согласованы между собой без дополнительных усилий.
 */

type Schemas = components['schemas']
type ProblemDetail = Schemas['ProblemDetail']
type ValidationProblem = Schemas['ValidationProblem']

/** Идентификатор запроса. Счётчик, а не случайное значение, — ради воспроизводимости. */
let traceCounter = 0

function nextTraceId(): string {
  traceCounter += 1
  return `mock-${String(traceCounter).padStart(6, '0')}`
}

function problem(status: number, code: string, title: string, message: string) {
  const body: ProblemDetail = { code, title, message, trace_id: nextTraceId() }
  return HttpResponse.json(body, { status })
}

function notFound() {
  return problem(404, 'not_found', 'Ресурс не найден', 'Аукцион не найден или недоступен')
}

/**
 * 401. Контракт объявляет его у всех эндпоинтов («недействителен Bearer-токен»),
 * хотя `securitySchemes` в схеме нет. Мок отдаёт его на одном предсказуемом адресе,
 * чтобы состояние «требуется вход» можно было увидеть, а не только описать.
 */
function unauthorized() {
  return problem(
    401,
    'unauthorized',
    'Требуется авторизация',
    'Токен доступа недействителен или истёк',
  )
}

function unavailable() {
  return problem(
    503,
    'service_unavailable',
    'Сервис временно недоступен',
    'Внешний сервис аукционов не отвечает, попробуйте позже',
  )
}

function validationFailed(errors: ValidationViolation[]) {
  const body: ValidationProblem = {
    code: 'validation_failed',
    title: 'Ошибка валидации',
    message: 'Проверьте правильность заполнения полей',
    trace_id: nextTraceId(),
    errors,
  }
  return HttpResponse.json(body, { status: 422 })
}

/** Искусственная задержка, чтобы skeleton-состояния были видны. В тестах отключена. */
async function respondSlowly(): Promise<void> {
  if (!USE_LATENCY) return
  await delay(LATENCY_MS.min + Math.round(Math.random() * (LATENCY_MS.max - LATENCY_MS.min)))
}

/**
 * Путь хендлера. Звёздочка подставляет любой origin: в браузере запросы идут на тот же
 * хост, а в тестах через `msw/node` относительный путь не с чем сопоставлять.
 */
function route(path: string): string {
  return `*${API_BASE}${path}`
}

export const handlers = [
  http.post(route('/auctions/list'), async ({ request }) => {
    await respondSlowly()

    const body: unknown = await request.json().catch(() => null)
    const parsed = listQuerySchema.safeParse(body ?? {})

    if (!parsed.success) {
      return validationFailed(
        parsed.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
          code: issue.code,
        })),
      )
    }

    const { items, meta } = selectAuctions(allRecords(), parsed.data)
    const response: Schemas['AuctionListResponseBase'] = { data: items.map(toListItem), meta }

    return HttpResponse.json(response)
  }),

  http.get(route('/auctions/:auctionUuid'), async ({ params }) => {
    await respondSlowly()

    const { auctionUuid } = params
    const record = typeof auctionUuid === 'string' ? findRecord(auctionUuid) : undefined

    if (record === undefined || record.failure === 'not-found') return notFound()
    if (record.failure === 'unauthorized') return unauthorized()
    if (record.failure === 'unavailable') return unavailable()

    return HttpResponse.json(toDetail(record))
  }),

  http.get(route('/auctions/:auctionUuid/bets'), async ({ params, request }) => {
    await respondSlowly()

    const { auctionUuid } = params
    const record = typeof auctionUuid === 'string' ? findRecord(auctionUuid) : undefined

    if (record === undefined || record.failure === 'not-found') return notFound()
    if (record.failure === 'unauthorized') return unauthorized()
    if (record.failure === 'unavailable') return unavailable()

    // `all=true` — «вернуть все ставки, в том числе отменённые». По умолчанию
    // отклонённые сервером отфильтрованы, и это ровно то, что описывает контракт.
    const includeAll = new URL(request.url).searchParams.get('all') === 'true'
    const response: Schemas['BetListResponse'] = { bets: toBetItems(record, includeAll) }

    return HttpResponse.json(response)
  }),

  http.post(route('/auctions/:auctionUuid/bets'), async ({ params, request }) => {
    await respondSlowly()

    const { auctionUuid } = params
    if (typeof auctionUuid !== 'string') return notFound()

    const body: unknown = await request.json().catch(() => null)
    const parsed = setBetSchema.safeParse(body)

    if (!parsed.success) {
      return validationFailed(
        parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || 'price',
          message: issue.message,
          code: issue.code,
        })),
      )
    }

    const outcome = placeBet(auctionUuid, parsed.data.price)

    switch (outcome.kind) {
      case 'not-found':
        return notFound()
      case 'unauthorized':
        return unauthorized()
      case 'unavailable':
        return unavailable()
      case 'invalid':
        return validationFailed(outcome.violations)
      case 'accepted':
        // Схемы ответа контракт не описывает: «Ставка принята — ответ проксируется
        // от upstream». Отдаём минимальную сводку, на которую клиент не опирается —
        // после успеха он инвалидирует запросы и перечитывает данные.
        return HttpResponse.json({
          id: outcome.bet.id,
          price: outcome.bet.priceWithVat,
          created_at: outcome.bet.createdAt,
        })
    }
  }),
]
