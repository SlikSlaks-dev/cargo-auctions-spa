import { z } from 'zod'

import type { components } from './generated'
import type { Assignable, Expect } from '../lib/type-assert'

/**
 * Разбор ошибочных ответов.
 *
 * Контракт описывает два тела ошибки и переиспользует их на всех эндпоинтах:
 * `ProblemDetail` для 401, 404 и 503 и `ValidationProblem` для 422. Оба разбираются
 * строго — в отличие от списка, здесь `required` объявлен и его есть смысл соблюдать:
 * если ошибка пришла не в том формате, показывать пользователю нечего, и об этом
 * лучше знать явно.
 *
 * Отдельно важен `ValidationError.field`: путь к полю в snake_case, вложенные через
 * точку. Это то, что форма ставки перекладывает в `setError` React Hook Form, поэтому
 * поле обязательное и здесь, и в контракте.
 */

export const problemDetailSchema = z.object({
  code: z.string(),
  title: z.string(),
  message: z.string(),
  trace_id: z.string().nullable().optional(),
})

export const validationErrorSchema = z.object({
  field: z.string(),
  message: z.string(),
  code: z.string().nullable().optional(),
})

export const validationProblemSchema = z.object({
  code: z.string(),
  title: z.string(),
  message: z.string(),
  trace_id: z.string().nullable().optional(),
  errors: z.array(validationErrorSchema),
})

export type ProblemDetailDto = z.infer<typeof problemDetailSchema>
export type ValidationProblemDto = z.infer<typeof validationProblemSchema>
export type ValidationErrorDto = z.infer<typeof validationErrorSchema>

export type _ProblemAcceptsContract = Expect<
  Assignable<components['schemas']['ProblemDetail'], ProblemDetailDto>
>
export type _ValidationAcceptsContract = Expect<
  Assignable<components['schemas']['ValidationProblem'], ValidationProblemDto>
>

/** Отличает ошибку валидации от прочих: у неё есть список полей. */
export function isValidationProblem(value: unknown): value is ValidationProblemDto {
  return validationProblemSchema.safeParse(value).success
}
