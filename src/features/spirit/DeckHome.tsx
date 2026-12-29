import { useNavigate } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { Card } from '@/design-system/components'
import { Icon } from '@/design-system/icons/Icon'
import { SUIT_LOOK } from '@/domain/cards'
import type { SpiritNode } from '@/domain/entities'
import { inDeckBook, isDeckGroup, nodeRoute } from '@/domain/spirit'
import { dateFriendly } from '@/lib/format'
import { SubpageHub } from '../common/SubpageHub'
import { LeafCards } from './BookSheet'
import { CardPic } from './CardPic'
import type { Deck } from './CardSheet'
import type { SpiritData } from './data'
import { MoonToday } from './HomeBlocks'
import { cardToStudy } from './SpiritHome'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** A página do baralho (29/12): os atalhos numa linha e os blocos, como na inicial de Espiritualidade. */
export function DeckHome({ deck, root, data, onRecord }: { deck: Deck; root: string; data: SpiritData; onRecord: (id: string) => void }) {
  const navigate = useNavigate()
  const cards = data.cards(deck)
  const minor = cards.filter((c) => c.meta.arcano === 'menor').length
  const recs = data.records.filter((r) => r.kind === 'tiragem' && (r.area ?? 'taro') === deck).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const methods = data.of('metodo', deck)
  const groups = data.of('capitulo', deck).filter((g) => isDeckGroup(g) && g.builtinKey !== 'taro:menores')
  const suits = groups.filter((g) => g.builtinKey !== 'taro:maiores').length
  const done = (xs: SpiritNode[]) => xs.filter((c) => c.study === 'estudado').length
  const pages = data.nodes.filter((n) => n.book === deck && (inDeckBook(n) || n.meta.grimorio === true) && n.kind !== 'livro' && !n.builtinKey)
  const info = { maiores: plural(cards.length - minor, 'carta', 'cartas'), menores: plural(minor, 'carta', 'cartas'), cartas: plural(cards.length, 'carta', 'cartas'), naipes: plural(suits, 'naipe', 'naipes'), grupos: plural(suits, 'grupo', 'grupos'), significados: 'o que observar', tiragens: plural(methods.length, 'jeito', 'jeitos'), estudos: `${done(cards)} de ${cards.length}`, grimorio: 'as cartas em livro', sombras: plural(recs.length, 'tiragem', 'tiragens') }
  const to = (id: string) => pageByKey(`${root}-${id}`)!.path
  const open = (n: SpiritNode) => void navigate(nodeRoute(n) as never)
  const study = cardToStudy(data, deck)
  // quantas vezes cada carta já saiu nas tiragens
  const times = new Map<string, number>()
  for (const r of recs) for (const c of r.cards) if (c.cardId) times.set(c.cardId, (times.get(c.cardId) ?? 0) + 1)
  const often = [...times].sort((a, b) => b[1] - a[1]).flatMap(([id, n]) => ((c) => (c ? [{ c, n }] : []))(data.byId.get(id))).slice(0, 4)
  const drawn = [...pages].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4)
  return (
    <>
      <div className="hub-line" style={{ '--n': Object.keys(info).filter((k) => pageByKey(`${root}-${k}`)).length } as React.CSSProperties}>
        <SubpageHub parent={root} info={Object.fromEntries(Object.entries(info).map(([k, v]) => [`${root}-${k}`, v]))} label={`Partes de ${pageByKey(root)!.label}`} />
      </div>
      <div className="sp-mas">
        <Card className="is-two" icon="layout-grid" label="Últimas tiragens" title={<>Últimas tiragens {recs.length > 0 && <span className="card-count">{recs.length}</span>}</>} action={{ label: 'Ver tudo', to: to('sombras') }}>
          {recs.length ? (
            <ul className="dk-reads">
              {recs.slice(0, 3).map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => onRecord(r.id)}>
                    <span className="dk-fan">
                      {r.cards.slice(0, 3).map((c) => ((n) => (n ? <CardPic key={c.id} n={n} /> : <i key={c.id} />))(data.byId.get(c.cardId ?? '')))}
                    </span>
                    <b>{r.title || 'Tiragem'}</b>
                    <small>{r.date ? dateFriendly(r.date) : ''}</small>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-sm text-muted">As tiragens que você registrar aparecem aqui, com as cartas.</p>
          )}
        </Card>
        {study && (
          <Card icon="wand-sparkles" label="Carta para estudar" title="Carta para estudar">
            <div className="sp-card2 is-one">
              <button type="button" aria-label={`Abrir ${study.title}`} onClick={() => open(study)}>
                <span><CardPic n={study} /></span>
                <b>{study.title}</b>
              </button>
            </div>
          </Card>
        )}
        <Card icon="graduation-cap" label="Meus estudos" title="Meus estudos" action={{ label: 'Ver tudo', to: to('estudos') }}>
          <ul className="dk-prog">
            {groups.map((g) => {
              const xs = cards.filter((c) => c.parentId === g.id)
              const n = done(xs)
              return (
                <li key={g.id}>
                  <button type="button" onClick={() => open(g)}>
                    <Icon name={SUIT_LOOK[g.title]?.icon ?? (g.builtinKey === 'taro:maiores' ? 'sun' : 'layers')} aria-hidden />
                    <b>{g.title}</b>
                    <small>{n} de {xs.length}</small>
                    <i><span style={{ width: `${xs.length ? Math.max(3, (n / xs.length) * 100) : 0}%` }} /></i>
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>
        <Card icon="sparkles" label="Cartas que mais saem" title="Cartas que mais saem">
          {often.length ? (
            <ul className="dk-often">
              {often.map(({ c, n }) => (
                <li key={c.id}>
                  <button type="button" onClick={() => open(c)}>
                    <CardPic n={c} />
                    <span>
                      <b>{c.title}</b>
                      <small>{plural(n, 'vez', 'vezes')}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-sm text-muted">Depois das primeiras tiragens, as cartas que mais aparecem ficam aqui.</p>
          )}
        </Card>
        <MoonToday />
        <Card icon="layers" label="Tipos de tiragem" title="Tipos de tiragem" action={{ label: 'Ver tudo', to: to('tiragens') }}>
          <ul className="dk-ways">
            {methods.slice(0, 5).map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => open(m)}>
                  <b>{m.title}</b>
                  <small>{plural(Array.isArray(m.meta.positions) ? m.meta.positions.length : 0, 'carta', 'cartas')}</small>
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="is-two is-leaves" icon="feather" label="Últimas páginas escritas" title="Últimas páginas escritas" action={{ label: 'Grimório', to: to('grimorio') }}>
          {drawn.length ? <LeafCards label="Últimas páginas" onOpen={open} items={drawn.map((n) => ({ n, sub: inDeckBook(n) ? 'Livro das Sombras' : 'Grimório' }))} /> : <p className="m-0 text-sm text-muted">As folhas que você escrever no Grimório e no Livro das Sombras aparecem aqui.</p>}
        </Card>
      </div>
    </>
  )
}
