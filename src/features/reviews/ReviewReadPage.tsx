import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection, useUpdate } from '@/data/hooks'
import type { MusicTrack, PlaceItem, Review } from '@/domain/entities'
import { placeCatOf } from '@/domain/places'
import { PlaceItemDialog } from '../explore/PlaceItemDialog'
import { itemDiary, ITEM_COLOR } from '../explore/PlaceItemPage'
import { usePlaceCats } from '../explore/usePlaceCats'
import { ItemPage, useGoBack } from '../item/ItemShell'
import { useEditItem, useOpenItem } from '../item/useOpenItem'
import { ReviewWriter, type WriterTarget } from '../watch/ReviewWriter'
import { SEE, useSeeTarget } from './readTarget'
import { ReviewDiary, useReviewDiary } from './ReviewDiary'

const KIND_ONE: Record<Review['targetType'], string> = { filme: 'Filme', serie: 'Série', temporada: 'Temporada', episodio: 'Episódio', franquia: 'Coleção', livro: 'Livro', saga: 'Saga', lugar: 'Lugar', album: 'Álbum', desejo: 'Desejo', compra: 'Compra' }
const COLOR: Record<Review['targetType'], string> = { filme: '#6b4c9a', serie: '#4a6fa8', temporada: '#4a6fa8', episodio: '#4a6fa8', franquia: '#6b4c9a', livro: '#3f7d5e', saga: '#8a5a3c', lugar: '#b8486a', album: '#2c6a80', desejo: '#9a3560', compra: '#9a3560' }
/** O endereço da leitura de um item de lugar (a avaliação dele mora no próprio item). */
export const itemReadId = (id: string) => `item-${id}`

/** Ler uma avaliação em página inteira (/ver/avaliacao/<id>): a página de diário em duas partes, de qualquer coisa. */
export function ReviewReadPage({ id }: { id: string }) {
  const navigate = useNavigate()
  const back = useGoBack(() => navigate({ to: '/avaliacoes' } as never))
  const reviews = useCollection('reviews')
  const items = useCollection('place_items')
  const item = id.startsWith('item-') ? items.data?.find((i) => i.id === id.slice(5)) : undefined
  const tracks = useCollection('music_tracks')
  const track = id.startsWith('musica-') ? tracks.data?.find((t) => t.id === id.slice(7)) : undefined
  const review = reviews.data?.find((r) => r.id === id)
  if (item) return <ItemRead item={item} back={back} />
  if (track) return <TrackRead t={track} back={back} />
  if (review) return <TargetRead r={review} back={back} />
  return (
    <ItemPage color="var(--v-brand)" label="Não encontrado">
      <BackPill onClick={back} />
      <p className="item-empty">{reviews.isLoading || items.isLoading || tracks.isLoading ? 'Carregando…' : 'Esta avaliação não existe mais.'}</p>
    </ItemPage>
  )
}

const BackPill = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="item-back self-start" onClick={onClick}>
    <ArrowLeft aria-hidden /> Voltar
  </button>
)

function ItemRead({ item, back }: { item: PlaceItem; back: () => void }) {
  const places = useCollection('places').data ?? []
  const open = useOpenItem()
  const [editing, setEditing] = useState(false)
  const place = places.find((p) => p.id === item.placeId) ?? null
  return (
    <ItemPage color={ITEM_COLOR} label={`Avaliação: ${item.name}`}>
      <BackPill onClick={back} />
      <ReviewDiary
        d={itemDiary(item, place)}
        onEdit={() => setEditing(true)}
        actions={
          <Button size="sm" variant="secondary" onClick={() => open('item', item.id)}>
            Ver o item
          </Button>
        }
      />
      <PlaceItemDialog item={editing ? item : null} draft={null} tried onOpenChange={(o) => !o && setEditing(false)} />
    </ItemPage>
  )
}

/** Uma música com nota: a nota e a anotação dela, na mesma página de diário. */
function TrackRead({ t, back }: { t: MusicTrack; back: () => void }) {
  const album = useCollection('music_albums').data?.find((a) => a.id === t.albumId)
  const open = useOpenItem()
  const edit = useEditItem()
  return (
    <ItemPage color={COLOR.album} label={`Avaliação: ${t.title}`}>
      <BackPill onClick={back} />
      <ReviewDiary
        d={{ label: `Avaliação de ${t.title}`, name: t.title, image: album?.cover, rating: t.rating, sub: ['Música', t.artist, album?.title].filter(Boolean).join(' · '), feelings: t.moods, qa: t.notes?.trim() ? [{ q: 'O que anotei', a: t.notes.trim() }] : [] }}
        onEdit={() => edit('musica', t.id)}
        actions={
          <Button size="sm" variant="secondary" onClick={() => open('musica', t.id)}>
            Ver a música
          </Button>
        }
      />
    </ItemPage>
  )
}

function TargetRead({ r, back }: { r: Review; back: () => void }) {
  const open = useOpenItem()
  const diary = useReviewDiary()
  const { cats } = usePlaceCats()
  const places = useCollection('places').data ?? []
  const updatePlace = useUpdate('places')
  const updateAlbum = useUpdate('music_albums')
  const [writer, setWriter] = useState<WriterTarget | null>(null)
  const d = diary(r, 'Avaliação')
  const k = r.targetType
  const place = k === 'lugar' ? places.find((p) => p.id === r.targetId) : undefined
  const see = useSeeTarget()
  const edit = () =>
    setWriter({
      ref: { targetType: k, targetId: r.targetId, season: r.season ?? null, episode: r.episode ?? null },
      label: d.name,
      kindLabel: KIND_ONE[k],
      poster: d.image,
      finishedOn: r.finishedOn ?? place?.visitedOn ?? null,
      ratingTitleId: k === 'filme' || k === 'serie' ? r.targetId : null,
      // a nota vai também para o lugar e para o álbum
      onSaved: (x, status) => {
        if (status !== 'feita') return
        if (k === 'lugar') updatePlace.mutate({ id: r.targetId, patch: { rating: x.rating ?? null } })
        if (k === 'album') updateAlbum.mutate({ id: r.targetId, patch: { rating: x.rating ?? null } })
      },
    })
  return (
    <ItemPage color={(place && placeCatOf(cats, place.kind)?.color) || COLOR[k]} label={`Avaliação: ${d.name}`}>
      <BackPill onClick={back} />
      <ReviewDiary
        d={d}
        onEdit={edit}
        editLabel={r.status === 'rascunho' ? 'Continuar' : 'Editar'}
        onOpenItem={(iid) => open('item', iid)}
        actions={
          <Button size="sm" variant="secondary" onClick={() => see(r)}>
            {SEE[k]}
          </Button>
        }
      />
      <ReviewWriter target={writer} onClose={() => setWriter(null)} />
    </ItemPage>
  )
}
