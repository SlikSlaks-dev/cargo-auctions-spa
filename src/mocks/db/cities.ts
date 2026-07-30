/**
 * Мок-справочник городов.
 *
 * Задание требует, чтобы фильтры `load_city` и `unload_city` выбирались «из мок-словаря
 * городов», но в контракте такого словаря нет — нет ни эндпоинта, ни схемы. Значит его
 * приходится придумать целиком, и это осознанная выдумка, а не догадка о контракте.
 *
 * `gcId` — идентификатор из фильтров `load_gc_id` / `unload_gc_id`. Контракт допускает
 * фильтрацию и по названию, и по идентификатору, но не описывает, как они соотносятся,
 * поэтому запрос отправляет оба значения одновременно.
 */
export type City = {
  gcId: number
  name: string
  fullName: string
  lat: number
  lon: number
}

export const CITIES: readonly City[] = [
  { gcId: 1, name: 'Москва', fullName: 'г. Москва', lat: 55.7558, lon: 37.6173 },
  {
    gcId: 2,
    name: 'Санкт-Петербург',
    fullName: 'г. Санкт-Петербург',
    lat: 59.9311,
    lon: 30.3609,
  },
  {
    gcId: 3,
    name: 'Казань',
    fullName: 'Республика Татарстан, г. Казань',
    lat: 55.7963,
    lon: 49.1088,
  },
  {
    gcId: 4,
    name: 'Екатеринбург',
    fullName: 'Свердловская обл., г. Екатеринбург',
    lat: 56.8389,
    lon: 60.6057,
  },
  {
    gcId: 5,
    name: 'Новосибирск',
    fullName: 'Новосибирская обл., г. Новосибирск',
    lat: 55.0084,
    lon: 82.9357,
  },
  {
    gcId: 6,
    name: 'Нижний Новгород',
    fullName: 'Нижегородская обл., г. Нижний Новгород',
    lat: 56.2965,
    lon: 43.9361,
  },
  {
    gcId: 7,
    name: 'Ростов-на-Дону',
    fullName: 'Ростовская обл., г. Ростов-на-Дону',
    lat: 47.2357,
    lon: 39.7015,
  },
  {
    gcId: 8,
    name: 'Краснодар',
    fullName: 'Краснодарский край, г. Краснодар',
    lat: 45.0355,
    lon: 38.9753,
  },
  {
    gcId: 9,
    name: 'Самара',
    fullName: 'Самарская обл., г. Самара',
    lat: 53.1959,
    lon: 50.1002,
  },
  {
    gcId: 10,
    name: 'Владивосток',
    fullName: 'Приморский край, г. Владивосток',
    lat: 43.1155,
    lon: 131.8855,
  },
]

const BY_GC_ID = new Map(CITIES.map((city) => [city.gcId, city]))

export function findCityByGcId(gcId: number): City | undefined {
  return BY_GC_ID.get(gcId)
}

/** Поиск по названию — регистронезависимый и по вхождению, как ведут себя реальные фильтры. */
export function matchesCityName(city: City, query: string): boolean {
  return city.name.toLowerCase().includes(query.trim().toLowerCase())
}
