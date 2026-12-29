import { cardArt, cardAsks, spreadHow, spreadRead } from '@/domain/cards'
import type { SpiritNode } from '@/domain/entities'
import type { SheetBlock } from '@/domain/sheet'
import { SwapImage } from './Binder'
import { CardImg } from './CardImg'
import type { SpiritActions } from './data'
import { AutoText } from './ui'

const Part = ({ title, value, onSave }: { title: string; value: string; onSave: (v: string) => void }) => (
  <section className="rd-text">
    <h2>{title}</h2>
    <AutoText label={title} placeholder="escreva aqui" value={value} onSave={onSave} />
  </section>
)

/** Na folha inteira de uma carta ou de um tipo de tiragem: a carta e os mesmos textos das abas, corridos na página (29/12). */
export function DeckLeaf({ n, actions }: { n: SpiritNode; actions: SpiritActions }) {
  const parts: [string, SheetBlock[]][] = n.kind === 'carta' ? [['perguntas', cardAsks(n)]] : [['como', spreadHow(n)], ['ler', spreadRead(n)]]
  return (
    <div className={n.kind === 'carta' ? 'dk-leaf' : undefined}>
      {n.kind === 'carta' && (
        <figure className="dk-card">
          {n.image || cardArt(n) ? <CardImg n={n} alt={n.title} /> : null}
          <SwapImage name={n.title} own={!!n.image} onChange={(image) => actions.patch(n, { image })} />
        </figure>
      )}
      <div className="dk-parts">
        {n.fields.map((f) => (
          <Part key={f.id} title={f.label} value={f.value} onSave={(value) => actions.patch(n, { fields: n.fields.map((x) => (x.id === f.id ? { ...x, value } : x)) })} />
        ))}
        {parts.flatMap(([key, blocks]) =>
          blocks
            .filter((b) => b.kind === 'texto')
            .map((b) => <Part key={b.id} title={b.title} value={b.text ?? ''} onSave={(text) => actions.patch(n, { meta: { ...n.meta, [key]: blocks.map((x) => (x.id === b.id ? { ...x, text } : x)) } })} />),
        )}
      </div>
    </div>
  )
}
