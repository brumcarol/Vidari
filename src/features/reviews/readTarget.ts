import { useNavigate } from '@tanstack/react-router'
import type { Review } from '@/domain/entities'

export const SEE: Record<Review['targetType'], string> = { filme: 'Ver o filme', serie: 'Ver a série', temporada: 'Ver a série', episodio: 'Ver a série', franquia: 'Ver a coleção', livro: 'Ver o livro', saga: 'Ver a saga', lugar: 'Ver o lugar', album: 'Ver o álbum', desejo: 'Ver o desejo', compra: 'Ver nas Compras' }
/** O endereço da leitura de uma música com nota (a avaliação mora na própria música). */
export const trackReadId = (id: string) => `musica-${id}`

/** Abre a coisa avaliada (o filme, a série, o livro, o lugar, o álbum…). */
export function useSeeTarget() {
  const navigate = useNavigate()
  return ({ targetType: k, targetId }: Pick<Review, 'targetType' | 'targetId'>) => {
    if (k === 'livro') return void navigate({ to: '/biblioteca/livros', search: { b: targetId } } as never)
    if (k === 'franquia') return void navigate({ to: '/assistir/filmes', search: { f: targetId } } as never)
    if (k === 'compra') return void navigate({ to: '/pilares/financas/compras/gerais' } as never)
    if (k === 'lugar' || k === 'saga' || k === 'album' || k === 'desejo') return void navigate({ to: '/ver/$tipo/$id', params: { tipo: k, id: targetId } } as never)
    void navigate({ to: k === 'filme' ? '/assistir/filmes' : '/assistir/series', search: { t: targetId } } as never)
  }
}
