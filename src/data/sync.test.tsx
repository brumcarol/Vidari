import { describe, expect, it, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setAdapter } from './index'
import { LocalDevAdapter } from './local-dev-adapter'
import { useTasks, useToggleTask } from '@/domain/hooks'

/** Garante que duas telas diferentes mostram o MESMO dado (sem cópias). */
function Screen({ label }: { label: string }) {
  const { tasks } = useTasks()
  const toggle = useToggleTask()
  const t = tasks[0]
  if (!t) return null
  return (
    <button onClick={() => toggle(t, t.status !== 'concluido')}>
      {label}: {t.status}
    </button>
  )
}

describe('integração entre telas', () => {
  let db: LocalDevAdapter
  beforeEach(async () => {
    localStorage.clear()
    db = new LocalDevAdapter(localStorage)
    setAdapter(db)
    await db.insert('tasks', { title: 'Teste', area: 'pendencias', status: 'pendente', position: 0 })
  })

  it('concluir no "Dashboard" atualiza "Pendências" e o banco', async () => {
    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <Screen label="Dashboard" />
        <Screen label="Pendências" />
      </QueryClientProvider>,
    )
    await userEvent.click(await screen.findByText('Dashboard: pendente'))
    await waitFor(() => expect(screen.getByText('Pendências: concluido')).toBeInTheDocument())
    const [saved] = await db.list('tasks')
    expect(saved!.status).toBe('concluido')
    expect(saved!.completedAt).toBeTruthy()
  })
})
