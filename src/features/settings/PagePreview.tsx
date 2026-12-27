import { useState, type CSSProperties, type ReactNode } from 'react'
import { PALETTE_KEYS } from '@/design-system/tokens/presets'
import { DEFAULT_TOKENS, type TokenValues } from '@/design-system/tokens/definitions'

const PAGES = ['Início', 'Calendário', 'Livros', 'Finanças'] as const
const mix = (n: number) => `color-mix(in srgb, var(--pp-brand) ${n}%, var(--pp-card))`

/** Uma página do VIDARI em miniatura com as cores dadas: tocar no menu dela troca a página mostrada. Tudo nela é desenho de exemplo. */
export function PagePreview({ t, label, small }: { t: TokenValues; label: string; small?: boolean }) {
  const [page, setPage] = useState<(typeof PAGES)[number]>('Livros')
  const vars = Object.fromEntries(PALETTE_KEYS.map((k) => [`--pp-${k.replace(/^color\./, '').replace('.', '-').replace('card-bg', 'card')}`, t[k] ?? DEFAULT_TOKENS[k]!])) as CSSProperties
  return (
    <figure className={small ? 'pp is-small' : 'pp'} aria-label={label} style={vars}>
      <nav aria-label={`Página de exemplo (${label})`}>
        <b aria-hidden>VIDARI</b>
        {PAGES.map((p) => (
          <button key={p} type="button" aria-pressed={p === page} onClick={() => setPage(p)}>
            {p}
          </button>
        ))}
      </nav>
      <div className="pp-main" aria-hidden>
        <h4>{page}</h4>
        <Body page={page} />
      </div>
      <figcaption>{label} · exemplo</figcaption>
    </figure>
  )
}

const Bar = ({ on, off, add }: { on: string; off: string; add: string }) => (
  <p className="pp-bar">
    <span className="is-on">{on}</span>
    <span>{off}</span>
    <span className="is-add">+ {add}</span>
  </p>
)
const Card = ({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) => (
  <div className="pp-card">
    <b>{title}</b>
    {sub && <small>{sub}</small>}
    {children}
  </div>
)
const Meter = ({ n }: { n: number }) => (
  <span className="pp-meter">
    <i style={{ width: `${n}%` }} />
  </span>
)

function Body({ page }: { page: (typeof PAGES)[number] }) {
  if (page === 'Livros')
    return (
      <>
        <Bar on="Capas" off="Tabela" add="Novo livro" />
        <div className="pp-three">
          {(['Lendo agora', 'Quero ler', 'Lidos'] as const).map((x, i) => (
            <Card key={x} title={x} sub="livros">
              <i className="pp-pic" style={{ background: mix(85 - i * 25) }} />
            </Card>
          ))}
        </div>
        <Card title="Meta do ano" sub="quanto já leu">
          <Meter n={75} />
          <em>ver todos</em>
        </Card>
      </>
    )
  if (page === 'Finanças')
    return (
      <>
        <Bar on="Mês" off="Ano" add="Lançar" />
        <div className="pp-three">
          {(['Entrou', 'Saiu', 'Sobrou'] as const).map((x, i) => (
            <Card key={x} title={x} sub="R$">
              <Meter n={90 - i * 28} />
            </Card>
          ))}
        </div>
        <Card title="Próximas contas" sub="o que vence esta semana">
          <span className="pp-line">
            Luz <u>paga</u>
          </span>
          <span className="pp-line">
            Internet <u>em 3 dias</u>
          </span>
          <em>ver contas</em>
        </Card>
      </>
    )
  if (page === 'Calendário')
    return (
      <>
        <Bar on="Mês" off="Semana" add="Evento" />
        <div className="pp-card pp-cal">
          {Array.from({ length: 28 }, (_, i) => (
            <span key={i} className={i === 9 ? 'is-today' : i % 6 === 2 ? 'is-busy' : undefined}>
              {i + 1}
            </span>
          ))}
        </div>
      </>
    )
  return (
    <>
      <Bar on="Hoje" off="Semana" add="Anotar" />
      <Card title="Hábitos de hoje" sub="metade já feita">
        <Meter n={50} />
      </Card>
      <Card title="Para fazer">
        <span className="pp-line">
          Regar as plantas <u>hoje</u>
        </span>
        <span className="pp-line">
          Ler um capítulo <u>à noite</u>
        </span>
        <em>ver pendências</em>
      </Card>
    </>
  )
}
