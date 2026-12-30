import { reviewOf } from '@/domain/study-review'
import { PendingCard } from '../common/PageBlocks'
import { BlockIcon } from '../common/Blocks'
import { CoverStrip } from './PageCover'
import { useMemo, useState, type CSSProperties } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { CalendarCheck, ChartNoAxesColumn, FileText, History, Play, RotateCcw, TrendingUp } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import type { CalendarEvent, StudyArea, StudyTopic } from '@/domain/entities'
import { eventsOn } from '@/domain/day'
import { AREA_LABELS, AREA_PATHS, binderEntries, countryTopics, languageTopics, topicPath, topicStats } from '@/domain/studies'
import { isResearch } from '@/domain/research'
import { hoursLabel, minutesByDay } from '@/domain/study-progress'
import { addDaysISO, startOfWeekISO, todayISO, weekdayOfISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { useOpenFullItem } from '../item/useOpenItem'
import { useStudyActions, useStudyData, type StudyData } from './data'
import { fichaColor, fichaGlyph } from './Fichario'
import { AREA_TAB_COLORS, updatedLabel, WRAP } from './parts'
import { ResearchCard } from './Research'
import { DayList, StudySessionDialog, useStudySessions } from './StudyCalendar'

const LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** O que falta no tópico e quanto já andou (começar, estudar, fazer exercícios, revisar). */
function stepOf(t: StudyTopic) {
  const steps = [t.studied, t.exercised, t.reviewed]
  const missing = !t.studied ? 'Falta estudar.' : !t.exercised ? 'Falta fazer os exercícios.' : !t.reviewed ? 'Falta revisar.' : 'Falta marcar como concluído.'
  return { pct: Math.round(((1 + steps.filter(Boolean).length) / 4) * 100), missing }
}

/** Principal de Estudos (27/12, prévia aprovada): as partes, de onde parou, hoje, a semana, as últimas páginas, o que revisar e quanto já andou. */
export function StudiesHome() {
  const page = pageByKey('estudos')!
  const data = useStudyData()
  const { sessions, logs } = useStudySessions()
  const [dlg, setDlg] = useState<{ event: CalendarEvent | null } | null>(null)
  const today = todayISO()
  const todays = eventsOn(sessions, today)
  const notes = useMemo(() => binderEntries(data.groups, data.topics, data.notes), [data.groups, data.topics, data.notes])
  const byArea = (a: StudyArea) => (a === 'paises' ? countryTopics(data.topics) : data.topics.filter((t) => t.area === a))
  const langs = data.groups.filter((g) => g.kind === 'idioma')
  const doneToday = todays.filter((e) => logs.some((l) => l.eventId === e.id && l.date === today && l.done && !l.deletedAt)).length
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
  // o último em que ela mexeu, entre os que estão em andamento
  const touched = (t: StudyTopic) => {
    const n = data.noteOf.get(t.id)?.updatedAt ?? ''
    return n > t.updatedAt ? n : t.updatedAt
  }
  const current = data.topics.filter((t) => t.status === 'em_andamento' || t.status === 'ja_iniciei').sort((a, b) => touched(b).localeCompare(touched(a)))[0]
  return (
    <>
      <PageHeader page={page} />
      <div className={WRAP}>
        <SubpageHub
          parent="estudos"
          label="Partes de Estudos"
          hide={['estudos-materiais']}
          info={{
            'estudos-idiomas': count(langs.length, 'idioma', 'idiomas'),
            'estudos-pessoais': count(byArea('pessoais').length, 'tópico', 'tópicos'),
            'estudos-curiosidades': count(byArea('curiosidades').length, 'tópico', 'tópicos'),
            'estudos-paises': count(byArea('paises').length, 'país', 'países'),
            'estudos-fichario': count(notes.length, 'página', 'páginas'),
            'estudos-biblioteca': 'livros e materiais',
            'estudos-calendario': todays.length ? `hoje: ${doneToday} de ${todays.length}` : 'nada hoje',
          }}
        />
        {current && <Continue t={current} data={data} />}
        <div className="esh-three">
          <section className="card" aria-label="Hoje">
            <div className="esh-head">
              <BlockIcon icon={CalendarCheck} color="#6b4c9a" />
              <h2>Hoje</h2>
              <button type="button" className="esh-link" onClick={() => setDlg({ event: null })}>
                Marcar sessão
              </button>
            </div>
            <DayList iso={today} sessions={todays} logs={logs} data={data} onOpen={(e) => setDlg({ event: e })} empty="Nenhuma sessão de estudo hoje." />
          </section>
          <PendingCard area="estudos" />
          <WeekBars byDay={minutesByDay(sessions, logs)} today={today} />
        </div>
        <div className="esh-two">
          <ResearchCard data={data} />
          <ToReview data={data} today={today} />
          <section className="card" aria-label="Quanto já andei">
            <div className="esh-head">
              <BlockIcon icon={TrendingUp} color="#2f7a55" />
              <h2>Quanto já andei</h2>
            </div>
            <ul className="esh-bars">
              {[
                ...langs.map((l) => ({ key: l.id, label: l.name, s: topicStats(languageTopics(l, data.groups, data.topics)), color: l.color ?? AREA_TAB_COLORS.idiomas, to: AREA_PATHS.idiomas, g: l.id as string | undefined })).filter((r, i) => r.s.started > 0 || i === 0),
                ...(['pessoais', 'curiosidades', 'paises'] as StudyArea[]).map((a) => ({ key: a, label: AREA_LABELS[a], s: topicStats(byArea(a).filter((t) => !isResearch(t))), color: AREA_TAB_COLORS[a], to: AREA_PATHS[a], g: undefined as string | undefined })),
              ].map((r) => (
                <li key={r.key} style={{ '--c': r.color } as CSSProperties}>
                  <Link to={r.to as never} search={(r.g ? { g: r.g } : {}) as never}>
                    <span>{r.label}</span>
                    <span>
                      {r.s.done} de {r.s.total}
                    </span>
                    <i aria-hidden>
                      <u style={{ width: `${r.s.total ? (r.s.done / r.s.total) * 100 : 0}%` }} />
                    </i>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <LastPages data={data} entries={notes.slice(0, 5)} />
      </div>
      <StudySessionDialog open={!!dlg} onOpenChange={(o) => !o && setDlg(null)} event={dlg?.event ?? null} draft={dlg && !dlg.event ? { date: today } : null} occurrence={today} />
    </>
  )
}

function Continue({ t, data }: { t: StudyTopic; data: StudyData }) {
  const openFull = useOpenFullItem()
  const navigate = useNavigate()
  const { pct, missing } = stepOf(t)
  const where = topicPath(t, data.groups, data.topics).map((p) => p.label).filter((l) => l !== t.title).join(', ')
  return (
    <section className="esh-go" aria-label="Continue de onde parou" style={{ '--c': fichaColor(data, t) } as CSSProperties}>
      <span className="esh-go-pic" aria-hidden>
        {fichaGlyph(data, t)}
      </span>
      <div>
        <small>Continue de onde parou</small>
        <h2>{t.title}</h2>
        <p>
          {where}. {missing}
        </p>
        <span className="esh-go-bar" role="img" aria-label={`${pct}% do caminho deste tópico`}>
          <u style={{ width: `${pct}%` }} />
        </span>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => navigate({ to: '/pilares/estudos/caderno/$id', params: { id: t.id } } as never)}>
            <Play /> Estudar agora
          </Button>
          <Button onClick={() => openFull('estudo', t.id)}>Abrir a página</Button>
        </div>
      </div>
    </section>
  )
}

/** Os minutos estudados em cada dia desta semana (só sessões marcadas como feitas). */
function WeekBars({ byDay, today }: { byDay: Map<string, number>; today: string }) {
  const start = startOfWeekISO(today)
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i)).map((iso) => ({ iso, min: byDay.get(iso) ?? 0 }))
  const max = Math.max(60, ...days.map((d) => d.min))
  const total = days.reduce((s, d) => s + d.min, 0)
  const n = days.filter((d) => d.min).length
  return (
    <section className="card" aria-label="Minha semana">
      <div className="esh-head">
        <BlockIcon icon={ChartNoAxesColumn} color="#3f6799" />
              <h2>Minha semana</h2>
        <Link to={'/pilares/estudos/calendario' as never} className="esh-link">
          Calendário
        </Link>
      </div>
      <ul className="esh-week">
        {days.map((d) => (
          <li key={d.iso} className={cn(d.iso === today && 'is-today', !d.min && 'is-zero')} aria-label={`${WEEKDAYS[weekdayOfISO(d.iso)]}: ${d.min ? hoursLabel(d.min) : 'nada'}`}>
            <i aria-hidden style={{ height: `${Math.max(4, (d.min / max) * 68)}px` }} />
            <b aria-hidden>{LETTERS[weekdayOfISO(d.iso)]}</b>
            <small aria-hidden>{d.min || ''}</small>
          </li>
        ))}
      </ul>
      <p className="esh-note">{total ? `${hoursLabel(total)} estudados, em ${n === 1 ? '1 dia' : `${n} dias`}` : 'Marque uma sessão como feita e os minutos aparecem aqui.'}</p>
    </section>
  )
}

function LastPages({ data, entries }: { data: StudyData; entries: ReturnType<typeof binderEntries> }) {
  return (
    <section className="card" aria-label="Últimas páginas do fichário">
      <div className="esh-head">
        <BlockIcon icon={FileText} color="#805a43" />
              <h2>Últimas páginas do fichário</h2>
        <Link to={'/pilares/estudos/fichario' as never} className="esh-link">
          Abrir o fichário
        </Link>
      </div>
      {entries.length === 0 ? (
        <p className="item-empty">O que você escrever nos tópicos aparece aqui.</p>
      ) : (
        <ul className="esh-pages">
          {entries.map((e) => (
            <li key={e.note.id} style={{ '--c': fichaColor(data, e.topic) } as CSSProperties}>
              <Link to={'/pilares/estudos/fichario' as never} search={{ a: e.topic.area, t: e.topic.id } as never}>
                <CoverStrip page={e.note.page} seed={e.topic.id} />
                <span aria-hidden>{fichaGlyph(data, e.topic)}</span>
                <b>{e.topic.title}</b>
                <small>{updatedLabel(e.updatedAt)}</small>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** O que já foi estudado, na data de revisar: uma semana depois, depois um mês e três meses (31/12). */
function ToReview({ data, today }: { data: StudyData; today: string }) {
  const actions = useStudyActions()
  const openFull = useOpenFullItem()
  const [all, setAll] = useState(false)
  const list = data.topics
    .flatMap((t) => reviewOf(t, today) ?? [])
    .sort((a, b) => a.due.localeCompare(b.due))
  const when = (r: { due: string; round: number }) => {
    const d = Math.round((Date.parse(r.due) - Date.parse(today)) / 864e5)
    return `${r.round ? `${r.round + 1}ª revisão` : 'revisar'} ${d <= 0 ? 'hoje' : d === 1 ? 'amanhã' : `em ${d} dias`}`
  }
  return (
    <section className="card" aria-label="Para revisar">
      <div className="esh-head">
        <BlockIcon icon={History} color="#a8335f" />
              <h2>Para revisar</h2>
        {list.length > 4 && (
          <button type="button" className="esh-link" onClick={() => setAll(!all)}>
            {all ? 'Ver menos' : `Ver todos (${list.length})`}
          </button>
        )}
      </div>
      {list.length === 0 ? (
        <p className="item-empty">Nada para revisar. O que você marcar como estudado aparece aqui uma semana depois, e volta em um mês e em três.</p>
      ) : (
        <ul className="esh-rev">
          {(all ? list : list.slice(0, 4)).map((r) => ({ r, t: r.t })).map(({ r, t }) => (
            <li key={t.id}>
              <span className="esh-rev-ic" aria-hidden>
                <RotateCcw />
              </span>
              <button type="button" className="esh-rev-t" onClick={() => openFull('estudo', t.id)}>
                <b>{t.title}</b>
                <small>{when(r)}</small>
              </button>
              <Button size="sm" variant="secondary" aria-label={`Revisei: ${t.title}`} onClick={() => actions.reviewed(t)}>
                Revisei
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
