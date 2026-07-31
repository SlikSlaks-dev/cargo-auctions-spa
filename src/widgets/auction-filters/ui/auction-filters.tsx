import { useEffect, useRef } from 'react'

import { countActiveFilters, type AuctionListFilters } from '@/entities/auction/model/list-filters'
import { Button } from '@/shared/ui/button'

import { useFiltersDrawer } from '../model/drawer-store'
import { FiltersForm } from './filters-form'

/**
 * Панель фильтров.
 *
 * Одна и та же форма показывается двумя способами: на широком экране — колонкой
 * слева от списка, на узком — шторкой поверх содержимого. Форма при этом ровно одна,
 * а не две вёрстки с общей логикой: расходящиеся наборы полей на разных экранах —
 * самый частый способ потерять фильтр на мобильном.
 */
export type AuctionFiltersProps = {
  value: AuctionListFilters
  onApply: (next: AuctionListFilters) => void
}

export function AuctionFilters({ value, onApply }: AuctionFiltersProps) {
  const isOpen = useFiltersDrawer((state) => state.isOpen)
  const close = useFiltersDrawer((state) => state.close)

  return (
    <>
      <aside className="hidden lg:block">
        {/* Панель выше экрана на невысоких мониторах, поэтому прокручивается сама:
            иначе «липкая» колонка упирается в верх окна и кнопка «Показать»
            становится недостижимой — прокрутка страницы её уже не поднимает. */}
        <div className="sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">Фильтры</h2>
          <FiltersForm value={value} onApply={onApply} />
        </div>
      </aside>

      {isOpen && (
        <FiltersDrawer onClose={close}>
          <FiltersForm value={value} onApply={onApply} onApplied={close} />
        </FiltersDrawer>
      )}
    </>
  )
}

/** Кнопка открытия шторки. Живёт в шапке списка, поэтому вынесена отдельно от панели. */
export function FiltersTrigger({ value }: { value: AuctionListFilters }) {
  const open = useFiltersDrawer((state) => state.open)
  const activeCount = countActiveFilters(value)

  return (
    <Button variant="secondary" size="sm" className="lg:hidden" onClick={open}>
      Фильтры
      {activeCount > 0 && (
        <span className="tabular rounded-full bg-slate-900 px-1.5 text-xs text-white">
          {activeCount}
        </span>
      )}
    </Button>
  )
}

/**
 * Шторка. Написана руками, а не взята из библиотеки диалогов: нужны ровно три вещи —
 * закрытие по Esc, закрытие по нажатию на подложку и фокус внутри панели.
 *
 * Полноценная ловушка фокуса здесь сознательно не строится: это единственное модальное
 * место в приложении на узком экране, и подмена нативного `<dialog>` собственной
 * реализацией ради него потребовала бы больше кода, чем весь фильтр.
 */
function FiltersDrawer({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', onKeyDown)
    // Прокрутка страницы под шторкой уводит список из-под пальца при скролле формы.
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex lg:hidden">
      <button
        type="button"
        aria-label="Закрыть фильтры"
        className="absolute inset-0 bg-slate-900/40"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Фильтры"
        tabIndex={-1}
        className="relative ml-auto flex h-full w-full max-w-sm flex-col bg-white shadow-xl outline-none"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Фильтры</h2>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Закрыть
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  )
}
