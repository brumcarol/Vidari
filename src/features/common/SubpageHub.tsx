import { useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, Pencil } from 'lucide-react'
import { childrenOf, PAGES, type PageDef } from '@/config/navigation'
import { Icon } from '@/design-system/icons/Icon'
import { chosenPageColor, DECOR, iconOf, useGlobalTokens } from '@/design-system/theme/decor'
import { Photo } from '../explore/PhotoField'
import { PageDecorDialog } from '../settings/DecorPanels'
import { usePageOrder } from './pageOrder'
import { hasTodayMode, TodayMode } from './TodayMode'

/** Cores dos cartões quando a página ainda não tem uma escolhida: cor principal, azul, sálvia, marrom. */
export const HUB_DEFAULT_COLORS = ['var(--v-brand)', '#3f6fa8', '#3c8a5c', '#7a5338'] as const

/** Separa o primeiro número do texto de informação (para o estilo Número grande). */
/** O desenho animado de cada bloco de Espiritualidade (29/12, `public/cenas/blocos`). As fotos que ela escolher ficam no lugar. */
export function sceneOfPage(key: string): string | null {
  const one: Record<string, string> = { bruxaria: 'bruxaria', pombagira: 'pombagira', 'calendario-espiritual': 'calendario', 'biblioteca-espiritual': 'biblioteca', 'conexao-espiritual': 'conexao', taro: 'taro', 'baralho-cigano': 'cigano', sonhos: 'sonhos', 'rota-do-ano': 'roda', 'propriedades-magicas': 'propriedades', 'estoque-espiritual': 'estoque', 'espiritual-praticas': 'praticas', 'espiritual-montar': 'montar', 'espiritual-registros': 'sombras' }
  if (one[key]) return one[key]
  const part = key.slice(key.lastIndexOf('-') + 1)
  if (/^(bruxaria|pombagira)-(estudos|biblioteca|calendario|praticas|montar|propriedades)$/.test(key)) return key.startsWith('pombagira') ? `${part}-rubro` : part
  if (key.startsWith('taro-')) return part
  if (key.startsWith('baralho-cigano-')) return part === 'cartas' ? 'cigano' : part === 'grupos' ? 'menores' : `${part}-verde`
  return null
}

export function splitNumber(info: ReactNode): { num: string; rest: string } | null {
  if (typeof info !== 'string' && typeof info !== 'number') return null
  const m = String(info).match(/^(.*?)(\d+)(.*)$/)
  if (!m) return null
  const rest = `${m[1]}${m[3]}`.replace(/^\s*·\s*|\s*·\s*$/g, '').replace(/\s+/g, ' ').trim()
  return { num: m[2]!, rest }
}

/**
 * Os atalhos para as subpáginas: um cartão colorido para cada uma, com o símbolo, o nome e os números.
 * Padrão de toda página que tem subpáginas. A cor e o símbolo são os da subpágina (o lápis troca).
 */
/** Um número dentro do cartão que abre direto a aba certa da subpágina (ex.: "24 músicas" → Música › Músicas). */
export interface HubStat {
  n: number
  label: string
  search?: Record<string, string>
}

/** Cartão de uma parte que não é página do menu (ex.: Escritas e Para escrever da Avaliações geral): mesmo desenho, abre com `onOpen`. */
export interface HubPart {
  key: string
  label: string
  icon: string
  color: string
  info?: ReactNode
  onOpen: () => void
}

/** Os mesmos cartões das subpáginas, para partes de uma página (padrão único de 07/12). */
export function PartsHub({ parts, label }: { parts: HubPart[]; label: string }) {
  return (
    <nav className={parts.length === 1 ? 'sub-hub is-single' : 'sub-hub'} aria-label={label}>
      {parts.map((p) => {
        const num = splitNumber(p.info)
        return (
          <div key={p.key} className="sub-hub-card" style={{ '--c': p.color } as CSSProperties}>
            <button type="button" className="sub-hub-link" onClick={p.onOpen}>
              <span className="sub-hub-photo" aria-hidden>
                <Icon name={p.icon} />
              </span>
              <span className="sub-hub-icon" aria-hidden>
                <Icon name={p.icon} />
              </span>
              <span className="sub-hub-text">
                <b>{p.label}</b>
                {p.info != null && <span className="sub-hub-info">{p.info}</span>}
                {num && <span className="sub-hub-info-rest">{num.rest}</span>}
              </span>
              {num && <span className="sub-hub-num">{num.num}</span>}
              <span className="sub-hub-big" aria-hidden>
                <Icon name={p.icon} />
              </span>
              <ChevronRight className="sub-hub-go" aria-hidden />
            </button>
          </div>
        )
      })}
    </nav>
  )
}

export function SubpageHub({ parent, info, stats, label, hide }: { parent: string; hide?: string[]; info?: Record<string, ReactNode>; stats?: Record<string, HubStat[]>; label: string }) {
  const tokens = useGlobalTokens()
  const [editing, setEditing] = useState<PageDef | null>(null)
  const order = usePageOrder()
  // as páginas de outra categoria ligadas a este pilar (Corpo → Saúde, 22/12) aparecem junto
  const pages = order.sorted(parent, [...childrenOf(parent), ...PAGES.filter((p) => p.linkedTo === parent)]).filter((p) => (!p.hidden || p.inHub) && !hide?.includes(p.key))
  if (!pages.length) return null
  return (
    <>
    <nav className={pages.length === 1 ? 'sub-hub is-single' : 'sub-hub'} aria-label={label}>
      {pages.map((p, i) => {
        const num = stats?.[p.key] ? null : splitNumber(info?.[p.key])
        const scene = sceneOfPage(p.key)
        const own = tokens[DECOR.photo(p.key)]
        return (
        <div key={p.key} className={scene ? 'sub-hub-card has-scene' : 'sub-hub-card'} style={{ '--c': chosenPageColor(p, tokens) ?? p.color ?? HUB_DEFAULT_COLORS[i % HUB_DEFAULT_COLORS.length] } as CSSProperties}>
          <Link to={p.path} className="sub-hub-link">
            {scene && <span className="sub-hub-scene" aria-hidden>{own ? <Photo src={own} alt="" /> : <img src={`/cenas/blocos/${scene}.svg`} alt="" loading="lazy" decoding="async" />}</span>}
            <span className="sub-hub-photo" aria-hidden>
              <Photo src={tokens[DECOR.photo(p.key)] || null} alt="" fallback={<Icon name={iconOf(p, tokens)} />} />
            </span>
            <span className="sub-hub-icon" aria-hidden>
              <Icon name={iconOf(p, tokens)} />
            </span>
            <span className="sub-hub-text">
              <b>{p.label}</b>
              {info?.[p.key] != null && <span className="sub-hub-info">{info[p.key]}</span>}
              {num && <span className="sub-hub-info-rest">{num.rest}</span>}
            </span>
            {num && <span className="sub-hub-num">{num.num}</span>}
            <span className="sub-hub-big" aria-hidden>
              <Icon name={iconOf(p, tokens)} />
            </span>
            <ChevronRight className="sub-hub-go" aria-hidden />
          </Link>
          {stats?.[p.key] && (
            <span className="sub-hub-stats">
              {stats[p.key]!.map((st) => (
                <Link key={st.label} to={p.path} search={st.search ?? {}} className="sub-hub-stat" aria-label={`${st.n} ${st.label}`}>
                  <b>{st.n}</b> {st.label}
                </Link>
              ))}
            </span>
          )}
          <button type="button" className="sub-hub-edit" aria-label={`Trocar a cor e o símbolo de ${p.label}`} title="Trocar a cor e o símbolo" onClick={() => setEditing(p)}>
            <Pencil />
          </button>
        </div>
        )
      })}
      <PageDecorDialog
        page={editing}
        onClose={() => setEditing(null)}
        move={
          editing && pages.length > 1
            ? { first: pages[0]?.key === editing.key, last: pages.at(-1)?.key === editing.key, go: (d) => order.move(parent, pages, editing.key, d) }
            : undefined
        }
      />
    </nav>
    {hasTodayMode(parent) && <TodayMode page={parent} />}
    </>
  )
}
