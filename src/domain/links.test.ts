import { describe, expect, it } from 'vitest'
import type { EntityLink, Review } from './entities'
import { linksOf } from './links'

const L = (id: string, fromType: string, fromId: string, toType: string, toId: string, relation = 'parecido') => ({ id, fromType, fromId, toType, toId, relation, note: null, createdAt: '', updatedAt: '' }) as unknown as EntityLink
const R = (id: string, targetType: string, targetId: string, links: { kind: string; refId: string }[]) => ({ id, targetType, targetId, links: links.map((l, i) => ({ id: `l${i}`, label: '', ...l })) }) as unknown as Review

describe('Ligações nos dois lados', () => {
  it('aparece no filme e na música', () => {
    const links = [L('a', 'titulo', 'f1', 'musica', 'm1', 'me lembrou')]
    expect(linksOf({ type: 'titulo', id: 'f1' }, links, [])[0]).toMatchObject({ other: { type: 'musica', id: 'm1' }, relation: 'me lembrou' })
    expect(linksOf({ type: 'musica', id: 'm1' }, links, [])[0]).toMatchObject({ other: { type: 'titulo', id: 'f1' } })
  })
  it('as ligações "me lembra" das avaliações entram, dos dois lados', () => {
    const reviews = [R('r', 'filme', 'f1', [{ kind: 'livro', refId: 'b1' }])]
    expect(linksOf({ type: 'titulo', id: 'f1' }, [], reviews)[0]).toMatchObject({ other: { type: 'livro', id: 'b1' }, fromReview: true })
    expect(linksOf({ type: 'livro', id: 'b1' }, [], reviews)[0]).toMatchObject({ other: { type: 'titulo', id: 'f1' } })
  })
  it('não repete nem liga com ela mesma', () => {
    const links = [L('a', 'titulo', 'f1', 'livro', 'b1', 'me lembrou'), L('b', 'titulo', 'f1', 'titulo', 'f1')]
    const reviews = [R('r', 'filme', 'f1', [{ kind: 'livro', refId: 'b1' }])]
    expect(linksOf({ type: 'titulo', id: 'f1' }, links, reviews)).toHaveLength(1)
  })
})
