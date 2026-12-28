import { PillGroup } from '@/design-system/components'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, Plus } from 'lucide-react'
import { useRouter } from '@tanstack/react-router'
import { cn } from '@/lib/cn'
import { CustomPropsPanel } from '../common/customProps'
import { SeenHere } from '../common/SeenHere'
import { useInPeek, useInSide } from './peek'

/**
 * Base das páginas completas de cada coisa (aprovada em 05/12):
 * faixa em cima na cor da coisa, com “← Voltar”, o tipo, o nome grande, os fatos e as ações;
 * embaixo, abas com o conteúdo e uma coluna do lado com os detalhes. No celular, uma coluna só.
 */
export function ItemPage({ color, children, label, style }: { color: string; children: ReactNode; label: string; /** ex.: a largura escolhida nos Estudos */ style?: React.CSSProperties }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const [filled, setFilled] = useState(0)
  const fill = useCallback((n: 1 | -1) => setFilled((x) => x + n), [])
  const about = useMemo(() => ({ slot, setSlot, filled: filled > 0, fill, title: aboutTitle(label) }), [slot, filled, fill, label])
  return (
    <AboutCtx.Provider value={about}>
      <article className="item-page" style={{ '--c': color, ...style } as React.CSSProperties} aria-label={label}>
        {children}
      </article>
    </AboutCtx.Provider>
  )
}

/**
 * “Sobre…” (22/12, padrão da página dos livros): na página grande, o painel “Detalhes” ou “Resumo” de cada coisa
 * sobe para baixo da faixa, em quadradinhos. Sem esse painel, entram os fatos da própria faixa.
 */
type About = { slot: HTMLElement | null; setSlot: (el: HTMLElement | null) => void; filled: boolean; fill: (n: 1 | -1) => void; title: string }
const AboutCtx = createContext<About | null>(null)
const ABOUT_NOUNS: [RegExp, string][] = [
  [/^(Tarefa|Meta|Mini rotina|Rotina|Inspiração|Coleção|Paleta|Referência|Peça|Conta fixa|Entrada|Consulta|Playlist|Música|Refeição|Cirurgia|Vacina|Terapia)/, 'a'],
  [/^(Hábito|Compromisso|Lugar|Projeto|Produto|Cuidado|Gasto|Investimento|Profissional|Exercício|Treino|Episódio|Look|Painel|Item|Exame|Procedimento|Retorno)/, 'o'],
]
function aboutTitle(label: string) {
  for (const [re, art] of ABOUT_NOUNS) {
    const m = re.exec(label)
    if (m) return `Sobre ${art} ${m[1]!.toLowerCase()}`
  }
  return 'Sobre'
}

/** Volta para a página de antes; se abriu direto pelo endereço, vai para `fallback`. */
export function useGoBack(fallback: () => void) {
  const router = useRouter()
  return () => (router.history.canGoBack() ? router.history.back() : fallback())
}

/**
 * O que a paginazinha padrão mostra (item 12, aprovado em 08/12): cápsulas que se editam com um toque,
 * detalhes em duas colunas, a sinopse em 3 linhas e algo a mais (ex.: a barrinha de progresso).
 */
export type PeekInfo = { caps?: ReactNode; facts?: { k: string; v: ReactNode }[]; text?: string | null; extra?: ReactNode }

export function ItemHero({ back, kind, title, subtitle, facts, media, actions, children, peekInfo, left, below }: { /** na página grande, embaixo da capa (ex.: a avaliação) */ left?: ReactNode; /** na página grande, embaixo do “Sobre…” */ below?: ReactNode; back: { label: string; onClick: () => void }; kind: ReactNode; title: string; subtitle?: ReactNode; facts?: { k: string; v: ReactNode }[]; media?: ReactNode; actions?: ReactNode; children?: ReactNode; peekInfo?: PeekInfo }) {
  const peek = useInPeek()
  const side = useInSide()
  if ((peek || side) && peekInfo) {
    const all = (peekInfo.facts ?? []).filter((r) => r.v !== null && r.v !== undefined && r.v !== false && r.v !== '')
    // a paginazinha é um resumo (23/12): só os seis primeiros fatos (28/12); o resto fica na lateral e na página inteira
    const rows = peek ? all.slice(0, 6) : all
    return (
      <header className="item-hero ph">
        <div className="ph-head">
          {media && <div className="ph-media">{media}</div>}
          <div className="ph-text">
            <span className="ih-kind">{kind}</span>
            <h1 className="item-hero-title">{title}</h1>
            {subtitle && <p className="item-sub">{subtitle}</p>}
            {peekInfo.caps && <div className="ph-caps">{peekInfo.caps}</div>}
          </div>
          {actions && <div className="item-acts">{actions}</div>}
        </div>
        <div className="ph-body">
          {peekInfo.extra}
          {rows.length > 0 && (
            <dl className="ph-facts">
              {rows.map((f) => (
                <div key={f.k}>
                  <dt>{f.k}</dt>
                  <dd>{f.v}</dd>
                </div>
              ))}
            </dl>
          )}
          {peekInfo.text && <p className="ph-syn">{peekInfo.text}</p>}
        </div>
        {children}
      </header>
    )
  }
  if (!peek && !side) return <BigHero {...{ back, kind, title, subtitle, facts, media, actions, children, peekInfo, left, below }} />
  return (
    <header className={cn('item-hero', media && 'has-media')}>
      {!peek && (
        <button type="button" className="item-back" onClick={back.onClick}>
          <ArrowLeft aria-hidden /> {back.label}
        </button>
      )}
      <div className="item-hero-in">
        {media && <div className="item-media">{media}</div>}
        <div className="item-hero-text">
          <span className="ih-kind">{kind}</span>
          <h1 className="item-hero-title">{title}</h1>
          {subtitle && <p className="item-sub">{subtitle}</p>}
          {facts && facts.length > 0 && peek ? (
            <Ingredients rows={facts} />
          ) : facts && facts.length > 0 && (
            <dl className="item-hero-facts">
              {facts.map((f) => (
                <div key={f.k}>
                  <dt>{f.k}</dt>
                  <dd>{f.v}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        {actions && <div className="item-acts">{actions}</div>}
      </div>
      {children}
    </header>
  )
}

type HeroProps = Parameters<typeof ItemHero>[0]

/** A faixa escura com a capa sobreposta e o “Sobre…” em quadradinhos, igual à página dos livros. */
function BigHero({ back, kind, title, subtitle, facts, media, actions, children, peekInfo, left, below }: HeroProps) {
  const about = useContext(AboutCtx)
  const full = (rows: HeroProps['facts']) => (rows ?? []).filter((r) => r.v !== null && r.v !== undefined && r.v !== false && r.v !== '' && r.v !== '—')
  const own = full(peekInfo?.facts?.length ? peekInfo.facts : facts)
  const line = full(facts)
  // sem o painel “Detalhes”, os fatos vão para os quadradinhos (e não se repetem na faixa)
  const showOwn = !about?.filled && own.length > 0
  return (
    <>
      <header className={cn('item-hero is-big', media && 'has-media')}>
        <button type="button" className="item-back" onClick={back.onClick}>
          <ArrowLeft aria-hidden /> {back.label}
        </button>
        <div className="item-hero-in">
          {media && <div className="item-media">{media}</div>}
          <div className="item-hero-text">
            <span className="ih-kind">{kind}</span>
            <h1 className="item-hero-title">{title}</h1>
            {subtitle && <p className="item-sub">{subtitle}</p>}
            {line.length > 0 && (!showOwn || !!peekInfo) && (
              <dl className="item-hero-facts">
                {line.map((f) => (
                  <div key={f.k}>
                    <dt>{f.k}</dt>
                    <dd>{f.v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {actions && <div className="item-acts">{actions}</div>}
          </div>
        </div>
      </header>
      <div className={cn('ih-about', !media && 'no-media', !left && 'no-left')} hidden={!left && !showOwn && !about?.filled && !children && !below}>
        {media && <div className="ih-left">{left}</div>}
        <div className="ih-right">
          {children}
          <div ref={about?.setSlot} className="contents" />
          {showOwn && (
            <section className="item-panel ih-panel" aria-label="Detalhes">
              <h2 className="item-panel-title">{about?.title ?? 'Sobre'}</h2>
              <dl className="item-props">
                {own.map((r) => (
                  <div key={r.k}>
                    <dt>{r.k}</dt>
                    <dd>{r.v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {below}
        </div>
      </div>
    </>
  )
}

/** Um badge com o símbolo, na cor da coisa (atividade, tarefa, hábito…). */
export function ItemBadge({ children }: { children: ReactNode }) {
  return <span className="item-badge">{children}</span>
}

export function ItemTabs<T extends string>({ tabs, value, onChange, label }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void; label: string }) {
  if (tabs.length < 2) return null
  return (
    <PillGroup active={value} className="item-tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} className="item-tab" onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </PillGroup>
  )
}

export function ItemBody({ main, side }: { main: ReactNode; side?: ReactNode }) {
  const peek = useInPeek()
  // o painel “Suas propriedades” (colunas que ela criou nas tabelas) entra sozinho em toda página de coisa
  return (
    <div className={cn('item-body', !side && 'no-side')}>
      <div className="item-main">
        {main}
        {!side && <CustomPropsPanel />}
        {!peek && <SeenHere />}
      </div>
      {side && (
        <aside className="item-side">
          <CustomPropsPanel />
          {side}
        </aside>
      )}
    </div>
  )
}

export function Panel({ title, children, className, count, action }: { title?: string; children: ReactNode; className?: string; count?: number; action?: { label: string; onClick: () => void } }) {
  const about = useContext(AboutCtx)
  const up = (title === 'Detalhes' || title === 'Resumo') && !!about?.slot
  const fill = about?.fill
  useEffect(() => {
    if (!up || !fill) return
    fill(1)
    return () => fill(-1)
  }, [up, fill])
  const box = (
    <section className={cn('item-panel', up && 'ih-panel', className)} aria-label={title}>
      {title &&
        (count === undefined && !action ? (
          <h2 className="item-panel-title">{up ? about!.title : title}</h2>
        ) : (
          <div className="item-panel-head">
            <h2 className="item-panel-title">{title}</h2>
            {!!count && <span className="item-panel-n">{count}</span>}
            {action && (
              <button type="button" className="item-panel-add" aria-label={action.label} title={action.label} onClick={action.onClick}>
                <Plus aria-hidden />
              </button>
            )}
          </div>
        ))}
      {children}
    </section>
  )
  return up ? createPortal(box, about!.slot!) : box
}

/** Símbolo de cada informação nas pílulas da paginazinha. */
const ING_SYM: Record<string, string> = { Quando: '◷', Horário: '◷', Início: '◷', Prazo: '◷', Próxima: '◷', Visita: '◷', 'Última vez': '◷', Repete: '↻', Prioridade: '↑', Página: '▤', 'Veio de': '▤', Status: '●', Pilar: '✦', Preço: 'R$', Loja: '⌂', 'Onde comprar': '⌂', Onde: '⌖', Local: '⌖', Mapa: '⌖', Nota: '★', Gênero: '♦', Clima: '☁', Artista: '♪', Álbum: '◉', Músicas: '♪', Playlists: '♫', Meta: '◎', Progresso: '▰', Sequência: '⛓', Tempo: '⏱', Tipo: '◆', Link: '↗', Links: '↗' }
const ING_COLORS = ['var(--v-pillar-financas)', 'var(--v-pillar-estudos)', 'var(--v-pillar-beleza)', 'var(--v-brand)', 'var(--v-pillar-saude)', 'var(--v-pillar-espiritualidade)']

/** As informações em pílulas coloridas, como uma lista de ingredientes (paginazinha). */
export function Ingredients({ rows }: { rows: { k: string; v: ReactNode }[] }) {
  return (
    <ul className="ing-list" aria-label="Informações">
      {rows.map((r, i) => (
        <li key={r.k} className="ing" style={{ '--ic': ING_COLORS[i % ING_COLORS.length] } as React.CSSProperties} title={r.k}>
          <i aria-hidden>{ING_SYM[r.k] ?? '•'}</i>
          <span className="sr-only">{r.k}: </span>
          {r.v}
        </li>
      ))}
    </ul>
  )
}

/** Lista de detalhes (rótulo à esquerda, valor à direita). Na paginazinha, vira pílulas coloridas. */
export function Props({ rows }: { rows: { k: string; v: ReactNode }[] }) {
  const peek = useInPeek()
  const shown = rows.filter((r) => r.v !== null && r.v !== undefined && r.v !== false && r.v !== '')
  if (!shown.length) return null
  if (peek) return <Ingredients rows={shown.slice(0, 5)} />
  return (
    <dl className="item-props">
      {shown.map((r) => (
        <div key={r.k}>
          <dt>{r.k}</dt>
          <dd>{r.v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Números em cartõezinhos (sequência, vezes no mês…). */
export function Stats({ items }: { items: { n: ReactNode; label: string }[] }) {
  return (
    <div className="item-stats">
      {items.map((s) => (
        <div key={s.label} className="item-stat">
          <b>{s.n}</b>
          <small>{s.label}</small>
        </div>
      ))}
    </div>
  )
}

/** O mapa dos dias: bolinhas, cheias nos dias feitos e apagadas nos que não eram do item. */
export function HeatDots({ days, label }: { days: { date: string; state: 'done' | 'missed' | 'off' | 'future' }[]; label: string }) {
  return (
    <div className="item-heat" role="img" aria-label={label}>
      {days.map((d) => (
        <i key={d.date} className={`is-${d.state}`} title={d.date.split('-').reverse().slice(0, 2).join('/')} />
      ))}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="item-empty">{children}</p>
}

const WD_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** O ano em bolinhas: uma coluna por semana (domingo em cima), com o nome do mês onde ele começa. */
export function YearDots({ days, label }: { days: { date: string; state: 'done' | 'missed' | 'off' | 'future' }[]; label: string }) {
  if (!days.length) return null
  const lead = new Date(days[0]!.date + 'T12:00:00Z').getUTCDay()
  const cells: ({ date: string; state: string } | null)[] = [...Array(lead).fill(null), ...days]
  const weeks = Math.ceil(cells.length / 7)
  const months: { col: number; name: string }[] = []
  for (let w = 0; w < weeks; w++) {
    const first = cells.slice(w * 7, w * 7 + 7).find((c) => c && c.date.endsWith('-01')) ?? (w === 0 ? cells.find(Boolean) : null)
    if (first) months.push({ col: w, name: MONTHS[Number(first.date.slice(5, 7)) - 1]! })
  }
  return (
    <div className="item-year" style={{ '--weeks': weeks } as React.CSSProperties}>
      <div className="item-year-months" aria-hidden>
        {months.map((m) => (
          <span key={m.col} style={{ gridColumn: m.col + 1 }}>
            {m.name}
          </span>
        ))}
      </div>
      <div className="item-year-grid" role="img" aria-label={label}>
        {cells.map((c, i) => (c ? <i key={c.date} className={`is-${c.state}`} title={c.date.split('-').reverse().join('/')} /> : <i key={`x${i}`} className="is-pad" />))}
      </div>
    </div>
  )
}

/** A semana de hoje: os 7 dias com o nome e a bolinha. */
export function WeekDots({ days }: { days: { date: string; state: 'done' | 'missed' | 'off' | 'future' }[] }) {
  return (
    <ol className="item-week" aria-label="Esta semana">
      {days.map((d) => {
        const wd = WD_SHORT[new Date(d.date + 'T12:00:00Z').getUTCDay()]!
        const txt = d.state === 'done' ? 'feito' : d.state === 'missed' ? 'não feito' : d.state === 'future' ? 'ainda vai chegar' : 'não era dia'
        return (
          <li key={d.date} className={`is-${d.state}`} aria-label={`${wd} ${d.date.slice(8)}: ${txt}`}>
            <small>{wd}</small>
            <i>{d.state === 'done' ? '✓' : ''}</i>
            <span>{d.date.slice(8)}</span>
          </li>
        )
      })}
    </ol>
  )
}

/** Cartãozinho de número do Resumo (toca e vai para a aba). */
export function SumCard({ n, label, onClick }: { n: string; label: string; onClick?: () => void }) {
  return (
    <button type="button" className="sum-card" onClick={onClick}>
      <b>{n}</b>
      <span>{label}</span>
    </button>
  )
}
