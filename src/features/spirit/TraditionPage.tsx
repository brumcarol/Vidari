import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Segmented, TextField } from '@/design-system/components'
import { useCollection, useRemove, useUpdate } from '@/data/hooks'
import type { RoutineBlock, SpiritNode } from '@/domain/entities'
import { routineAppliesOn, useToggleRoutine } from '@/domain/day'
import { describeRoutine } from '@/domain/routine'
import { fullMoonPatch, nodeRoute, PRACTICE_STATUS, recordRoute, type FullMoonPlan } from '@/domain/spirit'
import { addDaysISO, dateFriendly, dateWithWeekday, todayISO } from '@/lib/format'
import { PageHeader } from '../common/PageHeader'
import { ViewTabs } from '../common/PageViews'
import { usePreference } from '../prefs/usePreference'
import { RoutineDialog } from '../routine/RoutineDialog'
import { useSpirit, useSpiritActions, useSpiritSearch, type SpiritData } from './data'
import { RecordList } from './NodeView'
import { BookStudies } from './StudyBoard'
import { Shelf } from './SpiritHome'
import { SpiritLibrary } from './SpiritLibrary'
import { Heading, Loading, NodeRow, WRAP } from './ui'

const EMPTY: never[] = []
type Area = 'bruxaria' | 'pombagira'
type Part = 'inicio' | 'estudos' | 'biblioteca' | 'rotina'
const PARTS = [{ id: 'inicio', label: 'Início' }, { id: 'estudos', label: 'Estudos' }, { id: 'biblioteca', label: 'Biblioteca' }, { id: 'rotina', label: 'Rotina' }]

export const WitchPage = () => <TraditionPage area="bruxaria" />
export const PombagiraPage = () => <TraditionPage area="pombagira" />

function TraditionPage({ area }: { area: Area }) {
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const [search, go] = useSpiritSearch()
  const navigate = useNavigate()
  const part = (PARTS.some((p) => p.id === search.parte) ? search.parte : 'inicio') as Part
  const open = (n: SpiritNode) => void navigate(nodeRoute(n) as never)
  return (
    <>
      <PageHeader page={pageByKey(area)!} />
      <div className={`${WRAP} sp-area is-${area}`}>
        <div className="page-toolbar">
          <ViewTabs label={`Partes de ${pageByKey(area)!.label}`} options={PARTS as never} enabled={PARTS.map((p) => p.id) as Part[]} value={part} onChange={(p) => go(p === 'inicio' ? {} : { parte: p })} />
        </div>
        {data.loading ? (
          <Loading data={data} />
        ) : part === 'estudos' ? (
          <BookStudies area={area} data={data} actions={actions} onOpen={open} />
        ) : part === 'biblioteca' ? (
          <SpiritLibrary area={area} data={data} />
        ) : part === 'rotina' ? (
          <SpiritRoutine area={area} />
        ) : (
          <Start area={area} data={data} onOpen={open} />
        )}
      </div>
    </>
  )
}

function Start({ area, data, onOpen }: { area: Area; data: SpiritData; onOpen: (n: SpiritNode) => void }) {
  const navigate = useNavigate()
  const mine = data.nodes.filter((n) => n.book.startsWith(`${area}-`) && n.kind !== 'livro' && n.kind !== 'modelo')
  const recent = mine.filter((n) => Date.parse(n.updatedAt) - Date.parse(n.createdAt) > 1000).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6)
  const recs = data.records.filter((r) => r.area === area && r.kind === 'realizacao').sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')).slice(0, 6)
  const prepare = mine.filter((n) => n.kind === 'pratica' && (n.status === 'preparado' || n.status === 'andamento')).slice(0, 6)
  return (
    <>
      <Shelf area={area} />
      <div className="sp-cols">
        <section aria-label="Rotina de hoje" className="card">
          <Heading title="Rotina de hoje" />
          <TodayRoutine area={area} />
        </section>
        <section aria-label="Últimas páginas" className="card">
          <Heading title="Últimas páginas" />
          <ul className="sp-list">
            {recent.map((n) => (
              <NodeRow key={n.id} n={n} data={data} onOpen={onOpen} />
            ))}
          </ul>
          {!recent.length && <p className="text-muted">O que você escrever nos dois livros aparece aqui.</p>}
        </section>
        {prepare.length > 0 && (
          <section aria-label="Em preparo" className="card">
            <Heading title="Em preparo" />
            <ul className="sp-list">
              {prepare.map((n) => (
                <NodeRow key={n.id} n={n} data={data} onOpen={onOpen} sub={PRACTICE_STATUS[n.status!]?.label} />
              ))}
            </ul>
          </section>
        )}
        <section aria-label="Práticas registradas" className="card">
          <Heading title="Práticas registradas" />
          {recs.length ? <RecordList recs={recs} onOpen={(r) => void navigate(recordRoute(r, data.byId) as never)} /> : <p className="text-muted">Quando você registrar uma realização no Livro das Sombras, ela aparece aqui.</p>}
        </section>
      </div>
    </>
  )
}

/* ---------- Rotina ---------- */

const useBlocks = (area: Area) => {
  const blocks = useCollection('routine_blocks').data ?? EMPTY
  return useMemo(() => (blocks as RoutineBlock[]).filter((b) => !b.deletedAt && b.spiritArea === area).sort((a, b) => a.position - b.position), [blocks, area])
}

function TodayRoutine({ area }: { area: Area }) {
  const blocks = useBlocks(area)
  const logs = useCollection('routine_logs').data ?? EMPTY
  const toggle = useToggleRoutine()
  const today = todayISO()
  const list = blocks.filter((b) => routineAppliesOn(b, today))
  if (!list.length) return <p className="text-muted">Hoje não há nenhum ritual previsto para este dia e esta Lua.</p>
  return (
    <ul className="sp-checks">
      {list.map((b) => {
        const log = logs.find((l) => l.routineBlockId === b.id && l.date === today && !l.deletedAt)
        return (
          <li key={b.id}>
            <label>
              <input type="checkbox" className="ntb-check" checked={!!log?.done} onChange={() => toggle(b.id, today, log?.id ?? null, !log?.done)} /> <span className={log?.done ? 'is-done' : undefined}>{b.title}</span>
            </label>
            {b.steps && b.steps.length > 0 && <small>{b.steps.map((s) => s.title).join(' · ')}</small>}
          </li>
        )
      })}
    </ul>
  )
}

/** Os próximos dias em que a atividade acontece mesmo (dia e Lua juntos). */
const nextDates = (b: RoutineBlock, n: number, days = 400) => {
  const out: string[] = []
  for (let i = 0, d = todayISO(); i < days && out.length < n; i++, d = addDaysISO(d, 1)) if (routineAppliesOn(b, d)) out.push(d)
  return out
}

function SpiritRoutine({ area }: { area: Area }) {
  const blocks = useBlocks(area)
  const remove = useRemove('routine_blocks')
  const [editing, setEditing] = useState<RoutineBlock | null>(null)
  const [creating, setCreating] = useState(false)
  const dates = useMemo(() => new Map(blocks.map((b) => [b.id, nextDates(b, b.frequency === 'diario' && !b.moonPhases?.length ? 1 : 3)])), [blocks])
  const full = blocks.find((b) => b.frequency === 'mensal' && b.moonPhases?.includes('Lua cheia'))
  return (
    <section aria-label="Rotina">
      <div className="card">
        <Heading title="Hoje" />
        <TodayRoutine area={area} />
      </div>
      <Heading title={`Rotina de ${pageByKey(area)!.label}`} count={blocks.length}>
        <Button size="sm" onClick={() => setCreating(true)}>
          <Plus aria-hidden /> Atividade
        </Button>
      </Heading>
      <ul className="sp-routine">
        {blocks.map((b) => (
          <li key={b.id}>
            <span className="min-w-0 flex-1">
              <b>{b.title}</b>
              <small>{[describeRoutine(b), b.startTime].filter(Boolean).join(' · ')}</small>
              {b.steps && b.steps.length > 0 && <small>{b.steps.map((s) => s.title).join(' · ')}</small>}
              <small className="text-muted">{dates.get(b.id)?.length ? `Próximas: ${dates.get(b.id)!.map((d) => (d === todayISO() ? 'hoje' : dateWithWeekday(d))).join(', ')}` : 'Sem data nos próximos meses'}</small>
            </span>
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar ${b.title}`} onClick={() => setEditing(b)}>
              <Pencil aria-hidden />
            </button>
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Excluir ${b.title}`} onClick={() => remove.mutate(b, 'Atividade excluída')}>
              <Trash2 aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {!blocks.length && <p className="text-muted">Nenhuma atividade ainda.</p>}
      {area === 'pombagira' && full && <FullMoon block={full} />}
      <p className="text-sm text-muted">Estas atividades são as mesmas da Rotina e dos calendários. Uma atividade com dia e Lua só aparece quando os dois acontecem juntos.</p>
      <RoutineDialog block={editing} draft={creating ? { frequency: 'semanal', spiritual: true, spiritArea: area } : null} onOpenChange={(o) => !o && (setEditing(null), setCreating(false))} />
    </section>
  )
}

/** O ritual da Lua Cheia pode ir junto, em sequência ou separado de outra conexão: ela escolhe quando quiser. */
function FullMoon({ block }: { block: RoutineBlock }) {
  const pref = usePreference<FullMoonPlan & Record<string, unknown>>('pombagira-lua-cheia', {})
  const update = useUpdate('routine_blocks')
  const [other, setOther] = useState(pref.value.with ?? '')
  const save = (p: FullMoonPlan) => {
    const next = { mode: pref.value.mode, with: other, ...p }
    pref.save(next)
    update.mutate({ id: block.id, patch: fullMoonPatch(next, block.steps) })
  }
  return (
    <div className="card sp-fullmoon">
      <Heading title="Ritual da Lua Cheia com outra conexão" />
      <TextField label="Qual conexão" list="conexoes-lua-cheia" value={other} maxLength={120} placeholder="Exu Bará ou outra" onChange={(e) => setOther(e.target.value)} onBlur={() => other !== (pref.value.with ?? '') && save({ with: other })} />
      <datalist id="conexoes-lua-cheia">
        <option value="Exu Bará" />
      </datalist>
      <Segmented label="Como fazer" value={(pref.value.mode ?? '') as string} onChange={(mode) => save({ mode: (mode || undefined) as FullMoonPlan['mode'] })} options={[{ value: '', label: 'Ainda não decidi' }, { value: 'junto', label: 'Junto' }, { value: 'sequencia', label: 'Em sequência' }, { value: 'separado', label: 'Separado' }]} />
      <p className="m-0 text-sm text-muted">
        {pref.value.mode === 'separado' ? 'O ritual da Lua Cheia fica sozinho. Se a outra conexão tiver um dia dela, crie em “+ Atividade”.' : `Próxima Lua cheia: ${nextDates(block, 1).map((d) => dateFriendly(d))[0] ?? 'sem data'}.`}
      </p>
    </div>
  )
}
