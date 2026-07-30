import type { z } from 'zod'

import {
  problemDetailSchema,
  validationProblemSchema,
  type ProblemDetailDto,
  type ValidationErrorDto,
} from '../contract/errors'
import { API_BASE_URL } from './config'

/**
 * Обёртка над `fetch`.
 *
 * Две задачи, обе про честность перед вызывающим кодом:
 *
 * 1. Ошибки приводятся к типам контракта. 422 отличается от остальных, потому что несёт
 *    список полей — форма ставки раскладывает его по своим полям через `setError`.
 * 2. Успешный ответ разбирается Zod-схемой. Если бэкенд нарушил контракт, это отдельная
 *    ошибка, а не «данных нет»: молча показать пустой экран здесь было бы худшим исходом.
 */

/** Ответ пришёл, но с кодом ошибки. Тело разобрано в типы контракта. */
export class ApiError extends Error {
  readonly status: number
  readonly problem: ProblemDetailDto | null
  readonly validationErrors: ValidationErrorDto[] | null

  constructor(
    status: number,
    problem: ProblemDetailDto | null,
    validationErrors: ValidationErrorDto[] | null,
  ) {
    super(problem?.message ?? `Запрос завершился с кодом ${String(status)}`)
    this.name = 'ApiError'
    this.status = status
    this.problem = problem
    this.validationErrors = validationErrors
  }

  /** 422: единственный код, несущий разбор по полям. */
  get isValidation(): boolean {
    return this.status === 422 && this.validationErrors !== null
  }

  get isNotFound(): boolean {
    return this.status === 404
  }

  /** 503 и сетевые сбои имеет смысл повторять, остальное — нет. */
  get isRetryable(): boolean {
    return this.status === 503 || this.status === 0
  }
}

/** Ответ успешный, но не соответствует схеме. Это поломка контракта, а не пустые данные. */
export class ContractError extends Error {
  readonly issues: z.core.$ZodIssue[]

  constructor(path: string, issues: z.core.$ZodIssue[]) {
    super(`Ответ ${path} не соответствует контракту`)
    this.name = 'ContractError'
    this.issues = issues
  }
}

async function readErrorBody(response: Response): Promise<ApiError> {
  const raw: unknown = await response.json().catch(() => null)

  const validation = validationProblemSchema.safeParse(raw)
  if (validation.success) {
    return new ApiError(response.status, validation.data, validation.data.errors)
  }

  const problem = problemDetailSchema.safeParse(raw)
  return new ApiError(response.status, problem.success ? problem.data : null, null)
}

export type RequestOptions<T> = {
  schema: z.ZodType<T>
  method?: 'GET' | 'POST'
  body?: unknown
  signal?: AbortSignal
  query?: Record<string, string | undefined>
}

export async function apiFetch<T>(path: string, options: RequestOptions<T>): Promise<T> {
  const { schema, method = 'GET', body, signal, query } = options

  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) search.set(key, value)
  }
  const suffix = search.size > 0 ? `?${search.toString()}` : ''
  const url = `${API_BASE_URL}${path}${suffix}`

  let response: Response

  // Поля добавляются по мере надобности: заголовок и тело нужны только запросам,
  // которые что-то отправляют.
  const init: RequestInit = { method }
  if (signal !== undefined) init.signal = signal
  if (body !== undefined) {
    init.headers = { 'Content-Type': 'application/json' }
    init.body = JSON.stringify(body)
  }

  try {
    response = await fetch(url, init)
  } catch (cause) {
    // Прерывание запроса — не ошибка сети: его инициировал сам клиент.
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause
    throw new ApiError(0, null, null)
  }

  if (!response.ok) throw await readErrorBody(response)

  const raw: unknown = await response.json().catch(() => null)
  const parsed = schema.safeParse(raw)

  if (!parsed.success) throw new ContractError(path, parsed.error.issues)

  return parsed.data
}
