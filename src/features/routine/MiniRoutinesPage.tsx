import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, Pencil, Plus } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection, useUpdate } from '@/data/hooks'
import type { MiniRoutine } from '@/domain/entities'
import { durationLabel, miniStepCount, stepTree } from '@/domain/mini-routines'
import { pillarVar, PILLARS } from '@/domain/pillars'
import { matchesItem } from '@/lib/search'
import { SearchBox } from '../common/SearchBox'
import { useMiniDialog } from './miniBox'
import { MiniChecklist, useMiniDone } from './miniDone'

const EMPTY: never[] = []

/** Onde cada mini rotina é usada: atividades da rotina e outras mini rotinas. */
export function useMiniUsage() {
  const blocks = useCollection('routine_blocks').data ?? EMPTY
  const minis = useCollection('mini_routines').data ?? EMPTY
  return (id: string) => ({
    blocks: blocks.filter((b) => (b.steps ?? []).some((s) => s.miniId === id)),
    minis: minis.filter((m) => m.steps.some((s) => s.miniId === id)),
  })
}

export const miniColor = (m: Pick<MiniRoutine, 'pillar'> | null | undefined) => (m?.pillar ? pillarVar(m.pillar) : 'var(--v-brand)')
export const miniMinutes = (m: MiniRoutine, minis: MiniRoutine[]) => stepTree([{ id: 'x', title: '', miniId: m.id }], minis)[0]?.minutes ?? 0

/** As mini rotinas em cartões, com o que já fez hoje, para organizar e criar mais (em Calendário › Montar a rotina desde 22/12). */
export function MiniRoutinesSection() {
  const minis = useCollection('mini_routines').data ?? EMPTY
  const update = useUpdate('mini_routines')
  const navigate = useNavigate()
  const usage = useMiniUsage()
  const dialog = useMiniDialog((x) => x.open)
  const [q, setQ] = useState('')
  const sorted = [...minis].sort((a, b) => a.position - b.position)
  const shown = sorted.filter((m) => matchesItem(m, q, m.pillar ? PILLARS[m.pillar].name : null))
  const open = (id: string) => navigate({ to: '/ver/$tipo/$id', params: { tipo: 'mini', id } } as never)
  // trocar de lugar com a vizinha (na ordem completa, não só nas que aparecem na busca)
  const move = (m: MiniRoutine, d: -1 | 1) => {
    const i = sorted.findIndex((x) => x.id === m.id)
    const other = sorted[i + d]
    if (!other) return
    const a = m.position === other.position ? other.position + d : other.position
    update.mutate({ id: m.id, patch: { position: a } })
    update.mutate({ id: other.id, patch: { position: m.position } })
  }
  return (
    <section id="mini-rotinas" className="card wk-minis" aria-label="Mini rotinas">
      <header className="wk-minis-head">
        <div>
          <h2 className="card-title m-0">Mini rotinas</h2>
          <p className="m-0 text-xs text-muted">Conjuntos de passos que se repetem. Crie uma vez e ponha nos dias pela lista “Para encaixar”, ou dentro de uma atividade.</p>
        </div>
        {minis.length > 3 && <SearchBox className="tb-search" value={q} onChange={setQ} label="Buscar nas mini rotinas" />}
        <Button size="sm" onClick={() => dialog()}>
          <Plus /> Mini rotina
        </Button>
      </header>
        <ul className="mini-cards" aria-label="Suas mini rotinas">
          {shown.map((m) => {
            const i = sorted.findIndex((x) => x.id === m.id)
            const u = usage(m.id)
            const where = u.blocks.length + u.minis.length
            return (
              <li key={m.id} className="mini-card" style={{ '--c': miniColor(m) } as React.CSSProperties}>
                <header>
                  <button type="button" className="mini-card-title" onClick={() => open(m.id)}>
                    {m.title}
                  </button>
                  <span className="mini-card-acts">
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir ${m.title}`} disabled={i === 0} onClick={() => move(m, -1)}>
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer ${m.title}`} disabled={i === sorted.length - 1} onClick={() => move(m, 1)}>
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar ${m.title}`} onClick={() => dialog({ id: m.id })}>
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </span>
                </header>
                <MiniChecklist mini={m} minis={minis} compact />
                <MiniCardFoot mini={m} minis={minis} where={where} />
              </li>
            )
          })}
          {!q && (
            <li>
              <button type="button" className="mini-card is-add" onClick={() => dialog()}>
                <Plus aria-hidden /> Nova mini rotina
              </button>
            </li>
          )}
        </ul>
        {q && !shown.length && <p className="m-0 text-sm text-muted">Nenhuma mini rotina com “{q}”.</p>}
    </section>
  )
}

function MiniCardFoot({ mini, minis, where }: { mini: MiniRoutine; minis: MiniRoutine[]; where: number }) {
  const d = useMiniDone(mini, minis)
  return (
    <footer>
      <span>{[`${miniStepCount(mini, minis)} passos`, durationLabel(miniMinutes(mini, minis))].filter(Boolean).join(' · ')}</span>
      <span>{d.count > 0 ? `${d.count} de ${d.total} feitos hoje` : where ? `em ${where} ${where === 1 ? 'lugar' : 'lugares'}` : 'ainda não usada'}</span>
    </footer>
  )
}
