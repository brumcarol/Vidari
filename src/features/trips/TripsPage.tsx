import { useState, type CSSProperties } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { MapPin, Pencil, Plus, Wallet } from 'lucide-react'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { BagItem, FinExpense, Trip, TripCost, TripStop } from '@/domain/entities'
import { CENTRAL_COLOR, CENTRAL_PATH, DEFAULT_COSTS, expensesOfTrip, guessTripCat, sortTrips, tripCosts, tripDays, tripWhen } from '@/domain/central'
import { movePrep } from '@/domain/trip-prep'
import { useToggleTaskOn } from '@/domain/calendar-hooks'
import { DEFAULT_METHODS, moneyInput, parseMoney } from '@/domain/finance'
import { parseQuickExpense } from '@/domain/quick-expense'
import { dateWithWeekday, dateShort, formatCurrency, todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { CountChips } from '../common/Toolbar'
import { AddRow, CentralPage, CheckBox, EditText, FavBtn, Lines, PencilBtn, XBtn } from '../central/kit'
import { ExpenseDialog } from '../finance/dialogs'
import { useFinSettings } from '../finance/useFinance'
import { LinksBlock } from '../links/LinksPanel'
import { useOpenRef } from '../links/useLinkables'
import { BagPicker, PlacePicker, SOURCE_LABEL } from './pickers'
import { PrepBlock, usePrep } from './Prep'
import { PhotoStrip } from './PhotoStrip'
import { useTripMoney } from './tripMoney'

const EMPTY: never[] = []
const TABS = [['roteiro', 'Roteiro'], ['mala', 'Mala'], ['gastos', 'Gastos'], ['lugares', 'Lugares e fotos']] as const
type Tab = (typeof TABS)[number][0]
const short = () => newId().slice(0, 8)

/** Viagens (28/12): roteiro, mala, gastos (os mesmos de Finanças), lugares do Explorar e fotos, numa página só. */
export function TripsPage() {
  const today = todayISO()
  const s = useSearch({ strict: false }) as { id?: string; parte?: string }
  const navigate = useNavigate()
  const q = useCollection('trips')
  const trips = sortTrips(q.data ?? EMPTY, today)
  const [form, setForm] = useState<'novo' | 'editar' | null>(null)
  const cur = trips.find((t) => t.id === s.id) ?? trips[0]
  const tab = (TABS.some(([k]) => k === s.parte) ? s.parte : 'roteiro') as Tab
  const go = (id?: string, parte: Tab = tab) => void navigate({ to: CENTRAL_PATH.viagem, search: { ...(id ? { id } : {}), ...(parte === 'roteiro' ? {} : { parte }) }, resetScroll: false } as never)
  return (
    <CentralPage pageKey="viagens" color={CENTRAL_COLOR.viagens}>
      <div className="ce-bar">
        {cur ? <CountChips label="Partes da viagem" value={tab} onChange={(p) => go(cur.id, p)} options={TABS.map(([value, label]) => ({ value, label }))} /> : <span />}
        <Button onClick={() => setForm('novo')}>
          <Plus aria-hidden /> Viagem
        </Button>
      </div>
      {!cur ? (
        <div className="ce-pan">
          <p>{q.isLoading ? 'Carregando…' : 'Crie a primeira viagem, mesmo que ainda seja só uma vontade. A data pode ficar para depois.'}</p>
        </div>
      ) : (
        <div className="ce-ed">
          <aside className="ce-band">
            <h2>
              {trips.length} {trips.length === 1 ? 'viagem' : 'viagens'}
            </h2>
            <p>As próximas primeiro</p>
            <ul className="ce-pick" aria-label="Viagens">
              {trips.map((t) => (
                <li key={t.id}>
                  <button type="button" aria-current={t.id === cur.id} onClick={() => go(t.id)}>
                    <span>
                      {t.name}
                      <small>{tripWhen(t, today).dates}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
          <TripSheet key={cur.id} t={cur} tab={tab} today={today} onEdit={() => setForm('editar')} />
        </div>
      )}
      <Dialog side open={!!form} onOpenChange={(o) => !o && setForm(null)} title={form === 'editar' && cur ? `Editar ${cur.name}` : 'Nova viagem'} eyebrow="Viagens" accent={CENTRAL_COLOR.viagens}>
        {form && <TripForm t={form === 'editar' ? cur : undefined} onDone={(id) => (setForm(null), id !== undefined && go(id || undefined))} />}
      </Dialog>
    </CentralPage>
  )
}

function TripSheet({ t, tab, today, onEdit }: { t: Trip; tab: Tab; today: string; onEdit: () => void }) {
  const update = useUpdate('trips')
  const set = (patch: Partial<Trip>) => update.mutate({ id: t.id, patch })
  const w = tripWhen(t, today)
  return (
    <section className="ce-leaf" aria-label={t.name}>
      <div className="ce-hd">
        <div>
          <h2>{t.name}</h2>
          <p className="ce-sm">{[t.place, w.dates, w.state].filter(Boolean).join(', ')}</p>
        </div>
        <FavBtn on={t.favorite} name={t.name} onChange={(favorite) => set({ favorite })} />
        <PencilBtn label={`Editar ${t.name}`} onClick={onEdit} />
      </div>
      {tab === 'roteiro' ? <Route t={t} set={set} today={today} /> : tab === 'mala' ? <Bag t={t} set={set} /> : tab === 'gastos' ? <Costs t={t} set={set} today={today} /> : <Stops t={t} set={set} today={today} />}
    </section>
  )
}
type Set = (p: Partial<Trip>) => void

/* ---------- Roteiro ---------- */
function Route({ t, set, today }: { t: Trip; set: Set; today: string }) {
  const days = tripDays(t)
  const put = (d: Trip['days'][number]) => set({ days: t.days.some((x) => x.id === d.id) ? t.days.map((x) => (x.id === d.id ? d : x)) : [...t.days, d] })
  return (
    <>
      <PrepBlock t={t} today={today} />
      {t.notes && <p className="mb-5 whitespace-pre-line">{t.notes}</p>}
      <div className="ce-two">
        {days.map((d) => {
          const name = d.date ? dateWithWeekday(d.date, today) : d.title || 'Sem data'
          return (
            <section key={d.id} aria-label={name}>
              <h3 className="ce-h">
                <span className="first-letter:uppercase">{name}</span>
                {!d.date && <XBtn label={`Tirar ${name}`} onClick={() => set({ days: t.days.filter((x) => x.id !== d.id) })} />}
              </h3>
              <Lines label={`Roteiro de ${name}`} items={d.items} onChange={(items) => put({ ...d, items })} add="O que fazer" />
            </section>
          )
        })}
      </div>
      <section aria-label="Mais partes">
        <h3 className="ce-h">{days.length ? 'Mais uma parte' : 'Comece o roteiro'}</h3>
        <p className="ce-sm">{t.startsOn ? 'Para ideias que ainda não têm dia.' : 'Com as datas da viagem, os dias aparecem sozinhos. Sem elas, dê o nome que quiser: “Primeiro dia”, “Se chover”.'}</p>
        <AddRow label="Nome da parte" max={120} onAdd={(title) => set({ days: [...t.days, { id: short(), date: null, title, items: [] }] })} />
      </section>
      <div className="mt-6">
        <LinksBlock me={{ type: 'viagem', id: t.id }} name={t.name} />
      </div>
    </>
  )
}

/* ---------- Mala ---------- */
function Bag({ t, set }: { t: Trip; set: Set }) {
  const [picking, setPicking] = useState(false)
  const done = t.bag.filter((x) => x.done).length
  const prep = usePrep(t.id)
  const toggle = useToggleTaskOn()
  const one = (id: string, p: Partial<BagItem>) => {
    const bag = t.bag.map((x) => (x.id === id ? { ...x, ...p } : x))
    set({ bag })
    // a última coisa entrou na mala: a pendência “Arrumar a mala” fica feita
    if (p.done && bag.every((x) => x.done)) for (const { task, bag: isBag } of prep) if (isBag && task.status !== 'concluido') toggle(task, task.dueDate ?? todayISO(), true)
  }
  return (
    <>
      <div className="ce-bar mb-2">
        <p className="ce-sm">{t.bag.length ? `${done} de ${t.bag.length} na mala` : 'A mala está vazia. Escolha do que você já tem ou escreva.'}</p>
        <button type="button" className="ce-b is-p" onClick={() => setPicking(true)}>
          <Plus aria-hidden /> Do que eu tenho
        </button>
      </div>
      {t.bag.length > 0 && (
        <>
          <div className="ce-meter" role="progressbar" aria-label="Mala pronta" aria-valuemin={0} aria-valuemax={t.bag.length} aria-valuenow={done}>
            <i style={{ width: `${(done / t.bag.length) * 100}%` }} />
          </div>
          <ul className="ce-li mt-2" aria-label="Mala">
            {t.bag.map((x) => (
              <li key={x.id}>
                <CheckBox on={x.done} label={x.t} onChange={(v) => one(x.id, { done: v })} />
                <EditText value={x.t} max={200} className={x.done ? 'ce-t is-done' : 'ce-t'} onSave={(v) => one(x.id, { t: v })} />
                <span className="ce-tag">{SOURCE_LABEL[x.from]}</span>
                <XBtn label={`Tirar da mala: ${x.t}`} onClick={() => set({ bag: t.bag.filter((y) => y.id !== x.id) })} />
              </li>
            ))}
          </ul>
        </>
      )}
      <AddRow label="Mais uma coisa para levar" max={200} onAdd={(v) => set({ bag: [...t.bag, { id: short(), t: v, from: 'meu', done: false }] })} />
      {done > 0 && (
        <button type="button" className="ce-b mt-4" onClick={() => set({ bag: t.bag.map((x) => ({ ...x, done: false })) })}>
          Desmarcar tudo, para a volta
        </button>
      )}
      <Dialog side open={picking} onOpenChange={setPicking} title="Pôr na mala" eyebrow={t.name} accent={CENTRAL_COLOR.viagens}>
        {picking && <BagPicker bag={t.bag} onDone={(more) => (set({ bag: [...t.bag, ...more.map((m) => ({ ...m, id: short(), done: false }))] }), setPicking(false))} />}
      </Dialog>
    </>
  )
}

/* ---------- Gastos: os mesmos de Finanças ---------- */
function Costs({ t, set, today }: { t: Trip; set: Set; today: string }) {
  const all = useCollection('fin_expenses').data ?? EMPTY
  const insert = useInsert('fin_expenses')
  const remove = useRemove('fin_expenses')
  const { settings } = useFinSettings()
  const money = useTripMoney()
  const [edit, setEdit] = useState<FinExpense | 'novo' | null>(null)
  const [plan, setPlan] = useState(false)
  const { lines, spent, plan: total } = tripCosts(t, all)
  const list = expensesOfTrip(all, t.id)
  const name = (id?: string | null) => lines.find((l) => l.id === id)?.name ?? 'Outros'
  const quick = (text: string) => {
    const e = parseQuickExpense(text, settings.methods?.length ? settings.methods : DEFAULT_METHODS, today)
    if (!e.amount) return toast({ message: 'Faltou o valor. Escreva assim: almoço 45 pix.' })
    const cat = guessTripCat(text, t.costs)
    const data = { description: (e.what ?? e.where ?? name(cat)).slice(0, 200), amount: e.amount, date: e.date, category: money.travel.id, paymentMethod: e.method, notes: e.what && e.where ? e.where : null, tripId: t.id, tripCat: cat }
    money.ensure(money.travel.id)
    const id = insert.mutate(data)
    toast({ message: `${formatCurrency(e.amount)} aqui e em Finanças.`, action: { label: 'Desfazer', onClick: () => remove.mutate({ ...data, id } as unknown as FinExpense, 'Gasto desfeito') } })
  }
  return (
    <>
      <p className="ce-sum">
        {formatCurrency(spent)} <small>{total ? `gastos de ${formatCurrency(total)} previstos` : 'gastos até agora'}</small>
      </p>
      <div className="ce-costs">
        {lines.map((l) => (
          <div key={l.id}>
            <div>
              <b>{l.name}</b>
              <span className="ce-sm">{l.plan ? `${formatCurrency(l.spent)} de ${formatCurrency(l.plan)}` : formatCurrency(l.spent)}</span>
            </div>
            <div className={l.plan && l.spent > l.plan ? 'ce-meter is-over' : 'ce-meter'} aria-hidden>
              <i style={{ width: `${l.plan ? Math.min(100, (l.spent / l.plan) * 100) : spent ? (l.spent / spent) * 100 : 0}%` }} />
            </div>
          </div>
        ))}
      </div>
      <button type="button" className="ce-b" onClick={() => setPlan(true)}>
        <Pencil aria-hidden /> Previsto e partes
      </button>
      <section aria-label="O que gastei">
        <h3 className="ce-h">
          O que gastei
          <button type="button" className="ce-b" onClick={() => setEdit('novo')}>
            <Plus aria-hidden /> Com detalhes
          </button>
        </h3>
        <AddRow label="Escreva do seu jeito: almoço 45 pix" onAdd={quick} />
        {list.length > 0 && (
          <ul className="ce-li mt-2" aria-label="Gastos da viagem">
            {list.map((e) => (
              <li key={e.id}>
                <Wallet aria-hidden />
                <button type="button" className="ce-t" aria-label={`Editar ${e.description}`} onClick={() => setEdit(e)}>
                  {e.description}
                  <small>{[dateShort(e.date, today), name(e.tripCat), e.paymentMethod].filter(Boolean).join(', ')}</small>
                </button>
                <b>{formatCurrency(e.amount)}</b>
              </li>
            ))}
          </ul>
        )}
        <p className="ce-sm mt-3">Cada gasto daqui é o mesmo de Finanças, na categoria {money.travel.name}. O que você anotar no botão de Gasto rápido durante a viagem também aparece aqui.</p>
      </section>
      <ExpenseDialog open={!!edit} expense={edit === 'novo' ? null : edit} seed={edit === 'novo' ? { description: '', tripId: t.id, category: money.travel.id } : undefined} onClose={() => setEdit(null)} />
      <Dialog side open={plan} onOpenChange={setPlan} title="Previsto e partes" eyebrow={t.name} accent={CENTRAL_COLOR.viagens}>
        {plan && <PlanForm costs={t.costs} onDone={(costs) => (set({ costs }), setPlan(false))} />}
      </Dialog>
    </>
  )
}
function PlanForm({ costs, onDone }: { costs: TripCost[]; onDone: (c: TripCost[]) => void }) {
  const [rows, setRows] = useState(costs.map((c) => ({ ...c, v: moneyInput(c.plan || undefined) })))
  return (
    <form
      className="ce flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        onDone(rows.filter((r) => r.name.trim()).map(({ v, ...r }) => ({ ...r, name: r.name.trim(), plan: parseMoney(v) ?? 0 })))
      }}
    >
      {rows.map((r, i) => (
        <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_7.5rem_2rem] items-end gap-2">
          <TextField label="Parte" value={r.name} maxLength={80} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
          <TextField label="Previsto (R$)" inputMode="decimal" value={r.v} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)))} />
          <XBtn label={`Tirar ${r.name}`} onClick={() => setRows(rows.filter((_, j) => j !== i))} />
        </div>
      ))}
      <AddRow label="Mais uma parte (ex.: Presentes)" max={80} onAdd={(name) => setRows([...rows, { id: short(), name, plan: 0, v: '' }])} />
      <p className="ce-sm">Se você tirar uma parte, os gastos dela ficam em “Outros”.</p>
      <Button type="submit" className="self-end">
        Salvar
      </Button>
    </form>
  )
}

/* ---------- Lugares e fotos ---------- */
function Stops({ t, set, today }: { t: Trip; set: Set; today: string }) {
  const places = useCollection('places').data ?? EMPTY
  const updatePlace = useUpdate('places')
  const openRef = useOpenRef()
  const [picking, setPicking] = useState(false)
  const [when, setWhen] = useState<Record<string, string>>({})
  const one = (id: string, p: Partial<TripStop>) => set({ stops: t.stops.map((x) => (x.id === id ? { ...x, ...p } : x)) })
  const def = t.startsOn && t.startsOn <= today ? (t.endsOn && t.endsOn < today ? t.endsOn : today) : today
  const visited = (s: TripStop) => {
    const p = places.find((x) => x.id === s.placeId)
    if (!p) return
    const v = { id: newId(), date: when[s.id] || def, photos: s.after.slice(0, 12) }
    const visits = [...(p.visits ?? []), v]
    updatePlace.mutate({ id: p.id, patch: { visits, status: 'visitado', visitedOn: visits.map((x) => x.date).sort().at(-1)! } })
    one(s.id, { visitId: v.id })
    toast({ message: `${p.name} marcado como visitado, aqui e no Explorar.` })
  }
  /** as fotos de “depois” também vão para a visita, no Explorar */
  const after = (s: TripStop, photos: string[]) => {
    one(s.id, { after: photos })
    const p = places.find((x) => x.id === s.placeId)
    if (s.visitId && p?.visits?.some((v) => v.id === s.visitId)) updatePlace.mutate({ id: p.id, patch: { visits: p.visits.map((v) => (v.id === s.visitId ? { ...v, photos: photos.slice(0, 12) } : v)) } })
  }
  return (
    <>
      <div className="ce-two">
        <section aria-label="Antes: as que pesquisei">
          <h3 className="ce-h">Antes: as que pesquisei</h3>
          <PhotoStrip label="Fotos que pesquisei" value={t.photosBefore} onChange={(photosBefore) => set({ photosBefore })} />
        </section>
        <section aria-label="Depois: as que eu tirei">
          <h3 className="ce-h">Depois: as que eu tirei</h3>
          <PhotoStrip label="Fotos que eu tirei" value={t.photosAfter} onChange={(photosAfter) => set({ photosAfter })} />
        </section>
      </div>
      <section aria-label="Lugares">
        <h3 className="ce-h">
          Lugares
          <button type="button" className="ce-b" onClick={() => setPicking(true)}>
            <Plus aria-hidden /> Lugar
          </button>
        </h3>
        {!t.stops.length && <p className="ce-none">Escolha lugares do Explorar ou crie um novo. Cada um tem as fotos de antes e as de depois.</p>}
        {t.stops.map((s) => {
          const p = places.find((x) => x.id === s.placeId)
          if (!p) return null
          const been = !!s.visitId && p.visits?.some((v) => v.id === s.visitId)
          return (
            <article key={s.id} className="ce-stop" aria-label={p.name}>
              <div>
                <MapPin aria-hidden style={{ color: CENTRAL_COLOR.viagens }} />
                <button type="button" className="ce-t" onClick={() => openRef({ type: 'lugar', id: p.id })}>
                  <b>{p.name}</b>
                  <small>{[p.kind, p.city].filter(Boolean).join(', ')}</small>
                </button>
                {been ? (
                  <span className="ce-tag" style={{ '--k': '#4c7d6d' } as CSSProperties}>
                    visitado
                  </span>
                ) : (
                  <>
                    <input type="date" className="ce-time" aria-label={`Dia em que fui a ${p.name}`} value={when[s.id] ?? def} max={today} onChange={(e) => setWhen({ ...when, [s.id]: e.target.value })} />
                    <button type="button" className="ce-b" onClick={() => visited(s)}>
                      Já fui
                    </button>
                  </>
                )}
                <XBtn label={`Tirar ${p.name} da viagem`} onClick={() => set({ stops: t.stops.filter((x) => x.id !== s.id) })} />
              </div>
              <div className="ce-two">
                <PhotoStrip title="Pesquisei" label={`Fotos que pesquisei de ${p.name}`} value={s.before} onChange={(before) => one(s.id, { before })} />
                <PhotoStrip title="Eu tirei" label={`Fotos que tirei em ${p.name}`} value={s.after} onChange={(v) => after(s, v)} />
              </div>
            </article>
          )
        })}
      </section>
      <Dialog side open={picking} onOpenChange={setPicking} title="Lugares da viagem" eyebrow={t.name} accent={CENTRAL_COLOR.viagens}>
        {picking && <PlacePicker city={t.place ?? ''} taken={t.stops.map((s) => s.placeId)} onDone={(ids) => (set({ stops: [...t.stops, ...ids.map((placeId) => ({ id: short(), placeId, before: [], after: [], visitId: null }))] }), setPicking(false))} />}
      </Dialog>
    </>
  )
}

function TripForm({ t, onDone }: { t?: Trip; onDone: (id?: string) => void }) {
  const insert = useInsert('trips')
  const update = useUpdate('trips')
  const remove = useRemove('trips')
  const updateTask = useUpdate('tasks')
  const prep = usePrep(t?.id ?? '')
  const [name, setName] = useState(t?.name ?? '')
  const [place, setPlace] = useState(t?.place ?? '')
  const [from, setFrom] = useState(t?.startsOn ?? '')
  const [to, setTo] = useState(t?.endsOn ?? '')
  const [notes, setNotes] = useState(t?.notes ?? '')
  const bad = !!from && !!to && to < from
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim() || bad) return
        const data = { name: name.trim(), place: place.trim() || null, startsOn: from || null, endsOn: from ? to || from : null, notes: notes.trim() || null }
        if (t) {
          update.mutate({ id: t.id, patch: data })
          for (const x of movePrep(prep, t, data, todayISO())) updateTask.mutate({ id: x.id, patch: { dueDate: x.dueDate } })
        }
        onDone(t ? t.id : insert.mutate({ ...data, days: [], bag: [], costs: DEFAULT_COSTS, stops: [], photosBefore: [], photosAfter: [], favorite: false, position: Date.now() }))
      }}
    >
      <TextField label="Nome da viagem" value={name} maxLength={200} autoFocus required onChange={(e) => setName(e.target.value)} />
      <TextField label="Para onde" value={place} maxLength={200} onChange={(e) => setPlace(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Ida" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextField label="Volta" type="date" value={to} min={from || undefined} disabled={!from} onChange={(e) => setTo(e.target.value)} />
      </div>
      {bad && (
        <p className="m-0 text-sm text-[color:var(--v-status-atrasado)]" role="alert">
          A volta está antes da ida.
        </p>
      )}
      <p className="m-0 text-sm text-muted">Com as datas, a viagem aparece no Calendário e os dias do roteiro surgem sozinhos.</p>
      <TextArea label="Anotações" rows={4} value={notes} maxLength={20000} onChange={(e) => setNotes(e.target.value)} />
      <div className="flex flex-wrap justify-end gap-2">
        {t && (
          <Button variant="danger" onClick={() => (remove.mutate(t, 'Viagem excluída'), onDone(''))}>
            Excluir
          </Button>
        )}
        <Button variant="secondary" onClick={() => onDone()}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!name.trim() || bad}>
          Salvar
        </Button>
      </div>
    </form>
  )
}
