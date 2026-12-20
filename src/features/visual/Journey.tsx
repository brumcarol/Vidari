import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { ArrowLeft, ArrowRight, Pause, Pencil, Plus, SkipForward } from 'lucide-react'
import { Button } from '@/design-system/components'
import type { VisualAnswer } from '@/domain/entities'
import { colorName, REACTION_LABELS, type Reaction } from '@/domain/visual'
import { cn } from '@/lib/cn'
import { Art } from './Art'
import { STAGES, visibleQuestions, type Question, type Stage } from './content/journey'
import { traitText } from './content/traits'
import { useVisualNav } from './parts'
import { styleNameOf, useAnswerMap, useVisualActions, type Visual } from './useVisual'
import { lookupOf, nextStep, stageProgress } from './journeyState'
import { CustomStageDialog, CyclesBar, useCycles } from './Cycles'
import { CUSTOM_PREFIX, customStage, type AnswerHist } from './journeyCycles'

/** Jornada de descoberta: as etapas na lateral e uma pergunta de cada vez. */
export function JourneyPart({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const map = useAnswerMap(v.answers)
  const cyc = useCycles()
  const custom = cyc.value.stages
  const stages = useMemo(() => [...STAGES, ...(custom ?? []).map(customStage)], [custom])
  const [creating, setCreating] = useState(false)
  const stage = (nav.aba && stages.find((s) => s.key === nav.aba)) || nextStep(map)?.stage || STAGES[0]!
  return (
    <div className="flex flex-col gap-4">
      <CyclesBar v={v} stages={stages} map={map} />
      <div className="vi-journey">
        <aside className="vi-journey-side" aria-label="Etapas da jornada">
          <ol>
            {stages.map((s, i) => {
              const p = stageProgress(s, map)
              const mine = s.key.startsWith(CUSTOM_PREFIX)
              return (
                <li key={s.key}>
                  <button type="button" className={cn('vi-stage', p.complete && 'is-done')} aria-current={s.key === stage.key ? 'step' : undefined} style={{ '--c': s.color } as CSSProperties} onClick={() => nav.setSub({ aba: s.key })}>
                    <span className="vi-stage-n">{p.complete ? '✓' : i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate">{s.name}</b>
                      <small>
                        {mine ? 'Sua etapa · ' : ''}
                        {p.complete ? 'Feita (pode editar)' : p.started ? `${p.done} de ${p.total}` : `${p.total} ${mine ? 'perguntas' : 'atividades'}`}
                      </small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          <button type="button" className="vi-stage-add" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" aria-hidden /> Criar uma etapa minha
          </button>
        </aside>
        <StageRunner key={stage.key} stage={stage} stages={stages} v={v} map={map} />
      </div>
      {creating && <CustomStageDialog onClose={() => setCreating(false)} onSaved={(id) => nav.setSub({ aba: CUSTOM_PREFIX + id })} />}
    </div>
  )
}

function StageRunner({ stage, stages, v, map }: { stage: Stage; stages: Stage[]; v: Visual; map: Map<string, VisualAnswer> }) {
  const nav = useVisualNav()
  const cyc = useCycles()
  const own = stage.key.startsWith(CUSTOM_PREFIX) ? (cyc.value.stages ?? []).find((s) => CUSTOM_PREFIX + s.id === stage.key) : undefined
  const [editing, setEditing] = useState(false)
  const qs = visibleQuestions(stage, lookupOf(map))
  const firstOpen = qs.findIndex((q) => !map.has(q.id))
  const [idx, setIdx] = useState<number | 'intro' | 'fim'>(() => (firstOpen === 0 ? 'intro' : firstOpen < 0 ? 'fim' : firstOpen))
  const p = stageProgress(stage, map)
  const pos = stages.findIndex((s) => s.key === stage.key)
  const nextStage = stages[pos + 1]
  const go = (i: number) => setIdx(i >= qs.length ? 'fim' : Math.max(0, i))
  const answered = qs.filter((q) => map.has(q.id))
  return (
    <section className="vi-card vi-stage-card" style={{ '--c': stage.color } as CSSProperties} aria-label={`Etapa ${pos + 1}: ${stage.name}`}>
      <header className="vi-stage-head">
        <span className="vi-stage-badge">
          Etapa {pos + 1} de {stages.length}
          {own && ' · sua'}
        </span>
        <h2 className="vi-h2">{stage.name}</h2>
        {own && (
          <Button size="sm" variant="ghost" className="self-start" onClick={() => setEditing(true)}>
            <Pencil className="h-3.5 w-3.5" aria-hidden /> Editar esta etapa
          </Button>
        )}
        <div className="vi-progress" role="progressbar" aria-label="Andamento da etapa" aria-valuenow={p.done} aria-valuemin={0} aria-valuemax={p.total}>
          <i style={{ width: `${p.total ? (p.done / p.total) * 100 : 0}%` }} />
        </div>
      </header>
      {idx === 'intro' ? (
        <div className="vi-intro">
          <p className="vi-lead">{stage.intro}</p>
          <h3 className="vi-h3">Antes de começar</h3>
          <ul className="vi-learn">
            {stage.learn.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => go(0)}>
              Começar <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
            <Button variant="ghost" onClick={() => nav.go('inicio')}>
              <Pause className="h-4 w-4" aria-hidden /> Agora não
            </Button>
          </div>
        </div>
      ) : idx === 'fim' ? (
        <div className="vi-intro">
          <p className="vi-lead">{p.complete ? 'Etapa concluída. Obrigada por olhar com calma.' : 'Você chegou ao fim desta etapa. As que pulou continuam esperando, se quiser voltar.'}</p>
          <p className="m-0 text-sm text-muted">As hipóteses que surgirem das suas respostas aparecem no início e em Meu estilo › Perfil, sempre para você aceitar, editar ou recusar.</p>
          <div className="flex flex-wrap gap-2">
            {nextStage && (
              <Button onClick={() => nav.setSub({ aba: nextStage.key })}>
                Próxima etapa: {nextStage.name} <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            )}
            <Button variant="secondary" onClick={() => nav.go('estilo', { aba: 'perfil' })}>
              Ver hipóteses
            </Button>
            {stage.key === 'evolucao' && (
              <Button variant="secondary" onClick={() => nav.go('evolucao')}>
                Registrar este momento
              </Button>
            )}
          </div>
        </div>
      ) : (
        <QuestionView key={qs[idx]!.id} q={qs[idx]!} stage={stage} v={v} answer={map.get(qs[idx]!.id)} n={idx + 1} total={qs.length} onPrev={idx > 0 ? () => go(idx - 1) : () => setIdx('intro')} onNext={() => go(idx + 1)} />
      )}
      {answered.length > 0 && (
        <details className="vi-prev">
          <summary>Respostas anteriores desta etapa ({answered.length})</summary>
          <ul>
            {answered.map((q) => {
              const a = map.get(q.id)!
              return (
                <li key={q.id}>
                  <span className="min-w-0 flex-1">
                    <b className="block">{q.prompt}</b>
                    <small className="text-muted">{answerSummary(q, a)}</small>
                    <AnswerHistory q={q} a={a} />
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => go(qs.indexOf(q))}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden /> Editar
                  </Button>
                </li>
              )
            })}
          </ul>
        </details>
      )}
      {editing && own && <CustomStageDialog stage={own} onClose={() => setEditing(false)} />}
    </section>
  )
}

/** As respostas anteriores desta pergunta, com a data de quando valiam (mudanças feitas em outro dia). */
function AnswerHistory({ q, a }: { q: Question; a: VisualAnswer }) {
  const hist = Array.isArray(a.data.hist) ? (a.data.hist as AnswerHist[]) : []
  if (!hist.length) return null
  return (
    <details className="vi-ans-hist">
      <summary>
        Mudou {hist.length} {hist.length === 1 ? 'vez' : 'vezes'}
      </summary>
      <ol>
        {[...hist].reverse().map((h, i) => (
          <li key={i}>
            <small>Em {h.at.split('-').reverse().join('/')}</small> {answerSummary(q, { ...a, choice: h.choice, choices: h.choices, text: h.text, data: h.value != null ? { value: h.value } : {} })}
          </li>
        ))}
      </ol>
    </details>
  )
}

const EXTRA: Reaction[] = ['nao_sei', 'nenhuma']

export function answerSummary(q: Question, a: VisualAnswer): string {
  const parts: string[] = []
  if (a.choice && a.choice in REACTION_LABELS) parts.push(REACTION_LABELS[a.choice as Reaction])
  if (q.kind === 'pick') parts.push(...q.options.filter((o) => a.choices.includes(o.id)).map((o) => o.label))
  if (q.kind === 'colors') parts.push(a.choices.map(colorName).join(', '))
  if (q.kind === 'scale' && typeof a.data.value === 'number') parts.push(`${a.data.value} de 5 (${a.data.value <= 2 ? q.left : a.data.value >= 4 ? q.right : 'no meio'})`)
  if (a.text) parts.push(`“${a.text.length > 90 ? a.text.slice(0, 88) + '…' : a.text}”`)
  return parts.filter(Boolean).join(' · ') || '—'
}

/** Uma pergunta (ou atividade) com as respostas possíveis, a explicação e o que dá para observar. */
export function QuestionView({ q, stage, v, answer, n, total, onPrev, onNext, compact }: { q: Question; stage: Stage | string; v: Visual; answer?: VisualAnswer; n?: number; total?: number; onPrev?: () => void; onNext?: () => void; compact?: boolean }) {
  const act = useVisualActions()
  const stageKey = typeof stage === 'string' ? stage : stage.key
  const [choice, setChoice] = useState<string | null>(answer?.choice ?? null)
  const [choices, setChoices] = useState<string[]>(answer?.choices ?? [])
  const [text, setText] = useState(answer?.text ?? '')
  const [value, setValue] = useState<number | null>(typeof answer?.data.value === 'number' ? (answer.data.value as number) : null)
  const [showText, setShowText] = useState(!!answer?.text || q.kind === 'text')
  const [saved, setSaved] = useState(!!answer)
  useEffect(() => setSaved(!!answer), [answer])
  const save = (patch: { choice?: string | null; choices?: string[]; text?: string; value?: number | null }) => {
    const c = patch.choice !== undefined ? patch.choice : choice
    const cs = patch.choices ?? choices
    const t = (patch.text ?? text).trim()
    const val = patch.value !== undefined ? patch.value : value
    act.saveAnswer(answer, { stage: stageKey, question: q.id, choice: c, choices: cs, text: t || null, data: val != null ? { value: val } : {} })
    setSaved(true)
  }
  const multi = q.kind === 'colors' || (q.kind === 'pick' && q.multi)
  const toggle = (id: string) => {
    if (!multi) {
      setChoices([id])
      setChoice(null)
      save({ choices: [id], choice: null })
      return
    }
    const next = choices.includes(id) ? choices.filter((x) => x !== id) : [...choices, id]
    setChoices(next)
    setChoice(null)
    setSaved(false)
  }
  const react = (r: Reaction) => {
    setChoice(r)
    if (r === 'nao_sei' || r === 'nenhuma') setChoices([])
    save({ choice: r, ...(r === 'nao_sei' || r === 'nenhuma' ? { choices: [] } : {}) })
  }
  const obs = observation(q, { choice, choices, value }, styleNameOf(v.library))
  return (
    <div className={cn('vi-q', compact && 'is-compact')}>
      {n && total && (
        <p className="vi-q-count">
          Atividade {n} de {total}
        </p>
      )}
      {q.learn && <p className="vi-q-learn">{q.learn}</p>}
      <h3 className="vi-q-prompt">{q.prompt}</h3>

      {q.kind === 'react' && (
        <>
          <Art art={q.art} label={q.prompt} className="vi-art vi-q-art" />
          <div className="vi-react" role="group" aria-label="Sua reação">
            {(['gosto', 'nao_gosto', 'talvez'] as Reaction[]).map((r) => (
              <button key={r} type="button" className={cn('vi-react-btn', `is-${r}`)} aria-pressed={choice === r} onClick={() => react(r)}>
                {REACTION_LABELS[r]}
              </button>
            ))}
          </div>
        </>
      )}

      {q.kind === 'pick' && (
        <ul className={cn('vi-opts', q.options.some((o) => o.art) ? 'has-art' : 'is-text')}>
          {q.options.map((o) => (
            <li key={o.id}>
              <button type="button" className="vi-opt" aria-pressed={choices.includes(o.id)} onClick={() => toggle(o.id)}>
                {o.art && <Art art={o.art} label={o.label} />}
                <span>{o.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {q.kind === 'colors' && (
        <ul className="vi-color-grid" aria-label={q.prompt}>
          {q.colors.map((c) => (
            <li key={c}>
              <button type="button" className="vi-color-btn" style={{ background: c }} aria-pressed={choices.includes(c)} aria-label={colorName(c)} title={`${colorName(c)} · ${c.toUpperCase()}`} onClick={() => toggle(c)} />
            </li>
          ))}
        </ul>
      )}

      {q.kind === 'scale' && (
        <div className="vi-scale">
          <span>{q.left}</span>
          <div className="vi-scale-dots" role="radiogroup" aria-label={q.prompt}>
            {[1, 2, 3, 4, 5].map((x) => (
              <button
                key={x}
                type="button"
                role="radio"
                aria-checked={value === x}
                aria-label={x === 1 ? q.left : x === 5 ? q.right : x === 3 ? 'No meio' : x < 3 ? `Mais para ${q.left.toLowerCase()}` : `Mais para ${q.right.toLowerCase()}`}
                onClick={() => {
                  setValue(x)
                  setChoice(null)
                  save({ value: x, choice: null })
                }}
              />
            ))}
          </div>
          <span>{q.right}</span>
        </div>
      )}

      {(showText || q.kind === 'text') && (
        <label className="field is-area">
          <span className="field-label">{q.kind === 'text' ? 'Sua resposta' : 'Quer escrever algo? (opcional)'}</span>
          <textarea className="input min-h-20 resize-y" rows={q.kind === 'text' ? 4 : 2} value={text} maxLength={8000} placeholder={q.kind === 'text' ? (q.hint ?? 'Escreva do seu jeito') : undefined} onChange={(e) => (setText(e.target.value), setSaved(false))} onBlur={() => text.trim() !== (answer?.text ?? '') && (text.trim() || answer) && save({})} />
        </label>
      )}
      {q.kind === 'text' && q.hint && <p className="m-0 text-xs text-muted">{q.hint}</p>}

      <div className="vi-q-extra">
        {multi && (
          <Button size="sm" disabled={!choices.length} onClick={() => save({ choice: null })}>
            {saved && answer ? 'Atualizar resposta' : 'Responder'}
          </Button>
        )}
        {EXTRA.filter((r) => r !== 'nenhuma' || q.kind === 'pick' || q.kind === 'colors').map((r) => (
          <button key={r} type="button" className="vi-chip-btn" aria-pressed={choice === r} onClick={() => react(r)}>
            {r === 'nenhuma' ? 'Nenhuma dessas opções' : REACTION_LABELS[r]}
          </button>
        ))}
        {q.kind !== 'text' && !showText && (
          <button type="button" className="vi-chip-btn" onClick={() => setShowText(true)}>
            ✎ Escrever com as minhas palavras
          </button>
        )}
        {q.kind === 'text' && (
          <Button size="sm" disabled={!text.trim()} onClick={() => save({})}>
            {answer ? 'Atualizar' : 'Guardar'}
          </Button>
        )}
      </div>

      {saved && obs && (
        <div className="vi-obs" role="status">
          <b>O que dá para observar</b>
          <p className="m-0">{obs}</p>
        </div>
      )}

      {(onPrev || onNext) && (
        <div className="vi-q-nav">
          {onPrev && (
            <Button variant="ghost" size="sm" onClick={onPrev}>
              <ArrowLeft className="h-4 w-4" aria-hidden /> Voltar
            </Button>
          )}
          <span className="flex-1" />
          {!saved && onNext && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                act.saveAnswer(answer, { stage: stageKey, question: q.id, choice: 'pulei', choices: [], text: null, data: {} })
                onNext()
              }}
            >
              <SkipForward className="h-4 w-4" aria-hidden /> Pular
            </Button>
          )}
          {onNext && (
            <Button size="sm" variant={saved ? 'primary' : 'secondary'} disabled={!saved && multi && choices.length > 0} onClick={() => (multi && choices.length && !saved ? save({}) : undefined, onNext())}>
              Próxima <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

/** A observação depois da resposta: descreve o que foi escolhido, nunca diz o que ela “é”. */
function observation(q: Question, a: { choice: string | null; choices: string[]; value: number | null }, styleName: (k: string) => string | undefined): string | null {
  if (a.choice === 'pulei') return null
  if (a.choice === 'nao_sei') return 'Tudo bem não saber. Às vezes a resposta aparece depois, olhando outras imagens. Você pode voltar aqui quando quiser.'
  if (a.choice === 'nenhuma') return 'Saber o que não é você também ajuda a desenhar a sua identidade. Se quiser, escreva o que faltou nas opções.'
  const describe = (traits: string[]) => [...new Set(traits.filter((t) => !t.startsWith('st:')).map((t) => traitText(t, styleName).text.replace(/ parecem?.*$/, '').replace(/ aparecem?.*$/, '')))].slice(0, 3)
  switch (q.kind) {
    case 'react': {
      if (a.choice === 'nao_gosto') return `Isso também conta: ${q.note ?? 'repare no que incomoda (a cor, a forma, a sensação).'}`
      if (a.choice === 'gosto' || a.choice === 'talvez') return q.note ?? `Esta imagem tem: ${describe(q.traits).join('; ').toLowerCase()}.`
      return null
    }
    case 'pick': {
      const picked = q.options.filter((o) => a.choices.includes(o.id))
      if (!picked.length) return null
      const notes = picked.map((o) => o.note).filter(Boolean)
      if (notes.length) return notes.join(' ')
      const d = describe(picked.flatMap((o) => o.traits ?? []))
      return d.length ? `Nas suas escolhas aparecem: ${d.join('; ').toLowerCase()}.` : null
    }
    case 'colors':
      return a.choices.length ? `Você marcou ${a.choices.length} ${a.choices.length === 1 ? 'cor' : 'cores'}: ${a.choices.slice(0, 6).map(colorName).join(', ')}${a.choices.length > 6 ? '…' : ''}.` : null
    case 'scale':
      return a.value == null ? null : a.value === 3 ? 'Você ficou no meio: talvez dependa do momento, e isso é uma resposta.' : `Você ficou mais perto de “${a.value < 3 ? q.left : q.right}”.`
    default:
      return null
  }
}

export const useStageOf = (id: string) => useMemo(() => STAGES.find((s) => s.questions.some((q) => q.id === id)), [id])
