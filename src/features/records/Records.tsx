import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from '@tanstack/react-router'
import { Camera, ChevronLeft, ChevronRight, Hash, Link2, MessageSquare, Palette, Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { Button, ColorField, Dialog, Segmented, TextArea, TextField } from '@/design-system/components'
import type { CheckItemKind, CheckRecord } from '@/domain/entities'
import { LINK_TYPE_LABELS, type LinkType } from '@/domain/links'
import { EMPTY_SPEC, hasSpec, periodDays, RECORD_FIELD_HINTS, RECORD_FIELD_LABELS, RECORD_FIELDS, recordsOf, shiftPeriod, specKey, specOwnerOf, suggestSpec, summarize, useRecordAsk, type Period, type RecordField, type RecordSpec, type SpecOwner } from '@/domain/records'
import { cn } from '@/lib/cn'
import { dateWithWeekday, dayMonth, todayISO } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { Photo, PhotoField } from '../explore/PhotoField'
import { typeLabel, useLinkables, useOpenRef, type Linkable } from '../links/useLinkables'

const EMPTY: never[] = []
const FIELD_ICON: Record<RecordField, typeof MessageSquare> = { comentario: MessageSquare, ligar: Link2, foto: Camera, cor: Palette, numero: Hash }
/** Os tipos mais pedidos para ligar a um registro (os outros ficam em “qualquer coisa”). */
const REF_TYPES: (LinkType | '')[] = ['livro', 'titulo', 'produto', 'estudo', 'musica', 'album', 'lugar', 'hobby', 'exercicio', '']
const LINK_KIND: Record<CheckItemKind, LinkType> = { habit: 'habito', task: 'tarefa', routine: 'atividade', event: 'compromisso' }
const MONTH = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

/* ---------- Modelos (o que registrar) ---------- */

/** Os modelos de registro de tudo, guardados nas preferências (valem em todos os aparelhos). */
export function useRecordSpecs() {
  const prefs = useCollection('preferences').data ?? EMPTY
  const blocks = useCollection('routine_blocks').data ?? EMPTY
  const insert = useInsert('preferences')
  const update = useUpdate('preferences')
  const find = (o: SpecOwner) =>
    prefs
      .filter((p) => p.key === specKey(o) && !p.deletedAt)
      .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))[0]
  const get = (o: SpecOwner): RecordSpec => ({ ...EMPTY_SPEC, ...((find(o)?.data ?? {}) as Partial<RecordSpec>) })
  const set = (o: SpecOwner, spec: RecordSpec) => {
    const cur = find(o)
    const data = { fields: spec.fields, refType: spec.refType ?? null, refId: spec.refId ?? null, unit: spec.unit?.trim() || null }
    if (cur) update.mutate({ id: cur.id, patch: { data } })
    else if (spec.fields.length) insert.mutate({ key: specKey(o), data })
  }
  return { get, set, ownerOf: (kind: CheckItemKind, id: string) => specOwnerOf(kind, id, blocks) }
}

/** Escolher o que registrar ao concluir: usado ao criar/editar e na página grande. */
export function RecordSpecEditor({ value, onChange, title }: { value: RecordSpec; onChange: (s: RecordSpec) => void; title?: string }) {
  const suggestion = title && !value.fields.length ? suggestSpec(title) : null
  const toggle = (f: RecordField) => onChange({ ...value, fields: value.fields.includes(f) ? value.fields.filter((x) => x !== f) : [...value.fields, f] })
  return (
    <fieldset className="rec-spec">
      <legend className="field-label">Ao concluir, registrar</legend>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="O que registrar ao concluir">
        {RECORD_FIELDS.map((f) => {
          const Icon = FIELD_ICON[f]
          return (
            <button key={f} type="button" className="chip" aria-pressed={value.fields.includes(f)} title={RECORD_FIELD_HINTS[f]} onClick={() => toggle(f)}>
              <Icon className="size-3.5" aria-hidden /> {RECORD_FIELD_LABELS[f]}
            </button>
          )
        })}
      </div>
      {suggestion && (
        <button type="button" className="rec-suggest" onClick={() => onChange(suggestion)}>
          <Sparkles className="size-3.5" aria-hidden /> Sugestão: {suggestion.fields.map((f) => (f === 'ligar' && suggestion.refType ? LINK_TYPE_LABELS[suggestion.refType].toLowerCase() : RECORD_FIELD_LABELS[f].toLowerCase())).join(', ')}
        </button>
      )}
      {!value.fields.length && !suggestion && <small className="text-muted">Nada marcado: concluir é só um toque, sem perguntar nada.</small>}
      {value.fields.includes('ligar') && (
        <div className="flex flex-col gap-1.5">
          <span className="field-label">Ligar a</span>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Que tipo de coisa ligar">
            {REF_TYPES.map((t) => (
              <button key={t || 'qualquer'} type="button" role="radio" className="chip chip-sm" aria-checked={(value.refType ?? '') === t} onClick={() => onChange({ ...value, refType: t || null, refId: null })}>
                {t ? LINK_TYPE_LABELS[t] : 'Qualquer coisa'}
              </button>
            ))}
          </div>
          <RefPick type={value.refType ?? null} value={value.refId ?? null} onChange={(refId) => onChange({ ...value, refId })} label="Já vir escolhido (opcional)" hint="Ex.: o livro que está lendo agora. Dá para trocar na hora." />
        </div>
      )}
      {value.fields.includes('numero') && <TextField label="O número conta" value={value.unit ?? ''} onChange={(e) => onChange({ ...value, unit: e.target.value })} maxLength={30} hint="Ex.: páginas, minutos, copos" />}
    </fieldset>
  )
}

/** O resumo do modelo + editar, na página grande. */
export function RecordSpecPanel({ owner, title }: { owner: SpecOwner; title: string }) {
  const specs = useRecordSpecs()
  const spec = specs.get(owner)
  const [editing, setEditing] = useState<RecordSpec | null>(null)
  return (
    <div className="flex flex-col gap-2">
      {hasSpec(spec) ? (
        <p className="m-0 text-sm">
          Ao concluir, pergunta: <b>{spec.fields.map((f) => (f === 'ligar' && spec.refType ? LINK_TYPE_LABELS[spec.refType].toLowerCase() : f === 'numero' && spec.unit ? spec.unit : RECORD_FIELD_LABELS[f].toLowerCase())).join(', ')}</b>.
        </p>
      ) : (
        <p className="m-0 text-sm text-muted">Concluir não pergunta nada. Escolha o que quer guardar cada vez (comentário, livro, foto, cor…).</p>
      )}
      <Button size="sm" variant="secondary" onClick={() => setEditing(spec)}>
        <Pencil /> {hasSpec(spec) ? 'Mudar o registro' : 'Escolher o registro'}
      </Button>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title="Registro ao concluir" eyebrow={title}>
        {editing && (
          <div className="flex flex-col gap-3">
            <RecordSpecEditor value={editing} onChange={setEditing} title={title} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setEditing(null)}>
                Cancelar
              </Button>
              <Button
                onClick={() => {
                  specs.set(owner, editing)
                  setEditing(null)
                }}
              >
                Salvar
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}

/* ---------- Escolher a coisa ligada ---------- */

function RefPick({ type, value, onChange, label, hint }: { type: LinkType | null; value: string | null; onChange: (id: string | null, type?: LinkType) => void; label: string; hint?: string }) {
  const { all, find } = useLinkables()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const current = value ? (type ? find({ type, id: value }) : all.find((x) => x.id === value)) : null
  const found = all.filter((x) => (!type || x.type === type) && !['habito', 'tarefa', 'atividade', 'compromisso'].includes(x.type) && (!q.trim() || matchesQuery(`${x.title} ${x.sub}`, q))).slice(0, 30)
  return (
    <div className="flex flex-col gap-1.5">
      <span className="field-label">{label}</span>
      {current && !open ? (
        <div className="link-row" style={{ '--c': current.color } as React.CSSProperties}>
          <span className="link-open">
            <Thumb o={current} />
            <span className="min-w-0">
              <b>{current.title}</b>
              <small>{current.sub}</small>
            </span>
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>
            Trocar
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)} aria-label="Tirar">
            ✕
          </button>
        </div>
      ) : (
        <>
          <label className="inspo-search">
            <Search className="h-4 w-4 text-muted" aria-hidden />
            <input type="search" aria-label={`Buscar ${type ? LINK_TYPE_LABELS[type].toLowerCase() : 'o que ligar'}`} placeholder={type ? `Buscar ${LINK_TYPE_LABELS[type].toLowerCase()}…` : 'Buscar livro, filme, produto, tópico…'} value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <ul className="link-pick rec-pick">
            {found.map((o) => (
              <li key={`${o.type}:${o.id}`} style={{ '--c': o.color } as React.CSSProperties}>
                <button
                  type="button"
                  className="link-open"
                  onClick={() => {
                    onChange(o.id, o.type)
                    setOpen(false)
                    setQ('')
                  }}
                >
                  <Thumb o={o} />
                  <span className="min-w-0">
                    <b>{o.title}</b>
                    <small>{o.sub || typeLabel(o.type)}</small>
                  </span>
                </button>
              </li>
            ))}
            {found.length === 0 && <li className="text-sm text-muted">{q ? 'Nada com esse nome.' : 'Nada cadastrado ainda.'}</li>}
          </ul>
        </>
      )}
      {hint && <small className="text-muted">{hint}</small>}
    </div>
  )
}

function Thumb({ o }: { o: Linkable }) {
  return <span className="link-thumb">{o.image ? <Photo src={o.image} alt="" /> : <Link2 aria-hidden />}</span>
}

/* ---------- O registro ---------- */

type Draft = { note: string; photos: string[]; color: string | null; colorName: string; amount: string; refType: string | null; refId: string | null; date: string }

/** Preencher (ou editar) um registro. Ligar a uma coisa também cria a Ligação, que aparece na página dela. */
export function RecordForm({ kind, id, date, spec, record, onDone, onSkip }: { kind: CheckItemKind; id: string; date: string; spec: RecordSpec; record?: CheckRecord | null; onDone: () => void; onSkip?: () => void }) {
  const all = useCollection('check_records').data ?? EMPTY
  const links = useCollection('entity_links').data ?? EMPTY
  const insert = useInsert('check_records')
  const update = useUpdate('check_records')
  const insertLink = useInsert('entity_links')
  const last = recordsOf(all, kind, id).find((r) => r.refId)
  const [d, setD] = useState<Draft>(() => ({
    note: record?.note ?? '',
    photos: record?.photos ?? [],
    color: record?.color ?? null,
    colorName: record?.colorName ?? '',
    amount: record?.amount != null ? String(record.amount) : '',
    refType: record ? (record.refType ?? null) : (spec.refType ?? last?.refType ?? null),
    // a coisa de sempre, ou a do último registro (ex.: continua o mesmo livro)
    refId: record ? (record.refId ?? null) : (spec.refId ?? last?.refId ?? null),
    date: record?.date ?? date,
  }))
  const shows = (f: RecordField) => spec.fields.includes(f) || (f === 'comentario' && !!record?.note) || (f === 'foto' && !!record?.photos.length) || (f === 'cor' && !!record?.color) || (f === 'numero' && record?.amount != null) || (f === 'ligar' && !!record?.refId)
  const fields = RECORD_FIELDS.filter(shows)
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }))
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const n = d.amount.trim() ? Number(d.amount.replace(',', '.')) : null
    const data = { itemKind: kind, itemId: id, date: d.date, note: d.note.trim() || null, photos: d.photos, color: d.color, colorName: d.colorName.trim() || null, amount: n != null && Number.isFinite(n) ? n : null, refType: d.refId ? (d.refType ?? null) : null, refId: d.refId }
    if (record) update.mutate({ id: record.id, patch: data })
    else insert.mutate(data)
    // a ligação de verdade: o hábito aparece na página do livro (e o livro na página do hábito)
    if (d.refId && d.refType) {
      const me = { type: LINK_KIND[kind], id }
      const exists = links.some((l) => !l.deletedAt && ((l.fromType === me.type && l.fromId === me.id && l.toId === d.refId) || (l.toType === me.type && l.toId === me.id && l.fromId === d.refId)))
      if (!exists) insertLink.mutate({ fromType: me.type, fromId: me.id, toType: d.refType, toId: d.refId, relation: 'registro', note: null })
    }
    onDone()
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={save}>
      {record && <TextField label="Dia" type="date" value={d.date} onChange={(e) => set({ date: e.target.value || d.date })} />}
      {fields.includes('ligar') && <RefPick type={(spec.refType as LinkType | null) ?? null} value={d.refId} onChange={(refId, t) => set({ refId, refType: t ?? d.refType })} label={spec.refType ? LINK_TYPE_LABELS[spec.refType] : 'Ligar a'} />}
      {fields.includes('numero') && <TextField label={spec.unit ? `Quantos (${spec.unit})` : 'Número'} inputMode="decimal" value={d.amount} onChange={(e) => set({ amount: e.target.value })} />}
      {fields.includes('cor') && (
        <div className="flex flex-col gap-2">
          <ColorField label="Cor" value={d.color} onChange={(color) => set({ color })} allowNone />
          {d.color && <TextField label="Nome da cor" value={d.colorName} onChange={(e) => set({ colorName: e.target.value })} maxLength={120} hint="Ex.: o nome do esmalte" />}
        </div>
      )}
      {fields.includes('foto') && <PhotoField label="Fotos" value={d.photos} onChange={(photos) => set({ photos })} folder="registros" max={6} />}
      {fields.includes('comentario') && <TextArea label="Comentário" value={d.note} onChange={(e) => set({ note: e.target.value })} rows={3} maxLength={8000} placeholder="Como foi? (opcional)" />}
      <div className="flex flex-wrap justify-end gap-2">
        {onSkip && (
          <Button variant="ghost" className="mr-auto" onClick={onSkip}>
            Pular
          </Button>
        )}
        {!onSkip && (
          <Button variant="secondary" onClick={onDone}>
            Cancelar
          </Button>
        )}
        <Button type="submit">Salvar registro</Button>
      </div>
    </form>
  )
}

/** A janelinha “Feito! Quer registrar?” que abre depois de marcar algo (em qualquer página), quando o item tem registro. */
export function RecordPrompt() {
  const ask = useRecordAsk((s) => s.ask)
  const close = useRecordAsk((s) => s.close)
  const specs = useRecordSpecs()
  const { find } = useLinkables()
  // trocar de página fecha (não fica uma janela de outra página aberta)
  const path = useLocation({ select: (l) => l.pathname })
  const first = useRef(path)
  useEffect(() => {
    if (path !== first.current) close()
  }, [path, close])
  const spec = ask ? specs.get(specs.ownerOf(ask.kind, ask.id)) : null
  if (!ask || !hasSpec(spec)) return null
  const name = find({ type: LINK_KIND[ask.kind], id: ask.id })?.title ?? 'Feito'
  return (
    <Dialog open onOpenChange={(o) => !o && close()} title="Feito! Quer registrar?" eyebrow={`${name} · ${dayMonth(ask.date)}`}>
      <RecordForm key={`${ask.kind}:${ask.id}:${ask.date}`} kind={ask.kind} id={ask.id} date={ask.date} spec={spec} onDone={close} onSkip={close} />
    </Dialog>
  )
}

/* ---------- Histórico ---------- */

/** Os registros ao longo do tempo: dia, semana e mês, com resumo (quantas vezes, as coisas ligadas, as cores, o total). */
export function RecordsHistory({ items, title, spec }: { items: { kind: CheckItemKind; id: string }[]; title: string; spec: RecordSpec }) {
  const all = useCollection('check_records').data ?? EMPTY
  const remove = useRemove('check_records')
  const { find } = useLinkables()
  const openRef = useOpenRef()
  const today = todayISO()
  const [period, setPeriod] = useState<Period>('mes')
  const [date, setDate] = useState(today)
  const [editing, setEditing] = useState<CheckRecord | 'novo' | null>(null)
  const records = useMemo(() => items.flatMap((i) => recordsOf(all, i.kind, i.id)).sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? '').localeCompare(a.createdAt ?? '')), [all, items])
  const days = periodDays(period, date)
  const sum = summarize(records, days)
  const label = period === 'dia' ? dateWithWeekday(date) : period === 'semana' ? `${dayMonth(days[0]!)} a ${dayMonth(days[6]!)}` : cap(MONTH.format(new Date(date + 'T12:00:00Z')))
  const first = items[0]
  const pickDay = (iso: string) => {
    setDate(iso)
    setPeriod('dia')
  }
  return (
    <section className="rec-history" aria-label={`Registros de ${title}`}>
      <div className="rec-bar">
        <Segmented
          label="Ver os registros por"
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'dia', label: 'Dia' },
            { value: 'semana', label: 'Semana' },
            { value: 'mes', label: 'Mês' },
          ]}
        />
        <div className="rec-nav">
          <button type="button" className="icon-btn" aria-label="Anterior" onClick={() => setDate(shiftPeriod(period, date, -1))}>
            <ChevronLeft />
          </button>
          <b>{label}</b>
          <button type="button" className="icon-btn" aria-label="Próximo" onClick={() => setDate(shiftPeriod(period, date, 1))}>
            <ChevronRight />
          </button>
          {!days.includes(today) && (
            <button type="button" className="chip chip-sm" onClick={() => setDate(today)}>
              Hoje
            </button>
          )}
        </div>
        {first && (
          <Button size="sm" className="ml-auto" onClick={() => setEditing('novo')}>
            <Plus /> Registro
          </Button>
        )}
      </div>

      <div className="rec-sum">
        <span>
          <b>{sum.count}</b> {sum.count === 1 ? 'registro' : 'registros'}
        </span>
        {period !== 'dia' && (
          <span>
            <b>{sum.days}</b> {sum.days === 1 ? 'dia' : 'dias'}
          </span>
        )}
        {sum.total != null && (
          <span>
            <b>{fmtNum(sum.total)}</b> {spec.unit || 'no total'}
          </span>
        )}
        {sum.colors.length > 0 && (
          <span className="rec-swatches" aria-label={`Cores: ${sum.colors.map((c) => c.name ?? c.hex).join(', ')}`}>
            {sum.colors.slice(0, 10).map((c) => (
              <i key={c.hex} style={{ background: c.hex }} title={c.name ?? c.hex} />
            ))}
          </span>
        )}
      </div>

      {sum.refs.length > 0 && (
        <ul className="rec-refs" aria-label="Ligados nos registros">
          {sum.refs.map((r) => {
            const o = find({ type: r.type, id: r.id })
            if (!o) return null
            return (
              <li key={`${r.type}:${r.id}`} style={{ '--c': o.color } as React.CSSProperties}>
                <button type="button" onClick={() => openRef({ type: r.type, id: r.id })}>
                  <Thumb o={o} />
                  <span className="min-w-0">
                    <b>{o.title}</b>
                    <small>
                      {r.count} {r.count === 1 ? 'vez' : 'vezes'} · último {dayMonth(r.last)}
                    </small>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {period === 'mes' && <MonthGrid days={days} records={sum.list} today={today} onPick={pickDay} />}
      {period === 'semana' && (
        <div className="rec-week">
          {days.map((iso, i) => {
            const list = sum.list.filter((r) => r.date === iso)
            return (
              <div key={iso} className={cn('rec-wcol', iso === today && 'is-today')}>
                <button type="button" className="rec-whead" onClick={() => pickDay(iso)}>
                  {WD[i]} <b>{iso.slice(8)}</b>
                </button>
                {list.map((r) => (
                  <MiniRecord key={r.id} r={r} onOpen={() => setEditing(r)} />
                ))}
              </div>
            )
          })}
        </div>
      )}
      {period === 'dia' &&
        (sum.list.length ? (
          <ol className="rec-timeline">
            {sum.list.map((r) => (
              <li key={r.id}>
                <RecordCard r={r} onEdit={() => setEditing(r)} onRemove={() => remove.mutate(r, 'Registro excluído')} />
              </li>
            ))}
          </ol>
        ) : (
          <p className="item-empty">Nenhum registro neste dia.</p>
        ))}
      {period !== 'dia' && sum.list.length === 0 && <p className="item-empty">{records.length ? 'Nenhum registro neste período.' : `Ainda não há registros. ${hasSpec(spec) ? 'Eles aparecem quando você marca como feito.' : 'Escolha o que registrar em “Registro ao concluir”.'}`}</p>}
      {period !== 'dia' && sum.list.length > 0 && (
        <details className="rec-all">
          <summary>Ver os registros do período ({sum.list.length})</summary>
          <ol className="rec-timeline">
            {sum.list.map((r) => (
              <li key={r.id}>
                <RecordCard r={r} showDate onEdit={() => setEditing(r)} onRemove={() => remove.mutate(r, 'Registro excluído')} />
              </li>
            ))}
          </ol>
        </details>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title={editing === 'novo' ? 'Novo registro' : 'Editar registro'} eyebrow={title}>
        {editing && first && <RecordForm key={editing === 'novo' ? 'novo' : editing.id} kind={editing === 'novo' ? first.kind : editing.itemKind} id={editing === 'novo' ? first.id : editing.itemId} date={days.includes(today) ? today : date} spec={hasSpec(spec) ? spec : { fields: ['comentario'] }} record={editing === 'novo' ? null : editing} onDone={() => setEditing(null)} />}
      </Dialog>
    </section>
  )
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
const fmtNum = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

function MonthGrid({ days, records, today, onPick }: { days: string[]; records: CheckRecord[]; today: string; onPick: (iso: string) => void }) {
  const lead = new Date(days[0]! + 'T12:00:00Z').getUTCDay()
  return (
    <div className="rec-month" role="grid" aria-label="Registros do mês">
      {WD.map((w) => (
        <span key={w} className="rec-mhead" aria-hidden>
          {w}
        </span>
      ))}
      {Array.from({ length: lead }, (_, i) => (
        <span key={`v${i}`} aria-hidden />
      ))}
      {days.map((iso) => {
        const list = records.filter((r) => r.date === iso)
        const photo = list.flatMap((r) => r.photos)[0]
        const colors = list.map((r) => r.color).filter(Boolean) as string[]
        return (
          <button key={iso} type="button" role="gridcell" className={cn('rec-mday', list.length > 0 && 'has', iso === today && 'is-today', iso > today && 'is-future')} onClick={() => onPick(iso)} aria-label={`${dateWithWeekday(iso)}: ${list.length ? `${list.length} ${list.length === 1 ? 'registro' : 'registros'}` : 'sem registro'}`}>
            {photo && <Photo src={photo} alt="" className="rec-mphoto" />}
            <span className="rec-mnum">{Number(iso.slice(8))}</span>
            {list.length > 0 && (
              <span className="rec-mdots" aria-hidden>
                {(colors.length ? colors : list.map(() => '')).slice(0, 3).map((c, i) => (
                  <i key={i} style={c ? { background: c } : undefined} />
                ))}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function MiniRecord({ r, onOpen }: { r: CheckRecord; onOpen: () => void }) {
  const { find } = useLinkables()
  const o = r.refType && r.refId ? find({ type: r.refType, id: r.refId }) : null
  return (
    <button type="button" className="rec-mini" onClick={onOpen}>
      {r.photos[0] && <Photo src={r.photos[0]} alt="" className="rec-mini-photo" />}
      {r.color && <i className="rec-dot" style={{ background: r.color }} aria-hidden />}
      {o && <b>{o.title}</b>}
      {r.amount != null && <small>{fmtNum(r.amount)}</small>}
      {r.note && <small className="rec-mini-note">{r.note}</small>}
      {!o && !r.note && !r.photos.length && !r.color && r.amount == null && <small>feito ✓</small>}
    </button>
  )
}

function RecordCard({ r, showDate, onEdit, onRemove }: { r: CheckRecord; showDate?: boolean; onEdit: () => void; onRemove: () => void }) {
  const { find } = useLinkables()
  const openRef = useOpenRef()
  const o = r.refType && r.refId ? find({ type: r.refType, id: r.refId }) : null
  return (
    <article className="rec-card">
      <header>
        <b>{showDate ? dateWithWeekday(r.date) : r.createdAt ? new Date(r.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'Registro'}</b>
        <span className="ml-auto flex gap-1">
          <button type="button" className="icon-btn" aria-label="Editar registro" onClick={onEdit}>
            <Pencil />
          </button>
          <button type="button" className="icon-btn" aria-label="Excluir registro" onClick={onRemove}>
            <Trash2 />
          </button>
        </span>
      </header>
      {o && (
        <button type="button" className="rec-ref" style={{ '--c': o.color } as React.CSSProperties} onClick={() => openRef({ type: o.type, id: o.id })}>
          <Thumb o={o} />
          <span className="min-w-0">
            <b>{o.title}</b>
            <small>{o.sub}</small>
          </span>
        </button>
      )}
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {r.color && (
          <span className="flex items-center gap-1.5">
            <i className="rec-dot" style={{ background: r.color }} aria-hidden /> {r.colorName ?? r.color}
          </span>
        )}
        {r.amount != null && <span>{fmtNum(r.amount)}</span>}
      </div>
      {r.note && <p className="m-0 whitespace-pre-wrap text-sm">{r.note}</p>}
      {r.photos.length > 0 && (
        <div className="rec-photos">
          {r.photos.map((p) => (
            <Photo key={p} src={p} alt="" />
          ))}
        </div>
      )}
    </article>
  )
}

/** O registro escolhido dentro dos formulários de criar/editar (hábito, tarefa, atividade, cuidado, tarefa da casa). Só grava se ela mexer. */
export function useSpecDraft(kind: SpecOwner['kind'], id: string | null | undefined) {
  const specs = useRecordSpecs()
  const ownerFor = (x: string): SpecOwner => (kind === 'routine' || kind === 'habit' || kind === 'task' || kind === 'event' ? specs.ownerOf(kind, x) : { kind, id: x })
  const initial = id ? specs.get(ownerFor(id)) : EMPTY_SPEC
  const [spec, setSpec] = useState<RecordSpec | null>(null)
  return {
    spec: spec ?? initial,
    setSpec,
    commit: (newId: string) => {
      if (spec) specs.set(ownerFor(newId), spec)
    },
  }
}
