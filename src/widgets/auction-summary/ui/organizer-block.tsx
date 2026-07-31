import type { AuctionDetailVm } from '@/entities/auction/model/auction-detail.vm'
import { formatInnKpp } from '@/shared/lib/format'
import { Card } from '@/shared/ui/card'
import { DataList, DataRow } from '@/shared/ui/data-list'

/**
 * Организатор и контакты.
 *
 * Контакты закрываются флагом `hide_points_address_and_contacts`, а сам организатор
 * остаётся виден: признака `is_hide_organization` в детальной нет — он существует
 * только в списке, — и скрывать название компании по флагу про адреса значило бы
 * додумывать за контракт.
 */
export function OrganizerBlock({ auction }: { auction: AuctionDetailVm }) {
  const { organizer, contacts, restrictions } = auction

  return (
    <Card title="Организатор">
      <DataList>
        <DataRow label="Организация" wide>
          {organizer.name}
        </DataRow>
        <DataRow label="ИНН / КПП">
          {organizer.inn === null ? undefined : formatInnKpp(organizer.inn, organizer.kpp)}
        </DataRow>
        <DataRow label="Код абонента">{organizer.subscriberCode}</DataRow>
      </DataList>

      <h3 className="mt-5 mb-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">
        Контакты
      </h3>

      {restrictions.hideContacts ? (
        <p className="text-sm text-slate-500">Контакты скрыты организатором</p>
      ) : contacts.length === 0 ? (
        <p className="text-sm text-slate-500">Контакты не указаны</p>
      ) : (
        <ul className="space-y-2">
          {contacts.map((contact, index) => (
            <li key={`${contact.name ?? 'contact'}-${String(index)}`} className="text-sm">
              <p className="font-medium text-slate-900">{contact.name ?? 'Без имени'}</p>
              <p className="text-slate-600">
                {[contact.phone, contact.workPhone, contact.email]
                  .filter((part) => part !== null)
                  .join(' · ')}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
