import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { router } from './router'
import { AuthGate } from '@/features/auth/AuthGate'
import { connectWriteQueue } from '@/data/write-queue'
import { UpdatePrompt } from './shell/UpdatePrompt'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: true },
    mutations: { retry: 0 },
  },
})
connectWriteQueue(queryClient)

export { queryClient }

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthGate>
        <RouterProvider router={router} />
      </AuthGate>
      {/* fora do login: o app fica instalável e recebe atualizações já na tela de entrada */}
      <UpdatePrompt />
    </QueryClientProvider>
  )
}
