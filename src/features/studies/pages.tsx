import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowLeft, FileText, LayoutGrid, Map as MapIcon, Pencil, Plus, Table2 } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button, Dialog, TextField } from '@/design-system/components'
import { type StudyArea, type StudyGroup, type StudyLevel, type StudyTopic } from '@/domain/entities'
import { LEVELS } from '@/domain/studies-catalog'
import { AREA_ICONS, AREA_LABELS, AREA_PATHS, binderEntries, countryTopics, currentLevel, isStarted, languageTopics, STATUS_LABELS, STATUS_ORDER, STUDY_COLOR, topicStats } from '@/domain/studies'
import { eventsOn } from '@/domain/day'
import { todayISO } from '@/lib/format'
import { matchesQuery } from '@/lib/search'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { StatStrip } from '../common/StatStrip'
import { HubPanel, PanelBars, PanelEmpty, PanelRow } from '../common/HubPanel'
import { ToolbarTop, PillSelect } from '../common/Toolbar'
import { ViewTabs } from '../common/PageViews'
import { SearchBox } from '../common/SearchBox'
import { useOpenFullItem } from '../item/useOpenItem'
import { useStudyActions, useStudyData, type StudyActions, type StudyData } from './data'
import { StudyProgress } from './Progress'
import { GroupDialog, NewTopicDialog, ProgressBar, updatedLabel, WRAP, type GroupDraft } from './parts'
import { AreaShortcuts, CategoryCards, ContinentCards, CountryTiles, LevelMap, ProgressRows, TopicCards, type ProgressRow } from './AreaParts'
import { DayList, StudyCalendarView, StudySessionDialog, useStudySessions } from './StudyCalendar'
import type { CalendarEvent } from '@/domain/entities'
import { groupGlyph, topicGlyph } from './StudyIcons'
import { ContinentStudy } from './TopicPage'
import { useStudyWidth } from './NotebookLook'

export type StudySearch = { g?: string }
/** De onde vieram os atalhos Materiais e Fichário: a área e, se houver, o idioma, a categoria ou o continente. */
export type StudyScope = { a?: StudyArea; g?: string }
export const validateStudySearch = (s: Record<string, unknown>): StudySearch => (typeof s.g === 'string' && /^[0-9a-f-]{36}$/.test(s.g) ? { g: s.g } : {})

type Tab = 'principal' | 'acompanhamento'
const tabsLeft = (first: string, firstIcon = LayoutGrid) =>
  [
    { id: 'principal', label: first, icon: firstIcon },
    { id: 'acompanhamento', label: 'Acompanhamento', icon: Table2 },
  ] as const

/** A régua de toda página de área: a principal + Acompanhamento; Materiais e Fichário são atalhos à parte, com a contagem. */
function AreaTabs({ tab, setTab, first, firstIcon, children, label, data, topics, scope, filter, searchLabel }: { tab: Tab; setTab: (t: Tab) => void; first: string; firstIcon?: typeof LayoutGrid; children?: ReactNode; label: string; data: StudyData; topics: StudyTopic[]; scope: StudyScope; filter?: TopicFilter; searchLabel?: string }) {
  const left = tabsLeft(first, firstIcon)
  return (
    <ToolbarTop tabs={<ViewTabs label={label} options={left as never} enabled={['principal', 'acompanhamento'] as Tab[]} value={tab} onChange={setTab} />}>
      {filter && tab === 'principal' && (
        <>
          <SearchBox value={filter.q} onChange={filter.setQ} label={searchLabel ?? `Buscar em ${label}`} />
          <PillSelect label="Status" value={filter.status} neutral="" onChange={filter.setStatus} options={[{ value: '', label: 'Todos' }, ...STATUS_ORDER.map((x) => ({ value: x, label: STATUS_LABELS[x] }))]} />
        </>
      )}
      <AreaShortcuts data={data} topics={topics} scope={scope} />
      {children}
    </ToolbarTop>
  )
}

/** Buscar e Status da barra de cima (22/12): iguais em Idiomas, Pessoais, Curiosidades e Países. */
type TopicFilter = { q: string; setQ: (v: string) => void; status: string; setStatus: (v: string) => void; active: boolean; match: (t: StudyTopic) => boolean }
function useTopicFilter(): TopicFilter {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const active = !!q.trim() || !!status
  const match = (t: StudyTopic) => (!status || t.status === status) && (!q.trim() || matchesQuery(t.title, q))
  return { q, setQ, status, setStatus, active, match }
}

/** O que a busca e o Status acharam: os tópicos (e subtópicos) em cartões. */
function FilterResults({ topics, data, label, onOpen, actions }: { topics: StudyTopic[]; data: StudyData; label: string; onOpen: (id: string) => void; actions?: StudyActions }) {
  return (
    <section className="flex flex-col gap-2" aria-label={label}>
      <p className="m-0 text-sm text-muted" role="status">
        {topics.length ? (topics.length === 1 ? '1 tópico encontrado' : `${topics.length} tópicos encontrados`) : 'Nenhum tópico encontrado.'}
      </p>
      {topics.length > 0 && <TopicCards topics={topics} data={data} label={label} onOpen={onOpen} onAddSub={(p) => onOpen(p.id)} actions={actions} />}
    </section>
  )
}

const levelRows = (topics: StudyTopic[]): ProgressRow[] => LEVELS.map((L) => ({ key: L.key, label: `${L.name} · ${L.label}`, icon: <b className="es-lv-ic">{L.key}</b>, topics: topics.filter((t) => t.level === L.key) }))

const useG = () => (useSearch({ strict: false }) as StudySearch).g
function useGoGroup(area: StudyArea) {
  const navigate = useNavigate()
  return (g: string | null) => navigate({ to: AREA_PATHS[area], search: g ? { g } : {} } as never)
}


/* =================== Visão geral =================== */

export function StudiesHome() {
  const page = pageByKey('estudos')!
  const data = useStudyData()
  const { sessions, logs } = useStudySessions()
  const openFull = useOpenFullItem()
  const [dlg, setDlg] = useState<CalendarEvent | null>(null)
  const today = todayISO()
  const todays = eventsOn(sessions, today)
  const doing = data.topics.filter((t) => t.status === 'em_andamento' || t.status === 'ja_iniciei').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const notes = useMemo(() => binderEntries(data.groups, data.topics, data.notes), [data.groups, data.topics, data.notes])
  const byArea = (a: StudyArea) => (a === 'paises' ? countryTopics(data.topics) : data.topics.filter((t) => t.area === a))
  const all = topicStats(data.topics)
  const langs = data.groups.filter((g) => g.kind === 'idioma')
  const doneToday = todays.filter((e) => logs.some((l) => l.eventId === e.id && l.date === today && l.done && !l.deletedAt)).length
  const info = (a: StudyArea) => {
    const s = topicStats(byArea(a))
    return s.started ? `${s.started} de ${s.total} iniciados` : `${s.total} tópicos`
  }
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <SubpageHub
          parent="estudos"
          label="Partes de Estudos"
          info={{
            'estudos-idiomas': langs.length === 1 ? '1 idioma' : `${langs.length} idiomas`,
            'estudos-pessoais': info('pessoais'),
            'estudos-curiosidades': info('curiosidades'),
            'estudos-paises': info('paises'),
            'estudos-materiais': data.materials.length === 1 ? '1 material' : `${data.materials.length} materiais`,
            'estudos-fichario': notes.length === 1 ? '1 anotação' : `${notes.length} anotações`,
            'estudos-calendario': todays.length ? `hoje: ${doneToday} de ${todays.length}` : 'nada hoje',
          }}
        />
        <StatStrip
          label="Resumo dos estudos"
          items={[
            { label: 'Estudando agora', value: doing.length },
            { label: 'Concluídos', value: `${all.done} de ${all.total}`, pct: all.pct },
            { label: 'Anotações', value: notes.length, to: '/pilares/estudos/fichario' },
            { label: 'Sessões de hoje', value: `${doneToday} de ${todays.length}`, pct: todays.length ? (doneToday / todays.length) * 100 : 0, to: '/pilares/estudos/calendario' },
          ]}
        />
        <HubPanel
          pageKey="estudos"
          pageLabel="Estudos"
          blocks={[
            {
              id: 'agora',
              title: 'Estudando agora',
              size: 'm',
              body: doing.length ? (
                <div className="flex flex-col gap-1">
                  {doing.slice(0, 8).map((t) => (
                    <PanelRow key={t.id} media={<span aria-hidden>{t.kind === 'pais' ? t.info.flag : AREA_ICONS[t.area]}</span>} title={t.title} sub={`${AREA_LABELS[t.area]} · ${STATUS_LABELS[t.status]}`} end={<span className="text-xs text-muted">{updatedLabel(t.updatedAt)}</span>} onOpen={() => openFull('estudo', t.id)} />
                  ))}
                </div>
              ) : (
                <PanelEmpty>Nenhum tópico em andamento. Mude o status de um tópico para “Já iniciei” ou “Em andamento”.</PanelEmpty>
              ),
            },
            {
              id: 'hoje',
              title: 'Sessões de hoje',
              size: 'm',
              action: (
                <Link to={'/pilares/estudos/calendario' as never} className="text-brand">
                  calendário ›
                </Link>
              ),
              body: <DayList iso={today} sessions={todays} logs={logs} data={data} onOpen={setDlg} empty="Nenhuma sessão de estudo hoje." />,
            },
            {
              id: 'anotacoes',
              title: 'Anotações recentes',
              size: 'm',
              action: (
                <Link to={'/pilares/estudos/fichario' as never} className="text-brand">
                  fichário ›
                </Link>
              ),
              body: notes.length ? (
                <div className="flex flex-col gap-1">
                  {notes.slice(0, 6).map((e) => (
                    <PanelRow key={e.note.id} media={<FileText className="h-4 w-4" aria-hidden />} title={e.topic.title} sub={e.excerpt || e.path.map((p) => p.label).join(' › ')} end={<span className="text-xs text-muted">{updatedLabel(e.updatedAt)}</span>} onOpen={() => openFull('estudo', e.topic.id)} />
                  ))}
                </div>
              ) : (
                <PanelEmpty>Quando você escrever no caderno de um tópico, a anotação aparece aqui.</PanelEmpty>
              ),
            },
            {
              id: 'progresso',
              title: 'Progresso por parte',
              size: 'p',
              body: (
                <PanelBars
                  label="Tópicos concluídos por parte"
                  rows={(['idiomas', 'pessoais', 'curiosidades', 'paises'] as StudyArea[]).map((a) => {
                    const s = topicStats(byArea(a))
                    return { key: a, label: AREA_LABELS[a], n: s.done, max: s.total || 1, color: STUDY_COLOR, tail: `${s.done} de ${s.total}` }
                  })}
                />
              ),
            },
            {
              id: 'idiomas',
              title: 'Idiomas',
              size: 'p',
              action: (
                <Link to={'/pilares/estudos/idiomas' as never} className="text-brand">
                  idiomas ›
                </Link>
              ),
              body: langs.length ? (
                <PanelBars
                  label="Progresso dos idiomas"
                  rows={langs.map((l) => {
                    const s = topicStats(languageTopics(l, data.groups, data.topics))
                    const lv = currentLevel(l, languageTopics(l, data.groups, data.topics))
                    return { key: l.id, label: `${(l.meta.flag as string) ?? ''} ${l.name}`, n: s.done, max: s.total || 1, color: l.color ?? STUDY_COLOR, tail: lv ? `nível ${lv === 'C' ? 'C1/C2' : lv}` : 'não iniciado' }
                  })}
                />
              ) : (
                <PanelEmpty>Nenhum idioma.</PanelEmpty>
              ),
            },
          ]}
        />
      </div>
      <StudySessionDialog open={!!dlg} onOpenChange={(o) => !o && setDlg(null)} event={dlg} draft={null} occurrence={today} />
    </>
  )
}

/* =================== Idiomas =================== */

export function LanguagesPage() {
  const page = pageByKey('estudos-idiomas')!
  const data = useStudyData()
  const actions = useStudyActions()
  const g = useG()
  const lang = g ? data.groupById.get(g) : undefined
  if (lang && lang.kind === 'idioma') return <LanguageView key={lang.id} lang={lang} data={data} actions={actions} />
  return <LanguagesOverview page={page} data={data} actions={actions} />
}

function LanguagesOverview({ page, data, actions }: { page: NonNullable<ReturnType<typeof pageByKey>>; data: StudyData; actions: StudyActions }) {
  const go = useGoGroup('idiomas')
  const openFull = useOpenFullItem()
  const f = useTopicFilter()
  const [tab, setTab] = useState<Tab>('principal')
  const [gDlg, setGDlg] = useState<{ group: StudyGroup | null; draft: GroupDraft | null } | null>(null)
  const langs = data.groups.filter((x) => x.kind === 'idioma')
  const topics = data.topics.filter((t) => t.area === 'idiomas')
  const langHits = f.q.trim() && !f.status ? langs.filter((l) => matchesQuery(l.name, f.q)) : []
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <AreaTabs tab={tab} setTab={setTab} first="Idiomas" label="Idiomas" data={data} topics={topics} scope={{ a: 'idiomas' }} filter={f} searchLabel="Buscar idioma ou tópico" />
        {tab === 'principal' && f.active && (
          <>
            {langHits.length > 0 && (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Idiomas encontrados">
                {langHits.map((l) => (
                  <button key={l.id} type="button" className="chip" onClick={() => go(l.id)}>
                    <span aria-hidden>{(l.meta.flag as string) ?? l.icon}</span> {l.name}
                  </button>
                ))}
              </div>
            )}
            <FilterResults topics={topics.filter(f.match)} data={data} label="Tópicos encontrados em Idiomas" onOpen={(id) => openFull('estudo', id)} />
          </>
        )}
        {tab === 'principal' && !f.active && <LanguagesHome data={data} langs={langs} topics={topics} onOpen={(id) => go(id)} onEdit={(l) => setGDlg({ group: l, draft: null })} onNew={() => setGDlg({ group: null, draft: { area: 'idiomas', kind: 'idioma' } })} />}
        {tab === 'acompanhamento' && <LanguagesProgress data={data} actions={actions} langs={langs} topics={topics} />}
      </div>
      <GroupDialog group={gDlg?.group ?? null} draft={gDlg?.draft ?? null} onOpenChange={(o) => !o && setGDlg(null)} data={data} actions={actions} />
    </>
  )
}

/** A cor do idioma em tom suave (cartão claro com uma faixa fina de cor). */
const langColor = (l: StudyGroup) => l.color ?? ((l.meta.colors as string[] | undefined) ?? [])[0] ?? STUDY_COLOR

/** Início de Idiomas: o resumo, os idiomas em cartões claros e o que continuar, revisar e estudar hoje. */
function LanguagesHome({ data, langs, topics, onOpen, onEdit, onNew }: { data: StudyData; langs: StudyGroup[]; topics: StudyTopic[]; onOpen: (id: string) => void; onEdit: (l: StudyGroup) => void; onNew: () => void }) {
  const { sessions, logs } = useStudySessions()
  const openFull = useOpenFullItem()
  const [dlg, setDlg] = useState<CalendarEvent | null>(null)
  const today = todayISO()
  const isLangSession = (e: CalendarEvent) => (e.studyTopicId ? data.topicById.get(e.studyTopicId)?.area === 'idiomas' : e.studyGroupId ? data.groupById.get(e.studyGroupId)?.area === 'idiomas' : false)
  const langSessions = sessions.filter(isLangSession)
  const todays = eventsOn(langSessions, today)
  const doneToday = todays.filter((e) => logs.some((l) => l.eventId === e.id && l.date === today && l.done && !l.deletedAt)).length
  const doing = topics.filter((t) => t.status === 'em_andamento' || t.status === 'ja_iniciei').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const toReview = topics.filter((t) => t.status === 'concluido' && !t.reviewed).sort((a, b) => (a.completedOn ?? '').localeCompare(b.completedOn ?? ''))
  const s = topicStats(topics)
  const notes = useMemo(() => binderEntries(data.groups, data.topics, data.notes).filter((e) => e.topic.area === 'idiomas'), [data.groups, data.topics, data.notes])
  const langOf = (t: StudyTopic) => langs.find((l) => languageTopics(l, data.groups, [t]).length > 0)
  const row = (t: StudyTopic, end?: ReactNode) => {
    const l = langOf(t)
    return <PanelRow key={t.id} media={<span aria-hidden>{(l?.meta.flag as string) ?? '🗣️'}</span>} title={t.title} sub={[l?.name, t.level ? (t.level === 'C' ? 'C1/C2' : t.level) : null, STATUS_LABELS[t.status]].filter(Boolean).join(' · ')} end={end ?? <span className="text-xs text-muted">{updatedLabel(t.updatedAt)}</span>} onOpen={() => openFull('estudo', t.id)} />
  }
  return (
    <div className="flex flex-col gap-5">
      <StatStrip
        label="Resumo dos idiomas"
        items={[
          { label: 'Estudando agora', value: doing.length },
          { label: 'Concluídos', value: `${s.done} de ${s.total}`, pct: s.pct },
          { label: 'Para revisar', value: toReview.length },
          { label: 'Sessões de hoje', value: `${doneToday} de ${todays.length}`, pct: todays.length ? (doneToday / todays.length) * 100 : 0, to: '/pilares/estudos/calendario' },
        ]}
      />
      <section aria-label="Seus idiomas" className="flex flex-col gap-2">
        <div className="es-sec-row">
          <h2 className="es-sec-title">Seus idiomas</h2>
          <button type="button" className="es-mini-add" onClick={onNew} aria-label="Novo idioma">
            <Plus aria-hidden /> idioma
          </button>
        </div>
        <div className="es-langs">
          {langs.map((l) => (
            <LangCard key={l.id} lang={l} data={data} onOpen={() => onOpen(l.id)} onEdit={() => onEdit(l)} />
          ))}
        </div>
        {!langs.length && data.loading && <p className="item-empty">Carregando…</p>}
      </section>
      <HubPanel
        pageKey="estudos-idiomas"
        pageLabel="Idiomas"
        blocks={[
          { id: 'continuar', title: 'Continuar de onde parei', size: 'm', body: doing.length ? <div className="flex flex-col gap-1">{doing.slice(0, 6).map((t) => row(t))}</div> : <PanelEmpty>Nenhum tópico em andamento. Abra um idioma e mude o status de um tópico para “Já iniciei” ou “Em andamento”.</PanelEmpty> },
          {
            id: 'hoje',
            title: 'Sessões de hoje',
            size: 'm',
            action: (
              <Link to={'/pilares/estudos/calendario' as never} className="text-brand">
                calendário ›
              </Link>
            ),
            body: <DayList iso={today} sessions={todays} logs={logs} data={data} onOpen={setDlg} empty="Nenhuma sessão de idioma hoje." />,
          },
          { id: 'revisar', title: 'Para revisar', size: 'm', body: toReview.length ? <div className="flex flex-col gap-1">{toReview.slice(0, 6).map((t) => row(t, <span className="text-xs text-muted">{t.completedOn ? `concluído ${t.completedOn.split('-').reverse().slice(0, 2).join('/')}` : 'concluído'}</span>))}</div> : <PanelEmpty>Nada para revisar: os tópicos concluídos e ainda não revisados aparecem aqui.</PanelEmpty> },
          {
            id: 'anotacoes',
            title: 'Anotações recentes',
            size: 'm',
            body: notes.length ? (
              <div className="flex flex-col gap-1">
                {notes.slice(0, 6).map((e) => (
                  <PanelRow key={e.note.id} media={<FileText className="h-4 w-4" aria-hidden />} title={e.topic.title} sub={e.excerpt || e.path.map((p) => p.label).join(' › ')} end={<span className="text-xs text-muted">{updatedLabel(e.updatedAt)}</span>} onOpen={() => openFull('estudo', e.topic.id)} />
                ))}
              </div>
            ) : (
              <PanelEmpty>Quando você escrever no caderno de um tópico de idioma, a anotação aparece aqui.</PanelEmpty>
            ),
          },
        ]}
      />
      <StudySessionDialog open={!!dlg} onOpenChange={(o) => !o && setDlg(null)} event={dlg} draft={null} occurrence={today} />
    </div>
  )
}

function LangCard({ lang, data, onOpen, onEdit }: { lang: StudyGroup; data: StudyData; onOpen: () => void; onEdit: () => void }) {
  const ts = languageTopics(lang, data.groups, data.topics)
  const s = topicStats(ts)
  const lv = currentLevel(lang, ts)
  const lvIdx = lv ? LEVELS.findIndex((x) => x.key === lv) : -1
  const last = ts.reduce<string | null>((m, t) => (t.status !== 'nao_iniciei' && (!m || t.updatedAt > m) ? t.updatedAt : m), null)
  return (
    <article className="es-lang" style={{ '--c': langColor(lang) } as CSSProperties}>
      <button type="button" className="es-lang-main" onClick={onOpen} aria-label={`Abrir ${lang.name}`}>
        <span className="es-lang-top">
          <span className="es-lang-flag" aria-hidden>
            {(lang.meta.flag as string) ?? lang.icon}
          </span>
          <span className="es-lang-badge">{lv ? LEVELS[lvIdx]!.name : 'não iniciado'}</span>
        </span>
        <b className="es-lang-name">{lang.name}</b>
        {lang.meta.reference ? <span className="text-xs text-muted">{lang.meta.reference as string}</span> : null}
        <span className="es-lang-lv" aria-label={lv ? `Nível atual ${LEVELS[lvIdx]!.name}` : 'Não iniciado'}>
          {LEVELS.map((x, i) => (
            <span key={x.key} className={cn(i <= lvIdx && 'is-on')} title={x.name} />
          ))}
        </span>
        <span className="es-lang-nums">
          <span>
            <b>{s.started}</b>/{s.total} iniciados
          </span>
          <span>
            <b>{s.done}</b> concluídos
          </span>
          <span>
            <b>{s.reviewed}</b> revisados
          </span>
        </span>
        <span className="text-xs text-muted">{last ? `último estudo: ${updatedLabel(last)}` : 'ainda sem estudo'}</span>
      </button>
      <button type="button" className="es-lang-edit" aria-label={`Editar ${lang.name}`} onClick={onEdit}>
        <Pencil className="h-4 w-4" />
      </button>
    </article>
  )
}

function LanguageView({ lang, data, actions }: { lang: StudyGroup; data: StudyData; actions: StudyActions }) {
  const go = useGoGroup('idiomas')
  const openFull = useOpenFullItem()
  const [tab, setTab] = useState<Tab>('principal')
  const [gDlg, setGDlg] = useState<{ group: StudyGroup | null; draft: GroupDraft | null } | null>(null)
  const [tDlg, setTDlg] = useState<{ level: StudyLevel | null; group: string | null } | null>(null)
  const f = useTopicFilter()
  const cats = data.groups.filter((x) => x.parentId === lang.id)
  const ts = languageTopics(lang, data.groups, data.topics)
  const s = topicStats(ts)
  const lv = currentLevel(lang, ts)
  return (
    <>
      <div className="es-lang-hero" style={{ '--c': langColor(lang) } as CSSProperties}>
        <button type="button" className="es-back" onClick={() => go(null)}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> Idiomas
        </button>
        <div className="es-lang-hero-in">
          <span className="es-lang-flag is-big" aria-hidden>
            {(lang.meta.flag as string) ?? lang.icon}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="es-lang-title">{lang.name}</h1>
            <p className="m-0 text-sm">{[lang.meta.reference as string, lv ? `nível atual ${LEVELS.find((x) => x.key === lv)!.name}` : 'não iniciado', `${s.started} de ${s.total} iniciados`, `${s.done} concluídos`, `${s.reviewed} revisados`].filter(Boolean).join(' · ')}</p>
            {lang.description && <p className="m-0 mt-1 text-sm opacity-90">{lang.description}</p>}
          </div>
          <button type="button" className="es-lang-edit is-static" aria-label={`Editar ${lang.name}`} onClick={() => setGDlg({ group: lang, draft: null })}>
            <Pencil className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className={WRAP}>
        <AreaTabs tab={tab} setTab={setTab} first="Mapa de estudos" firstIcon={MapIcon} label={`Estudos de ${lang.name}`} data={data} topics={ts} scope={{ a: 'idiomas', g: lang.id }} filter={f} searchLabel={`Buscar em ${lang.name}`}>
          <Button size="sm" onClick={() => setTDlg({ level: lv ?? 'A1', group: null })}>
            <Plus /> Tópico
          </Button>
        </AreaTabs>
        {tab === 'principal' && f.active && <FilterResults topics={ts.filter(f.match)} data={data} label={`Tópicos encontrados em ${lang.name}`} onOpen={(id) => openFull('estudo', id)} />}
        {tab === 'principal' && !f.active && (
          <LevelMap
            lang={lang}
            cats={cats}
            topics={ts}
            current={lv}
            onOpen={(id) => openFull('estudo', id)}
            onAddTopic={(level, group) => setTDlg({ level, group })}
            onAddCat={(level) => setGDlg({ group: null, draft: { area: 'idiomas', kind: 'categoria', parentId: lang.id, level } })}
            onEditCat={(c) => setGDlg({ group: c, draft: null })}
          />
        )}
        {tab === 'acompanhamento' && <StudyProgress data={data} topics={ts} scope={`lang:${lang.id}`} label={lang.name} color={langColor(lang)} compact />}
        {tab === 'acompanhamento' && <ProgressRows rows={levelRows(ts)} data={data} actions={actions} label={lang.name} color={langColor(lang)} tableOpts={{ label: `Acompanhamento de ${lang.name}`, showLevel: true, showGroup: true }} />}
      </div>
      <GroupDialog group={gDlg?.group ?? null} draft={gDlg?.draft ?? null} onOpenChange={(o) => !o && setGDlg(null)} data={data} actions={actions} />
      <NewTopicDialog open={!!tDlg} onOpenChange={(o) => !o && setTDlg(null)} data={data} actions={actions} area="idiomas" groups={cats} level={tDlg?.level} group={tDlg?.group ?? cats.find((c) => c.level === tDlg?.level)?.id} onCreated={(id) => openFull('estudo', id)} />
    </>
  )
}

/** Acompanhamento dos idiomas: em “Todos”, uma linha por idioma; escolhendo um idioma, uma linha por nível. */
function LanguagesProgress({ data, actions, langs, topics }: { data: StudyData; actions: StudyActions; langs: StudyGroup[]; topics: StudyTopic[] }) {
  const [pick, setPick] = useState('')
  const lang = langs.find((l) => l.id === pick)
  const ts = lang ? languageTopics(lang, data.groups, data.topics) : topics
  return (
    <>
      <div className="es-langchips" role="group" aria-label="Escolher o idioma">
        <button type="button" className="es-chip" aria-pressed={!pick} onClick={() => setPick('')}>
          Todos
        </button>
        {langs.map((l) => (
          <button key={l.id} type="button" className="es-chip" aria-pressed={pick === l.id} onClick={() => setPick(l.id)}>
            <span aria-hidden>{(l.meta.flag as string) ?? l.icon}</span> {l.name}
          </button>
        ))}
      </div>
      <StudyProgress key={pick || 'todos'} data={data} topics={ts} scope={lang ? `lang:${lang.id}` : 'idiomas'} label={lang ? lang.name : 'todos os idiomas'} color={lang ? langColor(lang) : undefined} compact />
      <ProgressRows rows={lang ? levelRows(ts) : langs.map((l) => ({ key: l.id, label: l.name, icon: (l.meta.flag as string) ?? l.icon, color: langColor(l), topics: languageTopics(l, data.groups, data.topics) }))} data={data} actions={actions} label={lang ? lang.name : 'todos os idiomas'} color={lang ? langColor(lang) : undefined} tableOpts={{ label: lang ? `Acompanhamento de ${lang.name}` : 'Acompanhamento de todos os idiomas', showLang: !lang, showLevel: true, showGroup: true }} />
    </>
  )
}

/* =================== Estudos Pessoais e Curiosidades =================== */

export const PersonalPage = () => <CategoriesArea area="pessoais" pageKey="estudos-pessoais" />
export const CuriositiesPage = () => <CategoriesArea area="curiosidades" pageKey="estudos-curiosidades" />

function CategoriesArea({ area, pageKey }: { area: 'pessoais' | 'curiosidades'; pageKey: string }) {
  const page = pageByKey(pageKey)!
  const data = useStudyData()
  const actions = useStudyActions()
  const g = useG()
  const go = useGoGroup(area)
  const openFull = useOpenFullItem()
  const [tab, setTab] = useState<Tab>('principal')
  const [gDlg, setGDlg] = useState<{ group: StudyGroup | null; draft: GroupDraft | null } | null>(null)
  const [tDlg, setTDlg] = useState<string | null | false>(false)
  const f = useTopicFilter()
  const cats = data.groups.filter((x) => x.area === area && !x.parentId)
  const topics = data.topics.filter((t) => t.area === area)
  const cat = g ? cats.find((c) => c.id === g) : undefined
  if (cat) return <CategoryView key={cat.id} cat={cat} data={data} actions={actions} onBack={() => go(null)} />
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <AreaTabs tab={tab} setTab={setTab} first="Categorias" label={AREA_LABELS[area]} data={data} topics={topics} scope={{ a: area }} filter={f} searchLabel={`Buscar tópico em ${AREA_LABELS[area]}`}>
          <Button size="sm" variant="secondary" onClick={() => setGDlg({ group: null, draft: { area, kind: 'categoria' } })}>
            <Plus /> Categoria
          </Button>
          <Button size="sm" onClick={() => setTDlg(null)} disabled={!cats.length}>
            <Plus /> Tópico
          </Button>
        </AreaTabs>
        {tab === 'principal' && f.active && <FilterResults topics={topics.filter(f.match)} data={data} label={`Tópicos encontrados em ${AREA_LABELS[area]}`} onOpen={(id) => openFull('estudo', id)} actions={actions} />}
        {tab === 'principal' && !f.active && <CategoryCards cats={cats} data={data} onOpen={(id) => go(id)} onEdit={(c) => setGDlg({ group: c, draft: null })} empty={data.loading ? 'Carregando…' : 'Nenhuma categoria. Crie a primeira em “+ Categoria”.'} />}
        {tab === 'acompanhamento' && <StudyProgress data={data} topics={topics} scope={area} label={AREA_LABELS[area]} compact />}
        {tab === 'acompanhamento' && <ProgressRows rows={cats.map((c) => ({ key: c.id, label: c.name, icon: groupGlyph(c, 'continent-shape'), color: c.color ?? undefined, topics: topics.filter((t) => t.groupId === c.id) }))} data={data} actions={actions} label={AREA_LABELS[area]} tableOpts={{ label: `Acompanhamento de ${AREA_LABELS[area]}`, showGroup: true }} />}
      </div>
      <GroupDialog group={gDlg?.group ?? null} draft={gDlg?.draft ?? null} onOpenChange={(o) => !o && setGDlg(null)} data={data} actions={actions} />
      <NewTopicDialog open={tDlg !== false} onOpenChange={(o) => !o && setTDlg(false)} data={data} actions={actions} area={area} groups={cats} group={tDlg || null} onCreated={(id) => openFull('estudo', id)} />
    </>
  )
}

function CategoryView({ cat, data, actions, onBack }: { cat: StudyGroup; data: StudyData; actions: StudyActions; onBack: () => void }) {
  const openFull = useOpenFullItem()
  const [tab, setTab] = useState<Tab>('principal')
  const [edit, setEdit] = useState(false)
  const [newT, setNewT] = useState(false)
  const [subOf, setSubOf] = useState<StudyTopic | null>(null)
  const f = useTopicFilter()
  const topics = data.topics.filter((t) => t.groupId === cat.id)
  const main = topics.filter((t) => !t.parentId)
  const s = topicStats(topics)
  const color = cat.color ?? STUDY_COLOR
  const width = useStudyWidth()
  return (
    <div className="mx-auto flex w-full flex-col" style={width.style}>
      <div className="es-cat-hero" style={{ '--c': color } as CSSProperties}>
        <button type="button" className="es-back" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> {AREA_LABELS[cat.area]}
        </button>
        <div className="es-lang-hero-in">
          {groupGlyph(cat, 'continent-shape is-hero') && (
            <span className="es-lang-flag is-big" aria-hidden>
              {groupGlyph(cat, 'continent-shape is-hero')}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="es-lang-title">{cat.name}</h1>
            <p className="m-0 text-sm text-muted">
              {s.total} tópicos · {s.started} iniciados · {s.done} concluídos · {s.reviewed} revisados
            </p>
            {cat.description && <p className="m-0 mt-1 text-sm">{cat.description}</p>}
            <ProgressBar topics={topics} color={color} label={cat.name} />
          </div>
          {width.button}
          <button type="button" className="icon-btn" aria-label={`Editar ${cat.name}`} onClick={() => setEdit(true)}>
            <Pencil className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className={WRAP}>
        <AreaTabs tab={tab} setTab={setTab} first="Tópicos" firstIcon={FileText} label={cat.name} data={data} topics={topics} scope={{ a: cat.area, g: cat.id }} filter={f} searchLabel={`Buscar em ${cat.name}`}>
          <Button size="sm" onClick={() => setNewT(true)}>
            <Plus /> Tópico
          </Button>
        </AreaTabs>
        {tab === 'principal' && f.active && <FilterResults topics={topics.filter(f.match)} data={data} label={`Tópicos encontrados em ${cat.name}`} onOpen={(id) => openFull('estudo', id)} actions={actions} />}
        {tab === 'principal' && !f.active && (main.length ? <TopicCards topics={main} data={data} label={`Tópicos de ${cat.name}`} onOpen={(id) => openFull('estudo', id)} onAddSub={(p) => setSubOf(p)}  actions={actions} /> : <p className="item-empty">Nenhum tópico. Crie o primeiro em “+ Tópico”.</p>)}
        {tab === 'acompanhamento' && <StudyProgress data={data} topics={topics} scope={`cat:${cat.id}`} label={cat.name} color={cat.color ?? undefined} compact />}
        {tab === 'acompanhamento' && <ProgressRows rows={main.map((t) => ({ key: t.id, label: t.title, icon: topicGlyph(t) || groupGlyph(cat, 'continent-shape'), topics: [t, ...topics.filter((x) => x.parentId === t.id)] }))} data={data} actions={actions} label={cat.name} color={cat.color ?? undefined} tableOpts={{ label: `Acompanhamento de ${cat.name}` }} />}
      </div>
      <GroupDialog group={edit ? cat : null} draft={null} onOpenChange={(o) => !o && setEdit(false)} data={data} actions={actions} />
      <NewTopicDialog open={newT} onOpenChange={setNewT} data={data} actions={actions} area={cat.area} groups={[cat]} group={cat.id} onCreated={(id) => openFull('estudo', id)} />
      <NewSubDialog parent={subOf} onClose={() => setSubOf(null)} actions={actions} subs={subOf ? data.topics.filter((x) => x.parentId === subOf.id) : []} onCreated={(id) => openFull('estudo', id)} />
    </div>
  )
}

/* =================== Países =================== */

export function CountriesPage() {
  const page = pageByKey('estudos-paises')!
  const data = useStudyData()
  const actions = useStudyActions()
  const openFull = useOpenFullItem()
  const g = useG()
  const go = useGoGroup('paises')
  const f = useTopicFilter()
  const [tab, setTab] = useState<Tab>('principal')
  const [gDlg, setGDlg] = useState<StudyGroup | null>(null)
  const [newT, setNewT] = useState(false)
  const conts = data.groups.filter((x) => x.area === 'paises' && !x.parentId)
  const countries = countryTopics(data.topics)
  const cont = g ? conts.find((c) => c.id === g) : undefined
  const inCont = cont ? countries.filter((t) => t.groupId === cont.id && !t.parentId) : []
  const shown = (cont ? inCont : countries.filter((t) => !t.parentId)).filter(f.match)
  const s = topicStats(countries)
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <AreaTabs tab={tab} setTab={setTab} first="Continentes" label="Países" data={data} topics={countries} scope={{ a: 'paises' }} filter={f} searchLabel={cont ? `Buscar país em ${cont.name}` : 'Buscar país'}>
          <Button size="sm" onClick={() => setNewT(true)} disabled={!conts.length}>
            <Plus /> País
          </Button>
        </AreaTabs>
        {tab === 'principal' && (
          <>
            {cont ? (
              <div className="es-ct-head" style={{ '--c': cont.color ?? STUDY_COLOR } as CSSProperties}>
                <button type="button" className="es-ct-back" onClick={() => go(null)} aria-label="Todos os continentes" title="Todos os continentes">
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                </button>
                <h2 className="es-ct-title">{cont.name}</h2>
                <span className="text-xs text-muted">
                  {inCont.length} países · {inCont.filter((t) => isStarted(t.status)).length} iniciados
                </span>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar ${cont.name}`} onClick={() => setGDlg(cont)}>
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <p className="m-0 text-xs text-muted">
                {s.started} de {s.total} iniciados
              </p>
            )}
            {!cont && !f.active ? (
              <ContinentCards conts={conts} countries={countries} onOpen={(id) => go(id)} onEdit={setGDlg} />
            ) : (
              <CountryTiles countries={shown} onOpen={(id) => openFull('estudo', id)} label={cont ? `Países de ${cont.name}` : 'Países encontrados'} />
            )}
            {cont && <ContinentStudy key={cont.id} cont={cont} data={data} actions={actions} />}
          </>
        )}
        {tab === 'acompanhamento' && <StudyProgress data={data} topics={countries} scope="paises" label="Países" compact />}
        {tab === 'acompanhamento' && <ProgressRows rows={conts.map((c) => ({ key: c.id, label: c.name, icon: groupGlyph(c, 'continent-shape'), color: c.color ?? undefined, topics: countries.filter((t) => t.groupId === c.id) }))} data={data} actions={actions} label="Países" tableOpts={{ label: 'Acompanhamento dos países', showGroup: true, groupLabel: 'Continente' }} />}
      </div>
      <GroupDialog group={gDlg} draft={null} onOpenChange={(o) => !o && setGDlg(null)} data={data} actions={actions} />
      <NewTopicDialog open={newT} onOpenChange={setNewT} data={data} actions={actions} area="paises" groups={conts} group={g ?? null} onCreated={(id) => openFull('estudo', id)} />
    </>
  )
}

/* =================== Fichário Geral, Biblioteca e Calendário =================== */

export function StudyCalendarPage() {
  const page = pageByKey('estudos-calendario')!
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <StudyCalendarView />
      </div>
    </>
  )
}


/** Novo subtópico direto do cartão do tópico. */
function NewSubDialog({ parent, onClose, actions, subs, onCreated }: { parent: StudyTopic | null; onClose: () => void; actions: StudyActions; subs: StudyTopic[]; onCreated: (id: string) => void }) {
  const [title, setTitle] = useState('')
  return (
    <Dialog open={!!parent} onOpenChange={(o) => !o && (setTitle(''), onClose())} title={parent ? `Novo subtópico em ${parent.title}` : 'Novo subtópico'} accent={STUDY_COLOR}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!parent || !title.trim()) return
          const pos = subs.reduce((m, x) => Math.max(m, x.position), -1) + 1
          const id = actions.addTopic({ area: parent.area, title: title.trim().slice(0, 200), groupId: parent.groupId ?? null, parentId: parent.id, level: parent.level ?? null, position: pos })
          setTitle('')
          onClose()
          onCreated(id)
        }}
      >
        <TextField label="Nome do subtópico" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus maxLength={200} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit">
            <Plus /> Criar e abrir
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
