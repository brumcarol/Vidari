import { useState, type CSSProperties, type ReactNode } from 'react'
import { Archive, BookOpen, ChevronDown, ChevronRight, Pencil, Plus, Table2 } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import type { StudyArea, StudyGroup, StudyLevel, StudyTopic } from '@/domain/entities'
import { LEVELS } from '@/domain/studies-catalog'
import { hasContent, isDone, isStarted, STATUS_LABELS, STUDY_COLOR, topicStats } from '@/domain/studies'
import { cn } from '@/lib/cn'
import { DragHandle, useDragReorder } from '../common/Reorder'
import type { StudyActions, StudyData } from './data'
import { MARKERS, MarkBox, StatusDot, StatusSelect, TopicTable, updatedLabel } from './parts'
import { groupGlyph, IconPicker, topicGlyph } from './StudyIcons'

/* ---------- Atalhos Materiais e Fichário (diferentes das abas) ---------- */

export function AreaShortcuts({ data, topics, scope }: { data: StudyData; topics: StudyTopic[]; scope: { a?: StudyArea; g?: string } }) {
  const ids = new Set(topics.map((t) => t.id))
  const mats = data.materials.filter((m) => ids.has(m.topicId)).length
  const notes = data.notes.filter((n) => ids.has(n.topicId) && hasContent(n.blocks)).length
  const search = { ...(scope.a ? { a: scope.a } : {}), ...(scope.g ? { g: scope.g } : {}) }
  const tile = (id: 'materiais' | 'fichario', label: string, icon: ReactNode, n: number, hint: string) => (
    <Link to={`/pilares/estudos/${id}` as never} search={search as never} className={cn('es-tile is-icon', `is-${id}`)} aria-label={`${label}: ${n}`} title={`${label}: ${hint} · ${n === 1 ? `1 ${id === 'materiais' ? 'material' : 'anotação'}` : `${n} ${id === 'materiais' ? 'materiais' : 'anotações'}`}`}>
      <span className="es-tile-ic" aria-hidden>
        {icon}
      </span>
      {n > 0 && <small className="es-tile-n">{n}</small>}
    </Link>
  )
  return (
    <div className="es-tiles" role="group" aria-label="Materiais e fichário">
      {tile('materiais', 'Materiais', <BookOpen />, mats, 'Vídeos, aulas, links e PDFs dos tópicos')}
      {tile('fichario', 'Fichário', <Archive />, notes, 'As anotações dos cadernos')}
    </div>
  )
}

/* ---------- Acompanhamento em linhas (uma por nível, categoria ou continente) ---------- */

export type ProgressRow = { key: string; label: string; icon?: ReactNode; color?: string; topics: StudyTopic[] }

/** Concluído e revisado (verde), concluído a revisar (amarelo), em andamento (lilás). */
export function rowCounts(topics: StudyTopic[]) {
  const main = topics.filter((t) => !t.parentId)
  const reviewed = main.filter((t) => isDone(t.status) && (t.reviewed || t.status === 'revisado')).length
  const toReview = main.filter((t) => isDone(t.status) && !(t.reviewed || t.status === 'revisado')).length
  const doing = main.filter((t) => isStarted(t.status) && !isDone(t.status)).length
  return { total: main.length, reviewed, toReview, doing, done: reviewed + toReview }
}

export function StackBar({ topics, label }: { topics: StudyTopic[]; label: string }) {
  const c = rowCounts(topics)
  const pct = (n: number) => (c.total ? (n / c.total) * 100 : 0)
  return (
    <div className="es-stack" role="img" aria-label={`${label}: ${c.done} de ${c.total} concluídos, ${c.toReview} a revisar, ${c.doing} em andamento`}>
      {c.reviewed > 0 && <span className="is-ok" style={{ width: `${pct(c.reviewed)}%` }} />}
      {c.toReview > 0 && <span className="is-rev" style={{ width: `${pct(c.toReview)}%` }} />}
      {c.doing > 0 && <span className="is-doing" style={{ width: `${pct(c.doing)}%` }} />}
    </div>
  )
}

export function ProgressRows({ rows, data, actions, label, tableOpts, color = STUDY_COLOR }: { rows: ProgressRow[]; data: StudyData; actions: StudyActions; label: string; tableOpts: Parameters<typeof TopicTable>[0]['opts']; color?: string }) {
  const [open, setOpen] = useState<string | null>(null)
  const [table, setTable] = useState(false)
  const all = rows.flatMap((r) => r.topics)
  return (
    <section className="es-rows" aria-label={`Acompanhamento por partes: ${label}`} style={{ '--c': color } as CSSProperties}>
      <div className="es-rows-head">
        <span className="es-legend" aria-hidden>
          <i className="is-ok" /> concluído <i className="is-rev" /> a revisar <i className="is-doing" /> em andamento
        </span>
        <button type="button" className="es-link text-sm" aria-pressed={table} onClick={() => setTable(!table)}>
          <Table2 className="mr-1 inline h-4 w-4" aria-hidden />
          {table ? 'Ver em linhas' : 'Ver em tabela'}
        </button>
      </div>
      {table ? (
        <TopicTable data={data} actions={actions} topics={all} opts={tableOpts} />
      ) : (
        <ul className="es-rows-list">
          {rows.map((r) => {
            const c = rowCounts(r.topics)
            const last = r.topics.filter((t) => isStarted(t.status)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
            const isOpen = open === r.key
            return (
              <li key={r.key} className={cn('es-row es-row-card', isOpen && 'is-open')} style={r.color ? ({ '--c': r.color } as CSSProperties) : undefined}>
                <button type="button" className="es-row-h" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.key)}>
                  <span className="es-row-ic" aria-hidden>
                    {r.icon || r.label.slice(0, 1)}
                  </span>
                  <span className="es-row-name">
                    <b>{r.label}</b>
                    <span className="es-row-last">{last ? `Por último: ${last.title} · ${updatedLabel(last.updatedAt)}` : 'nada iniciado'}</span>
                  </span>
                  <span className="es-row-n">
                    <b>{c.done}</b>
                    <small>de {c.total}</small>
                  </span>
                  {isOpen ? <ChevronDown className="es-row-ch" aria-hidden /> : <ChevronRight className="es-row-ch" aria-hidden />}
                  <StackBar topics={r.topics} label={r.label} />
                </button>
                {isOpen && (
                  <ul className="es-row-topics" aria-label={`Tópicos de ${r.label}`}>
                    {r.topics.length === 0 && <li className="text-sm text-muted">Nenhum tópico aqui.</li>}
                    {r.topics.map((t) => (
                      <li key={t.id} className={cn('es-row-t', t.parentId && 'is-sub')}>
                        <span className="es-row-t-name">{t.title}</span>
                        <StatusSelect topic={t} actions={actions} compact />
                        {MARKERS.map((m) => (
                          <MarkBox key={m.key} topic={t} k={m.key} actions={actions} />
                        ))}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/* ---------- Mapa de estudos de um idioma: um nível de cada vez ---------- */

export function LevelMap({ lang, cats, topics, current, onOpen, onAddTopic, onAddCat, onEditCat }: { lang: StudyGroup; cats: StudyGroup[]; topics: StudyTopic[]; current: StudyLevel | null; onOpen: (id: string) => void; onAddTopic: (level: StudyLevel, group: string) => void; onAddCat: (level: StudyLevel) => void; onEditCat: (c: StudyGroup) => void }) {
  const [level, setLevel] = useState<StudyLevel>(current ?? 'A1')
  const L = LEVELS.find((x) => x.key === level) ?? LEVELS[0]!
  const lc = cats.filter((c) => c.level === L.key)
  return (
    <section className="es-lmap" aria-label={`Mapa de estudos de ${lang.name}`}>
      <div className="es-ltabs" role="tablist" aria-label="Níveis">
        {LEVELS.map((x) => {
          const s = topicStats(topics.filter((t) => t.level === x.key))
          return (
            <button key={x.key} type="button" role="tab" aria-selected={x.key === level} className={cn('es-ltab', x.key === level && 'is-on', x.key === current && 'is-current')} onClick={() => setLevel(x.key)}>
              <b>{x.name}</b>
              <small>
                {s.done}/{s.total}
              </small>
            </button>
          )
        })}
      </div>
      <p className="es-lmap-goal">
        <b>{L.label}</b> · {L.goal}
      </p>
      <div className="es-lcats">
        {lc.map((c) => (
          <MapCategory key={c.id} cat={c} topics={topics.filter((t) => t.groupId === c.id && !t.parentId)} onOpen={onOpen} onAdd={() => onAddTopic(L.key, c.id)} onEdit={() => onEditCat(c)} levelName={L.name} />
        ))}
        {!lc.length && <p className="item-empty">Nenhuma categoria neste nível.</p>}
      </div>
      <button type="button" className="es-chip is-add self-start" onClick={() => onAddCat(L.key)}>
        <Plus className="h-3.5 w-3.5" aria-hidden /> Categoria
      </button>
    </section>
  )
}

function MapCategory({ cat, topics, onOpen, onAdd, onEdit, levelName }: { cat: StudyGroup; topics: StudyTopic[]; onOpen: (id: string) => void; onAdd: () => void; onEdit: () => void; levelName: string }) {
  const d = useDragReorder('study_topics', topics)
  const s = topicStats(topics)
  return (
    <article className="es-lcat">
      <header className="es-lcat-h">
        <b>{cat.name}</b>
        <span className="text-xs text-muted">
          {s.done} de {s.total}
        </span>
        <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar a categoria ${cat.name} (${levelName})`} onClick={onEdit}>
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </header>
      <ul className="es-lcat-list" {...d.listProps}>
        {topics.map((t) => {
          const rp = d.rowProps(t.id)
          return (
            <li key={t.id} data-reorder-id={rp['data-reorder-id']} className={cn('es-lt', isDone(t.status) && 'is-done', rp.className)}>
              <DragHandle {...d.handleProps(t.id, t.title)} />
              <StatusDot status={t.status} />
              <button type="button" className="es-lt-name" onClick={() => onOpen(t.id)} title={STATUS_LABELS[t.status]}>
                {t.title}
              </button>
            </li>
          )
        })}
      </ul>
      <button type="button" className="es-lcat-add" onClick={onAdd} aria-label={`Novo tópico em ${cat.name} (${levelName})`}>
        <Plus className="h-3.5 w-3.5" aria-hidden /> tópico
      </button>
    </article>
  )
}

/* ---------- Cartões das categorias (mesmo tamanho, arrastáveis) ---------- */

export function CategoryCards({ cats, data, onOpen, onEdit, empty }: { cats: StudyGroup[]; data: StudyData; onOpen: (id: string) => void; onEdit: (c: StudyGroup) => void; empty: ReactNode }) {
  const d = useDragReorder('study_groups', cats)
  if (!cats.length) return <p className="item-empty">{empty}</p>
  return (
    <div className="es-ccards" {...d.gridProps}>
      {cats.map((c) => {
        const ts = data.topics.filter((t) => t.groupId === c.id)
        const s = topicStats(ts)
        const rp = d.rowProps(c.id)
        return (
          <article key={c.id} data-reorder-id={rp['data-reorder-id']} className={cn('es-ccard', rp.className)} style={{ '--c': c.color ?? STUDY_COLOR } as CSSProperties}>
            <button type="button" className="es-ccard-main" onClick={() => onOpen(c.id)} aria-label={`Abrir ${c.name}`}>
              <span className="es-ccard-ic" aria-hidden>
                {groupGlyph(c, 'continent-shape is-card') ?? c.name.slice(0, 1)}
              </span>
              <b className="es-ccard-name">{c.name}</b>
              <span className="es-ccard-foot">
                <StackBar topics={ts} label={c.name} />
                <small>
                  {s.total === 1 ? '1 tópico' : `${s.total} tópicos`} · {s.done} concluídos
                </small>
              </span>
            </button>
            <DragHandle className="es-ccard-drag" {...d.handleProps(c.id, c.name)} />
            <button type="button" className="icon-btn icon-btn-sm es-ccard-edit" aria-label={`Editar ${c.name}`} onClick={() => onEdit(c)}>
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </article>
        )
      })}
    </div>
  )
}

/* ---------- Tópicos de uma categoria: cartões em duas colunas, com os subtópicos ---------- */

export function TopicCards({ topics, data, label, onOpen, onAddSub, actions }: { topics: StudyTopic[]; data: StudyData; label: string; onOpen: (id: string) => void; onAddSub: (parent: StudyTopic) => void; actions?: StudyActions }) {
  const d = useDragReorder('study_topics', topics)
  const [open, setOpen] = useState<Set<string>>(new Set())
  const toggle = (id: string) => setOpen((s) => (s.has(id) ? new Set([...s].filter((x) => x !== id)) : new Set([...s, id])))
  return (
    <ol className="es-tcards" aria-label={label} {...d.gridProps}>
      {topics.map((t) => {
        const subs = data.topics.filter((x) => x.parentId === t.id)
        const rp = d.rowProps(t.id)
        const isOpen = open.has(t.id)
        return (
          <li key={t.id} data-reorder-id={rp['data-reorder-id']} className={cn('es-tcard', isDone(t.status) && 'is-done', rp.className)}>
            <div className="es-tcard-h">
              <DragHandle {...d.handleProps(t.id, t.title)} />
              {actions && <TopicIconButton t={t} data={data} actions={actions} />}
              <button type="button" className="es-tcard-main" onClick={() => onOpen(t.id)}>
                <b>{t.title}</b>
                <small>
                  <StatusDot status={t.status} /> {STATUS_LABELS[t.status]}
                  {subs.length ? ` · ${subs.length === 1 ? '1 subtópico' : `${subs.length} subtópicos`}` : ''}
                  {isStarted(t.status) ? ` · ${updatedLabel(t.updatedAt)}` : ''}
                </small>
              </button>
              <button type="button" className="icon-btn icon-btn-sm" aria-expanded={isOpen} aria-label={isOpen ? `Fechar os subtópicos de ${t.title}` : `Ver os subtópicos de ${t.title}`} onClick={() => toggle(t.id)}>
                {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            </div>
            {isOpen && <SubList subs={subs} parent={t} onOpen={onOpen} onAdd={() => onAddSub(t)} />}
          </li>
        )
      })}
    </ol>
  )
}

/** O ícone do tópico na lista (22/12): o escolhido ou, clarinho, o da categoria; tocar abre emojis e “Minhas imagens”. */
function TopicIconButton({ t, data, actions }: { t: StudyTopic; data: StudyData; actions: StudyActions }) {
  const own = topicGlyph(t)
  const g = t.groupId ? data.groupById.get(t.groupId) : undefined
  const fallback = g ? groupGlyph(g, 'continent-shape is-mini') : undefined
  return (
    <IconPicker value={t.info.icon} label={`Ícone de ${t.title}`} onPick={(v) => actions.patchTopic(t.id, { info: v ? { ...t.info, icon: v } : Object.fromEntries(Object.entries(t.info).filter(([k]) => k !== 'icon')) })}>
      <button type="button" className={cn('es-tcard-ic', !own && 'is-pale')} aria-label={own ? `Trocar o ícone de ${t.title}` : `Escolher o ícone de ${t.title}`} title={own ? 'Trocar o ícone' : 'Escolher o ícone'}>
        {own ?? fallback ?? '📘'}
      </button>
    </IconPicker>
  )
}

function SubList({ subs, parent, onOpen, onAdd }: { subs: StudyTopic[]; parent: StudyTopic; onOpen: (id: string) => void; onAdd: () => void }) {
  const d = useDragReorder('study_topics', subs)
  return (
    <div className="es-tcard-subs">
      <ul aria-label={`Subtópicos de ${parent.title}`} {...d.listProps}>
        {subs.map((s) => {
          const rp = d.rowProps(s.id)
          return (
            <li key={s.id} data-reorder-id={rp['data-reorder-id']} className={cn('es-lt', rp.className)}>
              <DragHandle {...d.handleProps(s.id, s.title)} />
              <StatusDot status={s.status} />
              <button type="button" className="es-lt-name" onClick={() => onOpen(s.id)}>
                {s.title}
              </button>
            </li>
          )
        })}
      </ul>
      <button type="button" className="es-lcat-add" onClick={onAdd}>
        <Plus className="h-3.5 w-3.5" aria-hidden /> subtópico
      </button>
    </div>
  )
}

/* ---------- Países: continentes em cartões e países com a bandeira grande ---------- */

/** Os continentes em cartões do mesmo tamanho: faixa na cor, as primeiras bandeiras, a barrinha e quantos estudando. */
export function ContinentCards({ conts, countries, onOpen, onEdit }: { conts: StudyGroup[]; countries: StudyTopic[]; onOpen: (id: string) => void; onEdit: (g: StudyGroup) => void }) {
  const dnd = useDragReorder('study_groups', conts)
  return (
    <ul className="es-ctcards" aria-label="Continentes" {...dnd.gridProps}>
      {conts.map((c) => {
        const list = countries.filter((t) => t.groupId === c.id && !t.parentId)
        const n = rowCounts(list)
        return (
          <li key={c.id} {...dnd.rowProps(c.id)} className={cn('es-ctcard', dnd.rowProps(c.id).className)} style={{ '--c': c.color ?? STUDY_COLOR } as CSSProperties}>
            <button type="button" className="es-ctcard-main" onClick={() => onOpen(c.id)} aria-label={`Abrir ${c.name}`}>
              <span className="es-ctcard-band" aria-hidden />
              <span className="es-ctcard-shape" aria-hidden>
                {groupGlyph(c, 'continent-shape')}
              </span>
              <span className="es-ctcard-top">
                <b>{c.name}</b>
                <small>{list.length === 1 ? '1 país' : `${list.length} países`}</small>
              </span>
              <span className="es-ctcard-flags" aria-hidden>
                {list.slice(0, 6).map((t) => (
                  <span key={t.id}>{t.info.flag}</span>
                ))}
              </span>
              <StackBar topics={list} label={c.name} />
              <small className="es-ctcard-n">
                {n.done + n.doing} estudando · {n.done} concluídos
              </small>
            </button>
            <span className="es-ctcard-tools">
              <DragHandle {...dnd.handleProps(c.id, c.name)} />
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar ${c.name}`} onClick={() => onEdit(c)}>
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** Cada país num cartão: a bandeira grande, o nome, a capital e o status. */
export function CountryTiles({ countries, onOpen, label }: { countries: StudyTopic[]; onOpen: (id: string) => void; label: string }) {
  if (!countries.length) return <p className="m-0 text-sm text-muted">Nenhum país encontrado.</p>
  return (
    <ul className="es-ctiles" aria-label={label}>
      {countries.map((t) => (
        <li key={t.id}>
          <button type="button" className={cn('es-ctile', isDone(t.status) && 'is-done')} onClick={() => onOpen(t.id)}>
            <span className="es-ctile-flag" aria-hidden>
              {t.info.flag || '🏳️'}
            </span>
            <b className="es-ctile-name">{t.title}</b>
            <small className="es-ctile-cap">{t.info.capital || ' '}</small>
            <span className={cn('es-ctile-st', `is-${t.status}`)}>{STATUS_LABELS[t.status]}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
