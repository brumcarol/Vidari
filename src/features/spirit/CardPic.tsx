import type { SpiritNode } from '@/domain/entities'
import { cardArt } from '@/domain/cards'
import { CardImg } from './CardImg'

/** A carta: a imagem dela ou, sem imagem, uma carta desenhada com o número e o nome (29/12). */
export function CardPic({ n }: { n: SpiritNode }) {
  if (n.image || cardArt(n)) return <CardImg n={n} />
  const words = n.title.split(' ')
  const lines = words.length > 2 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [n.title]
  return (
    <svg className="card-pic" viewBox="0 0 116 200" role="img" aria-label={n.title}>
      <rect width="116" height="200" rx="9" fill={n.book === 'cigano' ? '#1d4a3b' : '#2a2360'} />
      <rect x="6" y="6" width="104" height="188" rx="6" fill="none" stroke="#e6d8c2" strokeOpacity=".7" />
      <g fill="none" stroke="#e6d8c2" strokeOpacity=".5">
        <circle cx="58" cy="88" r="36" />
        <circle cx="58" cy="88" r="29" />
        {Array.from({ length: 16 }, (_, i) => <path key={i} d="M58 46V38" transform={`rotate(${i * 22.5} 58 88)`} />)}
      </g>
      {[[18, 20], [98, 20], [18, 180], [98, 180]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x} ${y! - 5}Q${x} ${y} ${x! + 5} ${y}Q${x} ${y} ${x} ${y! + 5}Q${x} ${y} ${x! - 5} ${y}Q${x} ${y} ${x} ${y! - 5}Z`} fill="#e6d8c2" />)}
      <text x="58" y="100" textAnchor="middle" fill="#fff" style={{ font: '500 34px var(--font-display)' }}>{typeof n.meta.n === 'number' ? n.meta.n : '✦'}</text>
      {lines.map((l, i) => <text key={i} x="58" y={155 + i * 14 - (lines.length - 1) * 5} textAnchor="middle" fill="#fff" style={{ font: '600 11px var(--font-body)' }}>{l}</text>)}
    </svg>
  )
}
