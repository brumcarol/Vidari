import { useState } from 'react'
import { Dices } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { useInsert } from '@/data/hooks'
import { Button, Segmented } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { PageHeader } from '../common/PageHeader'
import { usePoemActions } from './data'
import { drawSet, IMPROVE, LESSONS, PRACTICE, type Lesson } from './lab'

type Tab = 'aprender' | 'praticar' | 'experimentar' | 'aprimorar'

/** Caderno de Poemas › Laboratório: aprender, praticar, experimentar e aprimorar. O app não escreve por ela. */
export function PoemLabPage() {
  const page = pageByKey('poemas-laboratorio')!
  const [tab, setTab] = useState<Tab>('aprender')
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <Segmented
            label="Parte do Laboratório"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'aprender', label: 'Aprender' },
              { value: 'praticar', label: 'Praticar' },
              { value: 'experimentar', label: 'Experimentar' },
              { value: 'aprimorar', label: 'Aprimorar' },
            ]}
          />
          <p className="m-0 text-sm text-muted">Para você escrever melhor. O app não escreve por você.</p>
        </div>
        {tab === 'aprender' && <Lessons list={LESSONS} label="Técnicas" />}
        {tab === 'aprimorar' && <Lessons list={IMPROVE} label="O que aprimorar" />}
        {tab === 'praticar' && (
          <ul className="pm-exercises" aria-label="Exercícios">
            {PRACTICE.map((e) => (
              <li key={e.id} className="card pm-side-card">
                <h2 className="pm-h2">{e.title}</h2>
                <p className="m-0">{e.prompt}</p>
                <ExerciseBox prompt={e.prompt} />
              </li>
            ))}
          </ul>
        )}
        {tab === 'experimentar' && <Experiment />}
      </div>
    </>
  )
}

function Lessons({ list, label }: { list: Lesson[]; label: string }) {
  const [id, setId] = useState(list[0]!.id)
  const l = list.find((x) => x.id === id) ?? list[0]!
  return (
    <div className="pm-lab">
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
        {list.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={x.id === l.id} className="chip" onClick={() => setId(x.id)}>
            {x.title}
          </button>
        ))}
      </div>
      <article className="card pm-lesson" aria-labelledby={`pm-l-${l.id}`}>
        <h2 id={`pm-l-${l.id}`} className="pm-hello">
          {l.title}
        </h2>
        <p className="m-0 text-[1.02rem] leading-relaxed">{l.what}</p>
        <div className="pm-lesson-ex">
          <span className="pm-eyebrow">Exemplo</span>
          <p className="pm-lesson-quote">{l.example}</p>
        </div>
        <div>
          <span className="pm-eyebrow">Repare</span>
          <p className="m-0">{l.notice}</p>
        </div>
        {l.tip && (
          <div>
            <span className="pm-eyebrow">Dica</span>
            <p className="m-0">{l.tip}</p>
          </div>
        )}
        <div className="pm-lesson-try">
          <span className="pm-eyebrow">Experimente agora</span>
          <p className="m-0 font-semibold">{l.try}</p>
          <ExerciseBox key={l.id} prompt={l.try} />
        </div>
      </article>
      <p className="pm-hint">Os textos e os exemplos foram escritos para o VIDARI.</p>
    </div>
  )
}

function Experiment() {
  const [set, setSet] = useState(() => drawSet())
  return (
    <div className="flex flex-col gap-4">
      <section className="card pm-side-card" aria-label="Sorteio">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="pm-h2">Sorteio para começar</h2>
          <Button size="sm" variant="secondary" onClick={() => setSet(drawSet())}>
            <Dices /> Sortear de novo
          </Button>
        </div>
        <dl className="pm-draw">
          <div>
            <dt>Tema</dt>
            <dd>{set.tema}</dd>
          </div>
          <div>
            <dt>Palavras para usar</dt>
            <dd>{set.palavras.join(' · ')}</dd>
          </div>
          <div>
            <dt>Imagem</dt>
            <dd>{set.imagem}</dd>
          </div>
          <div>
            <dt>Sentimento</dt>
            <dd>{set.sentimento}</dd>
          </div>
        </dl>
        <p className="pm-hint">Use o que quiser do sorteio, ou nada. A folha abaixo é livre.</p>
        <ExerciseBox prompt={`tema: ${set.tema}; palavras: ${set.palavras.join(', ')}; imagem: ${set.imagem}; sentimento: ${set.sentimento}`} big />
      </section>
    </div>
  )
}

/** A folha do exercício: o que ela escrever vira fragmento ou poema (só se ela pedir). */
function ExerciseBox({ prompt, big }: { prompt: string; big?: boolean }) {
  const [text, setText] = useState('')
  const insertFragment = useInsert('poem_fragments')
  const actions = usePoemActions()
  return (
    <div className="pm-exbox">
      <textarea className="pm-quick-input" aria-label={`Escrever: ${prompt}`} placeholder="escreva aqui…" rows={big ? 8 : 4} maxLength={20000} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={!text.trim() || text.length > 5000}
          title={text.length > 5000 ? 'Fragmento vai até 5.000 letras: salve como poema' : undefined}
          onClick={() => {
            insertFragment.mutate({ text: text.trim(), status: 'guardado', tags: [], favorite: false, poemId: null, position: Date.now() })
            setText('')
            toast({ message: 'Guardado em Fragmentos.' })
          }}
        >
          Salvar como fragmento
        </Button>
        <Button
          size="sm"
          disabled={!text.trim()}
          onClick={() => {
            const id = actions.create({ body: text.replace(/\s+$/, '') })
            setText('')
            toast({ message: 'Poema salvo na Biblioteca (como rascunho).', action: { label: 'Abrir', onClick: () => actions.open(id, true) } })
          }}
        >
          Salvar como poema
        </Button>
      </div>
    </div>
  )
}
