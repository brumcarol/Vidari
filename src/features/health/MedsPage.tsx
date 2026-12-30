import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Bell, BellOff, Check, Pencil, Plus, ShoppingBasket, Syringe, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { WeekdayPicker } from '../common/WeekdayPicker'
import { toast } from '@/design-system/components/Toaster'
import type { HealthMed, HealthVaccine } from '@/domain/entities'
import { medWeek, runningOut } from '@/domain/meds'
import { medKey, NOTICE_PREFS, parseMedKey, type NoticePrefs } from '@/domain/notices'
import { nowISO } from '@/lib/id'
import { todayISO } from '@/lib/format'
import { fold } from '@/lib/search'
import { PageHeader } from '../common/PageHeader'
import { usePreference } from '../prefs/usePreference'
import { Actions, Err, FilesField, FilesView } from './parts'
import { useMeds } from './useMeds'

const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const br = (iso: string) => iso.split('-').reverse().join('/')
const count = (n: number) => String(n).replace('.', ',')
const daysOf = (m: HealthMed) => (m.weekdays.length && m.weekdays.length < 7 ? [...m.weekdays].sort().map((d) => WEEK[d]).join(', ') : 'todo dia')
const ACCENT = 'var(--v-pillar-saude)'

/** Saúde › Remédios e vacinas (31/12): tudo escrito por ela. O app marca, conta a caixa e avisa; nunca sugere remédio, dose ou vacina. */
export function MedsPage() {
  const m = useMeds()
  const today = todayISO()
  const [editing, setEditing] = useState<HealthMed | 'novo' | null>(null)
  const [vaccine, setVaccine] = useState<HealthVaccine | 'nova' | null>(null)
  const { value } = usePreference<NoticePrefs>('avisos', NOTICE_PREFS)
  const notices = { ...NOTICE_PREFS.meds, ...value.meds }
  useNoticeAnswer(m)
  const done = m.today.filter((d) => d.taken).length
  const now = m.meds.filter((x) => !x.archived && !(x.endsOn && x.endsOn < today))
  const old = m.meds.filter((x) => !now.includes(x))
  const other = now.filter((x) => !m.today.some((d) => d.med.id === x.id)).sort((a, b) => a.name.localeCompare(b.name))
  return (
    <>
      <PageHeader page={pageByKey('saude-remedios')!} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="cc-two">
          <section className="card cc-box" aria-label="Remédios de hoje">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2>Remédios de hoje</h2>
              {m.today.length > 0 && <span className={`cc-tag${done === m.today.length ? ' is-paga' : ''}`}>{done} de {m.today.length} tomados</span>}
            </div>
            {m.loading ? null : m.today.length ? (
              <ul className="md-list">
                {m.today.map((d) => (
                  <li key={d.logId}>
                    <button type="button" className="md-check" aria-pressed={d.taken} aria-label={`Tomei ${d.med.name}, ${d.time}`} onClick={() => m.take(d.med.id, today, d.time, !d.taken)}>
                      <Check aria-hidden />
                    </button>
                    <MedText med={d.med} first={d.time} left={m.left(d.med)} onEdit={() => setEditing(d.med)} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 py-4 text-muted">{now.length ? 'Nenhum remédio para hoje.' : 'Nenhum remédio anotado ainda.'}</p>
            )}
            {other.length > 0 && (
              <>
                <h3 className="md-sub">Nos outros dias</h3>
                <ul className="md-list">
                  {other.map((x) => (
                    <li key={x.id}>
                      <MedText med={x} first={x.startsOn > today ? `começa em ${br(x.startsOn)}` : daysOf(x)} left={m.left(x)} onEdit={() => setEditing(x)} />
                    </li>
                  ))}
                </ul>
              </>
            )}
            <Button className="self-start" onClick={() => setEditing('novo')}>
              <Plus aria-hidden /> Remédio
            </Button>
            <p className="m-0 text-sm text-muted">Você escreve o nome, a dose e o horário que o seu médico passou. O app não sugere remédio, dose nem vacina.</p>
            {old.length > 0 && (
              <details className="text-sm text-muted">
                <summary className="cursor-pointer py-2">Que você não toma mais ({old.length})</summary>
                <ul className="md-list">
                  {old.map((x) => (
                    <li key={x.id}>
                      <MedText med={x} first={x.endsOn ? `até ${br(x.endsOn)}` : 'guardado'} left={null} onEdit={() => setEditing(x)} />
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
          <div className="flex flex-col gap-5">
            <Week m={m} />
            <section className="card cc-box" aria-label="O aviso no celular">
              <h2>O aviso no celular</h2>
              <p className="m-0 text-sm text-muted">
                {notices.on ? 'Toca na hora de cada remédio com o sininho ligado, com os botões “Tomei” e “Daqui a pouco” (avisa de novo em 15 minutos).' : 'Os avisos de remédio estão desligados.'}
                {notices.on && !notices.name ? ' O nome do remédio não aparece na tela bloqueada.' : ''}
              </p>
              <Link to="/sistema/configuracoes" className="self-start text-sm font-semibold text-brand">
                Mudar em Configurações, Avisos no celular
              </Link>
            </section>
            <Vaccines onOpen={setVaccine} />
          </div>
        </div>
      </div>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title={editing === 'novo' ? 'Novo remédio' : 'Editar remédio'} eyebrow="Remédios e vacinas" accent={ACCENT} side>
        {editing && <MedForm med={editing === 'novo' ? null : editing} left={editing === 'novo' ? null : m.left(editing)} onDone={() => setEditing(null)} />}
      </Dialog>
      <Dialog open={!!vaccine} onOpenChange={(o) => !o && setVaccine(null)} title={vaccine === 'nova' ? 'Nova vacina' : 'Editar vacina'} eyebrow="Remédios e vacinas" accent={ACCENT} side>
        {vaccine && <VaccineForm vaccine={vaccine === 'nova' ? null : vaccine} onDone={() => setVaccine(null)} />}
      </Dialog>
    </>
  )
}

/** Os botões do aviso (“Tomei” e “Daqui a pouco”) abrem o app aqui, com a dose no endereço. */
function useNoticeAnswer(m: ReturnType<typeof useMeds>) {
  const { tomei, adiar } = useSearch({ strict: false }) as { tomei?: string; adiar?: string }
  const later = usePreference<{ at: Record<string, string> }>('remedios-adiados', { at: {} })
  const navigate = useNavigate()
  const answered = useRef('')
  const key = tomei ?? adiar
  useEffect(() => {
    if (!key || m.loading || answered.current === key) return
    answered.current = key
    const d = parseMedKey(key)
    const med = d && m.meds.find((x) => x.id === d.medId)
    if (med && tomei) {
      m.take(med.id, d.day, d.time, true)
      toast({ message: `${med.name}, ${d.time}: marcado como tomado.` })
    } else if (med) {
      const at = new Date(Date.now() + 15 * 60_000)
      // guarda só os que ainda vão tocar
      const waiting = Object.entries(later.value.at).filter(([, iso]) => iso > nowISO())
      later.save({ at: { ...Object.fromEntries(waiting), [medKey(d.medId, d.day, d.time)]: at.toISOString() } })
      toast({ message: `Aviso de novo às ${at.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}.` })
    }
    void navigate({ to: pageByKey('saude-remedios')!.path, search: {}, replace: true } as never)
    // só quando chega pelo aviso
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, m.loading])
}

function MedText({ med, first, left, onEdit }: { med: HealthMed; first: string; left: number | null; onEdit: () => void }) {
  const low = runningOut(med, left)
  const shop = useCollection('shop_items').data ?? []
  const insert = useInsert('shop_items')
  const remove = useRemove('shop_items')
  const waiting = shop.some((x) => x.status === 'pendente' && fold(x.name) === fold(med.name))
  const buy = () => {
    const data = { kind: 'geral', listId: null, itemId: null, name: med.name, category: 'Saúde', image: null, qty: 1, unit: 'un', status: 'pendente', origin: 'avulso', position: Date.now() }
    const id = insert.mutate(data as never)
    toast({ message: `${med.name} está nas Compras gerais.`, action: { label: 'Desfazer', onClick: () => remove.mutate({ ...data, id } as never, 'Compra desfeita') } })
  }
  return (
    <>
      <div className="md-text">
        <b>{med.name}</b>
        <small>{[first, med.dose].filter(Boolean).join(' · ')}</small>
        {left != null && (
          <small className={low ? 'is-low' : undefined}>
            {count(left)} na caixa{low ? ', está acabando' : ''}
          </small>
        )}
      </div>
      <span className="md-acts">
        {low && (
          <Button size="sm" variant="secondary" disabled={waiting} onClick={buy}>
            <ShoppingBasket aria-hidden /> {waiting ? 'Está nas Compras' : 'Pôr nas Compras'}
          </Button>
        )}
        {med.notify ? <Bell className="h-4 w-4 text-muted" role="img" aria-label="Avisa no celular" /> : <BellOff className="h-4 w-4 text-muted" role="img" aria-label="Não avisa" />}
        <button type="button" className="icon-btn" aria-label={`Editar ${med.name}`} onClick={onEdit}>
          <Pencil aria-hidden className="h-4 w-4" />
        </button>
      </span>
    </>
  )
}

function Week({ m }: { m: ReturnType<typeof useMeds> }) {
  const today = todayISO()
  if (!m.meds.length) return null
  return (
    <section className="card cc-box" aria-label="Esta semana">
      <h2>Esta semana</h2>
      <div className="md-week">
        {medWeek(m.meds, m.logs, today).map((d, i) => {
          const all = d.total > 0 && d.taken === d.total
          const past = d.iso <= today
          return (
            <div key={d.iso}>
              <span aria-hidden>{WEEK[i]}</span>
              <i className={[all ? 'is-ok' : '', d.iso === today ? 'is-today' : ''].join(' ')} role="img" aria-label={`${WEEK[i]}: ${d.total ? `${d.taken} de ${d.total}` : 'nenhum'}`}>
                {!d.total || !past ? '' : all ? '✓' : `${d.taken}/${d.total}`}
              </i>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Vaccines({ onOpen }: { onOpen: (v: HealthVaccine | 'nova') => void }) {
  const today = todayISO()
  const list = [...(useCollection('health_vaccines').data ?? [])].sort((a, b) => (b.date ?? b.nextOn ?? '').localeCompare(a.date ?? a.nextOn ?? ''))
  return (
    <section className="card cc-box" aria-label="Vacinas">
      <h2>Vacinas</h2>
      {list.length > 0 && (
        <ul className="md-list">
          {list.map((v) => (
            <li key={v.id}>
              <div className="md-text">
                <b>{v.name}</b>
                <small>{[v.dose, v.date ? br(v.date) : 'ainda não tomei', v.place].filter(Boolean).join(', ')}</small>
                {v.files.length > 0 && <FilesView files={v.files} empty={null} />}
              </div>
              <span className="md-acts">
                {v.nextOn ? <span className={`cc-tag${v.nextOn < today ? ' is-atrasada' : ''}`}>próxima {br(v.nextOn)}</span> : v.date && <span className="cc-tag is-paga">feita</span>}
                <button type="button" className="icon-btn" aria-label={`Editar ${v.name}`} onClick={() => onOpen(v)}>
                  <Pencil aria-hidden className="h-4 w-4" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="m-0 text-sm text-muted">Dá para guardar a foto da carteirinha. A data da próxima dose é você quem põe, e ela aparece no Calendário.</p>
      <Button className="self-start" variant="secondary" onClick={() => onOpen('nova')}>
        <Syringe aria-hidden /> Vacina
      </Button>
    </section>
  )
}

const num = (s: string) => {
  const n = Number(s.trim().replace(',', '.'))
  return s.trim() && Number.isFinite(n) && n >= 0 ? n : null
}
function MedForm({ med, left, onDone }: { med: HealthMed | null; left: number | null; onDone: () => void }) {
  const insert = useInsert('health_meds')
  const update = useUpdate('health_meds')
  const remove = useRemove('health_meds')
  const [name, setName] = useState(med?.name ?? '')
  const [dose, setDose] = useState(med?.dose ?? '')
  const [times, setTimes] = useState<string[]>(med?.times.length ? med.times : ['08:00'])
  const [weekdays, setWeekdays] = useState<number[]>(med?.weekdays ?? [])
  const [startsOn, setStartsOn] = useState(med?.startsOn ?? todayISO())
  const [endsOn, setEndsOn] = useState(med?.endsOn ?? '')
  const [stock, setStock] = useState(left == null ? '' : count(left))
  const [per, setPer] = useState(count(med?.perDose ?? 1))
  const [notify, setNotify] = useState(med?.notify ?? true)
  const [notes, setNotes] = useState(med?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const save = () => {
    const hours = [...new Set(times.filter((t) => /^\d{2}:\d{2}$/.test(t)))].sort()
    if (!name.trim()) return setError('Escreva o nome do remédio.')
    if (!hours.length) return setError('Ponha pelo menos um horário.')
    if (!startsOn) return setError('Informe quando começa.')
    if (endsOn && endsOn < startsOn) return setError('O fim precisa ser depois do começo.')
    const have = num(stock)
    const perDose = num(per)
    if (stock.trim() && have == null) return setError('Quantos na caixa precisa ser um número.')
    if (!perDose) return setError('Quantos saem da caixa por vez precisa ser um número maior que zero.')
    // só recomeça a contar quando ela muda o número da caixa
    const box = have === left && perDose === med?.perDose ? {} : { stock: have, stockAt: have == null ? null : nowISO(), perDose }
    const data = { name: name.trim(), dose: dose.trim() || null, times: hours, weekdays: weekdays.length === 7 ? [] : weekdays, startsOn, endsOn: endsOn || null, notify, notes: notes.trim() || null }
    if (med) update.mutate({ id: med.id, patch: { ...data, ...box } })
    else insert.mutate({ ...data, stock: have, stockAt: have == null ? null : nowISO(), perDose, archived: false, position: Date.now() })
    onDone()
  }
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <TextField label="Nome" value={name} maxLength={120} autoFocus={!med} onChange={(e) => setName(e.target.value)} />
      <TextField label="Dose" value={dose} maxLength={120} placeholder="Ex.: 1 comprimido" onChange={(e) => setDose(e.target.value)} />
      <div className="field">
        <span className="field-label">Horários</span>
        <div className="flex flex-wrap items-center gap-2">
          {times.map((t, i) => (
            <span key={i} className="inline-flex items-center gap-1">
              <input type="time" className="input !w-auto" aria-label={`Horário ${i + 1}`} value={t} onChange={(e) => setTimes(times.map((x, j) => (j === i ? e.target.value : x)))} />
              {times.length > 1 && (
                <button type="button" className="icon-btn" aria-label={`Tirar o horário ${i + 1}`} onClick={() => setTimes(times.filter((_, j) => j !== i))}>
                  <X aria-hidden className="h-4 w-4" />
                </button>
              )}
            </span>
          ))}
          {times.length < 12 && (
            <Button size="sm" variant="secondary" onClick={() => setTimes([...times, '20:00'])}>
              <Plus aria-hidden /> Horário
            </Button>
          )}
        </div>
      </div>
      <WeekdayPicker value={weekdays} onChange={setWeekdays} label="Em quais dias" hint="Sem nenhum marcado, vale todo dia." />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Começa em" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
        <TextField label="Até quando" type="date" value={endsOn} hint="Vazio: sem data para acabar." onChange={(e) => setEndsOn(e.target.value)} />
        <TextField label="Tem na caixa" inputMode="decimal" value={stock} placeholder="opcional" onChange={(e) => setStock(e.target.value)} />
        <TextField label="Saem por vez" inputMode="decimal" value={per} onChange={(e) => setPer(e.target.value)} />
      </div>
      <button type="button" className="chip self-start" aria-pressed={notify} onClick={() => setNotify(!notify)}>
        {notify ? <Bell aria-hidden className="h-4 w-4" /> : <BellOff aria-hidden className="h-4 w-4" />} Avisar no celular
      </button>
      <TextArea label="Observações" value={notes} maxLength={4000} onChange={(e) => setNotes(e.target.value)} />
      {med && (
        <Button size="sm" variant="secondary" className="self-start" onClick={() => (update.mutate({ id: med.id, patch: { archived: !med.archived } }), onDone())}>
          {med.archived ? 'Voltar a tomar' : 'Não tomo mais'}
        </Button>
      )}
      <Err msg={error} />
      <Actions onCancel={onDone} submit={med ? 'Salvar' : 'Guardar'} onDelete={med ? () => (remove.mutate(med, 'Remédio excluído'), onDone()) : undefined} />
    </form>
  )
}

function VaccineForm({ vaccine: v, onDone }: { vaccine: HealthVaccine | null; onDone: () => void }) {
  const insert = useInsert('health_vaccines')
  const update = useUpdate('health_vaccines')
  const remove = useRemove('health_vaccines')
  const [f, setF] = useState({ name: v?.name ?? '', dose: v?.dose ?? '', date: v?.date ?? '', nextOn: v?.nextOn ?? '', place: v?.place ?? '', notes: v?.notes ?? '' })
  const [files, setFiles] = useState(v?.files ?? [])
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const save = () => {
    if (!f.name.trim()) return setError('Escreva o nome da vacina.')
    const data = { name: f.name.trim(), dose: f.dose.trim() || null, date: f.date || null, nextOn: f.nextOn || null, place: f.place.trim() || null, notes: f.notes.trim() || null, files }
    if (v) update.mutate({ id: v.id, patch: data })
    else insert.mutate({ ...data, position: Date.now() })
    onDone()
  }
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <TextField label="Nome" value={f.name} maxLength={120} autoFocus={!v} onChange={set('name')} />
      <TextField label="Dose" value={f.dose} maxLength={80} placeholder="Ex.: 1ª dose, reforço" onChange={set('dose')} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Tomei em" type="date" value={f.date} onChange={set('date')} />
        <TextField label="Próxima dose" type="date" value={f.nextOn} onChange={set('nextOn')} />
      </div>
      <TextField label="Onde" value={f.place} maxLength={200} onChange={set('place')} />
      <FilesField label="Foto da carteirinha" value={files} onChange={setFiles} folder="saude" max={10} />
      <TextArea label="Observações" value={f.notes} maxLength={4000} onChange={set('notes')} />
      <Err msg={error} />
      <Actions onCancel={onDone} submit={v ? 'Salvar' : 'Guardar'} onDelete={v ? () => (remove.mutate(v, 'Vacina excluída'), onDone()) : undefined} />
    </form>
  )
}
