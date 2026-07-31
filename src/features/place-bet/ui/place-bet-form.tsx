import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo } from 'react'
import { useForm } from 'react-hook-form'

import { ApiError, ContractError } from '@/shared/api/http'
import { suggestBetPrice, type BetBounds } from '@/shared/contract/bet-rules'
import { currencySymbol, formatMoney, NBSP } from '@/shared/lib/format'
import { showToast } from '@/shared/lib/toast-store'
import { Button } from '@/shared/ui/button'
import { Field } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'

import { usePlaceBetMutation } from '../api/place-bet-mutation'
import { createBetFormSchema, describeBounds, parsePriceInput } from '../model/bet-form-schema'

/**
 * Форма установки ставки.
 *
 * Клиентская проверка — не единственная: те же правила применяет мок и отвечает 422.
 * Совпадать они не обязаны, и это сознательно. Правило допустимой цены в контракте
 * отсутствует и реализовано по допущению, поэтому клиентская проверка — догадка,
 * а ответ сервера — источник правды. Отсюда разбор `errors[].field` по полям формы:
 * если бэкенд не согласен с догадкой, пользователь увидит именно его формулировку.
 */

export type PlaceBetFormProps = {
  auctionUuid: string
  bounds: BetBounds
  currencyCode: string | null
  onSuccess: () => void
}

/**
 * Путь поля из 422 в имя поля формы. Контракт отдаёт `errors[].field` в snake_case
 * и допускает точки для вложенности; у формы поле одно, поэтому всё, что не `price`,
 * показывается общим сообщением, а не теряется молча.
 */
function toFormField(field: string): 'price' | null {
  return field.split('.').pop() === 'price' ? 'price' : null
}

export function PlaceBetForm({ auctionUuid, bounds, currencyCode, onSuccess }: PlaceBetFormProps) {
  const schema = useMemo(() => createBetFormSchema(bounds), [bounds])
  const suggested = useMemo(() => suggestBetPrice(bounds), [bounds])
  const hints = useMemo(() => describeBounds(bounds), [bounds])

  const mutation = usePlaceBetMutation(auctionUuid)

  const form = useForm({
    resolver: zodResolver(schema),
    // Поле предзаполнено ближайшей допустимой ценой: в аукционе на понижение
    // посчитать её в уме — это `текущая − шаг`, и ошибиться здесь стоит дорого.
    defaultValues: { price: suggested === null ? '' : String(suggested) },
    mode: 'onSubmit',
  })

  const rootError = form.formState.errors.root?.message

  const onSubmit = form.handleSubmit((values) => {
    const price = parsePriceInput(values.price)
    // Схема уже отвергла бы нечисловой ввод; проверка нужна типам, а не логике.
    if (price === null) return

    mutation.mutate(
      { price },
      {
        onSuccess: () => {
          showToast({
            tone: 'success',
            title: 'Ставка принята',
            description: `${formatMoney(price, currencyCode)} — список и история обновлены`,
          })
          onSuccess()
        },

        onError: (error) => {
          if (error instanceof ApiError && error.isValidation) {
            // 422: раскладываем по полям. Сообщение сервера важнее клиентского —
            // правило ставки принадлежит серверу, а у нас лишь допущение о нём.
            for (const violation of error.validationErrors ?? []) {
              const field = toFormField(violation.field)
              if (field === null) {
                form.setError('root', { message: violation.message })
              } else {
                form.setError(field, { message: violation.message })
              }
            }
            return
          }

          const retryable = error instanceof ApiError && error.isRetryable
          const brokenContract = error instanceof ContractError

          showToast({
            tone: 'error',
            title: retryable ? 'Сервис не ответил' : 'Ставка не принята',
            description: brokenContract
              ? 'Ответ сервиса не соответствует контракту'
              : error.message,
            // Форма при этом не сбрасывается: повтор отправляет то же значение.
            action: retryable
              ? {
                  label: 'Повторить',
                  onClick: () => {
                    void onSubmit()
                  },
                }
              : undefined,
          })
        },
      },
    )
  })

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="space-y-4" noValidate>
      <Field
        label={`Ваша цена, ${currencySymbol(currencyCode)}`}
        htmlFor="bet-price"
        hint={
          form.formState.errors.price === undefined ? (
            hints.length > 0 ? (
              hints.join(' · ')
            ) : (
              'Границы цены сервис не сообщил — принимается любая цена больше нуля'
            )
          ) : (
            <span className="text-red-700">{form.formState.errors.price.message}</span>
          )
        }
      >
        <Input
          id="bet-price"
          type="number"
          inputMode="decimal"
          step="any"
          autoFocus
          aria-invalid={form.formState.errors.price !== undefined}
          {...form.register('price')}
        />
      </Field>

      <p className="text-xs text-slate-500">
        Цена вводится{NBSP}с{NBSP}НДС. Сумма без НДС считается сервисом и показывается в{NBSP}
        истории ставок.
      </p>

      {rootError !== undefined && (
        <p role="alert" className="text-sm text-red-700">
          {rootError}
        </p>
      )}

      <div className="flex gap-2">
        <Button type="submit" loading={mutation.isPending}>
          Подтвердить ставку
        </Button>
      </div>
    </form>
  )
}
