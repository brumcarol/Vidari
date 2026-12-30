import { dailyReviewOf, useDiaryMirror } from './useDiaryMirror'
import { useRef, useState, type CSSProperties } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import type { TherapyEntry } from '@/domain/entities'
import { addDaysISO, localDayOf, todayISO, weekdayOfISO } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { journeyByKey } from './content/journeys'
import { REVIEW_TYPES, type ReviewType } from './content/tools'
import type { ReviewsSearch } from './search'
import { useDiaryData, useEntrySaver } from './data'
import { emotionColor, strongestByDay } from './emotion'
import { AutoArea, DiaryPage, useDeleteEntry } from './ui'
import { useReviewRoutine, type RoutineReview } from './reviewRoutine'
import { CountChips, PillSelect } from '../common/Toolbar'
import { cn } from '@/lib/cn'
import { toneAt } from '../common/tones'


const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** O período de uma revisão nova (o dia, a semana de segunda a domingo, o mês ou a jornada). */
export function reviewTitle(type: ReviewType, today: string, journey?: string): string {
  if (type === 'diaria') return dm(today)
  if (type === 'semanal') {
    const monday = addDaysISO(today, -((weekdayOfISO(today) + 6) % 7))
    return `semana de ${dm(monday)} a ${dm(addDaysISO(monday, 6))}`
  }
  if (type === 'mensal') return `${MONTHS[Number(today.slice(5, 7)) - 1]} de ${today.slice(0, 4)}`
  return journeyByKey(journey ?? '')?.title ?? 'jornada'
}

/** As cores das emoções registradas no período da revisão (o dia, a semana ou o mês), para a faixa do cartão. */
function reviewColors(r: TherapyEntry, entries: TherapyEntry[]): string[] {
  const day = localDayOf(r.at)
  const monday = addDaysISO(day, -((weekdayOfISO(day) + 6) % 7))
  const [from, to] = r.data?.type === 'semanal' ? [monday, addDaysISO(monday, 6)] : r.data?.type === 'mensal' ? [`${day.slice(0, 7)}-01`, `${day.slice(0, 7)}-31`] : [day, day]
  return [...strongestByDay(entries)]
    .filter(([d]) => d >= from && d <= to)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, m]) => emotionColor(m.emotion))
}

/** Diário › Revisões: diária, semanal, mensal e por jornada. Opcionais; as anteriores ficam para reler. */
export function ReviewsPage() {
  const search = useSearch({ strict: false }) as ReviewsSearch
  const navigate = useNavigate()
  const data = useDiaryData()
  const del = useDeleteEntry()
  const reviews = data.entries.filter((e) => e.kind === 'revisao').sort((a, b) => b.at.localeCompare(a.at))
  const opened = search.abrir ? reviews.find((r) => r.id === search.abrir) : undefined
  const started = data.journeys.map((j) => journeyByKey(j.journey)).filter((m) => !!m)
  const rr = useReviewRoutine()
  const pendingJourneys = data.journeys.filter((j) => rr.journeyTask(j.journey)?.status === 'pendente').length
  const [type, setType] = useState<ReviewType | ''>('')
  const [journey, setJourney] = useState('')
  const journeys = [...new Set(reviews.map((r) => r.data?.journey as string | undefined).filter((k): k is string => !!k))]
  const shown = reviews.filter((r) => (!type || r.data?.type === type) && (!journey || r.data?.journey === journey))
  const go = (s: ReviewsSearch) => void navigate({ to: '/palavras/diario/revisoes' as never, search: s as never })
  return (
    <DiaryPage pageKey="diario-revisoes" wide>
      <p className="dt-hint m-0">Opcionais. Nada depende delas. As anteriores ficam guardadas para reler.</p>
      <div className="dt-review-types">
        {REVIEW_TYPES.map((r, i) => (
          <div key={r.key} className="dt-review" style={{ '--c': toneAt([0, 1, 2, 4][i] ?? 0) } as CSSProperties} aria-label={`Revisão ${r.label.toLowerCase()}`} aria-current={search.tipo === r.key && !opened ? 'true' : undefined}>
            <b>{r.key === 'jornada' ? 'Por jornada' : r.label}</b>
            <span className="text-sm">{r.desc}</span>
            {r.key === 'jornada' ? (
              <span className="dt-hint">Quando você conclui uma jornada, a revisão dela vira uma pendência (para hoje), até ser feita.{pendingJourneys ? ` Agora: ${pendingJourneys} para fazer.` : ''}</span>
            ) : (
              <ReviewSchedulePicker type={r.key} rr={rr} />
            )}
            <button type="button" className="btn btn-secondary btn-sm self-start" onClick={() => go({ tipo: r.key, ...(r.key === 'jornada' && search.j ? { j: search.j } : {}) })}>
              Fazer agora
            </button>
          </div>
        ))}
      </div>

      {opened ? (
        <ReviewForm key={opened.id} type={(opened.data?.type as ReviewType) ?? 'diaria'} entry={opened} onClose={() => go({})} />
      ) : search.tipo && data.loading ? null : search.tipo ? (
        search.tipo === 'jornada' && !search.j ? (
          <section className="card dt-form" aria-label="Escolher a jornada">
            <h2 className="dt-h2">Revisão por jornada</h2>
            {started.length ? (
              <div className="flex flex-wrap gap-2">
                {started.map((m) => (
                  <button key={m.key} type="button" className="dt-chip" onClick={() => go({ tipo: 'jornada', j: m.key })}>
                    {m.title}
                  </button>
                ))}
              </div>
            ) : (
              <p className="m-0 text-sm text-muted">Comece uma jornada para poder fazer a revisão dela.</p>
            )}
          </section>
        ) : (
          <ReviewForm key={`${search.tipo}:${search.j ?? ''}`} type={search.tipo} journey={search.j} entry={search.tipo === 'diaria' ? dailyReviewOf(reviews, todayISO()) : undefined} onClose={() => go({})} />
        )
      ) : null}

      <section className="flex flex-col gap-3" aria-labelledby="dt-prev">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 id="dt-prev" className="dt-h2">
            Revisões anteriores
          </h2>
          {reviews.length > 0 && (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar as revisões">
              <CountChips label="Tipo" value={type} options={[{ value: '' as ReviewType | '', label: 'Todas', n: reviews.length }, ...REVIEW_TYPES.map((r) => ({ value: r.key as ReviewType | '', label: r.label, n: reviews.filter((x) => x.data?.type === r.key).length }))]} onChange={(v) => (setType(v), setJourney(''))} />
              {type === 'jornada' && journeys.length > 0 && <PillSelect label="Jornada" value={journey} neutral="" onChange={setJourney} options={[{ value: '', label: 'todas' }, ...journeys.map((k) => ({ value: k, label: journeyByKey(k)?.title ?? k }))]} />}
            </div>
          )}
        </div>
        {shown.length ? (
          <ul className="dt-revs">
            {shown.map((r) => {
              const i = REVIEW_TYPES.findIndex((x) => x.key === r.data?.type)
              const said = Object.values((r.data?.answers ?? {}) as Record<string, { a: string }>).filter((x) => x.a?.trim())
              const colors = reviewColors(r, data.entries)
              return (
                <li key={r.id} style={{ '--c': toneAt([0, 1, 2, 4][i] ?? 0) } as CSSProperties}>
                  <button type="button" className="dt-rev" onClick={() => go({ abrir: r.id })}>
                    <span className="dt-rev-fx" aria-hidden>
                      {(colors.length ? colors : ['var(--c)']).map((c, k) => (
                        <i key={k} style={{ background: c }} />
                      ))}
                    </span>
                    <small>{i < 0 ? 'Revisão' : i === 3 ? 'Por jornada' : REVIEW_TYPES[i]!.label}</small>
                    <b>{r.title}</b>
                    {said[0] && <q>{said[0].a.trim()}</q>}
                    <span className="dt-rev-go">reler ›</span>
                  </button>
                  <button type="button" className="dt-icon" aria-label="Excluir revisão" onClick={() => del(r, 'esta revisão') && opened?.id === r.id && go({})}>
                    <Trash2 aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted">{reviews.length ? 'Nenhuma revisão com este filtro.' : 'Nenhuma revisão feita ainda.'}</p>
        )}
      </section>
    </DiaryPage>
  )
}

function ReviewForm({ type, journey, entry, onClose }: { type: ReviewType; journey?: string; entry?: TherapyEntry; onClose: () => void }) {
  const saver = useEntrySaver()
  const rr = useReviewRoutine()
  const def = REVIEW_TYPES.find((r) => r.key === type)!
  const id = useRef<string | null>(entry?.id ?? null)
  const answers = useRef<Record<string, { q: string; a: string }>>({ ...((entry?.data?.answers ?? {}) as Record<string, { q: string; a: string }>) })
  const title = entry?.title ?? reviewTitle(type, todayISO(), journey)
  const jKey = (entry?.data?.journey as string | undefined) ?? journey
  const mirror = useDiaryMirror()
  const save = (k: string, q: string, a: string) => {
    if (type === 'diaria') mirror.fromTherapy(entry ? (entry.day ?? localDayOf(entry.at)) : todayISO(), q, a, answers.current[k]?.a)
    answers.current[k] = { q, a }
    const data = { type, ...(jKey ? { journey: jKey } : {}), answers: { ...answers.current } }
    if (id.current) saver.update(id.current, { data })
    else if (a.trim()) id.current = saver.create('revisao', { title, at: nowISO(), data })
    // a revisão da jornada foi feita: a pendência dela fica concluída
    if (type === 'jornada' && jKey && a.trim()) rr.onJourneyReviewed(jKey)
  }
  return (
    <section className="card dt-form" aria-label={`Revisão ${def.label.toLowerCase()}`}>
      <div className="flex flex-wrap items-baseline gap-2">
        <h2 className="dt-h2 flex-1">
          Revisão {def.label.toLowerCase()} · {title}
        </h2>
        <button type="button" className="dt-ghost is-sm" onClick={onClose}>
          Fechar
        </button>
      </div>
      {def.questions.map((q, i) => (
        <AutoArea key={i} label={q} value={answers.current[`r${i}`]?.a ?? ''} onSave={(v) => save(`r${i}`, q, v)} rows={4} />
      ))}
      <span className="dt-hint">Salva sozinha. Responda só o que quiser.</span>
    </section>
  )
}

const TIMES = Array.from({ length: 36 }, (_, i) => `${String(6 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** "Na Rotina" (liga e desliga a atividade da rotina) e o dia/horário dela. */
function ReviewSchedulePicker({ type, rr }: { type: RoutineReview; rr: ReturnType<typeof useReviewRoutine> }) {
  const on = !!rr.blockOf(type)
  const s = rr.value.schedule[type]
  const times = TIMES.includes(s.time) ? TIMES : [...TIMES, s.time].sort()
  return (
    <div className="flex flex-col gap-2">
      <button type="button" role="switch" aria-checked={on} className={cn('ct-switch dt-switch', !on && 'is-off')} aria-label={`Revisão ${REVIEW_TYPES.find((r) => r.key === type)!.label.toLowerCase()} na Rotina`} onClick={() => rr.setOn(type, !on)}>
        <i aria-hidden />
        {on ? 'na Rotina e no Calendário' : 'fora da Rotina'}
      </button>
      <div className="flex flex-wrap gap-1.5">
        {type === 'semanal' && <PillSelect label="Dia" value={String(s.weekday ?? 0)} onChange={(v) => rr.setSchedule(type, { weekday: Number(v) })} options={WEEKDAYS.map((w, i) => ({ value: String(i), label: w }))} />}
        {type === 'mensal' && <PillSelect label="Dia" value={String(s.monthDay ?? 31)} onChange={(v) => rr.setSchedule(type, { monthDay: Number(v) })} options={[{ value: '31', label: 'último do mês' }, ...Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: `dia ${i + 1}` }))]} />}
        <PillSelect label={type === 'diaria' ? 'Todo dia às' : 'Às'} value={s.time} onChange={(v) => rr.setSchedule(type, { time: v })} options={times.map((t) => ({ value: t, label: t }))} />
      </div>
    </div>
  )
}
