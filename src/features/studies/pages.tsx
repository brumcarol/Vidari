import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowDown, ArrowLeft, ArrowUp, Archive, BookOpen, FileText, LayoutGrid, Map as MapIcon, Pencil, Plus, Table2 } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import type { StudyArea, StudyGroup, StudyLevel, StudyTopic } from '@/domain/entities'
import { LEVELS } from '@/domain/studies-catalog'
import { AREA_ICONS, AREA_LABELS, AREA_PATHS, binderEntries, currentLevel, isDone, isStarted, languageTopics, STATUS_COLORS, STATUS_LABELS, STATUS_ORDER, STUDY_COLOR, topicStats } from '@/domain/studies'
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
import { Binder, GroupCard, GroupDialog, MaterialsOverview, NewTopicDialog, ProgressBar, TopicChip, TopicTable, updatedLabel, WRAP, type GroupDraft } from './parts'
import { DayList, StudyCalendarView, StudySessionDialog, useStudySessions } from './StudyCalendar'
import { StudyLibrary } from './StudyLibrary'
import type { CalendarEvent } from '@/domain/entities'

export type StudySearch = { g?: string }
export const validateStudySearch = (s: Record<string, unknown>): StudySearch => (typeof s.g === 'string' && /^[0-9a-f-]{36}$/.test(s.g) ? { g: s.g } : {})

type Tab = 'principal' | 'acompanhamento' | 'materiais' | 'fichario'
const tabsLeft = (first: string, firstIcon = LayoutGrid) =>
  [
    { id: 'principal', label: first, icon: firstIcon },
    { id: 'acompanhamento', label: 'Acompanhamento', icon: Table2 },
  ] as const
const TABS_RIGHT = [
  { id: 'materiais', label: 'Materiais', icon: BookOpen },
  { id: 'fichario', label: 'Fichário', icon: Archive },
] as const

/** As duas réguas de toda página de área: a principal + Acompanhamento | Materiais + Fichário. */
function AreaTabs({ tab, setTab, first, firstIcon, children, label }: { tab: Tab; setTab: (t: Tab) => void; first: string; firstIcon?: typeof LayoutGrid; children?: ReactNode; label: string }) {
  const left = tabsLeft(first, firstIcon)
  return (
    <ToolbarTop
      tabs={
        <div className="tabs-pair">
          <ViewTabs label={label} options={left as never} enabled={['principal', 'acompanhamento'] as Tab[]} value={tab} onChange={setTab} />
          <span className="tabs-sep" aria-hidden />
          <ViewTabs label="Materiais e fichário" options={TABS_RIGHT as never} enabled={['materiais', 'fichario'] as Tab[]} value={tab} onChange={setTab} />
        </div>
      }
    >
      {children}
    </ToolbarTop>
  )
}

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
  const byArea = (a: StudyArea) => data.topics.filter((t) => t.area === a)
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
  const [tab, setTab] = useState<Tab>('principal')
  const [gDlg, setGDlg] = useState<{ group: StudyGroup | null; draft: GroupDraft | null } | null>(null)
  const langs = data.groups.filter((x) => x.kind === 'idioma')
  const topics = data.topics.filter((t) => t.area === 'idiomas')
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <AreaTabs tab={tab} setTab={setTab} first="Idiomas" label="Idiomas">
          <Button size="sm" onClick={() => setGDlg({ group: null, draft: { area: 'idiomas', kind: 'idioma' } })}>
            <Plus /> Idioma
          </Button>
        </AreaTabs>
        {tab === 'principal' && <LanguagesHome data={data} langs={langs} topics={topics} onOpen={(id) => go(id)} onEdit={(l) => setGDlg({ group: l, draft: null })} onNew={() => setGDlg({ group: null, draft: { area: 'idiomas', kind: 'idioma' } })} />}
        {tab === 'acompanhamento' && <StudyProgress data={data} topics={topics} scope="idiomas" label="todos os idiomas" />}
        {tab === 'acompanhamento' && <TopicTable data={data} actions={actions} topics={topics} opts={{ label: 'Acompanhamento de todos os idiomas', showLang: true, showLevel: true, showGroup: true }} />}
        {tab === 'materiais' && <MaterialsOverview data={data} topics={topics} label="Idiomas" />}
        {tab === 'fichario' && <Binder data={data} actions={actions} area="idiomas" />}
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
        <h2 className="es-sec-title">Seus idiomas</h2>
        <div className="es-langs">
          {langs.map((l) => (
            <LangCard key={l.id} lang={l} data={data} onOpen={() => onOpen(l.id)} onEdit={() => onEdit(l)} />
          ))}
          <button type="button" className="es-lang-new" onClick={onNew}>
            <Plus className="h-4 w-4" aria-hidden /> Idioma
          </button>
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
        <AreaTabs tab={tab} setTab={setTab} first="Mapa de estudos" firstIcon={MapIcon} label={`Estudos de ${lang.name}`}>
          <Button size="sm" onClick={() => setTDlg({ level: lv ?? 'A1', group: null })}>
            <Plus /> Tópico
          </Button>
        </AreaTabs>
        {tab === 'principal' && (
          <div className="es-map" aria-label={`Mapa de estudos de ${lang.name}`}>
            {LEVELS.map((L) => {
              const lc = cats.filter((c) => c.level === L.key)
              const lt = ts.filter((t) => t.level === L.key)
              return (
                <section key={L.key} className={cn('es-map-col', lv === L.key && 'is-current')} aria-label={`${L.name} · ${L.label}`}>
                  <header>
                    <b>
                      {L.name} · {L.label}
                    </b>
                    <span className="text-xs text-muted">{L.goal}</span>
                    <ProgressBar topics={lt} color={lang.color ?? STUDY_COLOR} label={L.name} />
                  </header>
                  {lc.map((c) => {
                    const ct = ts.filter((t) => t.groupId === c.id && !t.parentId)
                    return (
                      <div key={c.id} className="es-map-cat">
                        <div className="es-map-cat-h">
                          <span>{c.name}</span>
                          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Novo tópico em ${c.name} (${L.name})`} onClick={() => setTDlg({ level: L.key, group: c.id })}>
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar a categoria ${c.name} (${L.name})`} onClick={() => setGDlg({ group: c, draft: null })}>
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {ct.map((t) => (
                          <TopicChip key={t.id} topic={t} onOpen={() => openFull('estudo', t.id)} />
                        ))}
                      </div>
                    )
                  })}
                  <button type="button" className="es-chip is-add" onClick={() => setGDlg({ group: null, draft: { area: 'idiomas', kind: 'categoria', parentId: lang.id, level: L.key } })}>
                    <Plus className="h-3.5 w-3.5" /> Categoria
                  </button>
                </section>
              )
            })}
          </div>
        )}
        {tab === 'acompanhamento' && <StudyProgress data={data} topics={ts} scope={`lang:${lang.id}`} label={lang.name} color={langColor(lang)} />}
        {tab === 'acompanhamento' && <TopicTable data={data} actions={actions} topics={ts} opts={{ label: `Acompanhamento de ${lang.name}`, showLevel: true, showGroup: true }} />}
        {tab === 'materiais' && <MaterialsOverview data={data} topics={ts} label={lang.name} />}
        {tab === 'fichario' && <Binder data={data} actions={actions} area="idiomas" rootGroup={lang.id} />}
      </div>
      <GroupDialog group={gDlg?.group ?? null} draft={gDlg?.draft ?? null} onOpenChange={(o) => !o && setGDlg(null)} data={data} actions={actions} />
      <NewTopicDialog open={!!tDlg} onOpenChange={(o) => !o && setTDlg(null)} data={data} actions={actions} area="idiomas" groups={cats} level={tDlg?.level} group={tDlg?.group ?? cats.find((c) => c.level === tDlg?.level)?.id} onCreated={(id) => openFull('estudo', id)} />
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
  const cats = data.groups.filter((x) => x.area === area && !x.parentId)
  const topics = data.topics.filter((t) => t.area === area)
  const cat = g ? cats.find((c) => c.id === g) : undefined
  if (cat) return <CategoryView key={cat.id} cat={cat} data={data} actions={actions} onBack={() => go(null)} />
  const move = (i: number, j: number) => {
    const a = cats[i]
    const b = cats[j]
    if (!a || !b) return
    actions.patchGroup(a.id, { position: b.position === a.position ? j : b.position })
    actions.patchGroup(b.id, { position: b.position === a.position ? i : a.position })
  }
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <AreaTabs tab={tab} setTab={setTab} first="Categorias" label={AREA_LABELS[area]}>
          <Button size="sm" variant="secondary" onClick={() => setGDlg({ group: null, draft: { area, kind: 'categoria' } })}>
            <Plus /> Categoria
          </Button>
          <Button size="sm" onClick={() => setTDlg(null)} disabled={!cats.length}>
            <Plus /> Tópico
          </Button>
        </AreaTabs>
        {tab === 'principal' && (
          <div className="es-gcards">
            {cats.map((c, i) => (
              <div key={c.id} className="es-gcard-wrap">
                <GroupCard group={c} topics={data.topics.filter((t) => t.groupId === c.id)} onOpen={() => go(c.id)} onEdit={() => setGDlg({ group: c, draft: null })} />
                <div className="es-move">
                  <button type="button" className="icon-btn icon-btn-sm" disabled={i === 0} aria-label={`Mover ${c.name} para antes`} onClick={() => move(i, i - 1)}>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" className="icon-btn icon-btn-sm" disabled={i === cats.length - 1} aria-label={`Mover ${c.name} para depois`} onClick={() => move(i, i + 1)}>
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {!cats.length && <p className="item-empty">{data.loading ? 'Carregando…' : 'Nenhuma categoria. Crie a primeira em “+ Categoria”.'}</p>}
          </div>
        )}
        {tab === 'acompanhamento' && <StudyProgress data={data} topics={topics} scope={area} label={AREA_LABELS[area]} />}
        {tab === 'acompanhamento' && <TopicTable data={data} actions={actions} topics={topics} opts={{ label: `Acompanhamento de ${AREA_LABELS[area]}`, showGroup: true }} />}
        {tab === 'materiais' && <MaterialsOverview data={data} topics={topics} label={AREA_LABELS[area]} />}
        {tab === 'fichario' && <Binder data={data} actions={actions} area={area} />}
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
  const topics = data.topics.filter((t) => t.groupId === cat.id)
  const main = topics.filter((t) => !t.parentId)
  const s = topicStats(topics)
  const color = cat.color ?? STUDY_COLOR
  const move = (i: number, j: number) => {
    const a = main[i]
    const b = main[j]
    if (!a || !b) return
    actions.patchTopic(a.id, { position: b.position === a.position ? j : b.position })
    actions.patchTopic(b.id, { position: b.position === a.position ? i : a.position })
  }
  return (
    <>
      <div className="es-cat-hero" style={{ '--c': color } as CSSProperties}>
        <button type="button" className="es-back" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> {AREA_LABELS[cat.area]}
        </button>
        <div className="es-lang-hero-in">
          {cat.icon && (
            <span className="es-lang-flag is-big" aria-hidden>
              {cat.icon}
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
          <button type="button" className="icon-btn" aria-label={`Editar ${cat.name}`} onClick={() => setEdit(true)}>
            <Pencil className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className={WRAP}>
        <AreaTabs tab={tab} setTab={setTab} first="Tópicos" firstIcon={FileText} label={cat.name}>
          <Button size="sm" onClick={() => setNewT(true)}>
            <Plus /> Tópico
          </Button>
        </AreaTabs>
        {tab === 'principal' &&
          (main.length ? (
            <ol className="es-topics" aria-label={`Tópicos de ${cat.name}`}>
              {main.map((t, i) => (
                <li key={t.id} className={cn('es-topic', isDone(t.status) && 'is-done')} style={{ '--s': STATUS_COLORS[t.status] } as CSSProperties}>
                  <button type="button" className="es-topic-main" onClick={() => openFull('estudo', t.id)}>
                    <b>{t.title}</b>
                    <small className="text-muted">
                      {STATUS_LABELS[t.status]}
                      {data.noteOf.get(t.id) ? ' · tem anotação' : ''}
                      {data.topics.some((x) => x.parentId === t.id) ? ` · ${data.topics.filter((x) => x.parentId === t.id).length} subtópicos` : ''}
                    </small>
                  </button>
                  <button type="button" className="icon-btn icon-btn-sm" disabled={i === 0} aria-label={`Subir ${t.title}`} onClick={() => move(i, i - 1)}>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" className="icon-btn icon-btn-sm" disabled={i === main.length - 1} aria-label={`Descer ${t.title}`} onClick={() => move(i, i + 1)}>
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="item-empty">Nenhum tópico. Crie o primeiro em “+ Tópico”.</p>
          ))}
        {tab === 'acompanhamento' && <StudyProgress data={data} topics={topics} scope={`cat:${cat.id}`} label={cat.name} color={cat.color ?? undefined} />}
        {tab === 'acompanhamento' && <TopicTable data={data} actions={actions} topics={topics} opts={{ label: `Acompanhamento de ${cat.name}` }} />}
        {tab === 'materiais' && <MaterialsOverview data={data} topics={topics} label={cat.name} />}
        {tab === 'fichario' && <Binder data={data} actions={actions} area={cat.area} rootGroup={cat.id} />}
      </div>
      <GroupDialog group={edit ? cat : null} draft={null} onOpenChange={(o) => !o && setEdit(false)} data={data} actions={actions} />
      <NewTopicDialog open={newT} onOpenChange={setNewT} data={data} actions={actions} area={cat.area} groups={[cat]} group={cat.id} onCreated={(id) => openFull('estudo', id)} />
    </>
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
  const [tab, setTab] = useState<Tab>('principal')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [gDlg, setGDlg] = useState<StudyGroup | null>(null)
  const [newT, setNewT] = useState(false)
  const conts = data.groups.filter((x) => x.area === 'paises' && !x.parentId)
  const countries = data.topics.filter((t) => t.area === 'paises')
  const shownConts = g ? conts.filter((c) => c.id === g) : conts
  const s = topicStats(countries)
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <AreaTabs tab={tab} setTab={setTab} first="Continentes" label="Países">
          <Button size="sm" onClick={() => setNewT(true)} disabled={!conts.length}>
            <Plus /> País
          </Button>
        </AreaTabs>
        {tab === 'principal' && (
          <>
            <div className="filter-bar toolbar-row" role="group" aria-label="Filtros dos países">
              <SearchBox value={q} onChange={setQ} label="Buscar país" />
              <PillSelect label="Continente" value={g ?? ''} neutral="" onChange={(v) => go(v || null)} options={[{ value: '', label: 'Todos' }, ...conts.map((c) => ({ value: c.id, label: c.name }))]} />
              <PillSelect label="Status" value={status} neutral="" onChange={setStatus} options={[{ value: '', label: 'Todos' }, ...STATUS_ORDER.map((x) => ({ value: x, label: STATUS_LABELS[x] }))]} />
              <span className="text-xs text-muted">
                {s.started} de {s.total} iniciados
              </span>
            </div>
            <div className="es-conts">
              {shownConts.map((c) => {
                const list = countries.filter((t) => t.groupId === c.id && !t.parentId && (!status || t.status === status) && (!q.trim() || matchesQuery(t.title, q)))
                if ((q.trim() || status) && !list.length) return null
                const all = countries.filter((t) => t.groupId === c.id)
                return (
                  <section key={c.id} className="es-cont" style={{ '--c': c.color ?? STUDY_COLOR } as CSSProperties} aria-label={c.name}>
                    <header className="es-cont-h">
                      <button type="button" className="es-link" onClick={() => go(g === c.id ? null : c.id)}>
                        <b>{c.name}</b>
                      </button>
                      <span className="text-xs text-muted">
                        {all.length} · {all.filter((t) => isStarted(t.status)).length} iniciados
                      </span>
                      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar ${c.name}`} onClick={() => setGDlg(c)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </header>
                    <div className="es-cont-list">
                      {list.map((t) => (
                        <TopicChip key={t.id} topic={t} onOpen={() => openFull('estudo', t.id)} />
                      ))}
                    </div>
                  </section>
                )
              })}
            </div>
          </>
        )}
        {tab === 'acompanhamento' && <StudyProgress data={data} topics={countries} scope="paises" label="Países" />}
        {tab === 'acompanhamento' && <TopicTable data={data} actions={actions} topics={countries} opts={{ label: 'Acompanhamento dos países', showGroup: true, groupLabel: 'Continente' }} />}
        {tab === 'materiais' && <MaterialsOverview data={data} topics={countries} label="Países" />}
        {tab === 'fichario' && <Binder data={data} actions={actions} area="paises" />}
      </div>
      <GroupDialog group={gDlg} draft={null} onOpenChange={(o) => !o && setGDlg(null)} data={data} actions={actions} />
      <NewTopicDialog open={newT} onOpenChange={setNewT} data={data} actions={actions} area="paises" groups={conts} group={g ?? null} onCreated={(id) => openFull('estudo', id)} />
    </>
  )
}

/* =================== Fichário Geral, Biblioteca e Calendário =================== */

export function BinderPage() {
  const page = pageByKey('estudos-fichario')!
  const data = useStudyData()
  const actions = useStudyActions()
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <Binder data={data} actions={actions} />
      </div>
    </>
  )
}

export function StudyLibraryPage() {
  const page = pageByKey('estudos-biblioteca')!
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <StudyLibrary />
      </div>
    </>
  )
}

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

