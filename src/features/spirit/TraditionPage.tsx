import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Segmented, TextField } from '@/design-system/components'
import { useCollection, useRemove, useUpdate } from '@/data/hooks'
import type { RoutineBlock, SpiritBook, SpiritNode } from '@/domain/entities'
import { routineAppliesOn, useToggleRoutine } from '@/domain/day'
import { describeRoutine } from '@/domain/routine'
import { fullMoonPatch, isWritten, nodeRoute, nodeText, pathOf, PRACTICE_STATUS, recordRoute, STUDY_STATE, subtree, type FullMoonPlan } from '@/domain/spirit'
import { addDaysISO, dateFriendly, dateWithWeekday, todayISO } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { PageHeader } from '../common/PageHeader'
import { ViewTabs } from '../common/PageViews'
import { SearchBox } from '../common/SearchBox'
import { usePreference } from '../prefs/usePreference'
import { RoutineDialog } from '../routine/RoutineDialog'
import { useSpirit, useSpiritActions, useSpiritSearch, type SpiritActions, type SpiritData } from './data'
import { RecordList, usePracticesOf } from './NodeView'
import { Shelf } from './SpiritHome'
import { SpiritLibrary } from './SpiritLibrary'
import { Glyph, Heading, Loading, NodeRow, StatePill, WRAP } from './ui'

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
          <Studies book={`${area}-grimorio`} data={data} actions={actions} onOpen={open} />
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

/* ---------- Estudos ---------- */

type StudyItem = { n: SpiritNode; depth: number }
/** Os mesmos assuntos do Grimório, com o andamento de cada um. */
function Studies({ book, data, actions, onOpen }: { book: SpiritBook; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void }) {
  const [q, setQ] = useState('')
  const [st, setSt] = useState('')
  const [open, setOpen] = useState<Set<string>>(new Set())
  const practices = usePracticesOf(data)
  const roots = (data.kids.get(`raiz:${book}`) ?? []).filter((n) => n.kind === 'capitulo' || n.kind === 'pagina' || n.kind === 'ficha')
  const filtering = !!(q.trim() || st)
  const flat = (id: string, depth: number): StudyItem[] => (data.kids.get(id) ?? []).filter((x) => x.kind !== 'modelo').flatMap((x) => [{ n: x, depth }, ...flat(x.id, depth + 1)])
  const everything = roots.flatMap((r) => [r, ...subtree(r.id, data.kids)])
  const total = (s: string) => everything.filter((x) => x.study === s).length
  const row = ({ n, depth }: StudyItem) => (
    <li key={n.id} className="sp-study-row" style={{ paddingLeft: `${0.5 + depth * 1.1}rem` }}>
      <button type="button" className="sp-study-name" onClick={() => onOpen(n)}>
        <Glyph name={n.icon} /> {n.title}
        {filtering && <small> {pathOf(n, data.byId).map((x) => x.title).join(' › ')}</small>}
      </button>
      <span className="sp-study-info">
        {isWritten(n) && <small className="sp-tag is-on">registrado</small>}
        {practices(n.id) > 0 && <small className="sp-tag is-on">{practices(n.id)} práticas</small>}
        {n.resources.length > 0 && <small className="sp-tag">{n.resources.length} recursos</small>}
        <StatePill label={`Estudo de ${n.title}`} value={n.study} options={STUDY_STATE} onChange={(v) => actions.patch(n, { study: v as SpiritNode['study'] })} />
      </span>
    </li>
  )
  return (
    <section aria-label="Estudos">
      <div className="sp-legend">
        {Object.entries(STUDY_STATE).map(([k, s]) => (
          <button key={k} type="button" className="chip" aria-pressed={st === k} onClick={() => setSt(st === k ? '' : k)}>
            <i style={{ background: s.color }} aria-hidden /> {s.label} · {total(k)}
          </button>
        ))}
        <SearchBox className="tb-search ml-auto" label="Buscar nos estudos" value={q} onChange={setQ} />
      </div>
      {filtering ? (
        <ul className="sp-study-list card">
          {everything.filter((n) => (!st || n.study === st) && (!q.trim() || matchesQuery(nodeText(n), q))).map((n) => row({ n, depth: 0 }))}
        </ul>
      ) : (
        roots.map((r) => {
          const items = flat(r.id, 0)
          const all = [r, ...items.map((i) => i.n)]
          const done = all.filter((x) => x.study === 'estudado').length
          const on = open.has(r.id)
          return (
            <section key={r.id} className="sp-study-ch card" aria-label={r.title}>
              <header>
                <button type="button" className="sp-study-t" aria-expanded={on} onClick={() => setOpen((s) => { const x = new Set(s); if (on) x.delete(r.id); else x.add(r.id); return x })}>
                  {on ? <ChevronDown aria-hidden /> : <ChevronRight aria-hidden />} <Glyph name={r.icon} /> <b>{r.title}</b>
                </button>
                <span className="sp-bar" role="img" aria-label={`${done} de ${all.length} estudados`}>
                  <i style={{ width: `${(done / all.length) * 100}%` }} />
                </span>
                <small>
                  {done}/{all.length}
                </small>
              </header>
              {on && (
                <ul className="sp-study-list">
                  {row({ n: r, depth: 0 })}
                  {items.map((i) => row({ ...i, depth: i.depth + 1 }))}
                </ul>
              )}
            </section>
          )
        })
      )}
      {!roots.length && <p className="text-muted">Os capítulos do Grimório aparecem aqui para estudar.</p>}
    </section>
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
