import { RouterProvider } from '@tanstack/react-router'

import { AppProviders } from './providers/app-providers'
import { queryClient, router } from './runtime'

export function App() {
  return (
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>
  )
}
