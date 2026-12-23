import type { ReactNode } from 'react'
import type { Hobby } from '@/domain/entities'
import { coverOf } from '@/domain/hobbies'
import { Photo } from '../explore/PhotoField'
import { HobbyIcon } from './HobbyIcon'

/** Os desenhos dos hobbies sem foto (23/12): o assunto vem do nome e da categoria; sem combinação, o pote de materiais. */
const L = '#6b4c9a', B = '#3f6fa8', G = '#2f6b57', M = '#8a5140', R = '#a8446c'
const mix = (c: string, p: number, w = '#fff') => `color-mix(in srgb, ${c} ${p}%, ${w})`

const DRAW: { key: string; re: RegExp; art: ReactNode }[] = [
  {
    key: 'fio', re: /croch|tric|amigurumi|macram|\bl[ãa]\b|tapeç/i,
    art: <><circle cx="76" cy="56" r="29" fill={R} /><path d="M52 42q24 6 47 32M49 56q20 2 36 27M62 31q26 8 42 32M78 27q-22 18-24 48M95 34q-24 16-26 49" stroke={mix(R, 45)} strokeWidth="2.4" fill="none" /><path d="M100 73q22 14 40 2" stroke={R} strokeWidth="2.6" fill="none" /><path d="M36 26L104 88M118 22L58 92" stroke="#fffdfd" strokeWidth="4" strokeLinecap="round" /></>,
  },
  {
    key: 'bordado', re: /bord|costur|ponto|renda|patch|\bmoda\b/i,
    art: <><circle cx="80" cy="50" r="34" fill="#fffdfd" stroke={M} strokeWidth="5" /><rect x="75" y="9" width="10" height="9" rx="2" fill={M} /><path d="M80 70V44" stroke={G} strokeWidth="3" /><path d="M80 62q-12-2-14-12q12 0 14 12M80 58q12-2 14-12q-12 0-14 12" fill={G} /><g fill={R}><circle cx="80" cy="33" r="6" /><circle cx="71" cy="38" r="6" /><circle cx="89" cy="38" r="6" /><circle cx="75" cy="45" r="6" /><circle cx="85" cy="45" r="6" /></g><circle cx="80" cy="40" r="4" fill="#fff" /><path d="M112 74q18 0 22-22" stroke={R} strokeWidth="2" fill="none" /><path d="M134 52l6-20" stroke="#5f5670" strokeWidth="3" strokeLinecap="round" /></>,
  },
  {
    key: 'ceramica', re: /cer[âa]mic|argila|biscuit|escultur|modelagem/i,
    art: <><path d="M62 84q-14-22 2-38q6-6 4-14h24q-2 8 4 14q16 16 2 38z" fill={M} /><path d="M57 60q23 8 46 0" stroke={mix(M, 30)} strokeWidth="4" fill="none" /><ellipse cx="80" cy="32" rx="12" ry="3.5" fill="#3f241c" /><ellipse cx="80" cy="88" rx="38" ry="7" fill={mix(M, 70, '#2a1812')} /></>,
  },
  {
    key: 'musica', re: /viol|guitar|ukulel|baixo|piano|teclado|m[úu]sic|cant|flauta|bateria/i,
    art: <g transform="translate(-6 8) rotate(38 80 55) scale(.92)"><rect x="76" y="-14" width="8" height="58" fill="#4a2c22" /><path d="M80 38c14 0 18 10 14 18c-3 6 6 10 6 20c0 13-10 18-20 18s-20-5-20-18c0-10 9-14 6-20c-4-8 0-18 14-18z" fill={M} /><circle cx="80" cy="64" r="7" fill="#2b1711" /><path d="M78 -10V84M82 -10V84" stroke="#f3e6de" strokeWidth=".8" /></g>,
  },
  {
    key: 'planta', re: /jardi|plant|hort|flor|suculent|bonsai|ervas/i,
    art: <><path d="M50 62h60l-7 30H57z" fill={M} /><rect x="46" y="56" width="68" height="9" rx="3" fill={mix(M, 80, '#2a1812')} /><path d="M80 56V28" stroke={G} strokeWidth="4" /><path d="M80 44q-22 0-26-20q22 0 26 20M80 36q20-2 22-22q-20 2-22 22" fill={G} /><path d="M66 56q-12-4-12-14q12 2 12 14M96 56q12-4 12-14q-12 2-12 14" fill={mix(G, 70)} /></>,
  },
  {
    key: 'foto', re: /foto|v[íi]deo|filmag|c[âa]mera/i,
    art: <><path d="M62 34l6-10h24l6 10z" fill="#2f2540" /><rect x="38" y="33" width="84" height="50" rx="8" fill="#3d3056" /><rect x="38" y="46" width="84" height="22" fill={mix(L, 70)} /><circle cx="80" cy="58" r="20" fill="#fffdfd" /><circle cx="80" cy="58" r="15" fill="#2a2135" /><circle cx="75" cy="53" r="4.5" fill={mix(B, 60)} /><rect x="104" y="38" width="10" height="5" rx="2" fill="#fffdfd" /></>,
  },
  {
    key: 'cozinha', re: /cozin|culin|confeit|p[ãa]o|p[ãa]es|bolo|doce|receita/i,
    art: <><path d="M42 50h76q-2 38-38 38T42 50z" fill="#fffdfd" /><path d="M42 50h76l-1 8H43z" fill={mix(B, 55)} /><path d="M52 50q6-18 28-18t28 18z" fill={mix(M, 45)} /><path d="M96 48L122 14" stroke={M} strokeWidth="5" strokeLinecap="round" /><path d="M60 26q-4-6 0-11M74 24q-4-6 0-11" stroke="#fffdfd" strokeWidth="2.6" fill="none" strokeLinecap="round" /></>,
  },
  {
    key: 'papel', re: /encadern|scrap|origami|papel|caligraf|letter|journal|escri|leitura|livro/i,
    art: <><path d="M80 40Q58 28 30 34V82Q58 76 80 88Q102 76 130 82V34Q102 28 80 40Z" fill="#fffdfd" /><path d="M80 40V88" stroke={L} strokeWidth="2" /><path d="M42 46q16-2 28 3M42 56q16-2 28 3M42 66q16-2 28 3" stroke={mix(L, 40)} strokeWidth="2.2" fill="none" strokeLinecap="round" /><path d="M96 72L126 22" stroke={R} strokeWidth="5" strokeLinecap="round" /><path d="M96 72l1-8 6 3.6z" fill="#2a2135" /></>,
  },
  {
    key: 'movimento', re: /dan[çc]|yoga|ioga|corrid|trilh|caminh|bike|cicl|nata|esport|patin|pilates/i,
    art: <><path d="M22 90L66 26l26 40 14-18 32 42z" fill={mix(G, 75)} /><path d="M66 26l13 20-9-3-6 6-8-6z" fill="#fffdfd" /><path d="M106 48l9 12-7-2-6 4-3-5z" fill="#fffdfd" /><circle cx="124" cy="26" r="9" fill="#fffdfd" /><path d="M20 96q40-14 62-4t58-4" stroke="#fffdfd" strokeWidth="3" strokeDasharray="7 6" fill="none" /></>,
  },
  {
    key: 'pintura', re: /aquarel|pint|desenh|arte|ilustr|tela|tinta/i,
    art: <><rect x="46" y="16" width="68" height="62" rx="3" fill="#fffdfd" /><path d="M52 66Q66 40 80 56T108 46V72H52Z" fill={mix(B, 65)} /><circle cx="94" cy="34" r="8" fill={mix(R, 60)} /><path d="M56 60Q70 48 84 64" stroke={G} strokeWidth="4" fill="none" strokeLinecap="round" /><path d="M118 90L136 34" stroke={M} strokeWidth="4" strokeLinecap="round" /><path d="M136 34q6-10 5-16q-9 4-9 14z" fill={R} /><ellipse cx="34" cy="90" rx="22" ry="7" fill="#fff" /><circle cx="26" cy="89" r="4" fill={L} /><circle cx="36" cy="88" r="4" fill={R} /><circle cx="45" cy="90" r="4" fill={G} /></>,
  },
]
const POT: ReactNode = <><path d="M66 60L52 20M80 60V12M94 60l12-38" stroke={M} strokeWidth="5" strokeLinecap="round" /><path d="M48 22l8-3-6-11z" fill={R} /><path d="M75 14h10l-5-12z" fill={G} /><path d="M102 20l8 4 3-13z" fill={B} /><path d="M56 48h48l-5 42H61z" fill="#fffdfd" /><path d="M57.4 60h45.2l-1.2 10H58.6z" fill={mix(L, 55)} /></>

/** O desenho do hobby: primeiro pelo nome, depois pela categoria. */
export function HobbyDrawing({ h, c }: { h: Pick<Hobby, 'name' | 'category'>; c: string }) {
  const d = DRAW.find((x) => x.re.test(h.name)) ?? DRAW.find((x) => x.re.test(h.category ?? ''))
  return (
    <svg className="hb-draw" viewBox="0 0 160 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="160" height="110" fill={mix(c, 30)} />
      <path d="M0 84Q40 74 80 84T160 80V110H0Z" fill={mix(c, 55)} />
      {d?.art ?? POT}
    </svg>
  )
}

/** A imagem grande do hobby: a capa ou a foto mais nova; sem foto, o ícone dela; sem nada, o desenho. */
export function HobbyPicture({ h, c }: { h: Hobby; c: string }) {
  const cover = coverOf(h)
  if (cover) return <Photo src={cover} alt="" className="hb-photo" fallback={<HobbyDrawing h={h} c={c} />} />
  if (h.icon)
    return (
      <span className="hb-iconed" style={{ background: mix(c, 30) }}>
        <HobbyIcon h={h} size="xl" />
      </span>
    )
  return <HobbyDrawing h={h} c={c} />
}
