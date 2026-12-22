import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { AlertTriangle, FileDown, Pencil, Plus, Trash2, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Dialog, EmptyState, Segmented, SelectField, TagInput, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import { EPISODE_IMPACT_LABELS, EPISODE_IMPACTS, MED_EFFECT_LABELS, MED_EFFECTS, SITUATION_FIELD_TYPES, type EpisodeImpact, type EpisodeMed, type EpisodeNote, type HealthEpisode, type HealthSituation, type MedEffect, type SituationField, type SituationFieldType } from '@/domain/entities'
import { ALERT_SIGNS, ALERT_TEXT, changesOf, dropPerDay, episodeCost, intensityCurve, episodeDays, fieldText, INITIAL_SITUATIONS, medCost, medDays, previousEpisode, situationSummary, whatHelped } from '@/domain/occurrences'
import { HEALTH_KIND_LABELS } from '@/domain/health'
import { dateShort, formatCurrency, todayISO } from '@/lib/format'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { StatStrip } from '../common/StatStrip'
import { ViewTabs } from '../common/PageViews'
import { usePreference } from '../prefs/usePreference'
import { PhotoField } from '../explore/PhotoField'
import { LinksPanel } from '../links/LinksPanel'
import { useDirectExpense } from '../links/directExpense'
import { useOpenItem } from '../item/useOpenItem'
import { useHealthData } from './parts'
import { NowPanel } from './OccurrenceNow'

const WRAP = 'mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36'
const EMPTY: never[] = []
const FIELD_TYPE_LABELS: Record<SituationFieldType, string> = { texto: 'Texto', numero: 'Número', opcao: 'Escolha', sim_nao: 'Sim ou não', lista: 'Lista' }
const TABS = [
  { id: 'episodios', label: 'Episódios' },
  { id: 'comparar', label: 'Comparar' },
  { id: 'resumo', label: 'Resumo para o médico' },
  { id: 'ligacoes', label: 'Ligações' },
] as const
type Tab = (typeof TABS)[number]['id']
export type OccurrenceSearch = { id?: string; ep?: string }
export const validateOccurrenceSearch = (s: Record<string, unknown>): OccurrenceSearch => ({ id: typeof s.id === 'string' ? s.id : undefined, ep: typeof s.ep === 'string' ? s.ep : undefined })

const days = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`
const fmt1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

/** As situações e os episódios (só os que não foram para a Lixeira) e o valor de cada gasto em Finanças. */
function useOccurrences() {
  const sq = useCollection('health_situations')
  const eq = useCollection('health_episodes')
  const expenses = useCollection('fin_expenses').data ?? EMPTY
  const situations = useMemo(() => (sq.data ?? EMPTY).filter((s) => !s.deletedAt).sort((a, b) => Number(a.archived) - Number(b.archived) || a.position - b.position || a.name.localeCompare(b.name)), [sq.data])
  const episodes = useMemo(() => (eq.data ?? EMPTY).filter((e) => !e.deletedAt), [eq.data])
  const amounts = useMemo(() => new Map(expenses.filter((e) => !e.deletedAt).map((e) => [e.id, e.amount])), [expenses])
  const amountOf = (id: string) => amounts.get(id) ?? null
  return { situations, episodes, amountOf, loading: sq.isLoading || eq.isLoading }
}

/** As duas situações que ela pediu entram uma vez só (se ela apagar, não voltam). */
function useSeedSituations(loading: boolean, count: number) {
  const pref = usePreference('saude:ocorrencias', { seeded: false })
  const insert = useInsert('health_situations')
  const done = useRef(false)
  useEffect(() => {
    if (loading || pref.loading || pref.value.seeded || done.current) return
    done.current = true
    if (count === 0) INITIAL_SITUATIONS.forEach((s, i) => insert.mutate({ ...s, notes: null, favorite: false, archived: false, position: i }))
    pref.save({ seeded: true })
  }, [loading, pref, count, insert])
}

/**
 * Saúde › Ocorrências: situações que voltam ou merecem acompanhamento (ex.: Bartolinite), cada uma com os seus episódios:
 * início e fim, intensidade, impacto, sintomas, evolução dia a dia, remédios (tempo, efeito, troca e quanto gastou, que vai
 * para Finanças), consultas e exames de Médicos, orientações e fotos. Comparar, “da última vez” e o resumo para o médico.
 * Só organiza o que ela anota: não dá diagnóstico. Sinais de alerta mostram o aviso para procurar atendimento.
 */
export function OccurrencesPage() {
  const page = pageByKey('saude-ocorrencias')!
  const search = useSearch({ strict: false }) as OccurrenceSearch
  const navigate = useNavigate()
  const { situations, episodes, amountOf, loading } = useOccurrences()
  useSeedSituations(loading, situations.length)
  const today = todayISO()
  const fromEp = search.ep ? episodes.find((e) => e.id === search.ep) : null
  const pickedId = fromEp?.situationId ?? search.id
  const sit = situations.find((s) => s.id === pickedId) ?? situations.find((s) => !s.archived) ?? null
  const [tab, setTab] = useState<Tab>('episodios')
  const [sitDlg, setSitDlg] = useState<{ s: HealthSituation | null } | null>(null)
  const [epDlg, setEpDlg] = useState<{ ep: HealthEpisode | null } | null>(null)
  const go = (s: OccurrenceSearch) => void navigate({ to: page.path, search: s } as never)
  const openEp = fromEp && !epDlg ? { ep: fromEp } : epDlg
  const sum = sit ? situationSummary(episodes, sit.id, today, amountOf) : null

  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <p className="occ-care" role="note">
          <AlertTriangle aria-hidden /> O app só organiza o que você anota: não dá diagnóstico nem diz a causa. Em caso de sinais de alerta, procure atendimento médico.
        </p>
        <div className="spec-row" role="group" aria-label="Situações">
          {situations.map((s) => (
            <button key={s.id} type="button" className={cn('spec-chip', sit?.id === s.id && 'is-on', s.archived && 'opacity-60')} aria-pressed={sit?.id === s.id} style={{ '--sc': s.color ?? 'var(--v-pillar-saude)' } as CSSProperties} onClick={() => go({ id: s.id })}>
              {s.name} <span className="count-chip-n">{episodes.filter((e) => e.situationId === s.id).length}</span>
            </button>
          ))}
          <button type="button" className="spec-chip is-add" onClick={() => setSitDlg({ s: null })}>
            <Plus className="h-3.5 w-3.5" aria-hidden /> Situação
          </button>
        </div>

        {loading ? (
          <p className="m-0 text-sm text-muted">Carregando…</p>
        ) : !sit || !sum ? (
          <div className="card">
            <EmptyState title="Nenhuma situação">
              <p className="m-0">Crie uma situação para acompanhar os episódios (quando começou, quanto durou, o que usou e o que ajudou).</p>
              <Button className="mt-3" onClick={() => setSitDlg({ s: null })}>
                <Plus /> Situação
              </Button>
            </EmptyState>
          </div>
        ) : (
          <>
            <div className="spec-head" style={{ '--sc': sit.color ?? 'var(--v-pillar-saude)' } as CSSProperties}>
              <h2>{sit.name}</h2>
              <button type="button" className="icon-btn" aria-label={`Editar a situação ${sit.name}`} onClick={() => setSitDlg({ s: sit })}>
                <Pencil className="h-4 w-4" />
              </button>
              <Button size="sm" className="ml-auto" onClick={() => setEpDlg({ ep: null })}>
                <Plus /> Novo episódio
              </Button>
            </div>
            {sit.description && <p className="m-0 -mt-2 whitespace-pre-line text-sm text-muted">{sit.description}</p>}
            <NowPanel sit={sit} episodes={episodes} today={today} onOpenEp={(ep) => setEpDlg({ ep })} onPast={() => setEpDlg({ ep: null })} />
            <StatStrip
              label={`Resumo: ${sit.name}`}
              items={[
                { label: 'Episódios', value: sum.count },
                { label: 'Em andamento', value: sum.ongoing, tone: sum.ongoing ? 'late' : undefined },
                { label: 'Duração média', value: sum.avgDays != null ? days(Math.round(sum.avgDays)) : '—' },
                { label: 'Intensidade média', value: sum.avgIntensity != null ? fmt1(sum.avgIntensity) : '—' },
                { label: 'Gasto com remédios', value: formatCurrency(sum.total) },
              ]}
            />
            <ViewTabs label="Partes da situação" options={TABS as never} enabled={TABS.map((t) => t.id) as Tab[]} value={tab} onChange={setTab} />
            {tab === 'episodios' && <EpisodeList sit={sit} list={sum.list} today={today} amountOf={amountOf} onOpen={(ep) => setEpDlg({ ep })} onNew={() => setEpDlg({ ep: null })} />}
            {tab === 'comparar' && <Compare sit={sit} list={sum.list} today={today} amountOf={amountOf} />}
            {tab === 'resumo' && <DoctorSummary sit={sit} list={sum.list} today={today} amountOf={amountOf} />}
            {tab === 'ligacoes' && (
              <section className="card">
                <LinksPanel me={{ type: 'situacao', id: sit.id }} name={sit.name} />
              </section>
            )}
          </>
        )}
      </div>
      <SituationDialog target={sitDlg} onClose={() => setSitDlg(null)} onCreated={(id) => go({ id })} onDeleted={() => go({})} />
      {sit && (
        <EpisodeDialog
          sit={sit}
          episodes={episodes}
          target={openEp}
          amountOf={amountOf}
          onClose={() => {
            setEpDlg(null)
            if (search.ep) go({ id: sit.id })
          }}
        />
      )}
    </>
  )
}

function EpisodeList({ sit, list, today, amountOf, onOpen, onNew }: { sit: HealthSituation; list: HealthEpisode[]; today: string; amountOf: (id: string) => number | null; onOpen: (e: HealthEpisode) => void; onNew: () => void }) {
  if (!list.length)
    return (
      <div className="card">
        <EmptyState title="Nenhum episódio anotado">
          <p className="m-0">Quando acontecer, registre o episódio: quando começou, a intensidade, os sintomas, o que usou e como foi melhorando. Eu não invento datas nem detalhes.</p>
          <Button className="mt-3" onClick={onNew}>
            <Plus /> Novo episódio
          </Button>
        </EmptyState>
      </div>
    )
  return (
    <ul className="occ-eps" aria-label={`Episódios de ${sit.name}`}>
      {list.map((e) => {
        const d = episodeDays(e, today)
        const cost = episodeCost(e, amountOf)
        const helped = whatHelped(e)
        const extras = sit.fields.map((f) => [f.label, fieldText(f, e.extra[f.id])] as const).filter(([, v]) => v)
        return (
          <li key={e.id}>
            <button type="button" className={cn('occ-ep', d.ongoing && 'is-open')} onClick={() => onOpen(e)} style={{ '--sc': sit.color ?? 'var(--v-pillar-saude)' } as CSSProperties}>
              <span className="occ-ep-when">
                <b>{dateShort(e.startDate)}</b>
                {e.endDate ? ` → ${dateShort(e.endDate)}` : ''}
              </span>
              <span className="occ-ep-main">{d.ongoing ? `em andamento · dia ${d.days}` : days(d.days)}{e.intensity != null ? ` · intensidade ${e.intensity}` : ''}</span>
              {(e.symptoms.length > 0 || e.impact) && (
                <span className="occ-ep-tags">
                  {e.impact && <i>{EPISODE_IMPACT_LABELS[e.impact]}</i>}
                  {e.symptoms.slice(0, 4).map((s) => (
                    <i key={s}>{s}</i>
                  ))}
                </span>
              )}
              {extras.length > 0 && <small>{extras.map(([k, v]) => `${k}: ${v}`).join(' · ')}</small>}
              {e.meds.length > 0 && (
                <small>
                  {e.meds.length} {e.meds.length === 1 ? 'remédio' : 'remédios'}
                  {helped.length ? ` · ajudou: ${helped.join(', ')}` : ''}
                  {cost ? ` · ${formatCurrency(cost)}` : ''}
                </small>
              )}
              {e.alerts.length > 0 && (
                <span className="occ-ep-alert">
                  <AlertTriangle aria-hidden /> sinal de alerta
                </span>
              )}
              {d.ongoing && <span className="occ-ep-cta">anotar a evolução →</span>}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Comparar: os episódios lado a lado (duração, intensidade, impacto, sintomas, campos próprios, remédios, o que ajudou, gasto). */
function Compare({ sit, list, today, amountOf }: { sit: HealthSituation; list: HealthEpisode[]; today: string; amountOf: (id: string) => number | null }) {
  const [picked, setPicked] = useState<string[]>(() => list.slice(0, 4).map((e) => e.id))
  const cols = [...list].reverse().filter((e) => picked.includes(e.id))
  // 22/12: já aparece com um episódio (ele sozinho); com mais, lado a lado
  if (list.length < 1) return <p className="card m-0 text-sm text-muted">Quando tiver um episódio anotado, ele aparece aqui (e os próximos, lado a lado).</p>
  const rows: [string, (e: HealthEpisode) => string][] = [
    ['Início', (e) => dateShort(e.startDate)],
    ['Duração', (e) => (e.endDate ? days(episodeDays(e, today).days) : `em andamento (dia ${episodeDays(e, today).days})`)],
    ['Intensidade (começo → último registro)', (e) => { const c = intensityCurve(e); return c.length > 1 ? `${c[0]!.value} → ${c[c.length - 1]!.value}` : c.length ? String(c[0]!.value) : '—' }],
    ['Ritmo (queda por dia)', (e) => { const r = dropPerDay(e); return r == null ? '—' : r > 0 ? `−${fmt1(r)} por dia` : r < 0 ? `+${fmt1(-r)} por dia (piorou)` : 'sem mudança' }],
    ['Dias registrados', (e) => String(e.evolution.length)],
    ['Mudanças', (e) => changesOf(e).join('; ') || '—'],
    ['Impacto na rotina', (e) => (e.impact ? EPISODE_IMPACT_LABELS[e.impact] : '—')],
    ['Sintomas', (e) => e.symptoms.join(', ') || '—'],
    ...sit.fields.map((f): [string, (e: HealthEpisode) => string] => [f.label, (e) => fieldText(f, e.extra[f.id]) ?? '—']),
    ['O que usei', (e) => e.meds.map((m) => `${m.name}${m.effect ? ` (${MED_EFFECT_LABELS[m.effect].toLowerCase()})` : ''}`).join(', ') || '—'],
    ['O que ajudou', (e) => whatHelped(e).join(', ') || '—'],
    ['Gasto', (e) => formatCurrency(episodeCost(e, amountOf))],
  ]
  return (
    <section className="card flex flex-col gap-3" aria-label="Comparar episódios">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Episódios na comparação">
        {list.map((e) => (
          <button key={e.id} type="button" className="chip" aria-pressed={picked.includes(e.id)} onClick={() => setPicked((p) => (p.includes(e.id) ? p.filter((x) => x !== e.id) : [...p, e.id]))}>
            {dateShort(e.startDate)}
          </button>
        ))}
      </div>
      <div className="fin-table-wrap">
        <table className="fin-table occ-compare">
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Item</span>
              </th>
              {cols.map((e) => (
                <th key={e.id} scope="col">
                  {dateShort(e.startDate)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, f]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {cols.map((e) => (
                  <td key={e.id}>{f(e)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

/** Resumo para o médico: a linha do tempo limpa, pronta para mostrar ou baixar em PDF (feito no aparelho). */
function DoctorSummary({ sit, list, today, amountOf }: { sit: HealthSituation; list: HealthEpisode[]; today: string; amountOf: (id: string) => number | null }) {
  const items = useCollection('health_items').data ?? EMPTY
  const itemName = (id: string) => {
    const i = items.find((x) => x.id === id && !x.deletedAt)
    return i ? `${HEALTH_KIND_LABELS[i.kind]}: ${i.name}${i.date ? ` (${dateShort(i.date)})` : ''}${i.result ? ` · resultado: ${i.result}` : ''}` : null
  }
  const blocksOf = (e: HealthEpisode) => {
    const d = episodeDays(e, today)
    const b: { label?: string; text: string }[] = []
    b.push({ label: 'Duração', text: `${e.endDate ? days(d.days) : `em andamento (dia ${d.days})`}${e.intensity != null ? ` · intensidade ${e.intensity} de 10` : ''}${e.impact ? ` · ${EPISODE_IMPACT_LABELS[e.impact]}` : ''}` })
    if (e.symptoms.length) b.push({ label: 'Sintomas', text: e.symptoms.join(', ') })
    for (const f of sit.fields) {
      const v = fieldText(f, e.extra[f.id])
      if (v) b.push({ label: f.label, text: v })
    }
    if (e.meds.length) b.push({ label: 'Tratamentos e remédios', text: e.meds.map((m) => [m.name, m.dose, medDays(m, e, today) ? days(medDays(m, e, today)!) : null, m.effect ? MED_EFFECT_LABELS[m.effect] : null, m.switchedTo ? `trocou por ${m.switchedTo}` : null, m.why].filter(Boolean).join(' · ')).join('\n') })
    const its = e.itemIds.map(itemName).filter(Boolean) as string[]
    if (its.length) b.push({ label: 'Consultas e exames', text: its.join('\n') })
    if (e.guidance) b.push({ label: 'Orientações recebidas', text: e.guidance })
    if (e.evolution.length) b.push({ label: 'Evolução', text: [...e.evolution].sort((a, c) => a.date.localeCompare(c.date)).map((n) => `${dateShort(n.date)}${n.intensity != null ? ` (${n.intensity})` : ''}: ${n.text}`).join('\n') })
    if (e.alerts.length) b.push({ label: 'Sinais de alerta marcados', text: e.alerts.join(', ') })
    if (e.notes) b.push({ label: 'Observações', text: e.notes })
    return b
  }
  const [busy, setBusy] = useState(false)
  const pdf = async () => {
    setBusy(true)
    try {
      const { diaryPdf } = await import('../diary/pdf')
      const { downloadPdf } = await import('../poems/pdf')
      const records = [...list].reverse().map((e) => ({ typeLabel: 'Episódio', at: `${e.startDate}T12:00:00`, title: `${dateShort(e.startDate)}${e.endDate ? ` a ${dateShort(e.endDate)}` : ' (em andamento)'}`, sub: '', blocks: blocksOf(e) }))
      downloadPdf(await diaryPdf(records as never, `${sit.name} · resumo para o médico`), `resumo-${todayISO()}`)
    } catch {
      toast({ message: 'Não deu para gerar o PDF agora. Confira a internet (as fontes do PDF são baixadas na primeira vez) e tente de novo.' })
    }
    setBusy(false)
  }
  const sum = situationSummary(list, sit.id, today, amountOf)
  return (
    <section className="card occ-doc" aria-label="Resumo para o médico">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="m-0 font-display text-xl font-semibold">{sit.name}</h3>
        <span className="text-sm text-muted">
          {sum.count} {sum.count === 1 ? 'episódio' : 'episódios'}
          {sum.avgDays != null ? ` · duração média ${days(Math.round(sum.avgDays))}` : ''}
        </span>
        <Button size="sm" variant="secondary" className="ml-auto" onClick={() => void pdf()} disabled={!list.length || busy}>
          <FileDown /> {busy ? 'Gerando…' : 'Baixar PDF'}
        </Button>
      </div>
      {sit.description && <p className="m-0 whitespace-pre-line text-sm">{sit.description}</p>}
      {!list.length ? (
        <p className="m-0 text-sm text-muted">Sem episódios ainda.</p>
      ) : (
        <ol className="occ-doc-list">
          {[...list].reverse().map((e) => (
            <li key={e.id}>
              <b>
                {dateShort(e.startDate)}
                {e.endDate ? ` a ${dateShort(e.endDate)}` : ' (em andamento)'}
              </b>
              <dl>
                {blocksOf(e).map((b) => (
                  <div key={b.label}>
                    <dt>{b.label}</dt>
                    <dd>{b.text}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ol>
      )}
      <p className="m-0 text-xs text-muted">Organizado a partir do que foi anotado no VIDARI. Não é diagnóstico.</p>
    </section>
  )
}

/* ---------- Situação: nome, descrição, cor e campos próprios ---------- */

function SituationDialog({ target, onClose, onCreated, onDeleted }: { target: { s: HealthSituation | null } | null; onClose: () => void; onCreated: (id: string) => void; onDeleted: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()} title={target?.s ? `Editar ${target.s.name}` : 'Nova situação'} eyebrow="Saúde › Ocorrências">
      {target && <SituationForm key={target.s?.id ?? 'nova'} s={target.s} onDone={onClose} onCreated={onCreated} onDeleted={onDeleted} />}
    </Dialog>
  )
}

function SituationForm({ s, onDone, onCreated, onDeleted }: { s: HealthSituation | null; onDone: () => void; onCreated: (id: string) => void; onDeleted: () => void }) {
  const insert = useInsert('health_situations')
  const update = useUpdate('health_situations')
  const remove = useRemove('health_situations')
  const [name, setName] = useState(s?.name ?? '')
  const [description, setDescription] = useState(s?.description ?? '')
  const [color, setColor] = useState(s?.color ?? '#c2577a')
  const [archived, setArchived] = useState(!!s?.archived)
  const [fields, setFields] = useState<SituationField[]>(s?.fields ?? [])
  const [error, setError] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome à situação.')
    const clean = fields.map((f) => ({ ...f, label: f.label.trim() })).filter((f) => f.label)
    const data = { name: n, description: description.trim() || null, color, archived, fields: clean.map((f) => (f.type === 'opcao' ? { ...f, options: (f.options ?? []).filter(Boolean) } : { id: f.id, label: f.label, type: f.type })) }
    if (s) update.mutate({ id: s.id, patch: data })
    else onCreated(insert.mutate({ ...data, notes: null, favorite: false, position: Date.now() }))
    onDone()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={160} required autoFocus={!s} />
        <label className="field">
          <span className="field-label">Cor</span>
          <input type="color" className="color-input" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Cor da situação" />
        </label>
      </div>
      <TextArea label="O que é (do seu jeito)" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} rows={3} />
      <fieldset className="occ-fields">
        <legend className="field-label">Campos próprios dos episódios</legend>
        <p className="m-0 text-xs text-muted">Além do que todo episódio tem (datas, intensidade, sintomas, remédios…), o que vale anotar nesta situação.</p>
        {fields.map((f, i) => (
          <div key={f.id} className="occ-field-row">
            <TextField label={`Campo ${i + 1}`} value={f.label} maxLength={80} onChange={(e) => setFields((l) => l.map((x) => (x.id === f.id ? { ...x, label: e.target.value } : x)))} />
            <SelectField label="Tipo" value={f.type} onChange={(e) => setFields((l) => l.map((x) => (x.id === f.id ? { ...x, type: e.target.value as SituationFieldType } : x)))} options={SITUATION_FIELD_TYPES.map((t) => ({ value: t, label: FIELD_TYPE_LABELS[t] }))} />
            <button type="button" className="icon-btn icon-btn-sm self-end" aria-label={`Tirar o campo ${f.label || i + 1}`} onClick={() => setFields((l) => l.filter((x) => x.id !== f.id))}>
              <X aria-hidden />
            </button>
            {f.type === 'opcao' && <TextField className="col-span-full" label="Opções (separe por vírgula)" value={(f.options ?? []).join(', ')} onChange={(e) => setFields((l) => l.map((x) => (x.id === f.id ? { ...x, options: e.target.value.split(',').map((o) => o.trimStart()).slice(0, 20) } : x)))} />}
          </div>
        ))}
        {fields.length < 30 && (
          <Button size="sm" variant="ghost" className="self-start" onClick={() => setFields((l) => [...l, { id: newId().slice(0, 8), label: '', type: 'texto' }])}>
            <Plus /> Campo
          </Button>
        )}
      </fieldset>
      {s && (
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> Arquivar (some da lista principal, nada é apagado)
        </label>
      )}
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {s && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              if (!window.confirm(`Excluir a situação ${s.name}? Fica na Lixeira por 30 dias (os episódios continuam guardados).`)) return
              remove.mutate(s, 'Situação excluída')
              onDeleted()
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit">{s ? 'Salvar' : 'Criar situação'}</Button>
      </div>
    </form>
  )
}

/* ---------- Episódio ---------- */

type MedDraft = Omit<EpisodeMed, 'cost'> & { costText: string }
type NoteDraft = EpisodeNote

function EpisodeDialog({ sit, episodes, target, amountOf, onClose }: { sit: HealthSituation; episodes: HealthEpisode[]; target: { ep: HealthEpisode | null } | null; amountOf: (id: string) => number | null; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()} title={target?.ep ? `Episódio de ${dateShort(target.ep.startDate)}` : 'Novo episódio'} eyebrow={`Ocorrências › ${sit.name}`} accent={sit.color ?? undefined}>
      {target && <EpisodeForm key={target.ep?.id ?? 'novo'} sit={sit} episodes={episodes} ep={target.ep} amountOf={amountOf} onDone={onClose} />}
    </Dialog>
  )
}

const money = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))
const parseMoney = (s: string): number | null | 'erro' => {
  const t = s.replace(/r\$|\s/gi, '')
  if (!t) return null
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 'erro'
}

function EpisodeForm({ sit, episodes, ep, amountOf, onDone }: { sit: HealthSituation; episodes: HealthEpisode[]; ep: HealthEpisode | null; amountOf: (id: string) => number | null; onDone: () => void }) {
  const insert = useInsert('health_episodes')
  const update = useUpdate('health_episodes')
  const remove = useRemove('health_episodes')
  const direct = useDirectExpense()
  const health = useHealthData()
  const openItem = useOpenItem()
  const today = todayISO()
  const uploaded = useRef<string[]>([])
  const [start, setStart] = useState(ep?.startDate ?? today)
  const [end, setEnd] = useState(ep?.endDate ?? '')
  const [intensity, setIntensity] = useState(ep?.intensity != null ? String(ep.intensity) : '')
  const [impact, setImpact] = useState<string>(ep?.impact ?? '')
  const [symptoms, setSymptoms] = useState<string[]>(ep?.symptoms ?? [])
  const [extra, setExtra] = useState<Record<string, string | number | boolean | string[]>>(ep?.extra ?? {})
  const [alerts, setAlerts] = useState<string[]>(ep?.alerts ?? [])
  const [notes, setNotes] = useState<NoteDraft[]>(ep?.evolution ?? [])
  // o valor do remédio vem de Finanças quando já foi lançado (a fonte é lá)
  const [meds, setMeds] = useState<MedDraft[]>((ep?.meds ?? []).map((m) => ({ ...m, costText: money(m.expenseId ? (amountOf(m.expenseId) ?? m.cost) : m.cost) })))
  const [itemIds, setItemIds] = useState<string[]>(ep?.itemIds ?? [])
  const [guidance, setGuidance] = useState(ep?.guidance ?? '')
  const [photos, setPhotos] = useState<string[]>(ep?.photos ?? [])
  const [obs, setObs] = useState(ep?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const prev = previousEpisode(episodes, { id: ep?.id ?? '', situationId: sit.id, startDate: start || today })
  const symptomPool = [...new Set(episodes.filter((e) => e.situationId === sit.id).flatMap((e) => e.symptoms))]
  const total = meds.reduce((n, m) => n + (typeof parseMoney(m.costText) === 'number' ? (parseMoney(m.costText) as number) : 0), 0)
  const setMed = (id: string, p: Partial<MedDraft>) => setMeds((l) => l.map((m) => (m.id === id ? { ...m, ...p } : m)))
  const setNote = (id: string, p: Partial<NoteDraft>) => setNotes((l) => l.map((n) => (n.id === id ? { ...n, ...p } : n)))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!start) return setError('Diga quando começou.')
    if (start > today) return setError('O início não pode ser depois de hoje.')
    if (end && end < start) return setError('O fim não pode ser antes do início.')
    const it = intensity.trim() ? Number(intensity) : null
    if (it != null && (!Number.isInteger(it) || it < 0 || it > 10)) return setError('A intensidade vai de 0 a 10.')
    const parsed = meds.map((m) => ({ m, cost: parseMoney(m.costText) }))
    if (parsed.some((x) => x.cost === 'erro')) return setError('Escreva os valores dos remédios só com números, ex.: 32,50')
    if (meds.some((m) => !m.name.trim())) return setError('Dê o nome de cada remédio (ou tire a linha vazia).')
    // cada remédio com valor vira (ou atualiza) um gasto em Finanças; tirar o valor ou o remédio tira o gasto
    const finalMeds: EpisodeMed[] = parsed.map(({ m, cost }) => {
      const { costText: _c, ...rest } = m
      void _c
      const c = cost as number | null
      const expenseId = direct.sync(m.expenseId, c ? { description: `${m.name.trim()} · ${sit.name}`, amount: c, date: m.start || start, cats: ['farmácia', 'farmacia', 'remédio', 'remedio', 'saúde', 'saude'], fallback: 'saude', notes: 'Remédio de um episódio (Saúde › Ocorrências).' } : null, true)
      return { ...rest, name: m.name.trim(), cost: c, expenseId }
    })
    for (const old of ep?.meds ?? []) if (old.expenseId && !finalMeds.some((m) => m.id === old.id)) direct.sync(old.expenseId, null)
    if (finalMeds.some((m, i) => m.expenseId && !ep?.meds.find((o) => o.id === m.id)?.expenseId && parsed[i]!.cost)) toast({ message: 'Gastos dos remédios lançados em Finanças.' })
    for (const r of ep?.photos ?? []) if (!photos.includes(r)) void deletePhoto(r)
    const data = {
      situationId: sit.id,
      startDate: start,
      endDate: end || null,
      intensity: it,
      impact: (impact || null) as EpisodeImpact | null,
      symptoms,
      extra: Object.fromEntries(Object.entries(extra).filter(([k, v]) => sit.fields.some((f) => f.id === k) && v !== '' && !(Array.isArray(v) && !v.length))),
      alerts,
      evolution: notes.filter((n) => n.text.trim()).map((n) => ({ ...n, text: n.text.trim() })),
      meds: finalMeds,
      itemIds,
      guidance: guidance.trim() || null,
      photos,
      notes: obs.trim() || null,
    }
    if (ep) update.mutate({ id: ep.id, patch: data })
    else insert.mutate(data)
    onDone()
  }
  const cancel = () => {
    for (const r of uploaded.current) void deletePhoto(r)
    onDone()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {prev && <LastTime prev={prev} today={today} amountOf={amountOf} />}
      {alerts.length > 0 && (
        <p className="occ-alert" role="alert">
          <AlertTriangle aria-hidden /> {ALERT_TEXT}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 tablet:grid-cols-3">
        <TextField label="Começou em" type="date" value={start} max={today} onChange={(e) => setStart(e.target.value)} required />
        <TextField label="Terminou em" type="date" value={end} max={today} onChange={(e) => setEnd(e.target.value)} hint={end ? days(episodeDays({ startDate: start, endDate: end }, today).days) : 'vazio = em andamento'} />
        <TextField label="Intensidade (0 a 10)" inputMode="numeric" value={intensity} onChange={(e) => setIntensity(e.target.value.replace(/\D/g, '').slice(0, 2))} />
      </div>
      <Segmented label="Impacto na rotina" value={impact} onChange={setImpact} options={[{ value: '', label: '—' }, ...EPISODE_IMPACTS.map((k) => ({ value: k, label: EPISODE_IMPACT_LABELS[k] }))]} />
      <TagInput label="Sintomas" values={symptoms} onChange={setSymptoms} suggestions={symptomPool} max={40} />
      {sit.fields.length > 0 && (
        <fieldset className="occ-extra">
          <legend className="field-label">{sit.name}</legend>
          <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
            {sit.fields.map((f) => (
              <ExtraField key={f.id} f={f} value={extra[f.id]} onChange={(v) => setExtra((x) => ({ ...x, [f.id]: v }))} />
            ))}
          </div>
        </fieldset>
      )}
      <fieldset className="occ-block">
        <legend className="field-label">Sinais de alerta</legend>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sinais de alerta">
          {ALERT_SIGNS.map((a) => (
            <button key={a} type="button" className="chip" aria-pressed={alerts.includes(a)} onClick={() => setAlerts((l) => (l.includes(a) ? l.filter((x) => x !== a) : [...l, a]))}>
              {a}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="occ-block">
        <legend className="field-label">Remédios e tratamentos</legend>
        {meds.map((m, i) => (
          <div key={m.id} className="occ-med">
            <div className="grid grid-cols-1 gap-2 tablet:grid-cols-[2fr_1fr]">
              <TextField label={`Remédio ${i + 1}`} value={m.name} maxLength={160} onChange={(e) => setMed(m.id, { name: e.target.value })} />
              <TextField label="Dose e como tomei" value={m.dose ?? ''} maxLength={200} onChange={(e) => setMed(m.id, { dose: e.target.value || null })} placeholder="ex.: 1 a cada 8h" />
            </div>
            <div className="grid grid-cols-2 gap-2 tablet:grid-cols-4">
              <TextField label="Comecei" type="date" value={m.start ?? ''} onChange={(e) => setMed(m.id, { start: e.target.value || null })} />
              <TextField label="Parei" type="date" value={m.end ?? ''} onChange={(e) => setMed(m.id, { end: e.target.value || null })} hint={m.start ? days(medDays(m, { endDate: end || null }, today) ?? 1) : undefined} />
              <SelectField label="Fez efeito?" value={m.effect ?? ''} onChange={(e) => setMed(m.id, { effect: (e.target.value || null) as MedEffect | null })} options={[{ value: '', label: '—' }, ...MED_EFFECTS.map((k) => ({ value: k, label: MED_EFFECT_LABELS[k] }))]} />
              <TextField label="Quanto gastei (R$)" inputMode="decimal" value={m.costText} onChange={(e) => setMed(m.id, { costText: e.target.value })} hint={m.expenseId ? 'em Finanças' : 'vai para Finanças'} />
            </div>
            <div className="grid grid-cols-1 gap-2 tablet:grid-cols-2">
              <TextField label="Troquei por" value={m.switchedTo ?? ''} maxLength={160} onChange={(e) => setMed(m.id, { switchedTo: e.target.value || null })} placeholder="se precisou trocar" />
              <TextField label="Por que troquei ou parei" value={m.why ?? ''} maxLength={1000} onChange={(e) => setMed(m.id, { why: e.target.value || null })} />
            </div>
            <button type="button" className="link-btn self-end text-[color:var(--v-status-atrasado)]" onClick={() => setMeds((l) => l.filter((x) => x.id !== m.id))}>
              Tirar {m.name || `o remédio ${i + 1}`}
            </button>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="ghost" onClick={() => setMeds((l) => [...l, { id: newId().slice(0, 8), name: '', start: start || today, costText: '' }])}>
            <Plus /> Remédio ou tratamento
          </Button>
          {total > 0 && <span className="ml-auto text-sm font-semibold">Total deste episódio: {formatCurrency(total)}</span>}
        </div>
      </fieldset>

      <fieldset className="occ-block">
        <legend className="field-label">Evolução (dia a dia)</legend>
        {[...notes]
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((n) => (
            <div key={n.id} className="occ-note">
              <TextField label="Dia" type="date" value={n.date} max={today} onChange={(e) => setNote(n.id, { date: e.target.value || today })} />
              <TextArea label="Como estava" value={n.text} maxLength={4000} rows={2} onChange={(e) => setNote(n.id, { text: e.target.value })} />
              <TextField label="Intensidade" inputMode="numeric" value={n.intensity != null ? String(n.intensity) : ''} onChange={(e) => setNote(n.id, { intensity: e.target.value === '' ? null : Math.min(10, Number(e.target.value.replace(/\D/g, '').slice(0, 2))) })} />
              <button type="button" className="icon-btn icon-btn-sm self-end" aria-label={`Tirar a anotação de ${dateShort(n.date)}`} onClick={() => setNotes((l) => l.filter((x) => x.id !== n.id))}>
                <Trash2 aria-hidden />
              </button>
            </div>
          ))}
        <Button size="sm" variant="ghost" className="self-start" onClick={() => setNotes((l) => [...l, { id: newId().slice(0, 8), date: today, text: '', intensity: null }])}>
          <Plus /> Anotar o dia
        </Button>
      </fieldset>

      <fieldset className="occ-block">
        <legend className="field-label">Consultas e exames (de Médicos)</legend>
        {health.items.length === 0 ? (
          <p className="m-0 text-sm text-muted">Nada cadastrado em Médicos ainda.</p>
        ) : (
          <ul className="occ-items" aria-label="Consultas e exames">
            {[...health.items]
              .sort((a, b) => Number(itemIds.includes(b.id)) - Number(itemIds.includes(a.id)) || (b.date ?? '').localeCompare(a.date ?? ''))
              .slice(0, 40)
              .map((i) => (
                <li key={i.id}>
                  <button type="button" role="checkbox" aria-checked={itemIds.includes(i.id)} className="occ-item" onClick={() => setItemIds((l) => (l.includes(i.id) ? l.filter((x) => x !== i.id) : [...l, i.id].slice(0, 40)))}>
                    <span className="check-box" aria-hidden>
                      {itemIds.includes(i.id) ? '✓' : ''}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{i.name}</span>
                    <small>
                      {HEALTH_KIND_LABELS[i.kind]}
                      {i.date ? ` · ${dateShort(i.date)}` : ''}
                    </small>
                  </button>
                  {itemIds.includes(i.id) && (
                    <button type="button" className="link-btn text-xs" onClick={() => openItem('consulta', i.id)}>
                      abrir
                    </button>
                  )}
                </li>
              ))}
          </ul>
        )}
      </fieldset>

      <TextArea label="Orientações recebidas" value={guidance} onChange={(e) => setGuidance(e.target.value)} maxLength={8000} rows={3} />
      <PhotoField label="Fotos e anexos" value={photos} onChange={setPhotos} folder="ocorrencias" max={20} onUploaded={(r) => uploaded.current.push(r)} />
      <TextArea label="Observações" value={obs} onChange={(e) => setObs(e.target.value)} maxLength={8000} rows={2} />
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {ep && (
          <Button
            variant="ghost"
            className="mr-auto"
            onClick={() => {
              if (!window.confirm(`Excluir o episódio de ${dateShort(ep.startDate)}? Fica na Lixeira por 30 dias. Os gastos em Finanças continuam lá.`)) return
              remove.mutate(ep, 'Episódio excluído')
              onDone()
            }}
          >
            Excluir
          </Button>
        )}
        <Button variant="secondary" onClick={cancel}>
          Cancelar
        </Button>
        <Button type="submit">{ep ? 'Salvar' : 'Salvar episódio'}</Button>
      </div>
    </form>
  )
}

/** “Da última vez”: o que ela usou e quanto tempo levou no episódio anterior. */
function LastTime({ prev, today, amountOf }: { prev: HealthEpisode; today: string; amountOf: (id: string) => number | null }) {
  const d = episodeDays(prev, today)
  const helped = whatHelped(prev)
  return (
    <aside className="occ-last" aria-label="Da última vez">
      <b>Da última vez ({dateShort(prev.startDate)})</b>
      <span>
        {prev.endDate ? `durou ${days(d.days)}` : `ainda em andamento (dia ${d.days})`}
        {prev.intensity != null ? ` · intensidade ${prev.intensity}` : ''}
      </span>
      {prev.meds.length > 0 && (
        <span>
          Usei: {prev.meds.map((m) => `${m.name}${m.effect ? ` (${MED_EFFECT_LABELS[m.effect].toLowerCase()})` : ''}${medCost(m, amountOf) ? ` · ${formatCurrency(medCost(m, amountOf))}` : ''}`).join('; ')}
        </span>
      )}
      {helped.length > 0 && <span>O que ajudou: {helped.join(', ')}</span>}
      {prev.guidance && <span>Orientação: {prev.guidance}</span>}
    </aside>
  )
}

function ExtraField({ f, value, onChange }: { f: SituationField; value: unknown; onChange: (v: string | number | boolean | string[]) => void }) {
  if (f.type === 'sim_nao')
    return <Segmented label={f.label} value={value === true ? 'sim' : value === false ? 'nao' : ''} onChange={(v) => onChange(v === 'sim' ? true : v === 'nao' ? false : '')} options={[{ value: '', label: '—' }, { value: 'sim', label: 'Sim' }, { value: 'nao', label: 'Não' }]} />
  if (f.type === 'opcao') return <SelectField label={f.label} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} options={[{ value: '', label: '—' }, ...(f.options ?? []).map((o) => ({ value: o, label: o }))]} />
  if (f.type === 'lista') return <TagInput label={f.label} values={Array.isArray(value) ? (value as string[]) : []} onChange={onChange} max={20} />
  if (f.type === 'numero') return <TextField label={f.label} inputMode="decimal" value={value == null ? '' : String(value)} onChange={(e) => onChange(e.target.value === '' ? '' : Number.isFinite(Number(e.target.value.replace(',', '.'))) ? Number(e.target.value.replace(',', '.')) : e.target.value)} />
  return <TextField label={f.label} value={typeof value === 'string' ? value : ''} maxLength={400} onChange={(e) => onChange(e.target.value)} />
}
