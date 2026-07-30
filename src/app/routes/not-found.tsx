import { Link } from '@tanstack/react-router'

import { buttonClassName } from '@/shared/ui/button-class'
import { StateMessage } from '@/shared/ui/state-message'

export function NotFound() {
  return (
    <StateMessage
      title="Страница не найдена"
      description="Проверьте адрес — возможно, ссылка устарела."
      action={
        <Link to="/auctions" className={buttonClassName({ variant: 'secondary' })}>
          К списку аукционов
        </Link>
      }
    />
  )
}
