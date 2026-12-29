import { Component, useEffect, useState, type ReactNode } from 'react'
import { Button } from '@/design-system/components/Button'
import { isStalePart, mayRetry, openFresh } from './recover'

/** Decidido uma vez por abertura do app: a tela de erro pode ser montada mais de uma vez para a mesma falha. */
let retry: boolean | undefined

/** Quando uma página não abre: tenta a versão nova sozinha; se continuar, mostra o motivo e dois caminhos. */
export function ErrorScreen({ error }: { error: unknown }) {
  const [trying] = useState(() => isStalePart(error) && (retry ??= mayRetry()))
  useEffect(() => {
    if (trying) void openFresh()
  }, [trying])
  if (trying) return <p role="status" className="m-0 p-8 text-center text-muted">Abrindo a versão nova…</p>
  return (
    <div role="alert" className="mx-auto my-12 flex max-w-md flex-col items-center gap-3 p-6 text-center">
      <h1 className="m-0 font-display text-2xl">Esta página não abriu</h1>
      <p className="m-0 text-muted">O que você escreveu continua guardado.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => void openFresh()}>Abrir de novo</Button>
        <Button variant="secondary" onClick={() => window.location.assign('/')}>Ir para o Início</Button>
      </div>
      <p className="m-0 mt-3 break-words text-sm text-muted">Motivo: {(error instanceof Error ? error.message : String(error)).slice(0, 300)}</p>
    </div>
  )
}

/** O mesmo para erros fora das páginas (entrada, menu). */
export class AppBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown }
  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error('erro desconhecido') }
  }
  render() {
    return this.state.error ? <ErrorScreen error={this.state.error} /> : this.props.children
  }
}
