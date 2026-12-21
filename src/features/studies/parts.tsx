import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { GroupByMenu, GroupedBodies, useTableGroups } from '../common/TableGroups'
import { BookOpen, ExternalLink, FileText, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import { Button, ColorField, Dialog, FormMore, FormSection, SelectField, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { enqueue } from '@/data/write-queue'
import type { StudyArea, StudyGroup, StudyLevel, StudyMaterial, StudyStatus, StudyTopic } from '@/domain/entities'
import { STUDY_LEVELS } from '@/domain/entities'
import { LEVELS, levelOf } from '@/domain/studies-catalog'
import { AREA_ICONS, AREA_LABELS, binderEntries, binderKeys, isDone, isStarted, lastUpdate, STATUS_COLORS, STATUS_LABELS, STATUS_ORDER, STUDY_COLOR, topicStats, type BinderEntry } from '@/domain/studies'
import { dateShort, localDayOf, relativeDay, todayISO } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { cn } from '@/lib/cn'
import { PillSelect } from '../common/Toolbar'
import { SearchBox } from '../common/SearchBox'
import { useOpenFullItem } from '../item/useOpenItem'
import type { StudyActions, StudyData } from './data'

export const WRAP = 'mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36'

/** Atualizado: "hoje", "ontem" ou a data. */
export const updatedLabel = (iso: string | null | undefined) => {
  if (!iso) return '—'
  const d = localDayOf(iso)
  return relativeDay(d, todayISO()) ?? dateShort(d)
}

/** A cor de um grupo (idioma, categoria, continente) ou a de Estudos. */
export const groupColor = (g: StudyGroup | null | undefined, data?: StudyData) => g?.color ?? (g?.parentId && data ? data.groupById.get(g.parentId)?.color : null) ?? STUDY_COLOR

/* ---------- Status e marcadores ---------- */

export function StatusSelect({ topic, actions, compact }: { topic: StudyTopic; actions: StudyActions; compact?: boolean }) {
  return (
    <label className={cn('es-status', compact && 'is-compact')} style={{ '--s': STATUS_COLORS[topic.status] } as CSSProperties}>
      <span className="sr-only">Status de {topic.title}</span>
      <select value={topic.status} onChange={(e) => actions.setStatus(topic, e.target.value as StudyStatus)}>
        {STATUS_ORDER.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </select>
    </label>
  )
}

export const MARKERS = [
  { key: 'studied', label: 'Estudei' },
  { key: 'exercised', label: 'Fiz exercícios' },
  { key: 'reviewed', label: 'Revisei' },
] as const

export function MarkBox({ topic, k, actions, label }: { topic: StudyTopic; k: 'studied' | 'exercised' | 'reviewed'; actions: StudyActions; label?: string }) {
  const name = MARKERS.find((m) => m.key === k)!.label
  return (
    <label className="es-mark">
      <input type="checkbox" checked={topic[k]} onChange={() => actions.toggle(topic, k)} aria-label={`${name}: ${topic.title}`} />
      {label !== undefined ? label : name}
    </label>
  )
}

export function StatusDot({ status }: { status: StudyStatus }) {
  return <i className="es-dot" style={{ background: STATUS_COLORS[status] }} title={STATUS_LABELS[status]} aria-hidden />
}

/** Barra fina de progresso (concluídos + revisados sobre o total). */
export function ProgressBar({ topics, color = STUDY_COLOR, label }: { topics: StudyTopic[]; color?: string; label: string }) {
  const s = topicStats(topics)
  const pct = s.total ? Math.round((s.done / s.total) * 100) : 0
  return (
    <div className="es-bar" role="img" aria-label={`${label}: ${s.done} de ${s.total} concluídos`} style={{ '--c': color } as CSSProperties}>
      <span style={{ width: `${pct}%` }} />
    </div>
  )
}

/* ---------- Tabela de acompanhamento ---------- */

type TableOpts = { showLang?: boolean; showLevel?: boolean; showGroup?: boolean; groupLabel?: string; empty?: ReactNode; label: string }

/** A tabela de acompanhamento (os mesmos registros em todas as páginas: marcar aqui marca no tópico). */
export function TopicTable({ data, actions, topics, opts }: { data: StudyData; actions: StudyActions; topics: StudyTopic[]; opts: TableOpts }) {
  const openFull = useOpenFullItem()
  const [q, setQ] = useState('')
  const [level, setLevel] = useState<string>('')
  const [group, setGroup] = useState<string>('')
  const [lang, setLang] = useState<string>('')
  const [status, setStatus] = useState<string>('')
  const [more, setMore] = useState(1)
  const groupOf = (t: StudyTopic) => (t.groupId ? data.groupById.get(t.groupId) : undefined)
  const langOf = (t: StudyTopic) => {
    const g = groupOf(t)
    return g?.parentId ? data.groupById.get(g.parentId) : g?.kind === 'idioma' ? g : undefined
  }
  const main = topics.filter((t) => !t.parentId)
  const langs = opts.showLang ? [...new Map(main.map((t) => langOf(t)).filter(Boolean).map((g) => [g!.id, g!])).values()] : []
  const groupNames = opts.showGroup ? [...new Set(main.map((t) => groupOf(t)?.name).filter(Boolean) as string[])] : []
  const rows = main.filter((t) => {
    if (level && t.level !== level) return false
    if (status && t.status !== status) return false
    if (group && groupOf(t)?.name !== group) return false
    if (lang && langOf(t)?.id !== lang) return false
    return !q.trim() || matchesQuery(`${t.title} ${groupOf(t)?.name ?? ''} ${t.description ?? ''}`, q)
  })
  const shown = rows.slice(0, 120 * more)
  const tg = useTableGroups(`estudos-${opts.label}`, shown, [
    { key: 'status', label: 'Status', get: (t) => ({ key: t.status, label: STATUS_LABELS[t.status], order: STATUS_ORDER.indexOf(t.status) }) },
    ...(opts.showLang ? [{ key: 'idioma', label: 'Idioma', get: (t: StudyTopic) => langOf(t)?.name }] : []),
    ...(opts.showLevel ? [{ key: 'nivel', label: 'Nível', get: (t: StudyTopic) => (t.level ? { key: t.level, label: t.level === 'C' ? 'C1/C2' : t.level, order: LEVELS.findIndex((l) => l.key === t.level) } : null) }] : []),
    ...(opts.showGroup ? [{ key: 'grupo', label: opts.groupLabel ?? 'Categoria', get: (t: StudyTopic) => groupOf(t)?.name }] : []),
    { key: 'estudei', label: 'Estudei', get: (t) => (t.studied ? { key: 's', label: 'Estudei', order: 0 } : { key: 'n', label: 'Ainda não estudei', order: 1 }) },
  ])
  const span = 5 + (opts.showLang ? 1 : 0) + (opts.showLevel ? 1 : 0) + (opts.showGroup ? 1 : 0) + 1
  return (
    <div className="flex flex-col gap-3">
      <div className="filter-bar toolbar-row" role="group" aria-label={`Filtros: ${opts.label}`}>
        <SearchBox value={q} onChange={setQ} label={`Buscar em ${opts.label}`} />
        {opts.showLang && langs.length > 1 && <PillSelect label="Idioma" value={lang} neutral="" onChange={setLang} options={[{ value: '', label: 'Todos' }, ...langs.map((g) => ({ value: g.id, label: g.name }))]} />}
        {opts.showLevel && <PillSelect label="Nível" value={level} neutral="" onChange={setLevel} options={[{ value: '', label: 'Todos' }, ...LEVELS.map((l) => ({ value: l.key, label: l.name }))]} />}
        {opts.showGroup && groupNames.length > 1 && <PillSelect label={opts.groupLabel ?? 'Categoria'} value={group} neutral="" onChange={setGroup} options={[{ value: '', label: 'Todas' }, ...groupNames.map((n) => ({ value: n, label: n }))]} />}
        <PillSelect label="Status" value={status} neutral="" onChange={setStatus} options={[{ value: '', label: 'Todos' }, ...STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABELS[s] }))]} />
        <GroupByMenu g={tg} />
        <span className="text-xs text-muted">{rows.length === 1 ? '1 tópico' : `${rows.length} tópicos`}</span>
      </div>
      {rows.length === 0 ? (
        <p className="item-empty">{main.length ? 'Nenhum tópico com esses filtros.' : (opts.empty ?? 'Nenhum tópico ainda.')}</p>
      ) : (
        <div className="es-table-wrap">
          <table className="es-table" aria-label={opts.label}>
            <thead>
              <tr>
                <th>Tópico</th>
                {opts.showLang && <th>Idioma</th>}
                {opts.showLevel && <th>Nível</th>}
                {opts.showGroup && <th>{opts.groupLabel ?? 'Categoria'}</th>}
                <th>Status</th>
                <th className="text-center">Estudei</th>
                <th className="text-center">Exercícios</th>
                <th className="text-center">Revisei</th>
                <th>Atualizado</th>
              </tr>
            </thead>
            <GroupedBodies
              g={tg}
              span={span}
              render={(t) => {
                const l = langOf(t)
                return (
                  <tr key={t.id}>
                    <td>
                      <button type="button" className="es-link" onClick={() => openFull('estudo', t.id)}>
                        {t.kind === 'pais' && <span aria-hidden>{t.info.flag} </span>}
                        {t.title}
                      </button>
                      {t.favorite && <Star className="ml-1 inline h-3 w-3 fill-current text-[color:var(--v-brand)]" aria-label="favorito" />}
                    </td>
                    {opts.showLang && <td>{l ? `${(l.meta.flag as string) ?? ''} ${l.name}` : '—'}</td>}
                    {opts.showLevel && <td>{t.level ? (levelOf(t.level)?.key === 'C' ? 'C1/C2' : t.level) : '—'}</td>}
                    {opts.showGroup && <td className="text-muted">{groupOf(t)?.name ?? '—'}</td>}
                    <td>
                      <StatusSelect topic={t} actions={actions} compact />
                    </td>
                    {MARKERS.map((m) => (
                      <td key={m.key} className="text-center">
                        <MarkBox topic={t} k={m.key} actions={actions} label="" />
                      </td>
                    ))}
                    <td className="whitespace-nowrap text-muted">{t.status === 'nao_iniciei' && !data.noteOf.get(t.id) ? '—' : updatedLabel(lastUpdate(t, data.noteOf.get(t.id)))}</td>
                  </tr>
                )
              }}
            />
          </table>
        </div>
      )}
      {rows.length > shown.length && (
        <Button size="sm" variant="secondary" className="self-start" onClick={() => setMore((m) => m + 1)}>
          Mostrar mais ({rows.length - shown.length})
        </Button>
      )}
    </div>
  )
}

/* ---------- Cartões ---------- */

/** O cartão de um tópico (mapa de estudos, países…). */
export function TopicChip({ topic, onOpen }: { topic: StudyTopic; onOpen: () => void }) {
  return (
    <button type="button" className={cn('es-chip', isDone(topic.status) && 'is-done')} onClick={onOpen}>
      {topic.kind === 'pais' ? <span aria-hidden>{topic.info.flag}</span> : <StatusDot status={topic.status} />}
      <span className="min-w-0 truncate">{topic.title}</span>
      {topic.kind === 'pais' && isStarted(topic.status) && <StatusDot status={topic.status} />}
    </button>
  )
}

/** Cartão de uma categoria (ou continente) com a contagem e a barrinha. */
export function GroupCard({ group, topics, onOpen, onEdit }: { group: StudyGroup; topics: StudyTopic[]; onOpen: () => void; onEdit?: () => void }) {
  const s = topicStats(topics)
  const color = group.color ?? STUDY_COLOR
  return (
    <article className="es-gcard" style={{ '--c': color } as CSSProperties}>
      <button type="button" className="es-gcard-main" onClick={onOpen}>
        <span className="es-gcard-name">
          {group.icon && <span aria-hidden>{group.icon} </span>}
          {group.name}
        </span>
        <span className="text-xs text-muted">
          {s.total === 1 ? '1 tópico' : `${s.total} tópicos`}
          {s.doing ? ` · ${s.doing} em andamento` : ''}
          {s.done ? ` · ${s.done} concluídos` : ''}
          {!s.started && s.total ? ' · nenhum iniciado' : ''}
        </span>
        <ProgressBar topics={topics} color={color} label={group.name} />
      </button>
      {onEdit && (
        <button type="button" className="icon-btn icon-btn-sm es-gcard-edit" aria-label={`Editar ${group.name}`} onClick={onEdit}>
          <Pencil className="h-3.5 w-3.5" />
        </button>
      )}
    </article>
  )
}

/* ---------- Fichário ---------- */

type Sort = 'atualizadas' | 'criadas' | 'az'

/** O Fichário: as anotações (os cadernos dos próprios tópicos) com divisórias. `area` = só uma área. */
/** Ficha para revisar: o tópico foi concluído e ainda não foi marcado como revisado. */
const toReview = (e: BinderEntry) => e.topic.status === 'concluido' && !e.topic.reviewed

export function Binder({ data, actions, area, rootGroup }: { data: StudyData; actions: StudyActions; area?: StudyArea; rootGroup?: string }) {
  const openFull = useOpenFullItem()
  const all = useMemo(() => binderEntries(data.groups, data.topics, data.notes), [data.groups, data.topics, data.notes])
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('atualizadas')
  const [favs, setFavs] = useState(false)
  const [recent, setRecent] = useState(false)
  const [div, setDiv] = useState<{ area?: StudyArea; d1?: string; d2?: string } | null>(null)
  const [statusF, setStatusF] = useState('')
  const [review, setReview] = useState(false)
  const [piles, setPiles] = useState(true)
  const keyed = all
    .map((e) => ({ e, k: binderKeys(e, data.groups) }))
    .filter(({ e, k }) => (!area || k.area === area) && (!rootGroup || k.d1 === rootGroup || e.topic.groupId === rootGroup))
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString()
  const list = keyed
    .filter(({ e, k }) => {
      if (div?.area && k.area !== div.area) return false
      if (div?.d1 && k.d1 !== div.d1) return false
      if (div?.d2 && k.d2 !== div.d2) return false
      if (favs && !e.topic.favorite) return false
      if (recent && e.updatedAt < weekAgo) return false
      if (statusF && e.topic.status !== statusF) return false
      if (review && !toReview(e)) return false
      return !q.trim() || matchesQuery(`${e.topic.title} ${e.note.plain ?? ''} ${e.path.map((p) => p.label).join(' ')}`, q)
    })
    .map(({ e }) => e)
    .sort((a, b) => (sort === 'az' ? a.topic.title.localeCompare(b.topic.title, 'pt-BR') : sort === 'criadas' ? b.note.createdAt.localeCompare(a.note.createdAt) : b.updatedAt.localeCompare(a.updatedAt)))

  // as divisórias: área › grupo (idioma, categoria, continente) › nível ou categoria
  const tree = useMemo(() => {
    const areas = new Map<StudyArea, Map<string, { n: number; subs: Map<string, number> }>>()
    for (const { k } of keyed) {
      if (!areas.has(k.area)) areas.set(k.area, new Map())
      const m = areas.get(k.area)!
      const d1 = k.d1 ?? '—'
      if (!m.has(d1)) m.set(d1, { n: 0, subs: new Map() })
      const x = m.get(d1)!
      x.n++
      if (k.d2) x.subs.set(k.d2, (x.subs.get(k.d2) ?? 0) + 1)
    }
    return areas
  }, [keyed])
  // as pilhas: uma por idioma, categoria ou continente, com quantas fichas faltam revisar (concluídas e ainda não revisadas)
  const pileList = useMemo(() => {
    const m = new Map<string, { key: string; label: string; mark: string; color: string; n: number; review: number; last: string; div: { area: StudyArea; d1?: string } }>()
    for (const { e, k } of keyed) {
      const key = `${k.area}:${k.d1 ?? '—'}`
      const g = k.d1 ? data.groupById.get(k.d1) : undefined
      const p = m.get(key) ?? { key, label: g?.name ?? AREA_LABELS[k.area], mark: (g?.meta.flag as string) ?? g?.icon ?? AREA_ICONS[k.area], color: g?.color ?? (g?.meta.colors as string[] | undefined)?.[0] ?? STUDY_COLOR, n: 0, review: 0, last: '', div: k.d1 ? { area: k.area, d1: k.d1 } : { area: k.area } }
      p.n++
      if (toReview(e)) p.review++
      if (e.updatedAt > p.last) p.last = e.updatedAt
      m.set(key, p)
    }
    return [...m.values()].sort((a, b) => b.review - a.review || b.last.localeCompare(a.last))
  }, [keyed, data.groupById])
  const subLabel = (key: string) => (key.startsWith('nivel:') ? (levelOf(key.slice(6))?.name ?? key.slice(6)) : (data.groupById.get(key)?.name ?? '—'))
  const isOn = (a?: StudyArea, d1?: string, d2?: string) => (div?.area ?? null) === (a ?? null) && (div?.d1 ?? null) === (d1 ?? null) && (div?.d2 ?? null) === (d2 ?? null)

  if (!keyed.length)
    return (
      <div className="es-binder-empty">
        <BookOpen className="h-6 w-6" aria-hidden />
        <p className="m-0">
          O fichário junta as anotações dos tópicos{area ? ` de ${AREA_LABELS[area]}` : ''}. Ainda não há nenhuma: abra um tópico e escreva no caderno dele. Ela aparece aqui sozinha, sem cópia.
        </p>
      </div>
    )
  return (
    <div className="es-binder">
      <nav className="es-binder-tabs" aria-label="Divisórias do fichário">
        <button type="button" className={cn('es-div', isOn() && 'is-on')} onClick={() => setDiv(null)}>
          Todas <small>{keyed.length}</small>
        </button>
        {[...tree.entries()].map(([a, m]) => (
          <div key={a} className="es-div-group">
            {!area && (
              <button type="button" className={cn('es-div is-area', isOn(a) && 'is-on')} onClick={() => setDiv({ area: a })}>
                {AREA_ICONS[a]} {AREA_LABELS[a]} <small>{[...m.values()].reduce((s, x) => s + x.n, 0)}</small>
              </button>
            )}
            {[...m.entries()].map(([d1, x]) => {
              const g = data.groupById.get(d1)
              if (rootGroup && d1 === rootGroup && !x.subs.size) return null
              return (
                <div key={d1} className="es-div-sub">
                  {!(rootGroup && d1 === rootGroup) && (
                    <button type="button" className={cn('es-div', isOn(a, d1) && 'is-on')} style={{ '--c': g?.color ?? STUDY_COLOR } as CSSProperties} onClick={() => setDiv({ area: a, d1 })}>
                      {g?.icon ?? (g?.meta.flag as string) ?? ''} {g?.name ?? 'Sem categoria'} <small>{x.n}</small>
                    </button>
                  )}
                  {[...x.subs.entries()].map(([d2, n]) => (
                    <button key={d2} type="button" className={cn('es-div is-leaf', isOn(a, d1, d2) && 'is-on')} onClick={() => setDiv({ area: a, d1, d2 })}>
                      {subLabel(d2)} <small>{n}</small>
                    </button>
                  ))}
                </div>
              )
            })}
          </div>
        ))}
      </nav>
      <div className="es-binder-main">
        <div className="filter-bar toolbar-row" role="group" aria-label="Filtros do fichário">
          <SearchBox value={q} onChange={setQ} label="Buscar nas anotações" />
          <PillSelect label="Ordem" value={sort} onChange={setSort} options={[{ value: 'atualizadas', label: 'Atualizadas' }, { value: 'criadas', label: 'Criadas' }, { value: 'az', label: 'A–Z' }]} />
          <PillSelect label="Status" value={statusF} neutral="" onChange={setStatusF} options={[{ value: '', label: 'Todos' }, ...STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABELS[s] }))]} />
          <button type="button" className="chip chip-sm" aria-pressed={recent} onClick={() => setRecent((v) => !v)}>
            Recentes (7 dias)
          </button>
          <button type="button" className="chip chip-sm" aria-pressed={favs} onClick={() => setFavs((v) => !v)}>
            <Star className="h-3.5 w-3.5" /> Favoritas
          </button>
          <button type="button" className="chip chip-sm" aria-pressed={review} onClick={() => setReview((v) => !v)}>
            Para revisar
          </button>
          <button type="button" className="chip chip-sm" aria-pressed={piles && !div} onClick={() => (setDiv(null), setPiles(true), setReview(false))}>
            Pilhas
          </button>
        </div>
        {piles && pileList.length > 1 && !div && !q.trim() && !favs && !recent && !statusF && !review ? (
          <ul className="es-piles" aria-label="Pilhas do fichário">
            {pileList.map((p) => (
              <li key={p.key} className="es-pile" style={{ '--c': p.color } as CSSProperties}>
                <button type="button" className="es-pile-open" onClick={() => (setDiv(p.div), setPiles(false))}>
                  <span className="es-pile-stack" aria-hidden>
                    <i />
                    <i />
                    <i>{p.mark}</i>
                  </span>
                  <span className="min-w-0">
                    <b className="block truncate">{p.label}</b>
                    <small className="text-muted">
                      {p.n === 1 ? '1 ficha' : `${p.n} fichas`} · atualizada {updatedLabel(p.last)}
                    </small>
                  </span>
                </button>
                {p.review > 0 ? (
                  <Button size="sm" variant="secondary" onClick={() => (setDiv(p.div), setReview(true), setPiles(false))}>
                    Revisar {p.review}
                  </Button>
                ) : (
                  <span className="text-xs text-muted">nada para revisar</span>
                )}
              </li>
            ))}
          </ul>
        ) : list.length === 0 ? (
          <p className="item-empty">Nenhuma anotação com esses filtros.</p>
        ) : (
          <ul className="es-notes" aria-label="Anotações">
            {list.map((e) => (
              <NoteCard key={e.note.id} e={e} onOpen={() => openFull('estudo', e.topic.id)} onFav={() => actions.toggle(e.topic, 'favorite')} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function NoteCard({ e, onOpen, onFav }: { e: BinderEntry; onOpen: () => void; onFav: () => void }) {
  return (
    <li className="es-note">
      <button type="button" className="es-note-main" onClick={onOpen}>
        <span className="es-crumb">{e.path.map((p) => p.label).join(' › ')}</span>
        <b>
          {e.topic.kind === 'pais' && <span aria-hidden>{e.topic.info.flag} </span>}
          {e.topic.title}
        </b>
        {e.excerpt && <span className="es-note-ex">{e.excerpt}</span>}
        <span className="text-xs text-muted">
          atualizada {updatedLabel(e.updatedAt)} · {STATUS_LABELS[e.topic.status]} · Abrir e continuar escrevendo ›
        </span>
      </button>
      <button type="button" className="icon-btn icon-btn-sm" aria-pressed={e.topic.favorite} aria-label={e.topic.favorite ? `Tirar ${e.topic.title} dos favoritos` : `Favoritar ${e.topic.title}`} onClick={onFav}>
        <Star className={cn('h-4 w-4', e.topic.favorite && 'fill-current text-[color:var(--v-brand)]')} />
      </button>
    </li>
  )
}

/* ---------- Materiais de várias páginas ---------- */

export const MATERIAL_LABELS: Record<StudyMaterial['kind'], string> = { video: 'Vídeo', playlist: 'Playlist', aula: 'Aula', documentario: 'Documentário', link: 'Link', pdf: 'PDF', apostila: 'Apostila', outro: 'Outro' }
export const MATERIAL_ICONS: Record<StudyMaterial['kind'], string> = { video: '▶', playlist: '☰', aula: '🎓', documentario: '🎬', link: '🔗', pdf: '📄', apostila: '📘', outro: '📎' }

/** Os materiais dos tópicos de uma página (os mesmos registros dos tópicos, juntos aqui). */
export function MaterialsOverview({ data, topics, label }: { data: StudyData; topics: StudyTopic[]; label: string }) {
  const openFull = useOpenFullItem()
  const ids = new Set(topics.map((t) => t.id))
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const list = data.materials.filter((m) => ids.has(m.topicId) && (!kind || m.kind === kind) && (!q.trim() || matchesQuery(`${m.title} ${m.notes ?? ''} ${data.topicById.get(m.topicId)?.title ?? ''}`, q)))
  const all = data.materials.filter((m) => ids.has(m.topicId))
  if (!all.length) return <p className="item-empty">Nenhum material ainda. Vídeos, aulas, links, PDFs e apostilas entram pela página de cada tópico (em “Materiais”) e aparecem juntos aqui.</p>
  return (
    <div className="flex flex-col gap-3">
      <div className="filter-bar toolbar-row" role="group" aria-label={`Filtros dos materiais de ${label}`}>
        <SearchBox value={q} onChange={setQ} label="Buscar nos materiais" />
        <PillSelect label="Tipo" value={kind} neutral="" onChange={setKind} options={[{ value: '', label: 'Todos' }, ...Object.entries(MATERIAL_LABELS).map(([value, l]) => ({ value, label: l }))]} />
      </div>
      <ul className="es-mats is-cards" aria-label={`Materiais de ${label}`}>
        {list.map((m) => {
          const t = data.topicById.get(m.topicId)
          return (
            <li key={m.id} className={cn('es-mat', m.done && 'is-done')}>
              <span className="es-mat-ic" aria-hidden>
                {MATERIAL_ICONS[m.kind]}
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate">{m.title}</b>
                <small className="text-muted">
                  {MATERIAL_LABELS[m.kind]} · {t ? t.title : 'tópico excluído'}
                </small>
              </span>
              {m.url && (
                <a className="icon-btn icon-btn-sm" href={m.url} target="_blank" rel="noreferrer" aria-label={`Abrir ${m.title}`}>
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
              {t && (
                <Button size="sm" variant="ghost" onClick={() => openFull('estudo', t.id)}>
                  <FileText /> Tópico
                </Button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/* ---------- Janelas: tópico e grupo ---------- */

/** Criar um tópico (escolhendo a categoria e, em idiomas, o nível). */
export function NewTopicDialog({ open, onOpenChange, data, actions, area, groups, level: lvl0, group: g0, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; data: StudyData; actions: StudyActions; area: StudyArea; groups: StudyGroup[]; level?: StudyLevel | null; group?: string | null; onCreated?: (id: string) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={area === 'paises' ? 'Novo país' : 'Novo tópico'} accent={STUDY_COLOR}>
      {open && <NewTopicForm data={data} actions={actions} area={area} groups={groups} level0={lvl0 ?? null} group0={g0 ?? null} onDone={(id) => (onOpenChange(false), id && onCreated?.(id))} />}
    </Dialog>
  )
}

function NewTopicForm({ data, actions, area, groups, level0, group0, onDone }: { data: StudyData; actions: StudyActions; area: StudyArea; groups: StudyGroup[]; level0: StudyLevel | null; group0: string | null; onDone: (id: string | null) => void }) {
  const [title, setTitle] = useState('')
  const [group, setGroup] = useState(group0 ?? groups[0]?.id ?? '')
  const [err, setErr] = useState<string | null>(null)
  const g = data.groupById.get(group)
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!title.trim()) return setErr('Escreva o nome.')
        const pos = data.topics.filter((t) => t.groupId === group && !t.parentId).reduce((m, t) => Math.max(m, t.position), -1) + 1
        const id = actions.addTopic({ area, title, groupId: group || null, level: g?.level ?? level0, kind: area === 'paises' ? 'pais' : 'topico', position: pos, info: area === 'paises' ? { flag: '🏳️' } : undefined })
        onDone(id)
      }}
    >
      <TextField label="Nome" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus maxLength={200} />
      {groups.length > 0 && (
        <SelectField
          label={area === 'paises' ? 'Continente' : 'Categoria'}
          value={group}
          onChange={(e) => setGroup(e.target.value)}
          options={groups.map((x) => ({ value: x.id, label: `${x.level ? `${levelOf(x.level)?.name ?? x.level} · ` : ''}${x.name}` }))}
        />
      )}
      {err && <p className="m-0 text-sm text-[color:var(--v-status-atrasado)]">{err}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => onDone(null)}>
          Cancelar
        </Button>
        <Button type="submit">
          <Plus /> Criar
        </Button>
      </div>
    </form>
  )
}

export type GroupDraft = { area: StudyArea; kind: 'idioma' | 'categoria' | 'continente'; parentId?: string | null; level?: StudyLevel | null }

/** Criar ou editar um idioma, uma categoria ou um continente (e excluir, com os tópicos dentro). */
export function GroupDialog({ group, draft, onOpenChange, data, actions }: { group: StudyGroup | null; draft: GroupDraft | null; onOpenChange: (o: boolean) => void; data: StudyData; actions: StudyActions }) {
  const open = !!group || !!draft
  const kind = group?.kind ?? draft?.kind ?? 'categoria'
  const noun = kind === 'idioma' ? 'idioma' : kind === 'continente' ? 'continente' : 'categoria'
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={group ? `Editar ${noun}` : `Novo ${noun === 'categoria' ? 'a categoria' : noun}`.replace('Novo a', 'Nova')} accent={STUDY_COLOR}>
      {open && <GroupForm key={group?.id ?? 'new'} group={group} draft={draft} data={data} actions={actions} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function GroupForm({ group, draft, data, actions, onDone }: { group: StudyGroup | null; draft: GroupDraft | null; data: StudyData; actions: StudyActions; onDone: () => void }) {
  const kind = group?.kind ?? draft!.kind
  const isLang = kind === 'idioma'
  const isLevelCat = !!(group?.parentId ?? draft?.parentId)
  const colors = (group?.meta.colors as string[] | undefined) ?? []
  const [name, setName] = useState(group?.name ?? '')
  const [icon, setIcon] = useState(group?.icon ?? '')
  const [color, setColor] = useState<string | null>(group?.color ?? null)
  const [color2, setColor2] = useState<string | null>(colors[1] ?? null)
  const [reference, setReference] = useState((group?.meta.reference as string) ?? '')
  const [level, setLevel] = useState<string>((group?.meta.level as string) ?? '')
  const [description, setDescription] = useState(group?.description ?? '')
  const [err, setErr] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const inside = group ? data.topics.filter((t) => t.groupId === group.id || (t.groupId && data.groupById.get(t.groupId)?.parentId === group.id)) : []

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setErr('Escreva o nome.')
    const meta = isLang ? { ...(group?.meta ?? {}), reference: reference.trim(), flag: icon.trim(), colors: [color ?? STUDY_COLOR, color2 ?? color ?? STUDY_COLOR], level: level || null } : (group?.meta ?? {})
    const patch = { name: name.trim().slice(0, 160), icon: icon.trim().slice(0, 40) || null, color, description: description.trim() || null, meta }
    if (group) actions.patchGroup(group.id, patch)
    else {
      const siblings = data.groups.filter((g) => g.area === draft!.area && (g.parentId ?? null) === (draft!.parentId ?? null) && g.kind === kind)
      actions.addGroup({ ...draft!, ...patch, name: patch.name, position: siblings.reduce((m, g) => Math.max(m, g.position), -1) + 1 })
    }
    onDone()
  }

  const removeAll = () => {
    if (!group) return
    const kids = data.groups.filter((g) => g.parentId === group.id)
    const recs = [...inside.map((t) => ['study_topics', t] as const), ...kids.map((g) => ['study_groups', g] as const), ['study_groups', group] as const]
    for (const [c, r] of recs) enqueue(c, 'remove', r.id, { ...(r as object) })
    toast({ message: `${group.name} foi para a Lixeira (com ${inside.length === 1 ? '1 tópico' : `${inside.length} tópicos`}). Fica lá por 30 dias.`, action: { label: 'Desfazer', onClick: () => recs.forEach(([c, r]) => enqueue(c, 'restore', r.id, { ...(r as object) })) } })
    onDone()
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <FormSection title="O básico">
        <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} autoFocus={!group} maxLength={160} />
        {!isLevelCat && <TextField label={isLang ? 'Bandeira (emoji)' : 'Ícone (emoji, opcional)'} value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={40} />}
        {isLang && <TextField label="País de referência" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={80} />}
        {isLang && <SelectField label="Nível atual" value={level} onChange={(e) => setLevel(e.target.value)} options={[{ value: '', label: 'Automático (pelo que você já começou)' }, ...STUDY_LEVELS.map((l) => ({ value: l, label: levelOf(l)!.name }))]} />}
      </FormSection>
      {!isLevelCat && (
        <FormSection title="Cores">
          <ColorField label={isLang ? 'Cor principal' : 'Cor'} value={color} onChange={setColor} allowNone={!isLang} noneLabel="Azul de Estudos" />
          {isLang && <ColorField label="Segunda cor" value={color2} onChange={setColor2} />}
        </FormSection>
      )}
      <FormMore title="Descrição (opcional)" open={!!group?.description}>
        <TextArea label="Descrição (opcional)" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
      </FormMore>
      {err && <p className="m-0 text-sm text-[color:var(--v-status-atrasado)]">{err}</p>}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {group &&
          (confirm ? (
            <Button type="button" variant="danger-solid" size="sm" onClick={removeAll}>
              <Trash2 /> Excluir {inside.length ? `com ${inside.length} tópicos` : ''}
            </Button>
          ) : (
            <Button type="button" variant="danger" size="sm" onClick={() => setConfirm(true)}>
              <Trash2 /> Excluir
            </Button>
          ))}
        <span className="flex-1" />
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit">{group ? 'Salvar' : 'Criar'}</Button>
      </div>
    </form>
  )
}
