import type { CSSProperties, ReactNode } from 'react'
import { BookOpen, CalendarDays, Check, Clock, CookingPot, FileText, Flower2, Gauge, Heart, History, Home, Hourglass, Layers, ListChecks, MapPin, Moon, Palette, Music, NotebookPen, PackageOpen, Quote, Shirt, ShoppingBasket, Sparkles, Stethoscope, Target, TrendingUp, Tv, Utensils, Waves, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

/**
 * Os blocos iguais aos da página inicial (28/12, prévia aprovada): o quadradinho com o desenho, o nome e as linhas
 * na cor do bloco. As páginas com painel (HubPanel) usam o mesmo desenho, com o ícone e a cor daqui.
 */
export function Blocks({ children }: { children: ReactNode }) {
  return <div className="bls">{children}</div>
}

export function Block({ icon: Ic, color, title, label, note, action, children }: { icon: LucideIcon; color: string; title: string; /** nome para leitores de tela, quando é diferente */ label?: string; note?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="bl" aria-label={label ?? title} style={{ '--c': color } as CSSProperties}>
      <header>
        <i className="bl-ic" aria-hidden>
          <Ic />
        </i>
        <h2>{title}</h2>
        {note != null && <small>{note}</small>}
        {action}
      </header>
      {children}
    </section>
  )
}

/** Só o quadradinho com o desenho, para blocos que têm cabeçalho próprio. */
export const BlockIcon = ({ icon: Ic, color }: { icon: LucideIcon; color: string }) => (
  <i className="bl-ic" aria-hidden style={{ '--c': color } as CSSProperties}>
    <Ic />
  </i>
)

/** Uma linha de bloco: o check (ou uma figura), o nome, o detalhe e algo à direita. */
export function Line({ title, sub, done, onCheck, checkLabel, media, onOpen, openLabel, end, className, ...rest }: { title: ReactNode; sub?: ReactNode; done?: boolean; onCheck?: () => void; checkLabel?: string; media?: ReactNode; onOpen?: () => void; openLabel?: string; end?: ReactNode; className?: string; role?: string; 'aria-label'?: string }) {
  const tx = (
    <>
      <b>{title}</b>
      {sub && <small>{sub}</small>}
    </>
  )
  return (
    <div className={cn('li', done && 'is-done', className)} {...rest}>
      {onCheck && (
        <button type="button" className="sq" aria-pressed={!!done} aria-label={checkLabel} onClick={onCheck}>
          <Check aria-hidden />
        </button>
      )}
      {media}
      {onOpen ? (
        <button type="button" className="li-tx" aria-label={openLabel} onClick={onOpen}>
          {tx}
        </button>
      ) : (
        <span className="li-tx">{tx}</span>
      )}
      {end}
    </div>
  )
}

const V = '#6b4c9a', B = '#3f6799', G = '#2f7a55', M = '#805a43', K = '#a8335f', T = '#1f6d73'
/** O desenho e a cor dos blocos das páginas com painel, pelo nome interno do bloco. */
const LOOKS: Record<string, [LucideIcon, string]> = {
  hoje: [ListChecks, V], semana: [CalendarDays, B], 'casa-atrasadas': [History, K], 'casa-grandes': [ListChecks, K], 'casa-mes': [CalendarDays, T],
  'cardapio-hoje': [Utensils, G], 'cardapio-amanha': [CalendarDays, V], rotina: [Target, G], tarefas: [ListChecks, K], visual: [Palette, V], look: [Shirt, B], acabando: [PackageOpen, M], proximos: [Clock, T], areas: [Flower2, K], recentes: [History, V],
  ultimos: [History, B], colecoes: [Layers, M], ano: [TrendingUp, G], favoritos: [Heart, K], generos: [Tv, T], avaliacoes: [NotebookPen, V],
  continuar: [BookOpen, B], revisar: [History, K], anotacoes: [FileText, V], momento: [Clock, T], playlists: [Music, V], frequencias: [Waves, B],
  pendencias: [ListChecks, K], 'treinos-hoje': [Target, G], consultas: [Stethoscope, B], especialidades: [Stethoscope, T], progresso: [TrendingUp, V],
  visitados: [MapPin, G], avaliar: [NotebookPen, V], andei: [MapPin, B], quero: [Heart, K], proximas: [CalendarDays, T],
  estante: [BookOpen, M], citacoes: [Quote, V], meta: [Target, G], lua: [Moon, V], datas: [CalendarDays, B], praticas: [Sparkles, K], atalhos: [Home, T], casa: [Home, M], refeicoes: [Utensils, G], receitas: [CookingPot, B], mercado: [ShoppingBasket, G], tempo: [Hourglass, T], andamento: [Gauge, G],
}
const REST = [V, B, G, M, K, T]
export const blockLook = (id: string, i = 0): [LucideIcon, string] => LOOKS[id] ?? [Sparkles, REST[i % REST.length]!]
