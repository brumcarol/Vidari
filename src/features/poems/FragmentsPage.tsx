import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { PenLine, Trash2 } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { FRAGMENT_STATUS_LABELS, FRAGMENT_STATUSES, type FragmentStatus, type PoemFragment } from '@/domain/entities'
import { fold, poemName } from '@/domain/poems'
import { useRemove, useUpdate } from '@/data/hooks'
import { useAutosave } from '@/data/useAutosave'
import { Button, EmptyState, TagInput } from '@/design-system/components'
import { PageHeader } from '../common/PageHeader'
import { SearchBox } from '../common/SearchBox'
import { FavFilter } from '../common/FavFilter'
import { FavStar } from '../common/FavStar'
import { useFragmentToPoem, usePoemsData } from './data'
import { poemHref, QuickFragment, whenText } from './cards'

/** Caderno de Poemas › Fragmentos: palavras, frases e versos soltos. Guardar rápido e, um dia, virar poema. */
export function PoemFragmentsPage() {
  const page = pageByKey('poemas-fragmentos')!
  const data = usePoemsData()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<FragmentStatus | 'todos'>('todos')
  const [fav, setFav] = useState(false)
  const [tag, setTag] = useState('')
  const tags = useMemo(() => [...new Set(data.fragments.flatMap((f) => f.tags))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [data.fragments])
  const list = useMemo(() => {
    const k = fold(q.trim())
    return data.fragments
      .filter((f) => (status === 'todos' || f.status === status) && (!fav || f.favorite) && (!tag || f.tags.includes(tag)) && (!k || fold(f.text).includes(k) || f.tags.some((t) => fold(t).includes(k))))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [data.fragments, q, status, fav, tag])
  const count = (s: FragmentStatus) => data.fragments.filter((f) => f.status === s).length
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <section className="card p-4" aria-label="Guardar um fragmento">
          <QuickFragment />
        </section>
        <div className="filter-bar" role="group" aria-label="Filtrar os fragmentos">
          <button type="button" className="chip" aria-pressed={status === 'todos'} onClick={() => setStatus('todos')}>
            Todos ({data.fragments.length})
          </button>
          {FRAGMENT_STATUSES.map((s) => (
            <button key={s} type="button" className="chip" aria-pressed={status === s} onClick={() => setStatus(s)}>
              {FRAGMENT_STATUS_LABELS[s]} ({count(s)})
            </button>
          ))}
          {tags.length > 0 && (
            <select className="input input-sm" aria-label="Etiqueta" value={tag} onChange={(e) => setTag(e.target.value)}>
              <option value="">Toda etiqueta</option>
              {tags.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
          )}
          <FavFilter on={fav} onChange={setFav} />
          <SearchBox value={q} onChange={setQ} label="Buscar nos fragmentos" className="ml-auto" />
        </div>
        {data.loading && !data.fragments.length ? (
          <p className="text-sm text-muted">Carregando…</p>
        ) : list.length ? (
          <ul className="pm-frags" aria-label="Fragmentos">
            {list.map((f) => (
              <FragmentCard key={f.id} f={f} tagSuggestions={tags} />
            ))}
          </ul>
        ) : (
          <div className="card">
            {data.fragments.length ? (
              <EmptyState title="Nenhum fragmento com esses filtros." />
            ) : (
              <EmptyState title="Nenhum fragmento ainda.">Um verso que apareceu no ônibus, uma palavra bonita, uma imagem: guarde aqui. Só o texto é preciso.</EmptyState>
            )}
          </div>
        )}
        <p className="pm-hint">“Transformar em poema” abre um poema novo com o fragmento dentro. O fragmento continua igual e passa a mostrar para qual poema foi.</p>
      </div>
    </>
  )
}

function FragmentCard({ f, tagSuggestions }: { f: PoemFragment; tagSuggestions: string[] }) {
  const update = useUpdate('poem_fragments')
  const remove = useRemove('poem_fragments')
  const toPoem = useFragmentToPoem()
  const data = usePoemsData()
  const [text, setText, flush] = useAutosave(f.text, (v) => v.trim() && update.mutate({ id: f.id, patch: { text: v.slice(0, 5000) } }))
  const [tagsOpen, setTagsOpen] = useState(false)
  const poem = f.poemId ? data.poems.find((p) => p.id === f.poemId) : undefined
  return (
    <li className="pm-frag">
      <textarea className="pm-frag-text" aria-label="Fragmento" value={text} maxLength={5000} rows={Math.min(8, Math.max(2, text.split('\n').length))} onChange={(e) => setText(e.target.value)} onBlur={flush} />
      <div className="pm-frag-meta">
        <select className="input input-sm" aria-label="Situação do fragmento" value={f.status} onChange={(e) => update.mutate({ id: f.id, patch: { status: e.target.value as FragmentStatus } })}>
          {FRAGMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {FRAGMENT_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        {poem && (
          <Link to={poemHref(poem.id) as never} className="pm-badge is-col">
            → {poemName(poem)}
          </Link>
        )}
        {f.tags.map((t) => (
          <span key={t} className="pm-badge is-tag">
            #{t}
          </span>
        ))}
        <button type="button" className="pm-linkbtn" onClick={() => setTagsOpen(!tagsOpen)}>
          {tagsOpen ? 'fechar etiquetas' : 'etiquetas'}
        </button>
        <span className="text-xs text-muted">{whenText(f.createdAt)}</span>
      </div>
      {tagsOpen && <TagInput label="Etiquetas do fragmento" values={f.tags} max={30} maxLength={60} suggestions={tagSuggestions} onChange={(tags) => update.mutate({ id: f.id, patch: { tags } })} />}
      <div className="pm-frag-acts">
        <Button size="sm" variant="secondary" onClick={() => (flush(), toPoem({ ...f, text }))} disabled={!text.trim()}>
          <PenLine /> Transformar em poema
        </Button>
        <FavStar on={f.favorite} label="o fragmento" onChange={(favorite) => update.mutate({ id: f.id, patch: { favorite } })} />
        <button
          type="button"
          className="icon-btn icon-btn-sm ml-auto"
          aria-label="Excluir o fragmento"
          onClick={() => {
            if (window.confirm('Excluir este fragmento? Ele fica na Lixeira por 30 dias.')) remove.mutate(f, 'Fragmento excluído')
          }}
        >
          <Trash2 aria-hidden />
        </button>
      </div>
    </li>
  )
}
