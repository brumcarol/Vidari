import { describe, expect, it } from 'vitest'
import { albumReviewFromOld } from './migrateAlbumReviews'

describe('avaliação antiga do álbum', () => {
  it('as 4 perguntas viram as perguntas da avaliação guiada, com sentimentos, ligações e a nota', () => {
    const r = albumReviewFromOld({ phrase: ' Lindo ', favorite: 'Faixa 2', felt: '', moment: 'domingo', feelings: ['calma'], links: [{ id: 'x', kind: 'livro', label: 'Livro', questionId: 'album' }] }, 4)
    expect(r?.answers).toEqual({ frase: 'Lindo', faixa_favorita: 'Faixa 2', momento: 'domingo' })
    expect(r?.feelings).toEqual(['calma'])
    expect(r?.links[0]?.questionId).toBe('me_lembra')
    expect(r?.rating).toBe(4)
    expect(r?.status).toBe('feita')
  })
  it('sem nada escrito e sem nota, não cria avaliação', () => {
    expect(albumReviewFromOld({ phrase: '  ', feelings: [] }, null)).toBeNull()
  })
})
