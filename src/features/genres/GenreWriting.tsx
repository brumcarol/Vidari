import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { useUpdate } from '@/data/hooks'
import type { Genre } from '@/domain/entities'
import { GENRE_QUESTIONS } from '@/domain/genres'
import { ExpandText } from '../common/ExpandText'

/** Um texto que ela escreve na própria página: tocar abre para escrever; sair do campo guarda. */
function Here({ label, value, max, placeholder, className, onSave }: { label: string; value: string; max: number; placeholder: string; className?: string; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  if (draft !== null)
    return (
      <textarea
        className="gn-write"
        aria-label={label}
        value={draft}
        maxLength={max}
        placeholder={placeholder}
        autoFocus
        rows={Math.min(14, Math.max(3, Math.ceil(draft.length / 80) + draft.split('\n').length))}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft.trim() !== value.trim()) onSave(draft.trim())
          // fecha um instante depois: se ela tocou em outro botão, ele não pode sair do lugar no meio do toque
          window.setTimeout(() => setDraft(null), 200)
        }}
      />
    )
  if (!value)
    return (
      <button type="button" className="gn-write-here" aria-label={`Escrever: ${label}`} onClick={() => setDraft('')}>
        {placeholder}
      </button>
    )
  return (
    <div className="gn-written">
      <ExpandText text={value} lines={6} className={className} />
      <button type="button" className="icon-btn icon-btn-sm" aria-label={`Editar: ${label}`} title="Editar" onClick={() => setDraft(value)}>
        <Pencil aria-hidden className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

/** Sobre o gênero ou subgênero, escrito aqui mesmo (28/12): a descrição, o texto e as perguntas. */
export function GenreWriting({ g }: { g: Genre }) {
  const update = useUpdate('genres')
  const [all, setAll] = useState(false)
  const answered = GENRE_QUESTIONS.filter((q) => g.answers?.[q.id])
  const shown = all ? GENRE_QUESTIONS : answered
  return (
    <section className="card gn-about" aria-label="Sobre">
      <h2>Sobre</h2>
      <Here label="Descrição" value={g.description ?? ''} max={4000} placeholder="Do que se trata, com as suas palavras." className="gn-desc" onSave={(v) => update.mutate({ id: g.id, patch: { description: v || null } })} />
      <Here label="Sobre" value={g.about ?? ''} max={20000} placeholder="De onde vem, como é, o que marca, por que você gosta." className="gn-about-text" onSave={(v) => update.mutate({ id: g.id, patch: { about: v || null } })} />
      {shown.length > 0 && (
        <>
          <h3>Como eu sinto {g.parentId ? 'esse subgênero' : 'esse gênero'}</h3>
          <dl className="gn-answers">
            {shown.map((q) => (
              <div key={q.id}>
                <dt>{q.q}</dt>
                <dd>
                  <Here label={q.q} value={g.answers?.[q.id] ?? ''} max={2000} placeholder="Escrever a resposta" onSave={(v) => update.mutate({ id: g.id, patch: { answers: Object.fromEntries(Object.entries({ ...g.answers, [q.id]: v }).filter(([, x]) => x)) } })} />
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {answered.length < GENRE_QUESTIONS.length && (
        <button type="button" className="link-btn self-start" onClick={() => setAll(!all)}>
          {all ? 'Mostrar só as respondidas' : 'Responder as perguntas'}
        </button>
      )}
    </section>
  )
}
