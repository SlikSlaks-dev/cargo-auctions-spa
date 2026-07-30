/**
 * Настройки мок-окружения.
 */

/**
 * Базовый путь берётся из `shared/api`, а не объявляется здесь: если клиент и мок
 * разойдутся в нём, это проявится как тихие 404 без единой ошибки в коде.
 */
export { API_BASE_URL as API_BASE } from '@/shared/api/config'

/** Фиксированный сид: набор данных обязан быть одинаковым при каждом запуске. */
export const SEED = 20_260_730

/**
 * Текущий пользователь.
 *
 * `securitySchemes` в контракте отсутствует, хотя 401 описан как «недействителен
 * Bearer-токен». При этом от личности пользователя зависят `trading.your`, `is_bidder`,
 * `BetItem.place`, `is_win` и `status_mobile`. Поэтому мок объявляет пользователя
 * константой и последовательно вычисляет от неё все «свои» поля — иначе после
 * установки ставки состояние разъедется.
 */
export const CURRENT_USER = {
  subscriberId: 8801,
  organizationId: 9101,
  organizationInn: '5003001122',
  organizationName: 'ООО «Перевозчик Плюс»',
  contactName: 'Соколов А. В.',
  contactPhone: '+7 916 000-11-22',
} as const

/** Ставка НДС для пересчёта цен «с НДС» ↔ «без НДС». */
export const VAT_RATE = 0.2

/** Код валюты, ISO 4217 numeric — в контракте строкой. */
export const CURRENCY_CODE = '643'

/** Искусственная задержка ответа, чтобы skeleton-состояния были видны глазами. */
export const LATENCY_MS = { min: 180, max: 520 } as const

/**
 * В тестах задержка выключена: она проверяет глаза человека, а не поведение кода,
 * и стоила бы секунд на каждый интеграционный тест.
 */
export const USE_LATENCY = import.meta.env.MODE !== 'test'

/** Дефолты пагинации: контракт их не задаёт. */
export const PAGINATION = { page: 1, perPage: 20, maxPerPage: 100 } as const
