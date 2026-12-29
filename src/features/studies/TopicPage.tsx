import { isResearch } from '@/domain/research'
import { ResearchDetail } from './Research'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { CalendarPlus, Check, ChevronLeft, ChevronRight, ExternalLink, Heart, NotebookText, Paperclip, PenLine, Trash2, Upload } from 'lucide-react'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useAutosave } from '@/data/useAutosave'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { MediaError, uploadFile, useFileUrl } from '@/data/media'
import { STUDY_MATERIAL_KINDS, type CalendarEvent, type StudyGroup, type StudyMaterial, type StudyMaterialKind, type StudyTopic } from '@/domain/entities'
import { COUNTRY_INFO } from '@/domain/studies-catalog'
import { AREA_PATHS, blocksToPlain, CONTINENT_TOPIC_TITLE, isContinentTopic, sectionsToPages, lastUpdate, splitPages, STATUS_LABELS, STUDY_COLOR, topicPath } from '@/domain/studies'
import { nextEventDate } from '@/domain/catalog'
import { hoursLabel, sessionMinutes } from '@/domain/study-progress'
import { dateWithWeekday, formatHM, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { LinksPanel } from '../links/LinksPanel'
import { Empty, ItemBadge, ItemBody, ItemHero, ItemPage, Panel, useGoBack } from '../item/ItemShell'
import { useInPeek } from '../item/peek'
import { useOpenFullItem } from '../item/useOpenItem'
import { CardMenu } from '../common/CardMenu'
import { DragHandle, useDragReorder } from '../common/Reorder'
import { Notebook, type NotebookPageInfo } from './Notebook'
import { noteSection } from './DownloadMenu'
import { noteIdOf, useStudyActions, useStudyData, useStudyNote, type StudyActions, type StudyData } from './data'
import { MARKERS, MarkBox, MATERIAL_ICONS, MATERIAL_LABELS, StatusDot, StatusSelect, updatedLabel } from './parts'
import { StudySessionDialog, useStudySessions, useToggleDone } from './StudyCalendar'
import { StudyMenuButton } from '@/app/shell/StudyMenu'
import { useStudyWidth } from './NotebookLook'
import { LookDialog } from './LookDialog'
import { Pastas } from './Pastas'
import { groupGlyph, IconPicker, topicGlyph } from './StudyIcons'

/** A página de um tópico (ou país): o próprio caderno, com status, marcadores, datas, materiais, Biblioteca e subtópicos. */
export function StudyTopicPage({ id }: { id: string }) {
  const navigate = useNavigate()
  const data = useStudyData()
  const actions = useStudyActions()
  const t = data.topicById.get(id)
  const goBack = useGoBack(() => navigate({ to: t ? AREA_PATHS[t.area] : '/pilares/estudos' } as never))
  if (!t)
    return (
      <ItemPage color={STUDY_COLOR} label="Não encontrado">
        <ItemHero back={{ label: 'Voltar', onClick: goBack }} kind="Estudo" title={data.loading ? 'Carregando…' : 'Não encontrado'} subtitle={data.loading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Sistema.'} />
      </ItemPage>
    )
  return <TopicView key={t.id} t={t} data={data} actions={actions} goBack={goBack} />
}

function TopicView({ t, data, actions, goBack }: { t: StudyTopic; data: StudyData; actions: StudyActions; goBack: () => void }) {
  const openFull = useOpenFullItem()
  const navigate = useNavigate()
  const peek = useInPeek()
  const width = useStudyWidth()
  const remove = useRemove('study_topics')
  const note = data.noteOf.get(t.id)
  const [session, setSession] = useState(false)
  const [look, setLook] = useState<StudyTopic | null>(null)
  const [subDlg, setSubDlg] = useState(false)
  const [rename, setRename] = useState(false)
  const group = t.groupId ? data.groupById.get(t.groupId) : undefined
  const parentGroup = group?.parentId ? data.groupById.get(group.parentId) : undefined
  const color = t.kind === 'pais' ? (t.info.c1 ?? group?.color ?? STUDY_COLOR) : (parentGroup?.color ?? group?.color ?? STUDY_COLOR)
  const path = topicPath(t, data.groups, data.topics)
  const subs = data.topics.filter((x) => x.parentId === t.id)
  const isCountry = t.kind === 'pais'
  const createSub = (title: string) => newSubtopic(t, data, actions, title)

  const crumbs = (
    <nav className="es-crumbs" aria-label="Onde está este tópico">
      {path.map((c, i) => (
        <span key={i}>
          {i > 0 && <span aria-hidden> › </span>}
          {c.area ? (
            <Link to={AREA_PATHS[c.area] as never}>{c.label}</Link>
          ) : c.groupId ? (
            <Link to={AREA_PATHS[t.area] as never} search={{ g: data.groupById.get(c.groupId)?.parentId ?? c.groupId } as never}>
              {c.label}
            </Link>
          ) : c.topicId ? (
            <button type="button" className="es-link" onClick={() => openFull('estudo', c.topicId!)}>
              {c.label}
            </button>
          ) : (
            <span>{c.label}</span>
          )}
        </span>
      ))}
    </nav>
  )

  const siblings = t.parentId ? data.topics.filter((x) => x.parentId === t.parentId) : []
  const at = siblings.findIndex((x) => x.id === t.id)
  const prev = at > 0 ? siblings[at - 1] : undefined
  const next = at >= 0 ? siblings[at + 1] : undefined

  return (
    <ItemPage color={color} style={peek ? undefined : width.style} label={`${isCountry ? 'País' : t.parentId ? 'Subtópico' : 'Tópico'}: ${t.title}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: goBack }}
        kind={crumbs}
        title={t.title}
        media={
          <IconPicker value={t.info.icon} label={`Ícone de ${t.title}`} onPick={(v) => actions.patchTopic(t.id, { info: v ? { ...t.info, icon: v } : Object.fromEntries(Object.entries(t.info).filter(([k]) => k !== 'icon')) })}>
            <button type="button" className="es-badge-btn" aria-label={`Mudar o ícone de ${t.title}`} title="Mudar o ícone">
              <ItemBadge>{topicGlyph(t) ? <span className={isCountry && !t.info.icon ? 'text-4xl' : undefined}>{topicGlyph(t)}</span> : (((group ?? parentGroup) && groupGlyph((group ?? parentGroup)!, 'continent-shape is-hero')) || '📘')}</ItemBadge>
            </button>
          </IconPicker>
        }
        peekInfo={{
          caps: <span className="cap">{STATUS_LABELS[t.status]}</span>,
          facts: [
            { k: 'Onde', v: path.slice(0, -1).map((c) => c.label).join(' › ') || null },
            { k: 'Estudei', v: t.studied ? 'sim' : null },
            { k: 'Exercícios', v: t.exercised ? 'feitos' : null },
            { k: 'Revisei', v: t.reviewed ? 'sim' : null },
            { k: 'Subtópicos', v: subs.length ? `${subs.filter((x) => x.status === 'concluido').length} de ${subs.length} prontos` : null },
            { k: 'Caderno', v: note?.plain?.trim() ? `atualizado ${updatedLabel(note.updatedAt)}` : 'ainda vazio' },
            { k: 'Início', v: t.startedOn ? updatedLabel(t.startedOn) : null },
          ],
          text: t.objective || t.description || note?.plain?.trim().slice(0, 220) || null,
        }}
        actions={
          <>
            {!peek && <StudyMenuButton />}
            {!peek && width.button}
            <Button size="sm" variant="secondary" onClick={() => setSession(true)}>
              <CalendarPlus /> Sessão de estudo
            </Button>
            <Button size="sm" variant="ghost" aria-pressed={t.favorite} aria-label={t.favorite ? `Tirar ${t.title} dos favoritos` : `Favoritar ${t.title}`} onClick={() => actions.toggle(t, 'favorite')}>
              <Heart className={cn(t.favorite && 'fill-current')} />
            </Button>
            <CardMenu label="Mais opções">
              <Button size="sm" variant="ghost" onClick={() => setRename(true)}>
                <PenLine /> Renomear
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  remove.mutate(t, isCountry ? 'País excluído' : 'Tópico excluído')
                  if (!peek) goBack()
                }}
              >
                <Trash2 /> Excluir
              </Button>
            </CardMenu>
          </>
        }
      >
        <div className="es-hero-bar">
          <StatusSelect topic={t} actions={actions} />
          {MARKERS.map((m) => (
            <MarkBox key={m.key} topic={t} k={m.key} actions={actions} />
          ))}
        </div>
        {isCountry && <CountryInfo t={t} actions={actions} continent={group?.name ?? ''} />}
        {t.parentId && siblings.length > 1 && (
          <nav className="es-subnav" aria-label="Outros subtópicos">
            <button type="button" className="es-subnav-btn" disabled={!prev} onClick={() => prev && openFull('estudo', prev.id)} aria-label={prev ? `Anterior: ${prev.title}` : 'Não há anterior'}>
              <ChevronLeft aria-hidden /> <span>{prev?.title ?? 'anterior'}</span>
            </button>
            <span className="es-subnav-n">
              {at + 1} de {siblings.length}
            </span>
            <button type="button" className="es-subnav-btn" disabled={!next} onClick={() => next && openFull('estudo', next.id)} aria-label={next ? `Próximo: ${next.title}` : 'Não há próximo'}>
              <span>{next?.title ?? 'próximo'}</span> <ChevronRight aria-hidden />
            </button>
          </nav>
        )}
      </ItemHero>
      <ItemBody
        main={
          <>
            {isResearch(t) && (
              <Panel title="Quero pesquisar">
                <ResearchDetail t={t} data={data} actions={actions} inPage />
              </Panel>
            )}
            <Panel title="Meu objetivo">
              <TopicBrief t={t} actions={actions} />
            </Panel>
            {subs.length > 0 && !peek && (
              <section aria-label="Subtópicos em pastas">
                <Pastas
                  label="Subtópicos"
                  items={subs.map((x, i) => {
                    const inside = data.topics.filter((y) => y.parentId === x.id)
                    const pages = splitPages(data.noteOf.get(x.id)?.blocks ?? []).filter((pg) => pg.title.trim())
                    return {
                      key: x.id,
                      label: x.title,
                      mark: topicGlyph(x),
                      color: x.info.color ?? SUB_COLORS[i % SUB_COLORS.length]!,
                      info: inside.length ? `${inside.length} ${inside.length === 1 ? 'subtópico' : 'subtópicos'}` : data.noteOf.get(x.id)?.plain?.trim() ? STATUS_LABELS[x.status] : 'em branco',
                      papers: [...pages.map((pg) => pg.title), ...inside.map((y) => y.title)],
                      onOpen: () => openFull('estudo', x.id),
                      onEdit: () => setLook(x),
                    }
                  })}
                />
              </section>
            )}
            <section className="card es-note-card" aria-label="Anotações do tópico">
            <div className="es-note-head">
              <h2>Anotações</h2>
              <Button size="sm" onClick={() => navigate({ to: '/pilares/estudos/fichario', search: { a: t.area, t: t.id } } as never)}>
                <NotebookText /> Abrir no fichário
              </Button>
            </div>
            <TopicNotebook t={t} data={data} actions={actions} color={color} path={path} onOpenFull={(pg) => navigate({ to: '/pilares/estudos/caderno/$id', params: { id: t.id }, search: pg !== 'p0' ? { p: pg } : {} } as never)} />
            </section>
          </>
        }
        side={
          <>
            <SessionsPanel t={t} onNew={() => setSession(true)} />
            <SubtopicsPanel subs={subs} onOpen={(id) => openFull('estudo', id)} onAdd={() => setSubDlg(true)} />
            <Materials t={t} data={data} />
            <Panel title="Datas">
              <DateRow label="Início" value={t.startedOn ?? ''} onChange={(v) => actions.patchTopic(t.id, { startedOn: v || null })} />
              <p className="m-0 text-sm">
                <span className="text-muted">Última atualização:</span> {updatedLabel(lastUpdate(t, note))}
              </p>
              <DateRow label="Conclusão" value={t.completedOn ?? ''} onChange={(v) => actions.patchTopic(t.id, { completedOn: v || null })} />
            </Panel>
            <Panel title="Da Biblioteca e ligações">
              <LinksPanel me={{ type: 'estudo', id: t.id }} name={`“${t.title}”`} />
            </Panel>
          </>
        }
      />
      <StudySessionDialog open={session} onOpenChange={setSession} event={null} draft={{ topicId: t.id }} />
      {look && <LookDialog node={{ key: `t:${look.id}`, label: look.title }} data={data} actions={actions} onClose={() => setLook(null)} />}
      <NameDialog open={subDlg} onOpenChange={setSubDlg} title="Novo subtópico" label="Nome do subtópico" submit="Criar e abrir" onSave={(title) => openFull('estudo', createSub(title))} />
      <NameDialog open={rename} onOpenChange={setRename} title={isCountry ? 'Renomear o país' : 'Renomear'} label="Nome" initial={t.title} submit="Salvar" onSave={(title) => actions.patchTopic(t.id, { title: title.slice(0, 200) })} />
    </ItemPage>
  )
}

/** As cores das pastas dos subtópicos, na ordem. */
const SUB_COLORS = ['#3c5fa8', '#2f7a55', '#a83d68', '#7a4a3a', '#1f7077', '#6b4c9a']

/** Um subtópico novo dentro do tópico, no fim da lista. */
export function newSubtopic(t: StudyTopic, data: StudyData, actions: StudyActions, title: string) {
  const subs = data.topics.filter((x) => x.parentId === t.id)
  const pos = subs.reduce((m, x) => Math.max(m, x.position), -1) + 1
  return actions.addTopic({ area: t.area, title, groupId: t.groupId ?? null, parentId: t.id, level: t.level ?? null, position: pos })
}

/** O caderno do tópico (na página do tópico ou na página inteira do caderno): salva sozinho, baixa, vira subtópico. */
export function TopicNotebook({ t, data, actions, color, path, layout, info, onOpenFull }: { t: StudyTopic; data: StudyData; actions: StudyActions; color: string; path: { label: string }[]; layout?: 'inline' | 'page'; info?: NotebookPageInfo; onOpenFull?: (pageId: string) => void }) {
  const openFull = useOpenFullItem()
  const remove = useRemove('study_topics')
  const insertNote = useInsert('study_notes')
  const note = data.noteOf.get(t.id)
  const [blocks, setBlocks] = useStudyNote(t, note)
  const latest = useRef(data)
  latest.current = data
  const isCountry = t.kind === 'pais'
  // país com o caderno antigo (seções em títulos numa folha só): passa para uma página por seção, uma vez
  useEffect(() => {
    if (!isCountry || !note) return
    const next = sectionsToPages(note.blocks)
    if (next !== note.blocks) setBlocks(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCountry, note?.id])
  // os subtópicos e os subtópicos deles, em ordem (para baixar “com os subtópicos”)
  const descendants: StudyTopic[] = []
  const walk = (id: string) => data.topics.filter((x) => x.parentId === id).sort((a, b) => a.position - b.position).forEach((x) => (descendants.push(x), walk(x.id)))
  walk(t.id)
  return (
    <Notebook
      blocks={blocks}
      onChange={setBlocks}
      color={color}
      label={`Caderno de ${t.title}`}
      lookKey={t.id}
      layout={layout}
      info={info}
      onOpenFull={onOpenFull}
      download={{
        title: t.title,
        subs: descendants.length,
        build: (what, pg) => {
          const sub = path.map((c) => c.label).join(' › ')
          const head = noteSection(t.title, blocks, { status: STATUS_LABELS[t.status] }, what === 'pagina' ? pg : undefined)
          const rest = what === 'subtopicos' ? descendants.map((x) => noteSection(x.title, data.noteOf.get(x.id)?.blocks ?? [], { status: STATUS_LABELS[x.status] })) : []
          return { title: what === 'pagina' ? `${t.title} · ${head.pages[0]?.title ?? splitPages(blocks)[pg]?.title ?? ''}`.replace(/ · $/, '') : t.title, sub, sections: [head, ...rest] }
        },
      }}
      extras={{
        makeSubtopic: (title, pageBlocks) => {
          const sid = newSubtopic(t, data, actions, title)
          if (!sid) return null
          insertNote.mutate({ id: noteIdOf(sid), topicId: sid, blocks: pageBlocks, plain: blocksToPlain(pageBlocks).slice(0, 20000) } as never)
          return sid
        },
        undoSubtopic: (sid) => {
          const rec = latest.current.topicById.get(sid)
          if (rec) remove.mutate(rec)
        },
        pageTitle: (pid) => data.topicById.get(pid)?.title ?? null,
        onOpenPage: (pid) => openFull('estudo', pid),
      }}
    />
  )
}

/** As sessões marcadas deste tópico: a próxima de cada uma, para marcar como feita, e as últimas feitas. */
function SessionsPanel({ t, onNew }: { t: StudyTopic; onNew: () => void }) {
  const { sessions, logs } = useStudySessions()
  const toggle = useToggleDone(logs)
  const [open, setOpen] = useState<{ e: CalendarEvent; day: string } | null>(null)
  const today = todayISO()
  const mine = sessions.filter((e) => e.studyTopicId === t.id)
  const doneOn = (e: CalendarEvent, day: string) => logs.some((l) => l.eventId === e.id && l.date === day && l.done && !l.deletedAt)
  const next = mine.flatMap((e) => {
    const day = nextEventDate(e, today)
    return day && !doneOn(e, day) ? [{ e, day, done: false }] : []
  })
  const past = logs
    .filter((l) => l.done && !l.deletedAt && l.date <= today)
    .flatMap((l) => {
      const e = mine.find((x) => x.id === l.eventId)
      return e ? [{ e, day: l.date, done: true }] : []
    })
  const rows = [...next.sort((a, b) => a.day.localeCompare(b.day)).slice(0, 4), ...past.sort((a, b) => b.day.localeCompare(a.day)).slice(0, 3)]
  return (
    <Panel title="Sessões marcadas" action={{ label: 'Marcar sessão', onClick: onNew }}>
      {rows.length === 0 ? (
        <Empty>Nenhuma ainda. O que você marcar aqui aparece no calendário e na rotina do dia.</Empty>
      ) : (
        <ul className="es-sess" aria-label="Sessões deste tópico">
          {rows.map(({ e, day, done }) => (
            <li key={`${e.id}${day}${done}`} className={cn(done && 'is-done')}>
              <input type="checkbox" checked={done} onChange={() => toggle(e, day, !done)} aria-label={`Feita: ${e.title}, ${dateWithWeekday(day)}`} />
              <button type="button" onClick={() => setOpen({ e, day })}>
                <b>{[dateWithWeekday(day), e.startTime && formatHM(e.startTime)].filter(Boolean).join(', ')}</b>
                <small>{[done ? 'feita' : null, e.startTime && e.endTime ? hoursLabel(sessionMinutes(e)) : null, done ? null : 'no calendário e na rotina'].filter(Boolean).join(', ')}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <StudySessionDialog open={!!open} onOpenChange={(o) => !o && setOpen(null)} event={open?.e ?? null} draft={null} occurrence={open?.day} />
    </Panel>
  )
}

/** Os subtópicos: segurar o ⋮⋮ e arrastar muda a ordem (no teclado, setas ↑ ↓). */
function SubtopicsPanel({ subs, onOpen, onAdd }: { subs: StudyTopic[]; onOpen: (id: string) => void; onAdd: () => void }) {
  const d = useDragReorder('study_topics', subs)
  return (
    <Panel title="Subtópicos" count={subs.length} action={{ label: 'Novo subtópico', onClick: onAdd }}>
      {subs.length === 0 ? (
        <Empty>Nenhum ainda. O + cria uma página igual a esta, dentro deste tópico.</Empty>
      ) : (
        <ul className="es-subs" {...d.listProps}>
          {subs.map((s) => {
            const rp = d.rowProps(s.id)
            return (
              <li key={s.id} data-reorder-id={rp['data-reorder-id']} className={cn('es-sub', rp.className)}>
                <DragHandle {...d.handleProps(s.id, s.title)} />
                <StatusDot status={s.status} />
                <button type="button" className="es-link min-w-0 flex-1 truncate text-left" onClick={() => onOpen(s.id)}>
                  {s.title}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

function DateRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="es-date">
      <span className="text-muted">{label}</span>
      <input type="date" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
    </label>
  )
}

/** “Do que se trata” e “Meu objetivo”: uma linha curta cada; um toque abre para escrever (salva sozinho). */
function TopicBrief({ t, actions }: { t: StudyTopic; actions: StudyActions }) {
  return (
    <div className="es-brief">
      <BriefLine k="Do que se trata" value={t.description ?? ''} empty="escreva em uma frase" onSave={(v) => actions.patchTopic(t.id, { description: v.trim() ? v.slice(0, 4000) : null })} />
      <BriefLine k="Meu objetivo" value={t.objective ?? ''} empty="o que você quer aprender aqui" onSave={(v) => actions.patchTopic(t.id, { objective: v.trim() ? v.slice(0, 4000) : null })} />
    </div>
  )
}

function BriefLine({ k, value, empty, onSave }: { k: string; value: string; empty: string; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [v, setV, flush] = useAutosave(value, onSave)
  if (editing)
    return (
      <label className="es-brief-row is-editing">
        <b>{k}:</b>
        <textarea
          className="es-brief-in"
          value={v}
          autoFocus
          rows={2}
          maxLength={4000}
          placeholder={empty}
          onChange={(e) => setV(e.target.value)}
          onBlur={() => (flush(), setEditing(false))}
          onKeyDown={(e) => {
            if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) {
              e.preventDefault()
              e.currentTarget.blur()
            }
          }}
        />
      </label>
    )
  return (
    <button type="button" className="es-brief-row" onClick={() => setEditing(true)} aria-label={`${k}: ${v || 'vazio'}. Tocar para editar`}>
      <b>{k}:</b> <span className={cn('es-brief-t', !v && 'is-empty')}>{v || empty}</span>
      <PenLine className="es-brief-pen" aria-hidden />
    </button>
  )
}

/** A ficha do país no topo: capital, idioma, moeda, população, continente e a bandeira (começam vazias: ela preenche). */
function CountryInfo({ t, actions, continent }: { t: StudyTopic; actions: StudyActions; continent: string }) {
  const [info, setInfo] = useAutosave<Record<string, string>>(t.info, (v) => actions.patchTopic(t.id, { info: v }))
  const fields = [...COUNTRY_INFO, { key: 'flag', label: 'Bandeira (emoji)' }]
  return (
    <div className="es-facts" role="group" aria-label="Informações do país">
      {fields.map((f) => (
        <label key={f.key} className={cn('es-fact', f.key === 'flag' && 'is-flag')}>
          <span className="es-fact-k">{f.label}</span>
          <input className="es-fact-in" value={info[f.key] ?? ''} placeholder={f.key === 'localizacao' ? continent : '—'} maxLength={f.key === 'flag' ? 20 : 300} onChange={(e) => setInfo({ ...info, [f.key]: e.target.value })} />
        </label>
      ))}
    </div>
  )
}

/* ---------- Materiais ---------- */

function Materials({ t, data }: { t: StudyTopic; data: StudyData }) {
  const list = data.materials.filter((m) => m.topicId === t.id)
  const update = useUpdate('study_materials')
  const remove = useRemove('study_materials')
  const [dlg, setDlg] = useState<StudyMaterial | 'new' | null>(null)
  return (
    <Panel title="Materiais" count={list.length} action={{ label: 'Novo material', onClick: () => setDlg('new') }}>
      {list.length === 0 ? (
        <Empty>Nenhum ainda. O + guarda vídeos, aulas, links e PDFs deste tópico.</Empty>
      ) : (
        <ul className="es-mats">
          {list.map((m) => (
            <li key={m.id} className={cn('es-mat', m.done && 'is-done')}>
              <button type="button" className="icon-btn icon-btn-sm" aria-pressed={m.done} aria-label={m.done ? `Desmarcar ${m.title}` : `Marcar ${m.title} como visto`} onClick={() => update.mutate({ id: m.id, patch: { done: !m.done } })}>
                {m.done ? <Check className="h-4 w-4" /> : <span aria-hidden>{MATERIAL_ICONS[m.kind]}</span>}
              </button>
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setDlg(m)}>
                <b className="block truncate">{m.title}</b>
                <small className="text-muted">
                  {MATERIAL_LABELS[m.kind]}
                  {m.notes ? ` · ${m.notes}` : ''}
                </small>
              </button>
              <MaterialOpen m={m} />
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Excluir ${m.title}`} onClick={() => remove.mutate(m, 'Material excluído')}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!dlg} onOpenChange={(o) => !o && setDlg(null)} title={dlg === 'new' ? 'Novo material' : 'Editar material'} accent={STUDY_COLOR}>
        {dlg && <MaterialForm key={dlg === 'new' ? 'new' : dlg.id} t={t} m={dlg === 'new' ? null : dlg} position={list.length} onDone={() => setDlg(null)} />}
      </Dialog>
    </Panel>
  )
}

function MaterialOpen({ m }: { m: StudyMaterial }) {
  const fileUrl = useFileUrl(m.file)
  const href = m.url || fileUrl
  if (!href) return null
  return (
    <a className="icon-btn icon-btn-sm" href={href} target="_blank" rel="noreferrer" aria-label={`Abrir ${m.title}`}>
      {m.file && !m.url ? <Paperclip className="h-4 w-4" /> : <ExternalLink className="h-4 w-4" />}
    </a>
  )
}

function MaterialForm({ t, m, position, onDone }: { t: StudyTopic; m: StudyMaterial | null; position: number; onDone: () => void }) {
  const insert = useInsert('study_materials')
  const update = useUpdate('study_materials')
  const [kind, setKind] = useState<StudyMaterialKind>(m?.kind ?? 'video')
  const [title, setTitle] = useState(m?.title ?? '')
  const [url, setUrl] = useState(m?.url ?? '')
  const [file, setFile] = useState<string | null>(m?.file ?? null)
  const [notes, setNotes] = useState(m?.notes ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const name = title.trim() || url.trim()
    if (!name) return setErr('Escreva o nome ou cole o link.')
    if (url.trim() && !/^https?:\/\//i.test(url.trim())) return setErr('O link precisa começar com http:// ou https://')
    const rec = { kind, title: name.slice(0, 300), url: url.trim() || null, file, notes: notes.trim() || null }
    if (m) update.mutate({ id: m.id, patch: rec })
    else insert.mutate({ ...rec, topicId: t.id, done: false, position } as never)
    onDone()
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <SelectField label="Tipo" value={kind} onChange={(e) => setKind(e.target.value as StudyMaterialKind)} options={STUDY_MATERIAL_KINDS.map((k) => ({ value: k, label: `${MATERIAL_ICONS[k]} ${MATERIAL_LABELS[k]}` }))} />
      <TextField label="Nome" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} />
      <TextField label="Link (YouTube, site, aula…)" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="https://" />
      <div className="flex flex-wrap items-center gap-2">
        <label className={cn('btn-file', busy && 'opacity-60')}>
          <Upload className="h-4 w-4" aria-hidden /> {file ? 'Trocar o arquivo' : 'Enviar PDF ou arquivo'}
          <input
            type="file"
            accept="application/pdf,image/*,video/*"
            className="sr-only"
            disabled={busy}
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              setBusy(true)
              try {
                const r = await uploadFile(f, 'estudos')
                setFile(r.ref)
                if (!title.trim()) setTitle(f.name.replace(/\.\w+$/, ''))
                if (r.kind === 'pdf' && kind === 'video') setKind('pdf')
              } catch (x) {
                toast({ message: x instanceof MediaError ? x.message : 'Não deu para enviar o arquivo.', tone: 'error' })
              } finally {
                setBusy(false)
              }
            }}
          />
        </label>
        {file && (
          <button type="button" className="chip chip-sm" onClick={() => setFile(null)}>
            Tirar o arquivo
          </button>
        )}
        {busy && <span className="text-xs text-muted">Enviando…</span>}
      </div>
      <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
      {err && <p className="m-0 text-sm text-[color:var(--v-status-atrasado)]">{err}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={busy}>
          Salvar
        </Button>
      </div>
    </form>
  )
}

function NameDialog({ open, onOpenChange, onSave, title, label, submit, initial = '' }: { open: boolean; onOpenChange: (o: boolean) => void; onSave: (title: string) => void; title: string; label: string; submit: string; initial?: string }) {
  const [name, setName] = useState(initial)
  useEffect(() => {
    if (open) setName(initial)
  }, [open, initial])
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} accent={STUDY_COLOR}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          onSave(name.trim())
          onOpenChange(false)
        }}
      >
        <TextField label={label} value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={200} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit">{submit}</Button>
        </div>
      </form>
    </Dialog>
  )
}

/**
 * O estudo do continente (22/12), embaixo dos países na página dele: status, marcadores, o caderno e os materiais.
 * Fica num tópico “Sobre o continente” do grupo do continente (não conta como país); criado só quando ela começa.
 */
export function ContinentStudy({ cont, data, actions }: { cont: StudyGroup; data: StudyData; actions: StudyActions }) {
  const openFull = useOpenFullItem()
  const navigate = useNavigate()
  const t = data.topics.find((x) => isContinentTopic(x) && x.groupId === cont.id)
  const color = cont.color ?? STUDY_COLOR
  // 22/12: o caderno leva o nome do continente; os criados antes com “Sobre o continente” ganham o nome sozinhos
  const oldTitle = t?.title === CONTINENT_TOPIC_TITLE ? t.id : null
  const renamed = useRef<string | null>(null)
  useEffect(() => {
    if (!oldTitle || renamed.current === oldTitle) return
    renamed.current = oldTitle
    actions.patchTopic(oldTitle, { title: cont.name })
  }, [oldTitle, cont.name, actions])
  if (!t)
    return (
      <section className="es-cont-study is-empty" aria-label={`Sobre ${cont.name}`}>
        <h2 className="es-cont-study-h">Sobre {cont.name}</h2>
        <p className="m-0 text-sm text-muted">Um caderno só do continente, com status e materiais, além dos países: geografia, história, culturas, o que quiser.</p>
        <Button size="sm" className="self-start" onClick={() => actions.addTopic({ area: 'paises', title: cont.name, groupId: cont.id, info: { continente: '1' }, position: -1 })}>
          <PenLine /> Começar o caderno de {cont.name}
        </Button>
      </section>
    )
  const path = topicPath(t, data.groups, data.topics)
  return (
    <section className="es-cont-study" aria-label={`Sobre ${cont.name}`}>
      <div className="es-cont-study-top">
        <h2 className="es-cont-study-h">Sobre {cont.name}</h2>
        <StatusSelect topic={t} actions={actions} />
        <Button size="sm" variant="ghost" onClick={() => openFull('estudo', t.id)}>
          <ExternalLink /> Abrir em página inteira
        </Button>
      </div>
      <div className="es-hero-bar">
        {MARKERS.map((m) => (
          <MarkBox key={m.key} topic={t} k={m.key} actions={actions} />
        ))}
      </div>
      <div className="es-cont-study-body">
        <div className="min-w-0">
          <TopicNotebook t={t} data={data} actions={actions} color={color} path={path} onOpenFull={(pg) => navigate({ to: '/pilares/estudos/caderno/$id', params: { id: t.id }, search: pg !== 'p0' ? { p: pg } : {} } as never)} />
        </div>
        <Materials t={t} data={data} />
      </div>
    </section>
  )
}
