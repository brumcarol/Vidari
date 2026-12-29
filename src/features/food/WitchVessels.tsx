import { useId, type ReactNode } from 'react'
import type { FoodItem } from '@/domain/entities'

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
type Kind = 'erva' | 'incenso' | 'vela' | 'cristal' | 'oleo' | 'sal' | 'ferramenta' | 'athame' | 'calice' | 'baralho' | 'outro'
const KINDS: [RegExp, Kind][] = [
  [/\b(athame|boline|punhal|adaga)/, 'athame'],
  [/\b(calice|taca)/, 'calice'],
  [/\b(baralho|taro|tarot|oraculo|lenormand)/, 'baralho'],
  [/\b(incenso|palo santo|defumad|resina|olibano|mirra|benjoim|copal|carvao)/, 'incenso'],
  [/\bvela/, 'vela'],
  [/\b(oleo|essencia|banho|agua de|perfume|tintura|elixir|floral|colonia)/, 'oleo'],
  [/\b(quartzo|cristal|ametista|turmalina|citrino|selenita|obsidiana|onix|agata|jaspe|pedra|labradorita|opala|jade|fluorita|pirita|hematita|sodalita|lapis lazuli)/, 'cristal'],
  [/\b(sal|po de|pemba|casca de ovo|terra|cinza|areia)/, 'sal'],
  [/\b(caldeirao|athame|calice|varinha|pendulo|sino|altar|toalha|taca|castical|baralho|incensario|pentagrama|pentaculo)/, 'ferramenta'],
]
const BY_CAT: Record<string, Kind> = { 'b-ervas': 'erva', 'b-incensos': 'incenso', 'b-velas': 'vela', 'b-cristais': 'cristal', 'b-oleos': 'oleo', 'b-sais': 'sal', 'b-ferramentas': 'ferramenta' }
const BASE: Record<Kind, string[]> = { erva: ['#5f8f5a', '#7c9a4c', '#4f8472', '#8a9a55'], incenso: ['#9a5a78', '#7a4fae', '#a0623c'], vela: ['#8a63bd', '#b0486a', '#d9c9a8', '#3f6a94'], cristal: ['#9a78d6', '#6fa8d6', '#d6859e', '#6fb59a'], oleo: ['#b0823c', '#7a5bb0', '#4f8f8a'], sal: ['#9aa4c8', '#c08a9a', '#8f8aa8'], ferramenta: ['#5b4b78', '#4a5a86'], athame: ['#5b4b78'], calice: ['#8d7bb0', '#7f93b8'], baralho: ['#5b3a8c', '#3f5296'], outro: ['#7a4fae', '#8a4a78', '#3f6a94'] }
const TINTS: [RegExp, string][] = [
  [/\bpret[ao]|obsidiana|onix|turmalina|carvao/, '#3d3650'], [/\bbranc[ao]|selenita|sal/, '#b9bfd6'], [/\bvermelh|canela|jaspe/, '#b5423f'], [/\brosa/, '#d9809c'], [/\brox|violeta|lavanda|alfazema|ametista/, '#8a63bd'], [/\bverde|alecrim|arruda|hortela|louro|manjericao|jade/, '#5a8f5c'], [/\bazul|sodalita|lazuli/, '#4f74b8'], [/\bamarel|dourad|citrino|girassol|camomila|mel\b/, '#cf9f3e'], [/\blaranja/, '#d98243'], [/\bmarrom|sandalo|mirra/, '#8f6244'],
]

/** Os recipientes da estante de bruxaria (29/12): pote com ervas, feixe de incenso, vela, cristal, óleo com rolha, sal e ferramenta, cheios até onde tem. */
export function witchLook(it: FoodItem): { color: string; level: number | null; pic: ReactNode } {
  const n = plain(it.name)
  const kind = KINDS.find(([r]) => r.test(n))?.[1] ?? BY_CAT[it.marketCat ?? ''] ?? 'outro'
  const pool = BASE[kind]
  const color = TINTS.find(([r]) => r.test(n))?.[1] ?? pool[[...n].reduce((t, c) => t + c.charCodeAt(0), 0) % pool.length]!
  const ideal = it.stockIdeal ?? (it.stockMin != null ? it.stockMin * 2 : null)
  const level = it.stock == null ? null : it.stock <= 0 ? 0 : ideal ? Math.max(8, Math.min(100, (it.stock / ideal) * 100)) : 70
  return { color, level, pic: <WitchVessel kind={kind} color={color} level={level ?? 70} /> }
}

/** O desenho pelo nome, para o que ainda não tem foto (Para comprar). */
export const WitchPic = ({ name }: { name: string }) => <>{witchLook({ name, marketCat: null, stock: null } as unknown as FoodItem).pic}</>

const Star = ({ x, y, s, c = '#f0d9a8' }: { x: number; y: number; s: number; c?: string }) => <path d={`M${x} ${y - s}Q${x + s * 0.14} ${y - s * 0.14} ${x + s} ${y}Q${x + s * 0.14} ${y + s * 0.14} ${x} ${y + s}Q${x - s * 0.14} ${y + s * 0.14} ${x - s} ${y}Q${x - s * 0.14} ${y - s * 0.14} ${x} ${y - s}Z`} fill={c} />
const Leaf = ({ x, y, r, c }: { x: number; y: number; r: number; c: string }) => <path d="M0 0C-6 -5 -6 -13 0 -19C6 -13 6 -5 0 0M0 0V-15" transform={`translate(${x} ${y}) rotate(${r})`} fill={c} stroke="#0003" strokeWidth=".6" />

function WitchVessel({ kind, color, level }: { kind: Kind; color: string; level: number }) {
  const id = useId()
  const top = 72 - (Math.min(100, level) / 100) * 40
  const light = `color-mix(in srgb, ${color} 45%, #fff)`
  const dark = `color-mix(in srgb, ${color} 62%, #1c1030)`
  const glass = (d: string, body: ReactNode) => (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill="#e9eefc" opacity=".3" />
      <g clipPath={`url(#${id})`}>
        {body}
        <rect x="14" width="4" height="80" fill="#fff" opacity=".42" />
      </g>
      <path d={d} fill="none" stroke="#8d84a6" strokeOpacity=".8" strokeWidth="1.4" />
    </>
  )
  const cork = (x: number, y: number, w: number) => <path d={`M${x} ${y}h${w}l-1.6 9h${-w + 3.2}Z`} fill="#b98a5c" stroke="#8a6238" strokeWidth=".8" />
  return (
    <svg viewBox="0 0 54 76" className="vessel" aria-hidden opacity={level <= 0 ? 0.55 : 1}>
      {kind === 'erva' ? (
        <>
          {glass('M9 32Q9 26 15 26H39Q45 26 45 32V66Q45 72 39 72H15Q9 72 9 66Z', (
            <>
              <rect y={top + 6} width="54" height="60" fill={dark} />
              {[[13, 4, -34], [21, 1, 12], [29, 3, -10], [37, 1, 30], [43, 5, -18], [17, 15, 40], [27, 14, -44], [36, 16, 8], [23, 27, 20], [33, 28, -26], [42, 25, 34], [13, 29, -6]].map(([x, y, r], i) => <Leaf key={i} x={x!} y={top + 12 + y!} r={r!} c={i % 3 ? color : light} />)}
            </>
          ))}
          {cork(15, 18, 24)}
          <rect x="16" y="46" width="22" height="15" rx="2" fill="#f5ead2" />
          <Leaf x={27} y={60} r={0} c={color} />
          <path d="M10 30q17 7 34 0" stroke="#c9a978" strokeWidth="1.6" fill="none" />
        </>
      ) : kind === 'incenso' ? (
        <>
          {[14, 19, 24, 29, 34, 39].slice(0, Math.max(1, Math.ceil(level / 17))).map((x, i) => (
            <g key={x} transform={`rotate(${(x - 27) * 0.9} 27 72)`}>
              <path d={`M${x} 60V14`} stroke={i % 2 ? color : dark} strokeWidth="2.6" strokeLinecap="round" />
              <circle cx={x} cy="13" r="1.7" fill="#ff9d54" />
            </g>
          ))}
          <path d="M12 44H42L39 70Q38.500 72 36 72H18Q15.500 72 15 70Z" fill={dark} />
          <path d="M12 44H42L41.300 50H12.700Z" fill={color} />
          <Star x={27} y={60} s={6} />
          <path className="wv-smoke" d="M27 10q-5 -4 0 -8" stroke="#fff" strokeOpacity=".6" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </>
      ) : kind === 'vela' ? (
        <>
          <path d={`M17 ${top}Q27 ${top - 5} 37 ${top}V70H17Z`} fill={color} />
          <path d={`M17 ${top}q2 9 4 2l3 1q1 8 3 0Z`} fill={light} />
          <rect x="31" y={top + 4} width="4" height={62 - top} fill={dark} opacity=".35" />
          <path d={`M27 ${top - 2}v-4`} stroke="#3a2a30" strokeWidth="1.4" />
          <path className="wv-flame" d={`M27 ${top - 19}C32 ${top - 12} 31.500 ${top - 6} 27 ${top - 5}C22.500 ${top - 6} 22 ${top - 12} 27 ${top - 19}Z`} fill="#ffb95c" />
          <path d="M11 68H43Q43 72 38 73H16Q11 72 11 68Z" fill="#b08a5a" />
        </>
      ) : kind === 'cristal' ? (
        <>
          {[[12, 44, 9, -16], [42, 46, 9, 16], [20, 32, 11, -6], [35, 36, 10, 8], [27, 14, 15, 0]].slice(5 - Math.max(1, Math.ceil(level / 20))).map(([x, y, w, r], i) => (
            <g key={i} transform={`rotate(${r} ${x} 72)`}>
              <path d={`M${x} ${y}L${x! + w! / 2} ${y! + 9}V72H${x! - w! / 2}V${y! + 9}Z`} fill={i % 2 ? color : light} stroke={dark} strokeWidth=".8" />
              <path d={`M${x} ${y}L${x! - w! * 0.12} ${y! + 12}V72H${x! - w! / 2}V${y! + 9}Z`} fill="#fff" opacity=".35" />
            </g>
          ))}
          <path d="M5 72Q27 62 49 72Z" fill="#3b2c4c" />
          <Star x={38} y={20} s={4} c="#fff" />
        </>
      ) : kind === 'oleo' ? (
        <>
          {glass('M21 22H33V32Q44 38 44 52Q44 72 27 72Q10 72 10 52Q10 38 21 32Z', <rect y={top + 4} width="54" height="70" fill={color} opacity=".85" />)}
          {cork(20, 13, 14)}
          <path d="M34 7Q40 12 36 16" stroke="#c9a978" strokeWidth="1.2" fill="none" />
          <path d="M31 45A9 9 0 1 0 31 61A10.500 10.500 0 0 1 31 45Z" fill="#fdf3dc" opacity=".9" />
        </>
      ) : kind === 'sal' ? (
        <>
          {glass('M12 36Q12 31 17 31H37Q42 31 42 36V67Q42 72 37 72H17Q12 72 12 67Z', <path d={`M0 ${top + 9}q14 -9 27 -3t27 -1V80H0Z`} fill={light} />)}
          {cork(16, 23, 22)}
          <path d="M20 44H34V58H20Z" fill="#f5ead2" />
          <Star x={27} y={51} s={5} c={dark} />
        </>
      ) : kind === 'ferramenta' ? (
        <>
          <path d="M9 38C5 56 13 70 27 70S49 56 45 38Z" fill={dark} />
          <ellipse cx="27" cy="38" rx="19" ry="5" fill="#120b20" stroke={color} strokeWidth="2" />
          <path d="M10 40q-6 3 -3 10M44 40q6 3 3 10" stroke={color} strokeWidth="2" fill="none" />
          <circle cx="27" cy="55" r="7" fill="none" stroke="#e8cf9a" strokeWidth="1.2" />
          <path d="M27 48.500L31 60 21 53H33L23 60Z" fill="none" stroke="#e8cf9a" strokeWidth="1" />
          <path d="M16 68l-2 5M38 68l2 5" stroke={dark} strokeWidth="3" strokeLinecap="round" />
        </>
      ) : kind === 'athame' ? (
        <g transform="rotate(24 27 38)">
          <path d="M27 72L21.500 60V30H32.500V60Z" fill="#cfd3e2" stroke="#8890a8" strokeWidth=".8" />
          <path d="M27 72L27 30H32.500V60Z" fill="#9aa1b8" />
          <path d="M15 27Q27 33 39 27V31Q27 36 15 31Z" fill="#a88a63" />
          <path d="M23.500 8H30.500L31.500 28H22.500Z" fill={dark} />
          <path d="M23.200 13h7.600M23 18h8M22.800 23h8.400" stroke={light} strokeWidth="1" />
          <circle cx="27" cy="6.500" r="4" fill="#a88a63" />
        </g>
      ) : kind === 'calice' ? (
        <>
          <path d="M11 14H43Q43 40 27 42Q11 40 11 14Z" fill={color} />
          <path d="M14 18H20Q20 34 25 39Q14 34 14 18Z" fill="#fff" opacity=".35" />
          <ellipse cx="27" cy="14" rx="16" ry="4" fill="#6f1f3c" stroke={light} strokeWidth="1.6" />
          <path d="M25 41H29V62H25Z" fill={dark} />
          <circle cx="27" cy="50" r="3.600" fill={light} />
          <path d="M14 71Q15 62 27 62Q39 62 40 71Z" fill={color} />
        </>
      ) : kind === 'baralho' ? (
        <>
          {[-14, 0, 14].map((r, i) => (
            <g key={r} transform={`rotate(${r} 27 76)`}>
              <rect x="13" y="16" width="28" height="46" rx="4" fill={i === 2 ? color : dark} stroke={light} strokeWidth="1" />
            </g>
          ))}
          <g transform="rotate(14 27 76)">
            <rect x="16.500" y="19.500" width="21" height="39" rx="2.500" fill="none" stroke={light} strokeWidth=".8" />
            <Star x={27} y={39} s={8} />
          </g>
        </>
      ) : (
        <>
          <path d="M12 34Q27 40 42 34L46 66Q46 72 40 72H14Q8 72 8 66Z" fill={color} />
          <path d="M15 24Q27 30 39 24L41 33Q27 39 13 33Z" fill={dark} />
          <path d="M13 33Q27 39 41 33" stroke="#e8cf9a" strokeWidth="2" fill="none" />
          <path d="M31 45A8 8 0 1 0 31 61A9.500 9.500 0 0 1 31 45Z" fill="#f6e6c4" />
        </>
      )}
    </svg>
  )
}
