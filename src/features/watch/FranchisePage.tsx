import { useState } from 'react'
import { Pencil } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection, useUpdate } from '@/data/hooks'
import type { Franchise, Title } from '@/domain/entities'
import { genreHue } from '@/domain/genres'
import { byFranchiseOrder, findReview } from '@/domain/watch'
import { Poster, Stars } from './parts'
import { ReviewWriter, type WriterTarget } from './ReviewWriter'
import { StatusTag } from './StatusTag'
import { ReviewView } from './ReviewView'
import { CollectionDialog } from './Collections'
import { ItemBody, ItemHero, ItemPage, Panel, Props } from '../item/ItemShell'
import { FavStar } from '../common/FavStar'

/** A página da coleção (série de filmes): a ordem dos filmes, a review de cada um e a review geral. */
export function FranchisePage({ franchise, onBack, onOpen }: { franchise: Franchise; onBack: () => void; onOpen: (t: Title) => void }) {
  const titles = useCollection('titles').data ?? []
  const update = useUpdate('franchises')
  const reviews = useCollection('reviews').data ?? []
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const [editing, setEditing] = useState(false)
  const films = titles.filter((t) => t.franchiseId === franchise.id).sort(byFranchiseOrder)
  const r = findReview(reviews, { targetType: 'franquia', targetId: franchise.id })
  const done = films.filter((t) => t.status === 'finalizado').length
  const write = () => setWriter({ ref: { targetType: 'franquia', targetId: franchise.id }, label: franchise.name, kindLabel: 'Coleção', poster: films[0]?.poster, finishedOn: films.map((t) => t.finishedOn ?? '').sort().pop() || null })
  const years = films.map((t) => t.year).filter((y): y is number => !!y)
  const span = years.length ? (Math.min(...years) === Math.max(...years) ? String(years[0]) : `${Math.min(...years)}–${Math.max(...years)}`) : null

  return (
    <ItemPage color={`oklch(0.52 0.1 ${genreHue(franchise.name)})`} label={`Coleção: ${franchise.name}`}>
      <ItemHero
        back={{ label: 'Coleções', onClick: onBack }}
        kind={['Coleção', span].filter(Boolean).join(' · ')}
        title={franchise.name}
        subtitle={r?.rating ? <Stars value={r.rating} /> : undefined}
        media={<Poster src={films[0]?.poster} title={franchise.name} className="poster-lg" />}
        facts={[
          { k: 'Filmes', v: String(films.length) },
          { k: 'Vistos', v: `${done} de ${films.length}` },
        ]}
        actions={
          <>
            <FavStar on={!!franchise.favorite} label={franchise.name} onChange={(favorite) => update.mutate({ id: franchise.id, patch: { favorite } })} />
            <Button size="sm" onClick={() => setEditing(true)}>
              <Pencil /> Editar coleção
            </Button>
          </>
        }
      />

      <ItemBody
        main={
          <>
            <Panel title="A ordem dos filmes">
              <ol className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Filmes da coleção">
                {films.map((t, i) => {
                  const fr = findReview(reviews, { targetType: 'filme', targetId: t.id })
                  return (
                    <li key={t.id} className="franchise-row">
                      <span className="franchise-n">{i + 1}</span>
                      <Poster src={t.poster} title={t.title} className="poster-xs" />
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <button type="button" className="pend-title text-left" onClick={() => onOpen(t)}>
                          {t.title}
                          {t.year ? <span className="text-xs text-muted"> · {t.year}</span> : null}
                        </button>
                        <span className="flex flex-wrap items-center gap-1.5">
                          <StatusTag t={t} />
                          {fr?.answers.frase && <span className="text-xs italic text-muted">“{fr.answers.frase}”</span>}
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ol>
              <p className="m-0 mt-2 text-xs text-muted">Para pôr, tirar ou mudar a ordem dos filmes, toque em Editar coleção.</p>
            </Panel>
            {r ? (
              <ReviewView type="franquia" review={r} heading="Review da coleção inteira" empty="" onWrite={write} />
            ) : (
              <Panel title="Review da coleção inteira">
                <p className="item-empty">Cada filme tem a sua review; aqui vai a review da série de filmes inteira (qual é o melhor, o pior, o que achou da história toda).</p>
                {done === films.length && films.length > 0 ? (
                  <Button size="sm" className="mt-2 self-start" onClick={write}>
                    Escrever a review geral
                  </Button>
                ) : (
                  <p className="m-0 mt-2 text-xs text-muted">A review geral abre quando você terminar todos os filmes da coleção.</p>
                )}
              </Panel>
            )}
          </>
        }
        side={
          <Panel title="Detalhes">
            <Props
              rows={[
                { k: 'Filmes', v: String(films.length) },
                { k: 'Vistos', v: `${done} de ${films.length}` },
                { k: 'Anos', v: span },
              ]}
            />
            {franchise.notes && <p className="item-prose mt-3 text-sm">{franchise.notes}</p>}
          </Panel>
        }
      />

      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
      {editing && <CollectionDialog collection={franchise} onClose={() => setEditing(false)} onRemoved={onBack} />}
    </ItemPage>
  )
}
