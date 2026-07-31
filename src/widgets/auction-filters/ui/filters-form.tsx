import { useId, useState } from 'react'

import {
  countActiveFilters,
  EMPTY_FILTERS,
  FILTER_AUCTION_STATUSES,
  FILTER_AUCTION_TYPES,
  FILTER_TRADING_STATUSES,
  type AuctionListFilters,
} from '@/entities/auction/model/list-filters'
import { CITIES } from '@/shared/config/cities'
import {
  AUCTION_STATUS_LABEL,
  AUCTION_TYPE_LABEL,
  TRADING_STATUS_LABEL,
} from '@/shared/contract/enums'
import { Button } from '@/shared/ui/button'
import { Checkbox, ToggleChip } from '@/shared/ui/checkbox'
import { Field, FieldGroup } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import { Select } from '@/shared/ui/select'

import {
  fromDraft,
  isRangeInverted,
  toDraft,
  toggleValue,
  type FiltersDraft,
} from '../model/filters-draft'

/**
 * Форма фильтров.
 *
 * Значения применяются по кнопке, а не по каждому нажатию клавиши. Причина —
 * не вкус: фильтры лежат в адресе, а адрес — это история браузера. Применение
 * на лету означало бы либо запись в историю на каждый символ номера заявки, либо
 * `replace` и потерю возможности вернуться кнопкой «назад» к предыдущему набору
 * фильтров. Задержка (debounce) убирает первое, но не второе, и добавляет
 * состояние «введено, но ещё не применено», невидимое пользователю.
 *
 * Источник правды — адрес; форма держит черновик и синхронизируется с ним, когда
 * адрес меняется снаружи: кнопкой «назад», ссылкой, сбросом из пустого состояния.
 */
export type FiltersFormProps = {
  value: AuctionListFilters
  onApply: (next: AuctionListFilters) => void
  /** Вызывается после применения — мобильная шторка на этом закрывается. */
  onApplied?: () => void
  className?: string
}

export function FiltersForm({ value, onApply, onApplied, className }: FiltersFormProps) {
  const [draft, setDraft] = useState(() => toDraft(value))

  /**
   * Синхронизация черновика с адресом сравнением с предыдущим значением, а не
   * эффектом: эффект перерисовал бы форму дважды — сначала со старым черновиком,
   * потом с новым, и на медленном устройстве это видно как мигание полей.
   */
  const [appliedValue, setAppliedValue] = useState(value)
  if (appliedValue !== value) {
    setAppliedValue(value)
    setDraft(toDraft(value))
  }

  const id = useId()
  const activeCount = countActiveFilters(value)

  const patch = (fields: Partial<FiltersDraft>) => {
    setDraft((prev) => ({ ...prev, ...fields }))
  }

  const priceInverted = isRangeInverted(draft.price_from, draft.price_to)
  const datesInverted = isRangeInverted(draft.load_date_from, draft.load_date_to)

  return (
    <form
      className={className}
      onSubmit={(event) => {
        event.preventDefault()
        onApply(fromDraft(draft))
        onApplied?.()
      }}
      onReset={(event) => {
        event.preventDefault()
        setDraft(toDraft({}))
        onApply(EMPTY_FILTERS)
        onApplied?.()
      }}
    >
      <div className="space-y-5">
        <Field label="Номер заявки" htmlFor={`${id}-cargo-num`}>
          <Input
            id={`${id}-cargo-num`}
            value={draft.cargo_num}
            inputMode="numeric"
            placeholder="00000001059"
            onChange={(event) => {
              patch({ cargo_num: event.target.value })
            }}
          />
        </Field>

        {/* Города — в столбик: названия длинные, и в колонке шириной 280 px пара
            выпадающих списков обрезает и «Санкт-Петербург», и «Нижний Новгород». */}
        <div className="grid gap-3">
          <Field label="Погрузка" htmlFor={`${id}-load-city`}>
            <Select
              id={`${id}-load-city`}
              value={draft.load_city}
              onChange={(event) => {
                patch({ load_city: event.target.value })
              }}
            >
              <option value="">Любой город</option>
              {CITIES.map((city) => (
                <option key={city.gcId} value={city.name}>
                  {city.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Выгрузка" htmlFor={`${id}-unload-city`}>
            <Select
              id={`${id}-unload-city`}
              value={draft.unload_city}
              onChange={(event) => {
                patch({ unload_city: event.target.value })
              }}
            >
              <option value="">Любой город</option>
              {CITIES.map((city) => (
                <option key={city.gcId} value={city.name}>
                  {city.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field
          label="Дата погрузки"
          htmlFor={`${id}-load-date-from`}
          hint={
            datesInverted ? (
              <span className="text-red-700">
                Начало периода позже конца — фильтр не применится
              </span>
            ) : undefined
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <Input
              id={`${id}-load-date-from`}
              type="date"
              aria-label="Дата погрузки с"
              value={draft.load_date_from}
              onChange={(event) => {
                patch({ load_date_from: event.target.value })
              }}
            />
            <Input
              type="date"
              aria-label="Дата погрузки по"
              value={draft.load_date_to}
              onChange={(event) => {
                patch({ load_date_to: event.target.value })
              }}
            />
          </div>
        </Field>

        <Field
          label="Текущая цена, ₽"
          htmlFor={`${id}-price-from`}
          hint={
            priceInverted ? (
              <span className="text-red-700">«От» больше «до» — фильтр не применится</span>
            ) : undefined
          }
        >
          <div className="grid grid-cols-2 gap-3">
            <Input
              id={`${id}-price-from`}
              type="number"
              min={0}
              step={1000}
              inputMode="numeric"
              placeholder="от"
              aria-label="Цена от"
              value={draft.price_from}
              onChange={(event) => {
                patch({ price_from: event.target.value })
              }}
            />
            <Input
              type="number"
              min={0}
              step={1000}
              inputMode="numeric"
              placeholder="до"
              aria-label="Цена до"
              value={draft.price_to}
              onChange={(event) => {
                patch({ price_to: event.target.value })
              }}
            />
          </div>
        </Field>

        <FieldGroup label="Тип аукциона">
          <div className="flex flex-wrap gap-2">
            {FILTER_AUCTION_TYPES.map((type) => (
              <ToggleChip
                key={type}
                label={AUCTION_TYPE_LABEL[type]}
                checked={draft.auc_type.includes(type)}
                onChange={(event) => {
                  patch({ auc_type: toggleValue(draft.auc_type, type, event.target.checked) })
                }}
              />
            ))}
          </div>
        </FieldGroup>

        <FieldGroup label="Статус аукциона">
          <div className="flex flex-wrap gap-2">
            {FILTER_AUCTION_STATUSES.map((status) => (
              <ToggleChip
                key={status}
                label={AUCTION_STATUS_LABEL[status]}
                checked={draft.auction_status.includes(status)}
                onChange={(event) => {
                  patch({
                    auction_status: toggleValue(draft.auction_status, status, event.target.checked),
                  })
                }}
              />
            ))}
          </div>
        </FieldGroup>

        <FieldGroup label="Мой торговый статус">
          <div className="flex flex-wrap gap-2">
            {FILTER_TRADING_STATUSES.map((status) => (
              <ToggleChip
                key={status}
                label={TRADING_STATUS_LABEL[status]}
                checked={draft.my_status.includes(status)}
                onChange={(event) => {
                  patch({ my_status: toggleValue(draft.my_status, status, event.target.checked) })
                }}
              />
            ))}
          </div>
        </FieldGroup>

        <div className="space-y-2">
          <Checkbox
            label="Доступен для ставки"
            checked={draft.is_available}
            onChange={(event) => {
              patch({ is_available: event.target.checked })
            }}
          />
          <Checkbox
            label="Я участвую в торгах"
            checked={draft.is_bidder}
            onChange={(event) => {
              patch({ is_bidder: event.target.checked })
            }}
          />
        </div>
      </div>

      <div className="mt-6 flex gap-2">
        <Button type="submit" className="flex-1">
          Показать
        </Button>
        <Button type="reset" variant="secondary" disabled={activeCount === 0}>
          Сбросить
        </Button>
      </div>
    </form>
  )
}
