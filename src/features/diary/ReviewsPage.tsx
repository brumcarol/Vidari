import { useRef } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import type { TherapyEntry } from '@/domain/entities'
import { addDaysISO, todayISO, weekdayOfISO } from '@/lib/format'
import { nowISO } from '@/lib/id'
import { journeyByKey } from './content/journeys'
import { REVIEW_TYPES, type ReviewType } from './content/tools'
import { useDiaryData, useEntrySaver, whenShort } from './data'
import { AutoArea, DiaryPage, useDeleteEntry } from './ui'

export type ReviewsSearch = { tipo?: ReviewType; j?: string; abrir?: string }
export const validateReviewsSearch = (s: Record<string, unknown>): ReviewsSearch => ({
  ...(REVIEW_TYPES.some((r) => r.key === s.tipo) ? { tipo: s.tipo as ReviewType } : {}),
  ...(typeof s.j === 'string' && journeyByKey(s.j) ? { j: s.j } : {}),
  ...(typeof s.abrir === 'string' ? { abrir: s.abrir } : {}),
})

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

/** Diário › Revisões: diária, semanal, mensal e por jornada. Opcionais; as anteriores ficam para reler. */
export function ReviewsPage() {
  const search = useSearch({ strict: false }) as ReviewsSearch
  const navigate = useNavigate()
  const data = useDiaryData()
  const del = useDeleteEntry()
  const reviews = data.entries.filter((e) => e.kind === 'revisao').sort((a, b) => b.at.localeCompare(a.at))
  const opened = search.abrir ? reviews.find((r) => r.id === search.abrir) : undefined
  const started = data.journeys.map((j) => journeyByKey(j.journey)).filter((m) => !!m)
  const go = (s: ReviewsSearch) => void navigate({ to: '/palavras/diario/revisoes' as never, search: s as never })
  return (
    <DiaryPage pageKey="diario-revisoes" wide>
      <p className="dt-hint m-0">Opcionais. Nada depende delas. As anteriores ficam guardadas para reler.</p>
      <div className="dt-review-types">
        {REVIEW_TYPES.map((r) => (
          <div key={r.key} className="card dt-box" aria-current={search.tipo === r.key && !opened ? 'true' : undefined}>
            <b>{r.label}</b>
            <span className="text-sm text-muted">{r.desc}</span>
            <button type="button" className="dt-ghost is-sm mt-auto self-start" onClick={() => go({ tipo: r.key, ...(r.key === 'jornada' && search.j ? { j: search.j } : {}) })}>
              Fazer agora
            </button>
          </div>
        ))}
      </div>

      {opened ? (
        <ReviewForm key={opened.id} type={(opened.data?.type as ReviewType) ?? 'diaria'} entry={opened} onClose={() => go({})} />
      ) : search.tipo ? (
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
          <ReviewForm key={`${search.tipo}:${search.j ?? ''}`} type={search.tipo} journey={search.j} onClose={() => go({})} />
        )
      ) : null}

      <section className="card dt-form" aria-labelledby="dt-prev">
        <h2 id="dt-prev" className="dt-h2">
          Revisões anteriores
        </h2>
        {reviews.length ? (
          <ul className="dt-records">
            {reviews.map((r) => {
              const t = REVIEW_TYPES.find((x) => x.key === r.data?.type)
              const n = Object.values((r.data?.answers ?? {}) as Record<string, { a: string }>).filter((x) => x.a?.trim()).length
              return (
                <li key={r.id}>
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => go({ abrir: r.id })}>
                    <b>
                      {t?.label ?? 'Revisão'} · {r.title}
                    </b>
                    <span className="block text-xs text-muted">
                      {whenShort(r.at)} · {n} {n === 1 ? 'resposta' : 'respostas'}
                    </span>
                  </button>
                  <button type="button" className="dt-icon" aria-label="Excluir revisão" onClick={() => del(r, 'esta revisão') && opened?.id === r.id && go({})}>
                    <Trash2 aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted">Nenhuma revisão feita ainda.</p>
        )}
      </section>
    </DiaryPage>
  )
}

function ReviewForm({ type, journey, entry, onClose }: { type: ReviewType; journey?: string; entry?: TherapyEntry; onClose: () => void }) {
  const saver = useEntrySaver()
  const def = REVIEW_TYPES.find((r) => r.key === type)!
  const id = useRef<string | null>(entry?.id ?? null)
  const answers = useRef<Record<string, { q: string; a: string }>>({ ...((entry?.data?.answers ?? {}) as Record<string, { q: string; a: string }>) })
  const title = entry?.title ?? reviewTitle(type, todayISO(), journey)
  const jKey = (entry?.data?.journey as string | undefined) ?? journey
  const save = (k: string, q: string, a: string) => {
    answers.current[k] = { q, a }
    const data = { type, ...(jKey ? { journey: jKey } : {}), answers: { ...answers.current } }
    if (id.current) saver.update(id.current, { data })
    else if (a.trim()) id.current = saver.create('revisao', { title, at: nowISO(), data })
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
