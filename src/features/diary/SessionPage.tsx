import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { Check, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import type { TherapySession } from '@/domain/entities'
import { nowISO } from '@/lib/id'
import { useJourneyContent } from './content'
import { INTEGRATION_QUESTIONS, journeyByKey } from './content/journeys'
import { promptsOf, STEPS, type Chapter, type StepId } from './content/types'
import { chapterHref, doneChapters, progressOf, roundsOf, useAnswerSaver, useDiaryData, useJourneyActions, whenShort } from './data'
import { AutoArea, DiaryLoading, DiaryPage, DiscoveryDialog, StatusPill, type DiscoverySource } from './ui'

export type SessionSearch = { rodada?: number }
export const validateSessionSearch = (s: Record<string, unknown>): SessionSearch => {
  const n = Number(s.rodada)
  return Number.isInteger(n) && n > 0 ? { rodada: n } : {}
}

/** Diário › Jornadas › um capítulo (ou a Integração da jornada): as 6 etapas, uma de cada vez. */
export function SessionPage() {
  const { jornada, capitulo } = useParams({ strict: false }) as { jornada: string; capitulo: string }
  const search = useSearch({ strict: false }) as SessionSearch
  const meta = journeyByKey(jornada)
  const n = capitulo === 'integracao' ? 0 : Number(capitulo)
  const data = useDiaryData()
  const content = useJourneyContent(meta?.key)
  const actions = useJourneyActions()
  const rounds = useMemo(() => (meta ? roundsOf(data.sessions, meta.key, n) : []), [data.sessions, meta, n])
  const session = search.rodada ? rounds.find((r) => r.round === search.rodada) : rounds[rounds.length - 1]
  const chapter = n > 0 ? content.data?.[n - 1] : undefined
  const valid = !!meta && Number.isInteger(n) && n >= 0 && n <= meta.chapters.length

  // a primeira visita a um capítulo começa a primeira rodada (e a jornada, se for o caso)
  const started = useRef('')
  useEffect(() => {
    if (!meta || !valid || data.loading || data.error || rounds.length || search.rodada) return
    const k = `${meta.key}:${n}`
    if (started.current === k) return
    started.current = k
    actions.startRound(meta.key, n, 1)
    actions.ensure(data.journeys, meta.key, n)
  }, [meta, valid, n, data.loading, data.error, data.journeys, rounds.length, search.rodada, actions])

  if (!valid)
    return (
      <DiaryPage pageKey="diario-jornadas">
        <p className="card m-0 p-4">Este capítulo não existe. <Link to={'/palavras/diario/jornadas' as never}>Ver as jornadas</Link></p>
      </DiaryPage>
    )
  if (data.loading || data.error || content.isLoading || !session) return <DiaryPage pageKey="diario-jornadas">{content.error ? <DiaryLoading error={content.error} /> : <DiaryLoading error={data.error} />}</DiaryPage>
  return <Session key={session.id} journeyKey={meta.key} n={n} chapter={chapter} session={session} rounds={rounds} />
}

function Session({ journeyKey, n, chapter, session, rounds }: { journeyKey: string; n: number; chapter: Chapter | undefined; session: TherapySession; rounds: TherapySession[] }) {
  const meta = journeyByKey(journeyKey)!
  const data = useDiaryData()
  const actions = useJourneyActions()
  const navigate = useNavigate()
  const save = useAnswerSaver(session)
  const progress = progressOf(meta, data)
  const done = doneChapters(data.sessions, meta.key)
  const isIntegration = n === 0
  const [step, setStep] = useState(Math.min(session.step ?? 0, 5))
  const [qi, setQi] = useState(0)
  const [allAtOnce, setAllAtOnce] = useState(false)
  const [sel, setSel] = useState<{ text: string; q: string } | null>(null)
  const [discovery, setDiscovery] = useState<{ body: string; source: DiscoverySource } | null>(null)
  const [chaptersOpen, setChaptersOpen] = useState(false)
  const top = useRef<HTMLDivElement>(null)
  const title = isIntegration ? 'Integração da jornada' : (chapter?.title ?? meta.chapters[n - 1]!)
  const answer = (id: string) => session.answers?.[id]?.a ?? ''

  const goStep = (s: number) => {
    const next = Math.max(0, Math.min(5, s))
    setStep(next)
    setQi(0)
    setSel(null)
    actions.updateSession(session.id, { step: next })
    actions.ensure(data.journeys, meta.key, n, next)
    top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
  const finish = () => {
    actions.updateSession(session.id, { status: 'concluida', completedAt: session.completedAt ?? nowISO() })
    const rec = data.journeys.find((j) => j.journey === meta.key)
    const allDone = meta.chapters.every((_, i) => i + 1 === n || done.has(i + 1))
    if (!isIntegration && allDone && rec && rec.status !== 'concluida') {
      actions.setStatus(rec, 'concluida')
      toast({ message: `Você concluiu a jornada “${meta.title}”. A Integração reúne a sua síntese, quando quiser.` })
      void navigate({ to: chapterHref(meta.key, 0) as never })
      return
    }
    toast({ message: isIntegration ? 'Integração guardada.' : `Capítulo ${n} concluído. As respostas ficam guardadas para reler e comparar.` })
    void navigate({ to: '/palavras/diario/jornadas' as never, search: { j: meta.key } as never })
  }
  const redo = () => {
    const round = Math.max(...rounds.map((r) => r.round)) + 1
    actions.startRound(meta.key, n, round)
    actions.ensure(data.journeys, meta.key, n)
    toast({ message: 'Nova rodada começada. As respostas anteriores continuam guardadas.' })
    void navigate({ to: chapterHref(meta.key, n) as never, search: { rodada: round } as never })
  }
  const pause = () => {
    const rec = data.journeys.find((j) => j.journey === meta.key)
    if (rec) actions.setStatus(rec, 'pausada')
    toast({ message: 'Jornada pausada. Tudo o que você escreveu está guardado; é só tocar em Continuar para voltar.' })
    void navigate({ to: '/palavras/diario/jornadas' as never, search: { j: meta.key } as never })
  }
  const keep = (text: string, q: string) => setDiscovery({ body: text, source: { journey: meta.key, chapter: n, round: session.round, q, label: `${meta.title} › ${isIntegration ? 'Integração' : `Capítulo ${n}: ${title}`}` } })

  const field = (p: { id: string; q: string }, rows = 7) => (
    <div key={p.id} className="flex flex-col gap-2">
      <AutoArea label={p.q} value={answer(p.id)} onSave={(v) => save(p.id, p.q, v)} rows={rows} onSelectText={(text) => setSel({ text, q: p.q })} />
    </div>
  )
  const stepId: StepId = STEPS[step]!.id
  const prompts = isIntegration ? INTEGRATION_QUESTIONS : chapter ? promptsOf(chapter, stepId) : []

  return (
    <DiaryPage pageKey="diario-jornadas" wide>
      <div ref={top} className="dt-session-top">
        <Link to={'/palavras/diario/jornadas' as never} search={{ j: meta.key } as never} className="dt-ghost">
          <ChevronLeft aria-hidden /> {meta.title}
        </Link>
        <StatusPill status={progress.status} />
        <span className="dt-session-actions">
          {progress.status !== 'concluida' && progress.status !== 'pausada' && (
            <button type="button" className="dt-ghost" onClick={pause}>
              Pausar a jornada
            </button>
          )}
          <Link to={'/palavras/diario/jornadas' as never} search={{ j: meta.key } as never} className="dt-ghost">
            Salvar e sair
          </Link>
        </span>
      </div>

      <div className="dt-session">
        <nav className="card dt-chapters" aria-label="Capítulos da jornada" data-open={chaptersOpen}>
          <button type="button" className="dt-chapters-toggle" aria-expanded={chaptersOpen} onClick={() => setChaptersOpen((o) => !o)}>
            <b>{meta.title}</b>
            <span className="text-xs text-muted">
              {progress.done} de {progress.total} concluídos {chaptersOpen ? '▴' : '▾'}
            </span>
          </button>
          <ol>
            {meta.chapters.map((t, i) => (
              <li key={t}>
                <Link to={chapterHref(meta.key, i + 1) as never} aria-current={i + 1 === n ? 'page' : undefined} className={done.has(i + 1) ? 'is-done' : ''}>
                  <span className="dt-dot" aria-hidden>
                    {done.has(i + 1) && <Check />}
                  </span>
                  <span>
                    {i + 1}. {t}
                  </span>
                </Link>
              </li>
            ))}
            <li>
              <Link to={chapterHref(meta.key, 0) as never} aria-current={isIntegration ? 'page' : undefined} className={progress.integrated ? 'is-done' : ''}>
                <span className="dt-dot is-star" aria-hidden>
                  {progress.integrated ? <Check /> : <Sparkles />}
                </span>
                <span>Integração da jornada</span>
              </Link>
            </li>
          </ol>
          <p className="dt-hint m-0">Todos os capítulos ficam abertos: siga na ordem que quiser.</p>
        </nav>

        <main className="dt-session-main">
          <div className="flex flex-col gap-1">
            <span className="dt-eyebrow">{isIntegration ? `${meta.title} · síntese da jornada` : `Capítulo ${n} de ${meta.chapters.length}`}</span>
            <h2 className="dt-title">{title}</h2>
            {rounds.length > 1 && (
              <div className="dt-rounds" role="group" aria-label="Rodadas deste capítulo">
                {rounds.map((r) => (
                  <Link key={r.id} to={chapterHref(meta.key, n) as never} search={{ rodada: r.round } as never} className="dt-chip" aria-pressed={r.id === session.id}>
                    {r.round}ª vez · {r.status === 'concluida' ? `concluída ${whenShort(r.completedAt)}` : 'em andamento'}
                  </Link>
                ))}
              </div>
            )}
          </div>

          {isIntegration ? (
            <article className="card dt-step">
              <p className="dt-book">
                Este é o momento de reunir o caminho. Releia, se quiser, algumas das suas respostas (em Minha evolução ou no Arquivo pessoal) e escreva sem pressa. Não existe síntese certa: existe a sua.
              </p>
              {progress.done < progress.total && <p className="dt-note">Você concluiu {progress.done} de {progress.total} capítulos. Pode escrever a integração agora ou quando terminar.</p>}
              {prompts.map((p) => field(p, 6))}
              <StepTools sel={sel} onKeep={keep} />
            </article>
          ) : (
            <>
              <ol className="dt-steps" aria-label="Etapas do capítulo">
                {STEPS.map((s, i) => (
                  <li key={s.id}>
                    <button type="button" aria-current={i === step ? 'step' : undefined} className={i < step ? 'is-past' : ''} onClick={() => goStep(i)}>
                      <i aria-hidden />
                      <span>
                        {i + 1}. {s.label}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
              <article className="card dt-step" aria-label={STEPS[step]!.label}>
                <span className="dt-eyebrow">
                  {STEPS[step]!.label}
                  {stepId === 'inv' && !allAtOnce && prompts.length > 0 && ` · pergunta ${qi + 1} de ${prompts.length}`}
                </span>
                {chapter ? <StepBody chapter={chapter} step={stepId} /> : <p className="dt-note">O texto deste capítulo ainda não foi carregado. Confira a internet e tente de novo.</p>}
                {stepId === 'inv' && !allAtOnce ? (prompts[qi] ? field(prompts[qi]!, 9) : null) : prompts.map((p) => field(p, stepId === 'prep' ? 2 : 6))}
                {stepId !== 'prep' && stepId !== 'ctx' && <StepTools sel={sel} onKeep={keep} />}
                {stepId === 'inv' && prompts.length > 1 && (
                  <button type="button" className="pm-linkbtn self-start" onClick={() => setAllAtOnce((a) => !a)}>
                    {allAtOnce ? 'Ver uma pergunta de cada vez' : `Ver as ${prompts.length} perguntas juntas`}
                  </button>
                )}
              </article>
            </>
          )}

          <div className="dt-nav">
            {!isIntegration && (step > 0 || qi > 0) && (
              <button type="button" className="dt-ghost" onClick={() => (stepId === 'inv' && !allAtOnce && qi > 0 ? setQi(qi - 1) : goStep(step - 1))}>
                <ChevronLeft aria-hidden /> Voltar
              </button>
            )}
            {!isIntegration && stepId === 'inv' && !allAtOnce && qi < prompts.length - 1 && (
              <button type="button" className="dt-ghost" onClick={() => setQi(qi + 1)}>
                Pular esta pergunta
              </button>
            )}
            <span className="dt-hint">nenhuma resposta é obrigatória · tudo se salva sozinho</span>
            {session.status === 'concluida' && (
              <button type="button" className="dt-ghost" onClick={redo}>
                Fazer de novo
              </button>
            )}
            {isIntegration || step === 5 ? (
              <Button variant="primary" onClick={finish}>
                {session.status === 'concluida' ? 'Guardar e voltar' : isIntegration ? 'Concluir a integração' : 'Concluir o capítulo'}
              </Button>
            ) : (
              <Button variant="primary" onClick={() => (stepId === 'inv' && !allAtOnce && qi < prompts.length - 1 ? setQi(qi + 1) : goStep(step + 1))}>
                Próxima <ChevronRight aria-hidden />
              </Button>
            )}
          </div>
          {!isIntegration && (
            <p className="dt-hint m-0">
              Cada capítulo tem 6 etapas: Preparação (um momento para chegar), Contextualização (um texto sobre o tema), Investigação (perguntas abertas), Exercício (escrita, observação ou prática), Integração (o que isso muda no dia a dia) e Encerramento (síntese e registro pessoal). Capítulos concluídos podem ser
              revisitados, editados ou feitos de novo; a resposta antiga fica guardada.
            </p>
          )}
        </main>
      </div>
      <DiscoveryDialog open={!!discovery} onOpenChange={(o) => !o && setDiscovery(null)} initial={discovery ?? undefined} />
    </DiaryPage>
  )
}

function StepBody({ chapter, step }: { chapter: Chapter; step: StepId }) {
  const paras = step === 'prep' ? chapter.prep : step === 'ctx' ? chapter.context : step === 'exe' ? chapter.exercise : step === 'enc' ? chapter.closing : []
  const intro = step === 'inv' ? 'Responda o que quiser, do jeito que vier. Uma palavra, uma lista ou um texto longo: tudo vale.' : step === 'int' ? 'Agora, o que isso pode mudar no seu dia a dia, nas suas relações e nas suas escolhas?' : null
  return (
    <div className="dt-read">
      {paras.map((p, i) => (
        <p key={i} className="dt-book">
          {p}
        </p>
      ))}
      {intro && <p className="dt-book is-soft">{intro}</p>}
    </div>
  )
}

function StepTools({ sel, onKeep }: { sel: { text: string; q: string } | null; onKeep: (text: string, q: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="dt-ghost is-sm" disabled={!sel?.text.trim()} onMouseDown={(e) => e.preventDefault()} onClick={() => sel && onKeep(sel.text, sel.q)}>
        Guardar um trecho como descoberta
      </button>
      <span className="dt-hint">{sel?.text.trim() ? 'selecione um trecho da resposta (ou use a resposta toda)' : 'toque numa resposta e selecione o trecho'}</span>
    </div>
  )
}
