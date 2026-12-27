import { useState, type CSSProperties, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ListFilter, Pencil, Plus, Settings2, Trash2 } from 'lucide-react'
import { Button, ColorField, Dialog, SelectField, TextField } from '@/design-system/components'
import { DuoIcon } from '@/design-system/icons/Icon'
import { cn } from '@/lib/cn'
import { addDaysISO, todayISO } from '@/lib/format'
import {
  addMonthsYM,
  catById,
  catTree,
  catsOf,
  firstDay,
  fmtBRL,
  lastDay,
  methodsOf,
  monthLabel,
  moneyInput,
  parseMoney,
  weekStartSunday,
  ymOf,
  type FinCat,
  type FinCatKind,
  type FinSettings,
  type YM,
} from '@/domain/finance'
import { IconPicker } from '../settings/DecorPanels'
import { useFinSettings } from './useFinance'

/* ---------- valores e selos ---------- */

export function Money({ value, className, sign }: { value: number; className?: string; sign?: boolean }) {
  return <span className={cn('fin-money', value < 0 && 'is-neg', className)}>{sign && value > 0 ? '+' : ''}{fmtBRL(value)}</span>
}

const TONE: Record<string, string> = { recebido: 'ok', paga: 'ok', previsto: 'wait', pendente: 'wait', atrasado: 'late', atrasada: 'late' }
export const FIN_STATUS_LABEL: Record<string, string> = { recebido: 'Recebido', paga: 'Paga', previsto: 'Previsto', pendente: 'Pendente', atrasado: 'Atrasado', atrasada: 'Atrasada' }
/** Selo de status com texto (nunca só a cor). */
/** A categoria numa cápsula na cor dela. */
export const CatCap = ({ c }: { c: { name: string; color: string } }) => <span className="cap-n" style={{ '--c': c.color } as CSSProperties}>{c.name}</span>

export function FinBadge({ status }: { status: string }) {
  return <span className={cn('fin-badge', `is-${TONE[status] ?? 'wait'}`)}>{FIN_STATUS_LABEL[status] ?? status}</span>
}

export function CatTag({ cat }: { cat: FinCat }) {
  return (
    <span className="fin-cat" style={{ '--c': cat.color } as React.CSSProperties}>
      <i aria-hidden />
      {cat.name}
    </span>
  )
}

/* ---------- mês e período ---------- */

export function MonthNav({ ym, onChange, label = 'Mês' }: { ym: YM; onChange: (ym: YM) => void; label?: string }) {
  const now = ymOf(todayISO())
  return (
    <div className="fin-month" role="group" aria-label={label}>
      <button type="button" className="fin-month-btn" aria-label="Mês anterior" onClick={() => onChange(addMonthsYM(ym, -1))}>
        <ChevronLeft aria-hidden />
      </button>
      <span className="fin-month-name" aria-live="polite">
        {monthLabel(ym)}
      </span>
      <button type="button" className="fin-month-btn" aria-label="Próximo mês" onClick={() => onChange(addMonthsYM(ym, 1))}>
        <ChevronRight aria-hidden />
      </button>
      {ym !== now && (
        <button type="button" className="chip chip-sm" onClick={() => onChange(now)}>
          Este mês
        </button>
      )}
    </div>
  )
}

export type PeriodKey = 'hoje' | 'semana' | 'mes' | 'mes-anterior' | 'ano' | 'tudo' | 'escolher'
export const PERIOD_LABEL: Record<PeriodKey, string> = { hoje: 'Hoje', semana: 'Esta semana', mes: 'Este mês', 'mes-anterior': 'Mês passado', ano: 'Este ano', tudo: 'Tudo', escolher: 'Escolher datas' }
export interface Period {
  key: PeriodKey
  from: string
  to: string
}
export function periodOf(key: PeriodKey, today = todayISO(), custom?: { from: string; to: string }): Period {
  const ym = ymOf(today)
  if (key === 'hoje') return { key, from: today, to: today }
  if (key === 'semana') return { key, from: weekStartSunday(today), to: addDaysISO(weekStartSunday(today), 6) }
  if (key === 'mes') return { key, from: firstDay(ym), to: lastDay(ym) }
  if (key === 'mes-anterior') return { key, from: firstDay(addMonthsYM(ym, -1)), to: lastDay(addMonthsYM(ym, -1)) }
  if (key === 'ano') return { key, from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` }
  if (key === 'escolher') return { key, from: custom?.from || firstDay(ym), to: custom?.to || lastDay(ym) }
  return { key, from: '0000-01-01', to: '9999-12-31' }
}

export interface FilterState {
  period: Period
  cat: string
  method: string
  status: string
}
/**
 * Todos os filtros num botão só (pedido de 14/12): período, categoria, forma de pagamento e status.
 * O número no botão diz quantos filtros estão ligados.
 */
export function FinFilters({ value, onChange, kind, settings, statuses, periods = ['hoje', 'semana', 'mes', 'mes-anterior', 'ano', 'tudo', 'escolher'], withMethod = true }: { value: FilterState; onChange: (v: FilterState) => void; kind: FinCatKind; settings: FinSettings; statuses?: { value: string; label: string }[]; periods?: PeriodKey[]; withMethod?: boolean }) {
  const on = [value.period.key !== 'mes', value.cat !== '', value.method !== '', value.status !== ''].filter(Boolean).length
  const set = (p: Partial<FilterState>) => onChange({ ...value, ...p })
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" className={cn('fin-filter-btn', on > 0 && 'is-on')} aria-label={`Filtros${on ? ` (${on} ligados)` : ''}`}>
          <ListFilter aria-hidden />
          Filtros
          {on > 0 && <b>{on}</b>}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="popover fin-filters" align="end" sideOffset={6} collisionPadding={12}>
          <p className="m-0 font-display text-xl font-semibold">Filtros</p>
          {periods.length > 0 && <fieldset className="fin-fieldset">
            <legend>Período</legend>
            <div className="flex flex-wrap gap-1.5">
              {periods.map((k) => (
                <button key={k} type="button" className="chip chip-sm" aria-pressed={value.period.key === k} onClick={() => set({ period: periodOf(k, todayISO(), value.period) })}>
                  {PERIOD_LABEL[k]}
                </button>
              ))}
            </div>
            {value.period.key === 'escolher' && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <TextField label="De" type="date" value={value.period.from} onChange={(e) => set({ period: { ...value.period, from: e.target.value } })} />
                <TextField label="Até" type="date" value={value.period.to} onChange={(e) => set({ period: { ...value.period, to: e.target.value } })} />
              </div>
            )}
          </fieldset>}
          <CatSelect label="Categoria" kind={kind} settings={settings} value={value.cat} onChange={(cat) => set({ cat })} allLabel="Todas" />
          {withMethod && <SelectField label="Forma de pagamento" value={value.method} onChange={(e) => set({ method: e.target.value })} options={[{ value: '', label: 'Todas' }, ...methodsOf(settings).map((m) => ({ value: m, label: m }))]} />}
          {statuses && <SelectField label="Status" value={value.status} onChange={(e) => set({ status: e.target.value })} options={[{ value: '', label: 'Todos' }, ...statuses]} />}
          {on > 0 && (
            <Button variant="ghost" size="sm" onClick={() => onChange({ period: periodOf('mes'), cat: '', method: '', status: '' })}>
              Limpar filtros
            </Button>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
export const initialFilters = (): FilterState => ({ period: periodOf('mes'), cat: '', method: '', status: '' })
/** A categoria filtrada inclui as subcategorias dela. */
export const catMatches = (list: FinCat[], filter: string, cat: string | null | undefined) => !filter || cat === filter || list.find((c) => c.id === cat)?.parentId === filter

/* ---------- campos ---------- */

/** Valor em reais: aceita 35, 35,90 ou 1.234,56. */
export function MoneyField({ label, value, onChange, required, autoFocus }: { label: string; value: string; onChange: (v: string) => void; required?: boolean; autoFocus?: boolean }) {
  const bad = value.trim() !== '' && parseMoney(value) == null
  return <TextField label={label} inputMode="decimal" placeholder="0,00" value={value} onChange={(e) => onChange(e.target.value)} required={required} autoFocus={autoFocus} aria-invalid={bad || undefined} hint={bad ? 'Use só números, como 35,90' : undefined} />
}
export const moneyText = moneyInput

export function CatSelect({ label, kind, settings, value, onChange, allLabel }: { label: string; kind: FinCatKind; settings: FinSettings; value: string; onChange: (v: string) => void; allLabel?: string }) {
  const tree = catTree(catsOf(settings, kind))
  const known = !value || tree.some((t) => t.cat.id === value)
  return (
    <SelectField
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      options={[...(allLabel ? [{ value: '', label: allLabel }] : [{ value: '', label: 'Sem categoria' }]), ...tree.map((t) => ({ value: t.cat.id, label: `${t.depth ? '   └ ' : ''}${t.cat.name}` })), ...(known ? [] : [{ value, label: 'Categoria excluída' }])]}
    />
  )
}
export function MethodSelect({ settings, value, onChange }: { settings: FinSettings; value: string; onChange: (v: string) => void }) {
  const list = methodsOf(settings)
  return <SelectField label="Forma de pagamento" value={value} onChange={(e) => onChange(e.target.value)} options={[{ value: '', label: '—' }, ...list.map((m) => ({ value: m, label: m })), ...(value && !list.includes(value) ? [{ value, label: value }] : [])]} />
}

/** Confirmação de exclusão em dois toques (o registro vai para a Lixeira). */
export function DeleteButton({ label, onDelete }: { label: string; onDelete: () => void }) {
  const [sure, setSure] = useState(false)
  return (
    <Button variant="ghost" className="mr-auto !text-[color:var(--v-status-atrasado)]" onClick={() => (sure ? onDelete() : setSure(true))}>
      <Trash2 aria-hidden /> {sure ? 'Tocar de novo para excluir' : label}
    </Button>
  )
}

/* ---------- estados vazios ---------- */

export function FinEmpty({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="fin-empty">
      <svg viewBox="0 0 64 64" aria-hidden className="fin-empty-art">
        <circle cx="32" cy="32" r="28" />
        <path d="M20 40h24M22 34h20M26 28h12M32 16v4" />
      </svg>
      <h3>{title}</h3>
      <div className="fin-empty-text">{children}</div>
      {actions && <div className="flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  )
}

/* ---------- configurações e categorias ---------- */

/** O saldo inicial, a data de início, o limite geral do mês e as formas de pagamento. */
export function FinSettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Configurações das Finanças" eyebrow="Finanças" accent="var(--v-pillar-financas)">
      {open && <SettingsForm onClose={onClose} />}
    </Dialog>
  )
}
function SettingsForm({ onClose }: { onClose: () => void }) {
  const { settings, save } = useFinSettings()
  const [balance, setBalance] = useState(moneyInput(settings.startBalance))
  const [start, setStart] = useState(settings.startDate ?? '')
  const [limit, setLimit] = useState(moneyInput(settings.monthlyLimit))
  const [methods, setMethods] = useState(methodsOf(settings))
  const [newMethod, setNewMethod] = useState('')
  const [error, setError] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const b = parseMoney(balance)
    if (balance.trim() && b == null) return setError('O saldo inicial precisa ser um valor, como 1.250,00.')
    if (b != null && !start) return setError('Diga a data em que o saldo inicial valia.')
    const l = parseMoney(limit)
    if (limit.trim() && (l == null || l <= 0)) return setError('O limite precisa ser um valor maior que zero.')
    save({ startBalance: b, startDate: start || null, monthlyLimit: l, methods })
    onClose()
  }
  const move = (i: number, d: -1 | 1) => {
    const next = [...methods]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    setMethods(next)
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <p className="m-0 text-sm text-muted">O saldo disponível começa no saldo inicial, na data de início, e daí em diante soma o que entrou e tira o que saiu. Sem ele, o saldo parte de R$ 0,00 e o fechamento avisa.</p>
      <div className="grid gap-3 tablet:grid-cols-2">
        <MoneyField label="Saldo inicial disponível" value={balance} onChange={setBalance} />
        <TextField label="Data de início" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
      </div>
      <MoneyField label="Limite do mês para despesas variáveis" value={limit} onChange={setLimit} />
      <fieldset className="fin-fieldset">
        <legend>Formas de pagamento</legend>
        <ul className="fin-edit-list">
          {methods.map((m, i) => (
            <li key={m}>
              <span className="flex-1">{m}</span>
              <button type="button" className="icon-btn-sm" aria-label={`Subir ${m}`} disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp aria-hidden />
              </button>
              <button type="button" className="icon-btn-sm" aria-label={`Descer ${m}`} disabled={i === methods.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown aria-hidden />
              </button>
              <button type="button" className="icon-btn-sm" aria-label={`Tirar ${m}`} onClick={() => setMethods(methods.filter((x) => x !== m))}>
                <Trash2 aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-end gap-2">
          <TextField label="Nova forma de pagamento" value={newMethod} maxLength={60} onChange={(e) => setNewMethod(e.target.value)} className="flex-1" />
          <Button
            variant="secondary"
            onClick={() => {
              const t = newMethod.trim()
              if (t && !methods.some((m) => m.toLowerCase() === t.toLowerCase())) setMethods([...methods, t])
              setNewMethod('')
            }}
          >
            <Plus aria-hidden /> Adicionar
          </Button>
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}

const KIND_TITLE: Record<FinCatKind, string> = { entrada: 'Categorias das entradas', fixa: 'Categorias das despesas fixas', variavel: 'Categorias das despesas variáveis', investimento: 'Tipos de investimento' }
/** Botão que abre as categorias de um tipo (criar, editar, subcategorias, cor, símbolo, ordem e limite). */
export function CategoriesButton({ kind }: { kind: FinCatKind }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Settings2 aria-hidden /> Categorias
      </Button>
      <Dialog open={open} onOpenChange={setOpen} title={KIND_TITLE[kind]} eyebrow="Finanças" accent="var(--v-pillar-financas)">
        {open && <CategoriesEditor kind={kind} />}
      </Dialog>
    </>
  )
}
function CategoriesEditor({ kind }: { kind: FinCatKind }) {
  const { settings, saveCats } = useFinSettings()
  const list = catsOf(settings, kind)
  const [editing, setEditing] = useState<FinCat | 'nova' | null>(null)
  const tree = catTree(list)
  const move = (cat: FinCat, d: -1 | 1) => {
    const siblings = list.filter((x) => (x.parentId ?? '') === (cat.parentId ?? ''))
    const i = siblings.findIndex((x) => x.id === cat.id)
    const other = siblings[i + d]
    if (!other) return
    const a = list.indexOf(cat)
    const b = list.indexOf(other)
    const next = [...list]
    ;[next[a], next[b]] = [next[b]!, next[a]!]
    saveCats(kind, next)
  }
  if (editing) return <CatForm kind={kind} cat={editing === 'nova' ? null : editing} list={list} onSave={(next) => (saveCats(kind, next), setEditing(null))} onCancel={() => setEditing(null)} />
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-sm text-muted">Mude o nome, a cor, o símbolo e a ordem, crie subcategorias{kind === 'variavel' ? ' e defina o limite do mês de cada uma' : ''}. Os registros guardam a categoria: excluir uma deixa os registros dela como “Sem categoria”.</p>
      <ul className="fin-edit-list">
        {tree.map(({ cat, depth }) => {
          const siblings = list.filter((x) => (x.parentId ?? '') === (cat.parentId ?? ''))
          const i = siblings.findIndex((x) => x.id === cat.id)
          return (
            <li key={cat.id} className={cn(depth && 'is-sub')}>
              <DuoIcon name={cat.icon ?? 'tag'} color={cat.color} size="sm" />
              <span className="min-w-0 flex-1 truncate">{cat.name}</span>
              {cat.limit ? <small className="text-muted">limite {fmtBRL(cat.limit)}</small> : null}
              <button type="button" className="icon-btn-sm" aria-label={`Subir ${cat.name}`} disabled={i === 0} onClick={() => move(cat, -1)}>
                <ArrowUp aria-hidden />
              </button>
              <button type="button" className="icon-btn-sm" aria-label={`Descer ${cat.name}`} disabled={i === siblings.length - 1} onClick={() => move(cat, 1)}>
                <ArrowDown aria-hidden />
              </button>
              <button type="button" className="icon-btn-sm" aria-label={`Editar ${cat.name}`} onClick={() => setEditing(cat)}>
                <Pencil aria-hidden />
              </button>
            </li>
          )
        })}
      </ul>
      <Button variant="secondary" onClick={() => setEditing('nova')}>
        <Plus aria-hidden /> Nova categoria
      </Button>
    </div>
  )
}
function CatForm({ kind, cat, list, onSave, onCancel }: { kind: FinCatKind; cat: FinCat | null; list: FinCat[]; onSave: (next: FinCat[]) => void; onCancel: () => void }) {
  const [name, setName] = useState(cat?.name ?? '')
  const [color, setColor] = useState(cat?.color ?? '#3a9a72')
  const [icon, setIcon] = useState(cat?.icon ?? 'tag')
  const [parent, setParent] = useState(cat?.parentId ?? '')
  const [limit, setLimit] = useState(moneyInput(cat?.limit))
  const [pick, setPick] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hasSubs = !!cat && list.some((x) => x.parentId === cat.id)
  const parents = list.filter((x) => !x.parentId && x.id !== cat?.id)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome à categoria.')
    if (list.some((x) => x.id !== cat?.id && x.name.toLowerCase() === n.toLowerCase() && (x.parentId ?? '') === parent)) return setError('Já existe uma categoria com esse nome aqui.')
    const l = parseMoney(limit)
    if (limit.trim() && (l == null || l <= 0)) return setError('O limite precisa ser um valor maior que zero.')
    const data: FinCat = { id: cat?.id ?? Math.random().toString(36).slice(2, 10), name: n, color, icon, parentId: parent || null, limit: kind === 'variavel' ? l : null }
    onSave(cat ? list.map((x) => (x.id === cat.id ? data : x)) : [...list, data])
  }
  const remove = () => onSave(list.filter((x) => x.id !== cat!.id).map((x) => (x.parentId === cat!.id ? { ...x, parentId: null } : x)))
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="flex items-end gap-3">
        <button type="button" className="cat-icon-btn" aria-label="Escolher o símbolo" aria-expanded={pick} onClick={() => setPick(!pick)}>
          <DuoIcon name={icon} color={color} size="lg" />
        </button>
        <TextField label="Nome" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoFocus={!cat} required className="flex-1" />
      </div>
      {pick && <IconPicker value={icon} color={color} onPick={(v) => (setIcon(v), setPick(false))} />}
      <ColorField label="Cor" value={color} onChange={(v) => v && setColor(v)} />
      {!hasSubs && <SelectField label="É subcategoria de" value={parent} onChange={(e) => setParent(e.target.value)} options={[{ value: '', label: 'Nenhuma (categoria principal)' }, ...parents.map((p) => ({ value: p.id, label: p.name }))]} />}
      {kind === 'variavel' && <MoneyField label="Limite do mês (opcional)" value={limit} onChange={setLimit} />}
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {cat && list.length > 1 && <DeleteButton label="Excluir categoria" onDelete={remove} />}
        <Button variant="secondary" onClick={onCancel}>
          Voltar
        </Button>
        <Button type="submit">{cat ? 'Salvar' : 'Criar categoria'}</Button>
      </div>
    </form>
  )
}

export const catOf = (settings: FinSettings, kind: FinCatKind, id: string | null | undefined) => catById(catsOf(settings, kind), id)
