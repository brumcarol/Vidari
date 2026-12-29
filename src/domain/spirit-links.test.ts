import { describe, expect, it } from 'vitest'
import type { SpiritNode } from './entities'
import { newNode } from './spirit'
import { NO_LINK, pageOfCapsule } from './spirit-links'

const page = (id: string, book: SpiritNode['book'], title: string) => ({ ...newNode({ book, kind: 'pagina', title }), id }) as SpiritNode
const nodes = [page('b', 'bruxaria-grimorio', 'Elemento Terra'), page('p', 'pombagira-grimorio', 'Terra'), page('s', 'bruxaria-sombras', 'Terra'), page('l', 'bruxaria-grimorio', 'Lua')]
const at = (book: SpiritNode['book'], more = {}) => ({ book, group: 'Elemento', ...more })

describe('a página que uma cápsula abre', () => {
  it('prefere a do próprio livro, com ou sem o nome da propriedade na frente', () => {
    expect(pageOfCapsule(nodes, 'terra', at('bruxaria-grimorio'))?.id).toBe('b')
    expect(pageOfCapsule(nodes, 'Terra', at('pombagira-grimorio'))?.id).toBe('p')
    expect(pageOfCapsule(nodes, 'Terra', at('bruxaria-sombras'))?.id).toBe('s')
  })
  it('abre a escolhida por ela; sem ligação ou sem página, não abre nada', () => {
    expect(pageOfCapsule(nodes, 'Terra', at('bruxaria-grimorio', { to: 'l' }))?.id).toBe('l')
    expect(pageOfCapsule(nodes, 'Terra', at('bruxaria-grimorio', { to: NO_LINK }))).toBeNull()
    expect(pageOfCapsule(nodes, 'Fogo', at('bruxaria-grimorio'))).toBeNull()
    expect(pageOfCapsule(nodes, 'Terra', at('bruxaria-grimorio', { id: 'b' }))?.id).toBe('s')
  })
})
