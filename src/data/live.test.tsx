import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { setAdapter } from './index'
import { LocalDevAdapter } from './local-dev-adapter'
import { useCollection } from './hooks'

function Row({ n }: { n: number }) {
  const q = useCollection('tasks')
  return <p>linha {n}: {q.data?.length ?? '…'}</p>
}

describe('escuta ao vivo', () => {
  it('muitas partes da tela lendo a mesma coleção abrem uma escuta só', async () => {
    localStorage.clear()
    const db = new LocalDevAdapter(localStorage)
    let opened = 0
    const subscribe = db.subscribe.bind(db)
    db.subscribe = (c, fn) => {
      opened++
      return subscribe(c, fn)
    }
    setAdapter(db)
    render(
      <QueryClientProvider client={new QueryClient()}>
        {Array.from({ length: 30 }, (_, i) => (
          <Row key={i} n={i} />
        ))}
      </QueryClientProvider>,
    )
    expect(await screen.findByText('linha 29: 0')).toBeInTheDocument()
    expect(opened).toBe(1)
  })
})
