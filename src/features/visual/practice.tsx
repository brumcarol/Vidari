import { useState, type ReactNode } from 'react'
import { Button, TextArea } from '@/design-system/components'
import { cn } from '@/lib/cn'
import { VHead } from './parts'
import type { useAboutAnswer } from './AboutMe'

export type PracticeOption = { key: string; label: string; text: string; pic: ReactNode }
export type PracticeItem = { id: string; q: string; options: PracticeOption[]; principle: string; best?: Record<string, string> }

/**
 * Praticar (Meu rosto, Escala e linhas): ela escolhe uma opção, escreve por quê e só depois vê o princípio.
 * `mine` é o resultado que ela confirmou (formato, escala ou linhas); se o exercício tiver uma sugestão para ele, aparece também.
 */
export function ChoicePractice({ prac, items, mine, mineLabel, start = 1 }: { prac: ReturnType<typeof useAboutAnswer>; items: PracticeItem[]; mine: string | null; mineLabel: string | null; start?: number }) {
  const answers = (prac.a?.data.answers ?? {}) as Record<string, { pick: string; why?: string }>
  const [why, setWhy] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(answers).map(([k, x]) => [k, x.why ?? ''])))
  const save = (id: string, patch: Partial<{ pick: string; why: string }>) => prac.save({ data: { answers: { ...answers, [id]: { ...answers[id], ...patch } } } })
  return (
    <div className="flex flex-col gap-4">
      {items.map((x, n) => {
        const ans = answers[x.id]
        const best = mine ? x.best?.[mine] : undefined
        const bestOpt = x.options.find((o) => o.key === best)
        return (
          <section key={x.id} className="vi-card flex flex-col gap-3" aria-label={`Exercício ${n + start}`}>
            <VHead level={3} title={`${n + start} · ${x.q}`} />
            <div className={cn('vi-looks', x.options.length === 3 && 'is-3')}>
              {x.options.map((o) => (
                <div key={o.key} className={cn('vi-look-opt', ans?.pick === o.key && 'is-on')}>
                  {o.pic}
                  <b>{o.label}</b>
                  <small>{o.text}</small>
                  <Button size="sm" variant={ans?.pick === o.key ? 'primary' : 'secondary'} aria-pressed={ans?.pick === o.key} aria-label={`Escolho ${o.label}`} onClick={() => save(x.id, { pick: o.key })}>
                    Escolho esta
                  </Button>
                </div>
              ))}
            </div>
            {ans?.pick && (
              <>
                <TextArea label="Por quê?" value={why[x.id] ?? ''} onChange={(e) => setWhy({ ...why, [x.id]: e.target.value })} onBlur={() => (why[x.id] ?? '') !== (ans.why ?? '') && save(x.id, { why: (why[x.id] ?? '').slice(0, 1000) })} rows={2} maxLength={1000} />
                <div className="vi-principle">
                  <b>O princípio</b>
                  <p className="m-0">{x.principle}</p>
                  {bestOpt && mineLabel && (
                    <small>
                      Para {mineLabel}, costuma funcionar mais: {bestOpt.label.toLowerCase()}. {ans.pick === bestOpt.key ? 'Você escolheu a mesma.' : 'Você escolheu outra, e tudo bem: o que importa é o que você vê e sente.'}
                    </small>
                  )}
                </div>
              </>
            )}
          </section>
        )
      })}
    </div>
  )
}

/** Três botões de “essa hipótese faz sentido?” (mesmo jeito do Meu corpo). */
export function HypothesisButtons({ value, onPick, label }: { value: string | null; onPick: (v: 'faz-sentido' | 'mais-ou-menos' | 'nao') => void; label: string }) {
  const opts = [
    { v: 'faz-sentido', t: 'Faz sentido' },
    { v: 'mais-ou-menos', t: 'Mais ou menos' },
    { v: 'nao', t: 'Não' },
  ] as const
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {opts.map((o) => (
        <button key={o.v} type="button" className={cn('vi-hyp-btn', value === o.v && 'is-yes')} aria-pressed={value === o.v} onClick={() => onPick(o.v)}>
          {o.t}
        </button>
      ))}
    </div>
  )
}

/** Perguntas de escolha única (chips), no mesmo jeito do espelho do Meu corpo. */
export function ChipQuiz<T extends Record<string, string | undefined>>({ questions, value, onChange }: { questions: { key: keyof T & string; q: string; hint?: string; opts: { value: string; label: string }[] }[]; value: T; onChange: (v: T) => void }) {
  return (
    <ul className="vi-quiz">
      {questions.map((q) => (
        <li key={q.key}>
          <div className="min-w-0 flex-1">
            <b>{q.q}</b>
            {q.hint && <small>{q.hint}</small>}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={q.q}>
            {q.opts.map((o) => (
              <button key={o.value} type="button" className="vi-chip-btn" aria-pressed={value[q.key] === o.value} onClick={() => onChange({ ...value, [q.key]: o.value })}>
                {o.label}
              </button>
            ))}
          </div>
        </li>
      ))}
    </ul>
  )
}
