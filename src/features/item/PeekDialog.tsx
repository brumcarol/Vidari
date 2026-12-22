import { useEffect, useRef, useState } from 'react'
import * as RD from '@radix-ui/react-dialog'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { ArrowRight, Maximize2, PanelRight, X } from 'lucide-react'
import { useCollection, useUpdate } from '@/data/hooks'
import { addDaysISO, todayISO } from '@/lib/format'
import { TitlePage } from '../watch/TitlePage'
import { BookPage } from '../books/BookPage'
import { ReadingPeek } from '../reading/ReadingDiaryPage'
import { HobbyPage } from '../hobbies/HobbyPage'
import { ItemView } from './ItemRoute'
import { CustomPropsPanel, WithItemProps } from '../common/customProps'
import { PeekContext, SideContext, usePeek, type PeekTarget } from './peek'
import { useOpenModes } from './openMode'
import { useSidePeekOpen } from '@/design-system/components/sidePeek'

const noop = () => {}

/**
 * A paginazinha: tocar em qualquer coisa abre ela primeiro, com o topo da página da coisa
 * (nome, fatos e ações). “Abrir página ›” leva para a página grande. No celular, sobe de baixo.
 */
export function PeekDialog() {
  const { target, close, open } = usePeek()
  const navigate = useNavigate()
  const href = useRouterState({ select: (s) => s.location.href })
  const path = useRouterState({ select: (s) => s.location.pathname })
  const { modeOf } = useOpenModes()
  // “Ao tocar, abrir:” da página (o lápis sempre abre a janela de editar; na lateral, ela vem do lado)
  const mode = target ? (target.como ?? modeOf(path)) : 'mini'
  const side = mode === 'lateral'
  const full = mode === 'grande' && !target?.edit
  const setSideFlag = useSidePeekOpen((s) => s.set)
  useEffect(() => {
    setSideFlag(!!target && side)
    return () => setSideFlag(false)
  }, [target, side, setSideFlag])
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
  const sheet = useRef<HTMLDivElement | null>(null)
  const [hidden, setHidden] = useState(false)
  // veio do lápis: toca no “Editar” da coisa e esconde a paginazinha enquanto a janela de editar está aberta;
  // quando ela fecha, a paginazinha fecha junto. Se “Editar” pergunta algo ali mesmo (ex.: só este dia ou todos?), a paginazinha aparece.
  const editKey = target?.edit ? `${target.tipo}:${target.id}:${target.data ?? ''}` : null
  useEffect(() => {
    if (!editKey) return setHidden(false)
    setHidden(true)
    let opened = false
    let tries = 0
    const count = () => Array.from(document.querySelectorAll('[role="dialog"]')).filter((d) => !d.classList.contains('peek-sheet')).length
    const base = count()
    const others = () => count() - base
    const obs = new MutationObserver(() => {
      if (others() > 0) opened = true
      else if (opened) close()
    })
    obs.observe(document.body, { childList: true, subtree: true })
    const tick = window.setInterval(() => {
      tries++
      const btn = sheet.current?.querySelector<HTMLButtonElement>('[data-edit]')
      if (btn && !opened) {
        btn.click()
        window.clearInterval(tick)
        window.setTimeout(() => {
          if (others() > 0) opened = true
          else setHidden(false)
        }, 250)
      } else if (tries > 40) {
        window.clearInterval(tick)
        setHidden(false)
      }
    }, 50)
    return () => {
      obs.disconnect()
      window.clearInterval(tick)
    }
  }, [editKey, close])
  const openFull = (t: PeekTarget) => {
    close()
    if (t.tipo === 'titulo') {
      const kind = titles?.find((x) => x.id === t.id)?.kind
      void navigate({ to: kind === 'serie' ? '/assistir/series' : '/assistir/filmes', search: { t: t.id } } as never)
    } else if (t.tipo === 'leitura') void navigate({ to: '/palavras/diario-de-leitura/meu-diario', search: { livro: t.id } } as never)
    else if (t.tipo === 'livro') void navigate({ to: '/biblioteca/livros', search: { b: t.id } } as never)
    else if (t.tipo === 'hobby') void navigate({ to: '/hobbies', search: { h: t.id } } as never)
    else void navigate({ to: '/ver/$tipo/$id', params: { tipo: t.tipo, id: t.id }, search: { ...(t.data ? { data: t.data } : {}), ...(t.aba ? { aba: t.aba } : {}) } } as never)
  }
  // “Página grande”: vai direto para ela
  useEffect(() => {
    if (target && full) openFull(target)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, full])
  if (full) return null
  return (
    <RD.Root open={!!target} onOpenChange={(o) => !o && close()}>
      <RD.Portal>
        <RD.Overlay className={hidden ? 'dialog-overlay is-peek-hidden' : 'dialog-overlay'} />
        <RD.Content ref={sheet} className={['peek-sheet', side && 'is-side', hidden && 'is-peek-hidden'].filter(Boolean).join(' ')} aria-describedby={undefined}>
          <RD.Title className="sr-only">{side ? 'Página lateral' : 'Paginazinha'}</RD.Title>
          {side && target && (
            <button type="button" className="peek-close peek-expand" aria-label="Abrir a página grande" title="Abrir a página grande" onClick={() => openFull(target)}>
              <Maximize2 />
            </button>
          )}
          <RD.Close className="peek-close" aria-label="Fechar">
            <X />
          </RD.Close>
          {target && (
            <PeekContext.Provider value={!side}>
            <SideContext.Provider value={side}>
              <div className={side ? 'item-sidepeek' : 'item-peek'}>
                <WithItemProps tipo={target.tipo} id={target.id}>
                  <PeekBody target={target} />
                  {!side && (
                    <div className="peek-props">
                      <CustomPropsPanel />
                    </div>
                  )}
                </WithItemProps>
              </div>
              <div className="peek-foot">
                {task && !task.recurrence && task.status !== 'concluido' && (
                  <button type="button" className="btn btn-secondary" onClick={postpone}>
                    Adiar 1 dia
                  </button>
                )}
                {!side && (
                  <button type="button" className="btn btn-secondary" onClick={() => open({ ...target, como: 'lateral' })} title="Abrir na página lateral">
                    <PanelRight aria-hidden /> Lateral
                  </button>
                )}
                <button type="button" className="btn btn-primary" onClick={() => openFull(target)}>
                  Abrir página <ArrowRight aria-hidden />
                </button>
              </div>
            </SideContext.Provider>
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
  if (target.tipo === 'leitura') return <ReadingPeek id={target.id} />
  if (target.tipo === 'hobby') return <HobbyPeek id={target.id} />
  return <ItemView tipo={target.tipo} id={target.id} search={{ data: target.data, aba: target.aba }} />
}

function TitlePeek({ id }: { id: string }) {
  const t = useCollection('titles').data?.find((x) => x.id === id)
  return t ? <WithItemProps tipo="titulo" id={t.id}><TitlePage title={t} onBack={noop} onFranchise={noop} /></WithItemProps> : <p className="item-empty">Carregando…</p>
}
function BookPeek({ id }: { id: string }) {
  const b = useCollection('books').data?.find((x) => x.id === id)
  return b ? <WithItemProps tipo="livro" id={b.id}><BookPage book={b} onBack={noop} /></WithItemProps> : <p className="item-empty">Carregando…</p>
}
function HobbyPeek({ id }: { id: string }) {
  const h = useCollection('hobbies').data?.find((x) => x.id === id)
  return h ? <WithItemProps tipo="hobby" id={h.id}><HobbyPage hobby={h} onBack={noop} /></WithItemProps> : <p className="item-empty">Carregando…</p>
}
