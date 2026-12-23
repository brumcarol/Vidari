import { useEffect, useRef, useState } from 'react'
import { EyeOff, Link2, Plus, X } from 'lucide-react'
import { Button, Dialog, PillGroup } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { Review, ReviewLink, ReviewTarget } from '@/domain/entities'
import { aspectsFor, CUSTOM_PREFIX, FEELINGS, groupOf, joinMulti, PLACE_FEELINGS, splitMulti, stepsFor, toggleMulti, type Question } from '@/domain/review-questions'
import { LinkChips, LinkPicker } from '../reviews/MeLembra'
import { useReviewPrefs } from '../reviews/useReviewPrefs'
import { WriteQ, WritingArea, WritingStyleToggle } from '../reviews/WritingBox'
import { useWritingStyle } from '../reviews/writing'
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
  /** a nota que o livro já tem, para começar por ela */
  rating?: number | null
  /** chamado a cada salvamento (ex.: o lugar guarda a nota) */
  onSaved?: (d: Pick<Review, 'rating'>, status: Review['status']) => void
}

/** A escrita guiada: abre em passos, salva sozinha e pode parar e continuar depois. */
export function ReviewWriter({ target, onClose }: { target: WriterTarget | null; onClose: () => void }) {
  return (
    <Dialog side open={!!target} onOpenChange={(o) => !o && onClose()} title={target?.label ?? ''} eyebrow={target ? `Avaliação · ${target.kindLabel}` : undefined}>
      {target && <Writer key={JSON.stringify(target.ref)} target={target} onClose={onClose} />}
    </Dialog>
  )
}

type Draft = Pick<Review, 'answers' | 'feelings' | 'rating' | 'aspects' | 'links'>

/** A escrita na própria página (Diário de leitura): as etapas em cima e, embaixo, as setas de quem a mostra. */
export type InlineSteps = { step: number; onStep: (i: number) => void }
export const reviewStepCount = (type: ReviewTarget) => stepsFor(type).length

export function Writer({ target, onClose, inline }: { target: WriterTarget; onClose: () => void; inline?: InlineSteps }) {
  const reviews = useCollection('reviews').data ?? []
  const insert = useInsert('reviews')
  const update = useUpdate('reviews')
  const remove = useRemove('reviews')
  const updateTitle = useUpdate('titles')
  const updateBook = useUpdate('books')
  const existing = findReview(reviews, target.ref)
  const idRef = useRef<string | null>(existing?.id ?? null)
  const statusRef = useRef<Review['status']>(existing?.status ?? 'rascunho')
  const [draft, setDraft] = useState<Draft>({ answers: existing?.answers ?? {}, feelings: existing?.feelings ?? [], rating: existing?.rating ?? target.rating ?? null, aspects: existing?.aspects ?? {}, links: existing?.links ?? [] })
  const [own, setOwn] = useState(0)
  const step = inline?.step ?? own
  const setStep = inline?.onStep ?? setOwn
  const [saved, setSaved] = useState<boolean | null>(null)
  const [style, setStyle] = useWritingStyle(true)
  const type = target.ref.targetType
  const prefs = useReviewPrefs(groupOf(type))
  const [picking, setPicking] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [newQ, setNewQ] = useState('')
  const dirty = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const steps = stepsFor(type)
  const last = step === steps.length - 1
  const cur = steps[step]!
  const hasAnswer = (q: { id: string; type: string }) => (q.type === 'feelings' ? draft.feelings.length > 0 : q.type === 'rating' ? !!draft.rating : q.type === 'aspects' ? Object.keys(draft.aspects).length > 0 : q.type === 'links' ? draft.links.some((l) => (l.questionId ?? 'me_lembra') === q.id) : !!draft.answers[q.id]?.trim())
  const stepFilled = (st: (typeof steps)[number]) => st.questions.some(hasAnswer)
  const pct = Math.round((steps.filter(stepFilled).length / steps.length) * 100)
  const feelingsList = type === 'lugar' ? PLACE_FEELINGS : FEELINGS

  const persist = (d: Draft, status: Review['status'] = statusRef.current) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    dirty.current = false
    statusRef.current = status
    const data = { ...d, status, finishedOn: target.finishedOn ?? null }
    if (idRef.current) update.mutate({ id: idRef.current, patch: data })
    else idRef.current = insert.mutate({ targetType: target.ref.targetType, targetId: target.ref.targetId, season: target.ref.season ?? null, episode: target.ref.episode ?? null, ...data })
    if (target.ratingTitleId && status === 'feita') updateTitle.mutate({ id: target.ratingTitleId, patch: { rating: d.rating ?? null } })
    if (target.ratingBookId && status === 'feita') updateBook.mutate({ id: target.ratingBookId, patch: { rating: d.rating ?? null } })
    target.onSaved?.(d, status)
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
    const d = { ...draftRef.current, ...p }
    draftRef.current = d
    setDraft(d)
    setSaved(false)
    dirty.current = true
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => persist(draftRef.current), 700)
  }
  // na própria página, as estrelinhas da faixa mudam ao mesmo tempo: a escrita acompanha para não apagar nenhuma
  const out = inline ? JSON.stringify([existing?.id, existing?.aspects, existing?.rating ?? target.rating]) : ''
  useEffect(() => {
    if (!inline || !existing) return
    if (!idRef.current) idRef.current = existing.id
    if (dirty.current) return
    const d = { ...draftRef.current, aspects: existing.aspects, rating: existing.rating ?? target.rating ?? null }
    draftRef.current = d
    setDraft(d)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [out])
  const answer = (id: string, v: string) => change({ answers: { ...draftRef.current.answers, [id]: v } })
  const addLink = (l: ReviewLink) => change({ links: [...draftRef.current.links, l] })
  const removeLink = (id: string) => change({ links: draftRef.current.links.filter((l) => l.id !== id) })
  const go = (i: number) => {
    setStep(i)
    setPicking(null)
    setAsking(false)
  }
  const finish = () => {
    persist(draftRef.current, 'feita')
    onClose()
  }

  // numeração contínua (a etiqueta "Personagens · 7")
  const numberOf = new Map<string, number>()
  let n = 0
  for (const s of steps) for (const q of s.questions) if (!prefs.hidden.includes(q.id)) numberOf.set(q.id, ++n)
  const visible = cur.questions.filter((q) => !prefs.hidden.includes(q.id))
  const hiddenHere = cur.questions.filter((q) => prefs.hidden.includes(q.id))
  const mineHere = prefs.custom.filter((c) => c.step === cur.key || (!steps.some((s) => s.key === c.step) && last))
  // perguntas criadas só numa avaliação antiga (sem estar nas preferências): aparecem no fim
  const legacy = last ? Object.keys(draft.answers).filter((k) => k.startsWith(CUSTOM_PREFIX) && !prefs.custom.some((c) => CUSTOM_PREFIX + c.label === k)) : []
  const linksOf = (qid: string) => draft.links.filter((l) => (l.questionId ?? 'me_lembra') === qid)
  const addMine = () => {
    const label = newQ.trim().slice(0, 200)
    if (!label) return
    prefs.addCustom({ step: cur.key, label })
    if (draftRef.current.answers[CUSTOM_PREFIX + label] === undefined) answer(CUSTOM_PREFIX + label, '')
    setNewQ('')
    setAsking(false)
  }

  const lembra = (qid: string) => (
    <>
      <LinkChips links={linksOf(qid)} onRemove={removeLink} />
      {picking === qid && <LinkPicker questionId={qid} onAdd={addLink} onClose={() => setPicking(null)} />}
    </>
  )
  const tools = (qid: string, label: string, canHide = true) => (
    <>
      <button type="button" className="wq-tool" onClick={() => setPicking(picking === qid ? null : qid)} aria-label={`Me lembra: ligar algo a “${label}”`} title="Me lembra…">
        <Link2 aria-hidden="true" /> me lembra
      </button>
      {canHide && (
        <button type="button" className="wq-tool" onClick={() => prefs.hide(qid)} aria-label={`Esconder a pergunta “${label}”`} title="Esconder esta pergunta">
          <EyeOff aria-hidden="true" />
        </button>
      )}
    </>
  )

  return (
    <div className={cn('flex flex-col gap-4', inline && 'is-inline-writer')}>
      {!inline && <div className="flex flex-wrap items-center gap-3">
        <Poster src={target.poster} title={target.label} className="poster-sm" />
        <div className="min-w-0 flex-1 basis-48 text-sm text-muted">
          {existing?.status === 'feita' ? 'Avaliação pronta: você pode mudar o que quiser.' : 'Responda o que quiser e pule o resto. Fica salvo sozinho, dá para parar e continuar depois.'}
        </div>
        <WritingStyleToggle reviews value={style} onChange={setStyle} />
      </div>}
      <div className="writer-grid">
        <nav className="writer-rail" aria-label="Etapas">
          <div className="writer-rail-head">
            <span>
              Etapa {step + 1} de {steps.length} · <b className="text-ink">{cur.label}</b>
            </span>
            <span className="writer-rail-bar" role="progressbar" aria-label="Quanto já foi respondido" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
              <i style={{ width: `${pct}%` }} />
            </span>
          </div>
          <ol className="writer-rail-list">
            {steps.map((s, i) => {
              const filled = stepFilled(s)
              return (
                <li key={s.key}>
                  <button type="button" className={cn('writer-rail-step', i === step && 'is-on', filled && 'is-done')} aria-current={i === step ? 'step' : undefined} aria-label={`Etapa ${i + 1}: ${s.label}`} onClick={() => go(i)}>
                    <span className="n" aria-hidden>
                      {filled && i !== step ? '✓' : i + 1}
                    </span>
                    <span className="l">{s.label}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>
        <div className="writer-main">
      <WritingArea style={style} label={cur.label}>
        {visible.map((q) => (
          <QuestionBox key={q.id} q={q} kicker={`${cur.label} · ${numberOf.get(q.id)}`} draft={draft} type={type} feelingsList={feelingsList} tools={tools(q.id, q.label, q.type !== 'rating')} extra={lembra(q.id)} onAnswer={answer} onChange={change} onPick={() => setPicking(q.id)} />
        ))}
        {[...mineHere.map((c) => c.label), ...legacy.map((k) => k.slice(CUSTOM_PREFIX.length))].map((label) => {
          const key = CUSTOM_PREFIX + label
          return (
            <WriteQ
              key={key}
              kicker="minha pergunta"
              title={label}
              htmlFor={`cq-${label}`}
              tools={
                <>
                  {tools(key, label, false)}
                  <button
                    type="button"
                    className="wq-tool"
                    aria-label={`Tirar a pergunta ${label}`}
                    title="Tirar esta pergunta"
                    onClick={() => {
                      prefs.removeCustom(label)
                      const next = { ...draftRef.current.answers }
                      delete next[key]
                      change({ answers: next })
                    }}
                  >
                    <X aria-hidden="true" />
                  </button>
                </>
              }
              extra={lembra(key)}
            >
              <textarea id={`cq-${label}`} value={draft.answers[key] ?? ''} maxLength={8000} placeholder="Escreva aqui…" onChange={(e) => answer(key, e.target.value)} />
            </WriteQ>
          )
        })}
        {asking && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              className="input min-w-0 flex-1"
              aria-label="Criar uma pergunta sua"
              placeholder="Sua pergunta (fica em todas as avaliações deste tipo)"
              value={newQ}
              maxLength={200}
              autoFocus
              onChange={(e) => setNewQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addMine()
                }
              }}
            />
            <Button size="sm" onClick={addMine} disabled={!newQ.trim()}>
              Criar pergunta
            </Button>
          </div>
        )}
        {hiddenHere.length > 0 && (
          <button type="button" className="self-start text-xs font-semibold text-brand" onClick={() => prefs.unhide(hiddenHere.map((q) => q.id))}>
            Mostrar {hiddenHere.length === 1 ? 'a pergunta escondida' : `as ${hiddenHere.length} perguntas escondidas`}
          </button>
        )}
      </WritingArea>
        </div>
      </div>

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
        <Button variant="ghost" onClick={() => setAsking(!asking)} aria-expanded={asking}>
          <Plus /> minha pergunta
        </Button>
        {!inline && step > 0 && (
          <Button variant="secondary" onClick={() => go(step - 1)}>
            Voltar
          </Button>
        )}
        {!inline && !last && (
          <Button variant="ghost" onClick={() => go(step + 1)}>
            Pular
          </Button>
        )}
        {inline || last ? <Button onClick={finish}>Concluir avaliação</Button> : <Button onClick={() => go(step + 1)}>Próxima</Button>}
      </div>
    </div>
  )
}

/** Pergunta de várias respostas: cada opção é um chip que marca e desmarca; “+ outra” guarda uma resposta sua. */
function MultiChips({ q, value, labelledBy, onChange }: { q: Question; value: string | undefined; labelledBy: string; onChange: (v: string) => void }) {
  const [other, setOther] = useState('')
  const opts = q.options ?? []
  const picked = splitMulti(value, opts)
  const set = (list: string[]) => onChange(joinMulti(list))
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-labelledby={labelledBy}>
      {[...opts, ...picked.filter((p) => !opts.includes(p))].map((o) => (
        <button key={o} type="button" className="chip" aria-pressed={picked.includes(o)} onClick={() => set(toggleMulti(picked, o, q.none))}>
          {o}
        </button>
      ))}
      <span className="tag-new">
        <input
          aria-label="Outra resposta"
          placeholder="+ outra"
          value={other}
          maxLength={60}
          onChange={(e) => setOther(e.target.value)}
          onKeyDown={(e) => {
            const o = other.replace(/,/g, ' ').trim()
            if (e.key === 'Enter' && o) {
              e.preventDefault()
              if (!picked.includes(o)) set(toggleMulti(picked, o, q.none))
              setOther('')
            }
          }}
        />
      </span>
    </div>
  )
}

function QuestionBox({ q, kicker, draft, type, feelingsList, tools, extra, onAnswer, onChange, onPick }: { q: Question; kicker: string; draft: Draft; type: ReviewTarget; feelingsList: string[]; tools: React.ReactNode; extra: React.ReactNode; onAnswer: (id: string, v: string) => void; onChange: (p: Partial<Draft>) => void; onPick: () => void }) {
  const [feeling, setFeeling] = useState('')
  const id = `q-${q.id}`
  const text = ['short', 'long'].includes(q.type)
  return (
    <WriteQ kicker={kicker} title={q.label} hint={q.hint} htmlFor={text ? id : undefined} labelId={`${id}-l`} tools={tools} extra={extra}>
      {q.type === 'short' && <input id={id} type="text" value={draft.answers[q.id] ?? ''} placeholder={q.placeholder ?? 'Escreva aqui…'} maxLength={500} onChange={(e) => onAnswer(q.id, e.target.value)} />}
      {q.type === 'long' && <textarea id={id} value={draft.answers[q.id] ?? ''} placeholder={q.placeholder ?? 'Escreva aqui…'} maxLength={8000} onChange={(e) => onAnswer(q.id, e.target.value)} />}
      {q.type === 'choice' && (
        <PillGroup active={draft.answers[q.id]} className="flex flex-wrap gap-1.5" role="group" aria-labelledby={`${id}-l`}>
          {[...q.options!, ...(draft.answers[q.id] && !q.options!.includes(draft.answers[q.id]!) ? [draft.answers[q.id]!] : [])].map((o) => (
            <button key={o} type="button" className="chip" aria-pressed={draft.answers[q.id] === o} onClick={() => onAnswer(q.id, draft.answers[q.id] === o ? '' : o)}>
              {o}
            </button>
          ))}
        </PillGroup>
      )}
      {q.type === 'multi' && <MultiChips q={q} value={draft.answers[q.id]} labelledBy={`${id}-l`} onChange={(v) => onAnswer(q.id, v)} />}
      {q.type === 'feelings' && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-labelledby={`${id}-l`}>
          {[...feelingsList, ...draft.feelings.filter((f) => !feelingsList.includes(f))].map((f) => (
            <button key={f} type="button" className="chip" aria-pressed={draft.feelings.includes(f)} onClick={() => onChange({ feelings: draft.feelings.includes(f) ? draft.feelings.filter((x) => x !== f) : [...draft.feelings, f] })}>
              {f}
            </button>
          ))}
          <span className="tag-new">
            <input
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
          </span>
        </div>
      )}
      {q.type === 'rating' && <StarInput value={draft.rating} onChange={(rating) => onChange({ rating })} label={q.label} />}
      {q.type === 'aspects' && (
        <div className="writer-aspects">
          {aspectsFor(type).map((a) => (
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
      {q.type === 'links' && (
        <Button size="sm" variant="secondary" className="self-start" onClick={onPick}>
          <Link2 /> Ligar algo que me lembra
        </Button>
      )}
    </WriteQ>
  )
}
