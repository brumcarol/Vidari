import { useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CalendarCheck, Clock, Plus, Repeat, Shapes, Table2, Trash2, X } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { hasIcon, Icon } from '@/design-system/icons/Icon'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { DAY_PERIOD_LABELS, DAY_PERIODS, type DayPeriod, type RoutineBlock, type SpiritNode } from '@/domain/entities'
import { lightMoon, MOON4, PHASE4, type Moon4 } from '@/domain/dreams'
import { AREA_COLOR, flipMoon, isAutomatic, isPractice, moonsOf, nextDates, slotOfTime, whenOf, type SpiritArea } from '@/domain/practices'
import { lookOf } from '@/domain/property'
import { routineFrequencyOf } from '@/domain/routine'
import { AREA_NAME, newRoutine, nodeRoute } from '@/domain/spirit'
import { cn } from '@/lib/cn'
import { formatHM, todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { useDayPeriods } from '../calendar/useDayPeriods'
import { NotionTable, textCol } from '../common/NotionTable'
import { ViewTabs } from '../common/PageViews'
import { PillMenu } from '../common/PillMenu'
import { usePreference } from '../prefs/usePreference'
import { MonthDayPicker, RoutineDialog } from '../routine/RoutineDialog'
import { FullMoon } from './FullMoon'
import type { SpiritActions, SpiritData } from './data'
import { PickPractice } from './PickPractice'

const EMPTY: never[] = []
const DAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const TURN_ICON: Record<DayPeriod, string> = { manha: 'sunrise', tarde: 'sun', noite: 'moon' }

/** As práticas (de uma tradição ou das duas), com o tipo, a cor e o turno de cada uma. */
export function usePractices(data: SpiritData, area?: SpiritArea) {
  const blocks = ((useCollection('routine_blocks').data ?? EMPTY) as RoutineBlock[]).filter((b) => isPractice(b, area)).sort((a, b) => (a.startTime ?? '99').localeCompare(b.startTime ?? '99') || a.position - b.position)
  const pref = usePreference<{ of: Record<string, string> }>('praticas-tipos', { of: {} })
  const periods = useDayPeriods()
  const types = data.of('tipo')
  const typeOf = (b: Pick<RoutineBlock, 'id' | 'spiritNodeId'>): SpiritNode | undefined => data.byId.get(pref.value.of[b.id] ?? '') ?? data.byId.get(data.byId.get(b.spiritNodeId ?? '')?.typeId ?? '')
  const colorOf = (b: RoutineBlock) => (typeOf(b) ? lookOf(typeOf(b)!).color : AREA_COLOR[(b.spiritArea as SpiritArea) ?? 'bruxaria'] ?? AREA_COLOR.bruxaria)
  const iconOf = (b: RoutineBlock) => {
    const i = typeOf(b)?.icon
    return i && hasIcon(i) ? i : b.moonPhases?.length ? 'moon' : 'flame'
  }
  return { blocks, types, typeOf, colorOf, iconOf, periods, setType: (id: string, type: string | null) => pref.save({ of: { ...Object.fromEntries(Object.entries(pref.value.of).filter(([k]) => k !== id)), ...(type ? { [id]: type } : {}) } }) }
}
export type Practices = ReturnType<typeof usePractices>
const turnOf = (b: RoutineBlock, p: Practices) => (b.startTime ? slotOfTime(b.startTime) : (p.periods.items[`r:${b.id}`] ?? null))
const timeText = (b: RoutineBlock, p: Practices) => (b.startTime ? formatHM(b.startTime) : turnOf(b, p) ? DAY_PERIOD_LABELS[turnOf(b, p)!].toLowerCase() : '')

export const Moon4Icon = ({ m }: { m: Moon4 }) => <MoonPhaseIcon phase={lightMoon(PHASE4[m])} aria-hidden />

/** Uma prática numa linha: o símbolo do tipo, o nome e quando. */
export function PracticeItem({ b, p, onOpen, next }: { b: RoutineBlock; p: Practices; onOpen: (b: RoutineBlock) => void; next?: boolean }) {
  const d = next ? nextDates(b, 1, todayISO())[0] : undefined
  return (
    <button type="button" className={cn('pra', next && 'is-auto')} style={{ '--c': p.colorOf(b) } as CSSProperties} onClick={() => onOpen(b)}>
      <span className="pra-i" aria-hidden>
        <Icon name={p.iconOf(b)} />
      </span>
      <span>
        <b>{b.title}</b>
        <small>{[p.typeOf(b)?.title, whenOf(b), timeText(b, p)].filter(Boolean).join(' · ')}</small>
        {next && <em>{d ? `próxima: ${d === todayISO() ? 'hoje' : shortDate(d)}` : 'escolha um dia ou uma Lua'}</em>}
      </span>
      {next && (
        <span className="pra-moons" aria-hidden>
          {(moonsOf(b).length ? moonsOf(b) : MOON4).map((m) => (
            <Moon4Icon key={m} m={m} />
          ))}
        </span>
      )}
    </button>
  )
}
export const shortDate = (iso: string) => `${DAYS[new Date(`${iso}T12:00:00`).getDay()]}, ${Number(iso.slice(8))} de ${MONTHS[Number(iso.slice(5, 7)) - 1]}`

const VIEWS = [{ id: 'freq', label: 'Frequência', icon: Repeat }, { id: 'tipo', label: 'Tipo', icon: Shapes }, { id: 'auto', label: 'Automáticas', icon: CalendarCheck }, { id: 'lua', label: 'Lua' }, { id: 'tabela', label: 'Tabela', icon: Table2 }]

/** Catálogo de práticas: tudo o que ela faz, por frequência, tipo, dia e Lua. É a mesma rotina dos calendários. */
export function PracticeCatalog({ area, data, actions, montar }: { area?: SpiritArea; data: SpiritData; actions: SpiritActions; montar: string }) {
  const navigate = useNavigate()
  const p = usePractices(data, area)
  const view = usePreference('catalogo-praticas', { view: 'freq' })
  const nt = usePreference<Record<string, unknown>>('catalogo-praticas-tabela', {})
  const v = VIEWS.some((x) => x.id === view.value.view) ? view.value.view : 'freq'
  const [type, setType] = useState('')
  const [edit, setEdit] = useState<RoutineBlock | null>(null)
  const [add, setAdd] = useState<Partial<RoutineBlock> | null>(null)
  const [types, setTypes] = useState(false)
  const list = p.blocks.filter((b) => !type || p.typeOf(b)?.id === type)
  const col = (key: string, icon: ReactNode, title: string, items: RoutineBlock[], draft: Partial<RoutineBlock>, next?: boolean) => (
    <section key={key} className="card pra-col" aria-label={title}>
      <h2>
        <span>{icon}</span> {title} <small>{items.length}</small>
      </h2>
      {items.map((b) => (
        <PracticeItem key={b.id} b={b} p={p} onOpen={setEdit} next={next} />
      ))}
      <button type="button" className="chip" onClick={() => setAdd(draft)}>
        <Plus aria-hidden /> Prática
      </button>
    </section>
  )
  const used = p.types.filter((t) => list.some((b) => p.typeOf(b)?.id === t.id))
  const auto = list.filter(isAutomatic)
  const full = area === 'pombagira' ? p.blocks.find((b) => b.frequency === 'mensal' && b.moonPhases?.includes('Lua cheia')) : undefined
  return (
    <>
      <div className="page-toolbar">
        <ViewTabs label="Ver as práticas" options={VIEWS as never} enabled={VIEWS.map((x) => x.id)} value={v} onChange={(x) => view.save({ view: x })} />
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <PillMenu label="Todos os tipos" neutral="" value={type} onChange={setType} options={[{ value: '', label: 'Todos os tipos' }, ...p.types.map((t) => ({ value: t.id, label: t.title, color: lookOf(t).color }))]} />
          <Button variant="secondary" size="sm" onClick={() => setTypes(true)}>
            Mudar os tipos
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void navigate({ to: montar } as never)}>
            <CalendarCheck aria-hidden /> Montar a rotina
          </Button>
          <Button size="sm" onClick={() => setAdd({})}>
            <Plus aria-hidden /> Prática
          </Button>
        </span>
      </div>
      <p className="sp-count m-0">{list.length === 1 ? '1 prática' : `${list.length} práticas`}</p>
      {v === 'freq' ? (
        <div className="pra-cols">
          {(['diario', 'semanal', 'mensal'] as const).map((f, i) => col(f, <Icon name={['sun', 'calendar-days', 'moon'][i]!} aria-hidden />, ['Todo dia', 'Toda semana', 'Todo mês'][i]!, list.filter((b) => routineFrequencyOf(b) === f), { frequency: f }))}
        </div>
      ) : v === 'tipo' ? (
        <div className="pra-cols">
          {used.map((t) => col(t.id, <Icon name={t.icon && hasIcon(t.icon) ? t.icon : 'flame'} aria-hidden />, t.title, list.filter((b) => p.typeOf(b)?.id === t.id), { spiritNodeId: null, steps: [] }))}
          {list.some((b) => !p.typeOf(b)) && col('sem', <Shapes aria-hidden />, 'Sem tipo', list.filter((b) => !p.typeOf(b)), {})}
        </div>
      ) : v === 'auto' ? (
        <section className="card" aria-label="Rotinas automáticas">
          <h2 className="pra-h">Rotinas automáticas</h2>
          <p className="mb-3 mt-1 text-sm text-muted">Você escolhe o dia da semana e a Lua, e elas entram sozinhas no calendário quando os dois combinam.</p>
          <div className="pra-auto">
            {auto.map((b) => (
              <PracticeItem key={b.id} b={b} p={p} onOpen={setEdit} next />
            ))}
          </div>
          {!auto.length && <p className="text-muted">Nenhuma ainda.</p>}
          <button type="button" className="chip mt-3" onClick={() => setAdd({ frequency: 'semanal', weekdays: [] })}>
            <Plus aria-hidden /> Nova automática
          </button>
        </section>
      ) : v === 'lua' ? (
        <div className="pra-cols">
          {MOON4.map((m) => col(m, <Moon4Icon m={m} />, `Lua ${m.toLowerCase()}`, list.filter((b) => moonsOf(b).includes(m)), { frequency: 'mensal', moonPhases: flipMoon([], m) }))}
          {col('todas', <Icon name="sparkle" aria-hidden />, 'Qualquer Lua', list.filter((b) => !moonsOf(b).length), {})}
        </div>
      ) : (
        <NotionTable
          label="Práticas"
          rows={list}
          rowKey={(b) => b.id}
          searchText={(b) => b.title}
          countLabel={(n) => (n === 1 ? '1 prática' : `${n} práticas`)}
          stored={nt.value as never}
          onStore={(s) => nt.save(s as never)}
          columns={[
            textCol<RoutineBlock>('title', 'Prática', (b) => b.title, { fixed: true, filter: undefined, group: undefined, cell: (b) => (
              <button type="button" className="pend-title text-left" onClick={() => setEdit(b)}>
                {b.title}
              </button>
            ) }),
            textCol<RoutineBlock>('tipo', 'Tipo', (b) => p.typeOf(b)?.title ?? '', { chipColor: (b) => p.colorOf(b) }),
            textCol<RoutineBlock>('freq', 'Frequência', (b) => ({ diario: 'Todo dia', semanal: 'Toda semana', mensal: 'Todo mês' })[routineFrequencyOf(b)]),
            textCol<RoutineBlock>('quando', 'Quando', (b) => whenOf(b)),
            textCol<RoutineBlock>('turno', 'Turno', (b) => (turnOf(b, p) ? DAY_PERIOD_LABELS[turnOf(b, p)!] : '')),
            ...(area ? [] : [textCol<RoutineBlock>('area', 'De', (b) => AREA_NAME[b.spiritArea ?? ''] ?? '')]),
          ]}
        />
      )}
      {full && <FullMoon block={full} />}
      {!p.blocks.length && <p className="text-muted">As práticas que você criar aparecem aqui e em todos os calendários.</p>}
      <PracticeSheet key={edit?.id ?? 'nova'} block={edit} draft={add} area={area} data={data} p={p} onClose={() => (setEdit(null), setAdd(null))} />
      <TypesDialog open={types} types={p.types} actions={actions} onClose={() => setTypes(false)} />
    </>
  )
}

/** Os tipos de prática: os mesmos do Livro das Sombras e de Propriedades e práticas. */
function TypesDialog({ open, types, actions, onClose }: { open: boolean; types: SpiritNode[]; actions: SpiritActions; onClose: () => void }) {
  const [name, setName] = useState('')
  const add = () => name.trim() && (actions.add({ book: 'catalogo', kind: 'tipo', title: name.trim() }), setName(''))
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Tipos de prática" side>
      <p className="mt-0 text-sm text-muted">Mude o nome, tire ou ponha os seus. Vale para o Catálogo, as Propriedades e o Livro das Sombras.</p>
      <ul className="pra-types">
        {types.map((t) => (
          <li key={t.id} style={{ '--c': lookOf(t).color } as CSSProperties}>
            <input defaultValue={t.title} aria-label={`Nome do tipo ${t.title}`} maxLength={200} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== t.title && actions.patch(t, { title: e.target.value.trim() })} />
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${t.title}`} onClick={() => actions.remove(t)}>
              <X aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <form className="flex gap-2" onSubmit={(e) => (e.preventDefault(), add())}>
        <input className="input" aria-label="Novo tipo" placeholder="novo tipo" maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit">Pôr</Button>
      </form>
    </Dialog>
  )
}

/** Uma prática, na lateral: o que é, em que dias, em que Lua, quando no dia e as próximas vezes. */
export function PracticeSheet({ block: raw, draft, area, data, p, onClose }: { block: RoutineBlock | null; draft: Partial<RoutineBlock> | null; area?: SpiritArea; data: SpiritData; p: Practices; onClose: () => void }) {
  const block = raw ? (p.blocks.find((b) => b.id === raw.id) ?? raw) : null
  const navigate = useNavigate()
  const insert = useInsert('routine_blocks')
  const update = useUpdate('routine_blocks')
  const remove = useRemove('routine_blocks')
  const [form, setForm] = useState<Partial<RoutineBlock> & { type?: string | null; turn?: DayPeriod | null }>({})
  const [pick, setPick] = useState(false)
  const [steps, setSteps] = useState(false)
  const [wasOpen, setWasOpen] = useState(false)
  const open = !!block || !!draft
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open && !block) setForm({ frequency: 'semanal', spiritArea: area ?? 'bruxaria', ...draft })
  }
  if (!open) return null
  const cur = { ...newRoutine({ title: '' }), id: 'nova', ...(block ?? form) } as RoutineBlock
  const type = block ? (p.typeOf(block)?.id ?? null) : (form.type ?? null)
  const turn = block ? turnOf(block, p) : cur.startTime ? slotOfTime(cur.startTime) : (form.turn ?? null)
  const freq = routineFrequencyOf(cur)
  const set = (patch: Partial<RoutineBlock>) => (block ? update.mutate({ id: block.id, patch }) : setForm((f) => ({ ...f, ...patch })))
  // só a Lua, sem dia: acontece uma vez por ciclo; com dia da semana: toda semana
  const setDays = (weekdays: number[]) => set({ weekdays, frequency: freq === 'diario' ? 'diario' : weekdays.length ? 'semanal' : cur.moonPhases?.length ? 'mensal' : 'semanal', monthDays: weekdays.length ? [] : cur.monthDays, target: null })
  const setMoon = (moonPhases: string[]) => set({ moonPhases, ...(moonPhases.length && !cur.weekdays.length && freq === 'semanal' ? { frequency: 'mensal' as const } : {}), target: null })
  const setTurn = (t: DayPeriod | null) => {
    if (cur.startTime) set({ startTime: null, endTime: null })
    if (block) p.periods.assign({ [`r:${block.id}`]: t })
    else setForm((f) => ({ ...f, turn: t }))
  }
  const linked = cur.spiritNodeId ? data.byId.get(cur.spiritNodeId) : undefined
  const fixed = !!cur.moonPhases?.length || cur.weekdays.length > 0 || !!cur.monthDays?.length || freq === 'diario'
  const next = fixed ? nextDates(cur, 5, todayISO()) : []
  const create = () => {
    const title = cur.title.trim()
    if (!title) return toast({ message: 'Dê um nome à prática.' })
    const id = newId()
    insert.mutate({ ...newRoutine({ title, frequency: freq, weekdays: cur.weekdays, monthDays: cur.monthDays ?? [], moonPhases: cur.moonPhases ?? [], startTime: cur.startTime ?? null, spiritArea: cur.spiritArea, spiritNodeId: cur.spiritNodeId ?? null, target: fixed ? null : 1, steps: [] }), id, position: Date.now() } as never)
    if (form.type) p.setType(id, form.type)
    if (form.turn && !cur.startTime) p.periods.assign({ [`r:${id}`]: form.turn })
    toast({ message: 'A prática já está nos calendários.' })
    onClose()
  }
  const chips = (label: string, children: ReactNode) => (
    <div className="pra-f" role="group" aria-label={label}>
      <h3>{label}</h3>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  )
  const chip = (key: string, on: boolean, label: ReactNode, onClick: () => void, name?: string) => (
    <button key={key} type="button" className="chip" aria-pressed={on} aria-label={name} onClick={onClick}>
      {label}
    </button>
  )
  return (
    <>
      <Dialog open onOpenChange={(o) => !o && onClose()} title={block ? block.title : 'Nova prática'} eyebrow={AREA_NAME[cur.spiritArea ?? ''] ?? 'Espiritualidade'} accent={block ? p.colorOf(block) : undefined} side>
        <div className="pra-sheet">
          <input key={block?.id ?? 'nova'} className="pra-name" aria-label="Nome da prática" placeholder="nome da prática" maxLength={200} defaultValue={cur.title} autoFocus={!block} onChange={(e) => !block && setForm((f) => ({ ...f, title: e.target.value }))} onBlur={(e) => block && e.target.value.trim() && e.target.value.trim() !== block.title && set({ title: e.target.value.trim() })} />
          {!area && chips('De onde é', (['bruxaria', 'pombagira'] as const).map((a) => chip(a, cur.spiritArea === a, AREA_NAME[a], () => set({ spiritArea: a }))))}
          {chips('Tipo', p.types.map((t) => chip(t.id, type === t.id, t.title, () => (block ? p.setType(block.id, type === t.id ? null : t.id) : setForm((f) => ({ ...f, type: type === t.id ? null : t.id }))))))}
          {chips('Frequência', (['diario', 'semanal', 'mensal'] as const).map((f) => chip(f, freq === f, { diario: 'Todo dia', semanal: 'Toda semana', mensal: 'Todo mês' }[f], () => set({ frequency: f, ...(f === 'semanal' ? { monthDays: [] } : { weekdays: [], ...(f === 'diario' ? { monthDays: [] } : {}) }), target: null }))))}
          {freq !== 'mensal' && chips('Em que dias', DAYS.map((d, i) => chip(d, cur.weekdays.includes(i), d, () => setDays(cur.weekdays.includes(i) ? cur.weekdays.filter((x) => x !== i) : [...cur.weekdays, i].sort()))))}
          {freq === 'mensal' && !cur.moonPhases?.length && <MonthDayPicker value={cur.monthDays ?? []} onChange={(monthDays) => set({ monthDays, target: null })} />}
          {chips('Em que Lua', [chip('todas', !cur.moonPhases?.length, 'Todas', () => setMoon([])), ...MOON4.map((m) => chip(m, moonsOf(cur).includes(m), <><Moon4Icon m={m} /> {m}</>, () => setMoon(flipMoon(cur.moonPhases ?? [], m)), `Lua ${m.toLowerCase()}`))])}
          {chips('Quando no dia', [
            ...DAY_PERIODS.map((t) => chip(t, turn === t, <><Icon name={TURN_ICON[t]} aria-hidden /> {DAY_PERIOD_LABELS[t]}</>, () => setTurn(turn === t && !cur.startTime ? null : t), DAY_PERIOD_LABELS[t])),
            <label key="hora" className={cn('chip pra-time', cur.startTime && 'is-on')}>
              <Clock aria-hidden />
              <input type="time" aria-label="Horário" value={cur.startTime ?? ''} onChange={(e) => set({ startTime: e.target.value || null, endTime: null })} />
            </label>,
          ])}
          <div className="pra-f" role="group" aria-label="Ficha do Livro das Sombras">
            <h3>No Livro das Sombras</h3>
            {linked ? (
              <span className="pra-link">
                <button type="button" onClick={() => void navigate(nodeRoute(linked) as never)}>
                  {linked.title}
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Desligar ${linked.title}`} onClick={() => set({ spiritNodeId: null })}>
                  <X aria-hidden />
                </button>
              </span>
            ) : (
              <button type="button" className="chip" onClick={() => setPick(true)}>
                <Plus aria-hidden /> Ligar uma ficha
              </button>
            )}
          </div>
          <div className="pra-f" role="group" aria-label="As próximas vezes">
            <h3>As próximas vezes</h3>
            {next.length ? (
              <ol className="pra-next">
                {next.map((d) => (
                  <li key={d}>
                    {DAYS[new Date(`${d}T12:00:00`).getDay()]}
                    <b>{Number(d.slice(8))}</b>
                    {MONTHS[Number(d.slice(5, 7)) - 1]}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="m-0 text-sm text-muted">Escolha um dia ou uma Lua.</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {block && (
              <>
                <button type="button" className="icon-btn" aria-label={`Excluir ${block.title}`} title="Excluir" onClick={() => (remove.mutate(block, 'Prática excluída'), onClose())}>
                  <Trash2 aria-hidden />
                </button>
                <Button variant="secondary" size="sm" onClick={() => setSteps(true)}>
                  Passos e mais opções
                </Button>
              </>
            )}
            <Button className="ml-auto" onClick={block ? onClose : create}>
              {block ? 'Pronto' : 'Criar'}
            </Button>
          </div>
        </div>
      </Dialog>
      <PickPractice open={pick} area={area} data={data} onClose={() => setPick(false)} onPick={(n) => (set({ spiritNodeId: n.id, ...(!block && !cur.title.trim() ? { title: n.title } : {}) }), setPick(false))} />
      <RoutineDialog block={steps ? block : null} draft={null} onOpenChange={(o) => !o && setSteps(false)} />
    </>
  )
}
