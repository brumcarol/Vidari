import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { DEFAULT_JOURNAL_CATS, type JournalCat } from '@/domain/journal'
import { newBlockId } from '@/domain/studies'
import { useJournalPrefs } from './data'

const move = <T,>(list: T[], i: number, d: number) => {
  const j = i + d
  if (j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j]!, next[i]!]
  return next
}

/**
 * Editar as perguntas do Diário: categorias e perguntas (criar, renomear, mudar a ordem, tirar).
 * O que já foi escrito não muda: cada resposta guarda a pergunta daquele dia.
 */
export function QuestionsEditor({ onClose }: { onClose: () => void }) {
  const prefs = useJournalPrefs()
  const [cats, setCats] = useState<JournalCat[]>(() => structuredClone(prefs.cats))
  const setCat = (i: number, c: JournalCat) => setCats(cats.map((x, j) => (j === i ? c : x)))
  const save = () => {
    const clean = cats.map((c) => ({ ...c, name: c.name.trim() || 'Sem nome', qs: c.qs.filter((q) => q.text.trim()).map((q) => ({ ...q, text: q.text.trim() })) }))
    prefs.saveCats(clean)
    toast({ message: 'Perguntas salvas. O que você já escreveu continua igual.' })
    onClose()
  }
  return (
    <Dialog side open onOpenChange={(o) => !o && onClose()} title="Editar perguntas" description="Mude, crie, tire e reorganize as perguntas e as categorias. Nenhuma é obrigatória; o que você já escreveu continua guardado com a pergunta daquele dia." wide>
      <div className="jn-qedit">
        {cats.map((c, i) => (
          <section key={c.id} className="jn-qedit-cat" aria-label={`Categoria ${c.name}`}>
            <div className="jn-qedit-head">
              <input className="input jn-qedit-name" value={c.name} maxLength={40} aria-label="Nome da categoria" onChange={(e) => setCat(i, { ...c, name: e.target.value })} />
              <button type="button" className="icon-btn" aria-label={`Subir a categoria ${c.name}`} disabled={i === 0} onClick={() => setCats(move(cats, i, -1))}>
                <ArrowUp aria-hidden />
              </button>
              <button type="button" className="icon-btn" aria-label={`Descer a categoria ${c.name}`} disabled={i === cats.length - 1} onClick={() => setCats(move(cats, i, 1))}>
                <ArrowDown aria-hidden />
              </button>
              <button type="button" className="icon-btn" aria-label={`Tirar a categoria ${c.name}`} onClick={() => window.confirm(`Tirar a categoria “${c.name}” e as perguntas dela? O que já foi escrito continua nos dias.`) && setCats(cats.filter((_, j) => j !== i))}>
                <Trash2 aria-hidden />
              </button>
            </div>
            <ol className="jn-qedit-list">
              {c.qs.map((q, k) => (
                <li key={q.id}>
                  <input className="input input-sm" value={q.text} maxLength={400} aria-label={`Pergunta ${k + 1} de ${c.name}`} onChange={(e) => setCat(i, { ...c, qs: c.qs.map((x, m) => (m === k ? { ...x, text: e.target.value } : x)) })} />
                  <button type="button" className="icon-btn" aria-label="Subir a pergunta" disabled={k === 0} onClick={() => setCat(i, { ...c, qs: move(c.qs, k, -1) })}>
                    <ArrowUp aria-hidden />
                  </button>
                  <button type="button" className="icon-btn" aria-label="Descer a pergunta" disabled={k === c.qs.length - 1} onClick={() => setCat(i, { ...c, qs: move(c.qs, k, 1) })}>
                    <ArrowDown aria-hidden />
                  </button>
                  <button type="button" className="icon-btn" aria-label={`Tirar a pergunta “${q.text}”`} onClick={() => setCat(i, { ...c, qs: c.qs.filter((_, m) => m !== k) })}>
                    <Trash2 aria-hidden />
                  </button>
                </li>
              ))}
            </ol>
            <button type="button" className="jn-add-q" onClick={() => setCat(i, { ...c, qs: [...c.qs, { id: `q${newBlockId()}`, text: '' }] })}>
              <Plus aria-hidden /> Pergunta
            </button>
          </section>
        ))}
        <button type="button" className="jn-add-q is-cat" onClick={() => setCats([...cats, { id: `c${newBlockId()}`, name: 'Nova categoria', qs: [{ id: `q${newBlockId()}`, text: '' }] }])}>
          <Plus aria-hidden /> Categoria
        </button>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" onClick={() => window.confirm('Voltar às perguntas de fábrica? As suas mudanças nas perguntas somem (o que já foi escrito continua).') && setCats(structuredClone(DEFAULT_JOURNAL_CATS))}>
          Perguntas de fábrica
        </Button>
        <span className="flex gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={save}>
            Salvar perguntas
          </Button>
        </span>
      </div>
    </Dialog>
  )
}
