import { useEffect, useRef } from 'react'
import * as RD from '@radix-ui/react-dialog'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { ArrowRight, X } from 'lucide-react'
import { useCollection, useUpdate } from '@/data/hooks'
import { addDaysISO, todayISO } from '@/lib/format'
import { TitlePage } from '../watch/TitlePage'
import { BookPage } from '../books/BookPage'
import { HobbyPage } from '../hobbies/HobbyPage'
import { ItemView } from './ItemRoute'
import { PeekContext, usePeek, type PeekTarget } from './peek'

const noop = () => {}

/**
 * A paginazinha: tocar em qualquer coisa abre ela primeiro, com o topo da página da coisa
 * (nome, fatos e ações). “Abrir página ›” leva para a página grande. No celular, sobe de baixo.
 */
export function PeekDialog() {
  const { target, close } = usePeek()
  const navigate = useNavigate()
  const href = useRouterState({ select: (s) => s.location.href })
  const first = useRef(href)
  // mudou de página (ex.: “Ver o dia”): a paginazinha fecha
  useEffect(() => {
    if (href !== first.current) close()
    first.current = href
  }, [href, close])
  const titles = useCollection('titles').data
  const tasks = useCollection('tasks').data
  const updateTask = useUpdate('tasks')
  const task = target?.tipo === 'tarefa' ? tasks?.find((t) => t.id === target.id) : undefined
  /** Adiar: passa o prazo para o dia seguinte (sem prazo, vai para amanhã). */
  const postpone = () => {
    if (!task) return
    const from = task.dueDate && task.dueDate > todayISO() ? task.dueDate : todayISO()
    updateTask.mutate({ id: task.id, patch: { dueDate: addDaysISO(from, 1) } })
  }
  const openFull = (t: PeekTarget) => {
    close()
    if (t.tipo === 'titulo') {
      const kind = titles?.find((x) => x.id === t.id)?.kind
      void navigate({ to: kind === 'serie' ? '/assistir/series' : '/assistir/filmes', search: { t: t.id } } as never)
    } else if (t.tipo === 'livro') void navigate({ to: '/biblioteca/livros', search: { b: t.id } } as never)
    else if (t.tipo === 'hobby') void navigate({ to: '/hobbies', search: { h: t.id } } as never)
    else void navigate({ to: '/ver/$tipo/$id', params: { tipo: t.tipo, id: t.id }, search: { ...(t.data ? { data: t.data } : {}), ...(t.aba ? { aba: t.aba } : {}) } } as never)
  }
  return (
    <RD.Root open={!!target} onOpenChange={(o) => !o && close()}>
      <RD.Portal>
        <RD.Overlay className="dialog-overlay" />
        <RD.Content className="peek-sheet" aria-describedby={undefined}>
          <RD.Title className="sr-only">Paginazinha</RD.Title>
          <RD.Close className="peek-close" aria-label="Fechar">
            <X />
          </RD.Close>
          {target && (
            <PeekContext.Provider value={true}>
              <div className="item-peek">
                <PeekBody target={target} />
              </div>
              <div className="peek-foot">
                {task && !task.recurrence && task.status !== 'concluido' && (
                  <button type="button" className="btn btn-secondary" onClick={postpone}>
                    Adiar 1 dia
                  </button>
                )}
                <button type="button" className="btn btn-primary" onClick={() => openFull(target)}>
                  Abrir página <ArrowRight aria-hidden />
                </button>
              </div>
            </PeekContext.Provider>
          )}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}

function PeekBody({ target }: { target: PeekTarget }) {
  if (target.tipo === 'titulo') return <TitlePeek id={target.id} />
  if (target.tipo === 'livro') return <BookPeek id={target.id} />
  if (target.tipo === 'hobby') return <HobbyPeek id={target.id} />
  return <ItemView tipo={target.tipo} id={target.id} search={{ data: target.data, aba: target.aba }} />
}

function TitlePeek({ id }: { id: string }) {
  const t = useCollection('titles').data?.find((x) => x.id === id)
  return t ? <TitlePage title={t} onBack={noop} onFranchise={noop} /> : <p className="item-empty">Carregando…</p>
}
function BookPeek({ id }: { id: string }) {
  const b = useCollection('books').data?.find((x) => x.id === id)
  return b ? <BookPage book={b} onBack={noop} /> : <p className="item-empty">Carregando…</p>
}
function HobbyPeek({ id }: { id: string }) {
  const h = useCollection('hobbies').data?.find((x) => x.id === id)
  return h ? <HobbyPage hobby={h} onBack={noop} /> : <p className="item-empty">Carregando…</p>
}
