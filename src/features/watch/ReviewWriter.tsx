import { useEffect, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { Review } from '@/domain/entities'
import { aspectsFor, CUSTOM_PREFIX, FEELINGS, stepsFor, type Question } from '@/domain/review-questions'
import { findReview, type ReviewRef } from '@/domain/watch'
import { cn } from '@/lib/cn'
import { Poster, StarInput } from './parts'

export interface WriterTarget {
  ref: ReviewRef
  label: string
  kindLabel: string
  poster?: string | null
  /** quando terminou (vai junto na avaliação) */
  finishedOn?: string | null
  /** o título cuja nota acompanha a desta avaliação (filme ou série inteira) */
  ratingTitleId?: string | null
  /** o livro cuja nota acompanha a desta avaliação */
  ratingBookId?: string | null
}

/** A escrita guiada: abre em passos, salva sozinha e pode parar e continuar depois. */
export function ReviewWriter({ target, onClose }: { target: WriterTarget | null; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()} title={target?.label ?? ''} eyebrow={target ? `Avaliação · ${target.kindLabel}` : undefined}>
      {target && <Writer key={JSON.stringify(target.ref)} target={target} onClose={onClose} />}
    </Dialog>
  )
}

type Draft = Pick<Review, 'answers' | 'feelings' | 'rating' | 'aspects'>

function Writer({ target, onClose }: { target: WriterTarget; onClose: () => void }) {
  const reviews = useCollection('reviews').data ?? []
  const insert = useInsert('reviews')
  const update = useUpdate('reviews')
  const remove = useRemove('reviews')
  const updateTitle = useUpdate('titles')
  const updateBook = useUpdate('books')
  const existing = findReview(reviews, target.ref)
  const idRef = useRef<string | null>(existing?.id ?? null)
  const statusRef = useRef<Review['status']>(existing?.status ?? 'rascunho')
  const [draft, setDraft] = useState<Draft>({ answers: existing?.answers ?? {}, feelings: existing?.feelings ?? [], rating: existing?.rating ?? null, aspects: existing?.aspects ?? {} })
  const [step, setStep] = useState(0)
  const [saved, setSaved] = useState<boolean | null>(null)
  const dirty = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const steps = stepsFor(target.ref.targetType)
  const last = step === steps.length - 1

  const persist = (d: Draft, status: Review['status'] = statusRef.current) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    dirty.current = false
    statusRef.current = status
    const data = { ...d, status, finishedOn: target.finishedOn ?? null }
    if (idRef.current) update.mutate({ id: idRef.current, patch: data })
    else idRef.current = insert.mutate({ targetType: target.ref.targetType, targetId: target.ref.targetId, season: target.ref.season ?? null, episode: target.ref.episode ?? null, links: [], ...data })
    if (target.ratingTitleId && status === 'feita') updateTitle.mutate({ id: target.ratingTitleId, patch: { rating: d.rating ?? null } })
    if (target.ratingBookId && status === 'feita') updateBook.mutate({ id: target.ratingBookId, patch: { rating: d.rating ?? null } })
    setSaved(true)
  }
  const draftRef = useRef(draft)
  draftRef.current = draft
  // ao fechar, salva o que faltou
  useEffect(
    () => () => {
      if (dirty.current) persist(draftRef.current)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const change = (p: Partial<Draft>) => {
    const d = { ...draft, ...p }
    setDraft(d)
    setSaved(false)
    dirty.current = true
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => persist(draftRef.current), 700)
  }
  const answer = (id: string, v: string) => change({ answers: { ...draft.answers, [id]: v } })

  const finish = () => {
    persist(draft, 'feita')
    onClose()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Poster src={target.poster} title={target.label} className="poster-sm" />
        <div className="min-w-0 text-sm text-muted">
          {existing?.status === 'feita' ? 'Avaliação pronta: você pode mudar o que quiser.' : 'Responda o que quiser e pule o resto. Fica salvo sozinho, dá para parar e continuar depois.'}
        </div>
      </div>
      <ol className="writer-steps" aria-label="Passos">
        {steps.map((s, i) => (
          <li key={s.key}>
            <button type="button" className={cn('writer-step', i === step && 'is-on', i < step && 'is-done')} aria-current={i === step ? 'step' : undefined} aria-label={`Passo ${i + 1}: ${s.label}`} onClick={() => setStep(i)}>
              <span className="writer-step-n">{i + 1}</span>
              <span className="writer-step-label">{s.label}</span>
            </button>
          </li>
        ))}
      </ol>

      <section className="flex flex-col gap-3" aria-label={steps[step]!.label}>
        {steps[step]!.questions.map((q) => (
          <QuestionBox key={q.id} q={q} draft={draft} target={target} onAnswer={answer} onChange={change} />
        ))}
        {steps[step]!.key === 'detalhes' && <CustomQuestions answers={draft.answers} onChange={(answers) => change({ answers })} />}
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto text-xs text-muted" aria-live="polite">
          {saved === null ? '' : saved ? 'Salvo' : 'Salvando…'}
        </span>
        {existing && (
          <Button
            variant="ghost"
            onClick={() => {
              dirty.current = false
              if (timer.current) clearTimeout(timer.current)
              remove.mutate(existing, 'Avaliação excluída')
              onClose()
            }}
          >
            Excluir
          </Button>
        )}
        {step > 0 && (
          <Button variant="secondary" onClick={() => setStep(step - 1)}>
            ← Voltar
          </Button>
        )}
        {last ? <Button onClick={finish}>Concluir avaliação</Button> : <Button onClick={() => setStep(step + 1)}>Próximo passo →</Button>}
      </div>
    </div>
  )
}

function QuestionBox({ q, draft, target, onAnswer, onChange }: { q: Question; draft: Draft; target: WriterTarget; onAnswer: (id: string, v: string) => void; onChange: (p: Partial<Draft>) => void }) {
  const [feeling, setFeeling] = useState('')
  const id = `q-${q.id}`
  return (
    <div className="writer-q">
      <label className="writer-q-label" htmlFor={['short', 'long'].includes(q.type) ? id : undefined} id={`${id}-l`}>
        {q.label}
      </label>
      {q.type === 'short' && <input id={id} className="input" value={draft.answers[q.id] ?? ''} placeholder={q.placeholder ?? 'Escreva aqui…'} maxLength={500} onChange={(e) => onAnswer(q.id, e.target.value)} />}
      {q.type === 'long' && <textarea id={id} className="input min-h-[4.5rem]" value={draft.answers[q.id] ?? ''} placeholder={q.placeholder ?? 'Escreva aqui…'} maxLength={8000} onChange={(e) => onAnswer(q.id, e.target.value)} />}
      {q.type === 'choice' && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby={`${id}-l`}>
          {q.options!.map((o) => (
            <button key={o} type="button" className="chip" aria-pressed={draft.answers[q.id] === o} onClick={() => onAnswer(q.id, draft.answers[q.id] === o ? '' : o)}>
              {o}
            </button>
          ))}
        </div>
      )}
      {q.type === 'feelings' && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-labelledby={`${id}-l`}>
          {[...FEELINGS, ...draft.feelings.filter((f) => !FEELINGS.includes(f))].map((f) => (
            <button key={f} type="button" className="chip" aria-pressed={draft.feelings.includes(f)} onClick={() => onChange({ feelings: draft.feelings.includes(f) ? draft.feelings.filter((x) => x !== f) : [...draft.feelings, f] })}>
              {f}
            </button>
          ))}
          <input
            className="input input-sm w-32"
            aria-label="Outro sentimento"
            placeholder="+ sentimento"
            value={feeling}
            maxLength={60}
            onChange={(e) => setFeeling(e.target.value)}
            onKeyDown={(e) => {
              const f = feeling.trim().toLowerCase()
              if (e.key === 'Enter' && f) {
                e.preventDefault()
                if (!draft.feelings.includes(f)) onChange({ feelings: [...draft.feelings, f] })
                setFeeling('')
              }
            }}
          />
        </div>
      )}
      {q.type === 'rating' && <StarInput value={draft.rating} onChange={(rating) => onChange({ rating })} label={q.label} />}
      {q.type === 'aspects' && (
        <div className="writer-aspects">
          {aspectsFor(target.ref.targetType).map((a) => (
            <div key={a.id} className="contents">
              <span className="text-sm">{a.label}</span>
              <StarInput
                size="sm"
                label={`Nota de ${a.label.toLowerCase()}`}
                value={draft.aspects[a.id] ?? null}
                onChange={(v) => {
                  const next = { ...draft.aspects }
                  if (v) next[a.id] = v
                  else delete next[a.id]
                  onChange({ aspects: next })
                }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** As perguntas criadas por ela (ficam só nesta avaliação). */
function CustomQuestions({ answers, onChange }: { answers: Record<string, string>; onChange: (a: Record<string, string>) => void }) {
  const [q, setQ] = useState('')
  const mine = Object.keys(answers).filter((k) => k.startsWith(CUSTOM_PREFIX))
  const add = () => {
    const t = q.trim().slice(0, 200)
    if (!t || answers[CUSTOM_PREFIX + t] !== undefined) return
    onChange({ ...answers, [CUSTOM_PREFIX + t]: '' })
    setQ('')
  }
  return (
    <>
      {mine.map((k) => (
        <div key={k} className="writer-q">
          <div className="flex items-center gap-2">
            <label className="writer-q-label flex-1" htmlFor={`cq-${k}`}>
              {k.slice(CUSTOM_PREFIX.length)}
            </label>
            <button
              type="button"
              className="icon-btn icon-btn-sm"
              aria-label={`Tirar a pergunta ${k.slice(CUSTOM_PREFIX.length)}`}
              onClick={() => {
                const next = { ...answers }
                delete next[k]
                onChange(next)
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <textarea id={`cq-${k}`} className="input min-h-[3.5rem]" value={answers[k] ?? ''} maxLength={8000} placeholder="Escreva aqui…" onChange={(e) => onChange({ ...answers, [k]: e.target.value })} />
        </div>
      ))}
      <div className="flex items-center gap-2">
        <input
          className="input input-sm min-w-0 flex-1"
          aria-label="Criar uma pergunta sua"
          placeholder="Criar uma pergunta sua…"
          value={q}
          maxLength={200}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
        />
        <Button variant="ghost" size="sm" onClick={add} disabled={!q.trim()}>
          <Plus /> Pergunta
        </Button>
      </div>
    </>
  )
}
