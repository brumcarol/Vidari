import { useMemo, useState, type CSSProperties } from 'react'
import { ArrowLeftRight, Flag, Plus, Sparkles, Trash2 } from 'lucide-react'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { useInsert } from '@/data/hooks'
import type { VisualAnswer, VisualSnapshot } from '@/domain/entities'
import { todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import { usePreference } from '../prefs/usePreference'
import type { Stage } from './content/journey'
import { answerChanges, currentCycle, CYCLES_KEY, cyclesOf, EMPTY_CYCLES, questionsFromLines, revisitedStages, type CustomStage, type CyclesPref } from './journeyCycles'
import { buildSnapshot } from './Evolution'
import { answerSummary } from './Journey'
import { stageProgress } from './journeyState'
import { confirmDelete, useVisualNav } from './parts'
import type { Visual } from './useVisual'

const monthYear = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '').replace(' de ', ' ')
const CUSTOM_COLORS = ['#7a5c9e', '#3f7f6e', '#b0624a', '#4a6fa5', '#a0577a', '#8a7a3c']

export const useCycles = () => usePreference<CyclesPref>(CYCLES_KEY, EMPTY_CYCLES)

/** As respostas de agora, em frases curtas (o que fica guardado ao concluir um ciclo e o que se compara depois). */
export function summariesNow(stages: Stage[], map: Map<string, VisualAnswer>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const s of stages)
    for (const q of s.questions) {
      const a = map.get(q.id)
      if (a && a.choice !== 'pulei') out[q.id] = answerSummary(q, a)
    }
  return out
}

/** Os ciclos no alto da Jornada: os concluídos, o de agora (com o andamento) e o botão de começar outro. */
export function CyclesBar({ v, stages, map }: { v: Visual; stages: Stage[]; map: Map<string, VisualAnswer> }) {
  const nav = useVisualNav()
  const pref = useCycles()
  const today = todayISO()
  const cycles = cyclesOf(pref.value, v.answers, today)
  const cur = currentCycle(cycles)
  const done = cycles.filter((c) => c.end)
  const [dialog, setDialog] = useState<null | 'concluir' | 'descoberta' | 'comparar'>(null)
  const discoveries = (pref.value.discoveries ?? []).filter((d) => cur && d.cycle === cur.n)
  const revisited = cur ? (cur.n === 1 ? stages.filter((s) => stageProgress(s, map).complete).length : revisitedStages(stages, v.answers, cur.start).size) : 0
  const snapOf = (id?: string | null) => v.snapshots.find((s) => s.id === id)
  const startNew = () => {
    const last = cycles[cycles.length - 1]
    pref.save({ cycles: [...cycles, { n: (last?.n ?? 0) + 1, start: today }] })
  }
  return (
    <section className="vi-cycles" aria-label="Ciclos da jornada">
      <ol className="vi-cyc-list">
        {done.map((c) => {
          const d = (snapOf(c.snapshotId)?.data ?? {}) as { profile?: { text: string }[] }
          return (
            <li key={c.n} className="vi-cyc">
              <span className="vi-cyc-cap">Ciclo {c.n} · concluído</span>
              <b>{monthYear(c.start) === monthYear(c.end!) ? monthYear(c.start) : `${monthYear(c.start)} – ${monthYear(c.end!)}`}</b>
              {(d.profile ?? []).length > 0 && <span className="vi-cyc-sub">{d.profile!.slice(0, 3).map((t) => t.text).join(' · ')}</span>}
              {c.snapshotId && snapOf(c.snapshotId) && (
                <button type="button" className="vi-cyc-link" onClick={() => nav.go('evolucao', { id: c.snapshotId! })}>
                  Ver o registro do ciclo {c.n}
                </button>
              )}
            </li>
          )
        })}
        {cur ? (
          <li className="vi-cyc is-on">
            <span className="vi-cyc-cap">Ciclo {cur.n} · em andamento</span>
            <b>Desde {monthYear(cur.start)}</b>
            <span className="vi-cyc-sub">
              {revisited} de {stages.length} etapas {cur.n === 1 ? 'feitas' : 'revisitadas'}
              {discoveries.length > 0 && ` · ${discoveries.length} ${discoveries.length === 1 ? 'descoberta' : 'descobertas'}`}
            </span>
            <div className="vi-progress" role="progressbar" aria-label={`Andamento do ciclo ${cur.n}`} aria-valuenow={revisited} aria-valuemin={0} aria-valuemax={stages.length}>
              <i style={{ width: `${stages.length ? (revisited / stages.length) * 100 : 0}%` }} />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => setDialog('descoberta')}>
                <Sparkles className="h-3.5 w-3.5" aria-hidden /> Descoberta
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDialog('concluir')}>
                <Flag className="h-3.5 w-3.5" aria-hidden /> Concluir o ciclo {cur.n}
              </Button>
            </div>
          </li>
        ) : (
          <li className="vi-cyc is-next">
            <button type="button" className="vi-cyc-new" onClick={startNew}>
              <b>
                <Plus className="inline h-4 w-4" aria-hidden /> Começar novo ciclo
              </b>
              <span className="vi-cyc-sub">quando quiser rever tudo; as respostas continuam e você muda o que quiser</span>
            </button>
          </li>
        )}
      </ol>
      {(done.length > 0 || discoveries.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {done.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setDialog('comparar')}>
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden /> O que mudou desde o ciclo {done[done.length - 1]!.n}
            </Button>
          )}
          {discoveries.length > 0 && <Discoveries cycle={cur!.n} />}
        </div>
      )}
      {dialog === 'concluir' && cur && <ConcludeDialog v={v} n={cur.n} stages={stages} map={map} onClose={() => setDialog(null)} />}
      {dialog === 'descoberta' && cur && <DiscoveryDialog n={cur.n} onClose={() => setDialog(null)} />}
      {dialog === 'comparar' && done.length > 0 && <CompareDialog v={v} stages={stages} map={map} onClose={() => setDialog(null)} />}
    </section>
  )
}

function Discoveries({ cycle }: { cycle: number }) {
  const pref = useCycles()
  const list = (pref.value.discoveries ?? []).filter((d) => d.cycle === cycle)
  return (
    <details className="vi-cyc-disc">
      <summary>Descobertas deste ciclo ({list.length})</summary>
      <ul>
        {list.map((d) => (
          <li key={d.id}>
            <small className="text-muted">{d.date.split('-').reverse().join('/')}</small>
            <span className="min-w-0 flex-1">{d.text}</span>
            <button type="button" className="icon-btn" aria-label={`Apagar a descoberta: ${d.text}`} onClick={() => confirmDelete('esta descoberta') && pref.save({ discoveries: (pref.value.discoveries ?? []).filter((x) => x.id !== d.id) })}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </details>
  )
}

function DiscoveryDialog({ n, onClose }: { n: number; onClose: () => void }) {
  const pref = useCycles()
  const [text, setText] = useState('')
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Nova descoberta" description={`Algo que você percebeu sobre o seu estilo neste ciclo (${n}). Fica guardado com a data.`}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          pref.save({ discoveries: [...(pref.value.discoveries ?? []), { id: newId(), date: todayISO(), text: text.trim(), cycle: n }] })
          onClose()
        }}
      >
        <TextArea label="O que você descobriu" value={text} rows={3} maxLength={1000} required onChange={(e) => setText(e.target.value)} placeholder="Ex.: cores mais fechadas me deixam mais confiante" />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit">Guardar</Button>
        </div>
      </form>
    </Dialog>
  )
}

function ConcludeDialog({ v, n, stages, map, onClose }: { v: Visual; n: number; stages: Stage[]; map: Map<string, VisualAnswer>; onClose: () => void }) {
  const pref = useCycles()
  const ins = useInsert('visual_snapshots')
  const [note, setNote] = useState('')
  const answers = useMemo(() => summariesNow(stages, map), [stages, map])
  const count = Object.keys(answers).length
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Concluir o ciclo ${n}`} description="Concluir guarda como tudo está hoje. Nada é apagado: a jornada continua e o próximo ciclo começa quando você quiser.">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          const today = todayISO()
          const data = { ...buildSnapshot(v), cycle: n, answers }
          const snapshotId = ins.mutate({ title: `Ciclo ${n} da jornada`, date: today, note: note.trim() || null, data, favorite: false })
          const cycles = cyclesOf(pref.value, v.answers, today).map((c) => (c.n === n ? { ...c, end: today, snapshotId } : c))
          pref.save({ cycles })
          onClose()
        }}
      >
        <TextArea label="Como foi este ciclo? (opcional)" value={note} rows={3} maxLength={8000} onChange={(e) => setNote(e.target.value)} />
        <p className="m-0 text-sm text-muted">Vai junto: {count} respostas, o seu perfil, estilos marcados, paletas e favoritos. O registro também aparece em Minha evolução.</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit">Concluir o ciclo {n}</Button>
        </div>
      </form>
    </Dialog>
  )
}

/** “O que mudou desde o ciclo N”: as respostas guardadas naquele ciclo e as de agora, lado a lado. */
function CompareDialog({ v, stages, map, onClose }: { v: Visual; stages: Stage[]; map: Map<string, VisualAnswer>; onClose: () => void }) {
  const pref = useCycles()
  const done = cyclesOf(pref.value, v.answers, todayISO()).filter((c) => c.end)
  const [n, setN] = useState(done[done.length - 1]!.n)
  const cycle = done.find((c) => c.n === n)!
  const snap: VisualSnapshot | undefined = v.snapshots.find((s) => s.id === cycle.snapshotId)
  const before = ((snap?.data as { answers?: Record<string, string> } | undefined)?.answers ?? {}) as Record<string, string>
  const changes = answerChanges(before, summariesNow(stages, map))
  const where = new Map(stages.flatMap((s) => s.questions.map((q) => [q.id, { stage: s, prompt: q.prompt }] as const)))
  const groups = stages.map((s) => ({ s, items: changes.filter((c) => where.get(c.question)?.stage.key === s.key) })).filter((g) => g.items.length)
  const lost = changes.filter((c) => !where.has(c.question))
  const disc = (pref.value.discoveries ?? []).filter((d) => d.cycle > n)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`O que mudou desde o ciclo ${n}`} description={`Respostas guardadas em ${cycle.end!.split('-').reverse().join('/')} e as de agora.`}>
      <div className="flex flex-col gap-3">
        {done.length > 1 && (
          <div className="vi-cyc-pick" role="radiogroup" aria-label="Comparar com o ciclo">
            {done.map((c) => (
              <button key={c.n} type="button" role="radio" aria-checked={c.n === n} className="vi-chip-btn" onClick={() => setN(c.n)}>
                Ciclo {c.n}
              </button>
            ))}
          </div>
        )}
        {!snap ? (
          <p className="m-0 text-sm text-muted">O registro deste ciclo foi excluído em Minha evolução, então não dá para comparar.</p>
        ) : !changes.length ? (
          <p className="m-0 text-sm text-muted">Nenhuma resposta mudou desde o ciclo {n}.</p>
        ) : (
          <>
            <p className="m-0 text-sm">
              {changes.length} {changes.length === 1 ? 'resposta mudou' : 'respostas mudaram'}.
            </p>
            {groups.map(({ s, items }) => (
              <section key={s.key} className="vi-cyc-group" style={{ '--c': s.color } as CSSProperties} aria-label={`Mudanças em ${s.name}`}>
                <h3 className="vi-h3">{s.name}</h3>
                <ul className="vi-cyc-diff">
                  {items.map((c) => (
                    <li key={c.question}>
                      <b>{where.get(c.question)!.prompt}</b>
                      <div className="vi-cyc-cols">
                        <div className={cn(!c.before && 'is-empty')}>
                          <small>No ciclo {n}</small>
                          {c.before ?? 'Sem resposta'}
                        </div>
                        <div className={cn('is-now', !c.now && 'is-empty')}>
                          <small>Agora</small>
                          {c.now ?? 'Sem resposta'}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {lost.length > 0 && <p className="m-0 text-xs text-muted">{lost.length} respostas eram de perguntas que não existem mais.</p>}
          </>
        )}
        {disc.length > 0 && (
          <section className="vi-cyc-group" aria-label="Descobertas desde então">
            <h3 className="vi-h3">Descobertas desde então</h3>
            <ul className="vi-list">
              {disc.map((d) => (
                <li key={d.id}>
                  <small className="text-muted">Ciclo {d.cycle} · </small>
                  {d.text}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Dialog>
  )
}

/** Criar ou editar uma etapa própria: nome e perguntas (uma por linha). */
export function CustomStageDialog({ stage, onClose, onSaved }: { stage?: CustomStage; onClose: () => void; onSaved?: (id: string) => void }) {
  const pref = useCycles()
  const [name, setName] = useState(stage?.name ?? '')
  const [lines, setLines] = useState(stage ? stage.questions.map((q) => q.prompt).join('\n') : '')
  const list = pref.value.stages ?? []
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={stage ? 'Editar esta etapa' : 'Criar uma etapa minha'} description="As perguntas são suas, respondidas com as suas palavras. Uma pergunta por linha.">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          const questions = questionsFromLines(lines, stage?.questions ?? [], () => newId().slice(0, 8))
          if (!name.trim() || !questions.length) return
          const id = stage?.id ?? newId().slice(0, 8)
          const next: CustomStage = { id, name: name.trim().slice(0, 60), color: stage?.color ?? CUSTOM_COLORS[list.length % CUSTOM_COLORS.length]!, questions }
          pref.save({ stages: stage ? list.map((s) => (s.id === id ? next : s)) : [...list, next] })
          onSaved?.(id)
          onClose()
        }}
      >
        <TextField label="Nome da etapa" value={name} maxLength={60} required onChange={(e) => setName(e.target.value)} placeholder="Ex.: Joias e acessórios" />
        <TextArea label="Perguntas (uma por linha)" value={lines} rows={6} required onChange={(e) => setLines(e.target.value)} placeholder={'Que acessório eu uso todo dia?\nO que eu nunca usaria?'} />
        <div className="flex flex-wrap justify-end gap-2">
          {stage && (
            <Button
              type="button"
              variant="ghost"
              className="mr-auto"
              onClick={() => {
                if (!confirmDelete(`a etapa “${stage.name}” (as respostas ficam guardadas)`)) return
                pref.save({ stages: list.filter((s) => s.id !== stage.id) })
                onClose()
              }}
            >
              <Trash2 className="h-4 w-4" aria-hidden /> Tirar a etapa
            </Button>
          )}
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit">{stage ? 'Salvar' : 'Criar etapa'}</Button>
        </div>
      </form>
    </Dialog>
  )
}
