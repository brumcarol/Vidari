import { useEffect } from 'react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import type { Review, ReviewLink } from '@/domain/entities'

/** As 4 perguntas antigas da avaliação do álbum e onde a resposta fica na avaliação guiada nova. */
const OLD_TO_NEW: [string, string][] = [
  ['phrase', 'frase'],
  ['favorite', 'faixa_favorita'],
  ['felt', 'como_sentiu'],
  ['moment', 'momento'],
]
const done = new Set<string>()

/** A avaliação antiga do álbum (guardada nas preferências) vira uma avaliação guiada pronta. */
export function albumReviewFromOld(data: Record<string, unknown>, rating: number | null | undefined): Pick<Review, 'answers' | 'feelings' | 'links' | 'rating' | 'aspects' | 'status'> | null {
  const answers: Record<string, string> = {}
  for (const [o, n] of OLD_TO_NEW) if (typeof data[o] === 'string' && (data[o] as string).trim()) answers[n] = (data[o] as string).trim()
  const feelings = Array.isArray(data.feelings) ? (data.feelings as unknown[]).filter((f): f is string => typeof f === 'string').slice(0, 30) : []
  const links = Array.isArray(data.links) ? (data.links as ReviewLink[]).map((l) => ({ ...l, questionId: 'me_lembra' })) : []
  if (!Object.keys(answers).length && !feelings.length && !links.length && !rating) return null
  return { answers, feelings, links, rating: rating ?? null, aspects: {}, status: 'feita' }
}

/**
 * Uma vez só: as avaliações de álbum que ela escreveu antes (aba Avaliações da Música) passam para as avaliações guiadas,
 * com as mesmas respostas. A preferência antiga fica marcada como passada, para não repetir.
 */
export function useMigrateAlbumReviews() {
  const pq = useCollection('preferences')
  const rq = useCollection('reviews')
  const aq = useCollection('music_albums')
  const insert = useInsert('reviews')
  const update = useUpdate('preferences')
  useEffect(() => {
    if (pq.isLoading || rq.isLoading || aq.isLoading) return
    const reviews = rq.data ?? []
    for (const p of pq.data ?? []) {
      if (p.deletedAt || !p.key.startsWith('avaliacao:album:') || p.data.migrated || done.has(p.id)) continue
      done.add(p.id)
      const id = p.key.slice('avaliacao:album:'.length)
      const album = (aq.data ?? []).find((a) => a.id === id)
      if (album && !reviews.some((r) => r.targetType === 'album' && r.targetId === id)) {
        const r = albumReviewFromOld(p.data, album.rating)
        if (r) insert.mutate({ targetType: 'album', targetId: id, season: null, episode: null, finishedOn: null, ...r })
      }
      update.mutate({ id: p.id, patch: { data: { ...p.data, migrated: true } } })
    }
  }, [pq.isLoading, rq.isLoading, aq.isLoading, pq.data, rq.data, aq.data, insert, update])
}
