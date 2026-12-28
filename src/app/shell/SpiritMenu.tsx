import type { CSSProperties, ReactNode } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { Link, useRouterState } from '@tanstack/react-router'
import { ArrowLeft, ChevronDown, ChevronRight } from 'lucide-react'
import { childrenOf, pageByKey, type PageDef } from '@/config/navigation'
import { DuoIcon } from '@/design-system/icons/Icon'
import { pageIconColor, useGlobalTokens, usePageIcon } from '@/design-system/theme/decor'
import type { SpiritBook, SpiritNode } from '@/domain/entities'
import { bookInfo } from '@/domain/spirit-catalog'
import { nodeRoute, pathOf, TREE_KINDS } from '@/domain/spirit'
import { usePageOrder } from '@/features/common/pageOrder'
import { useSpirit } from '@/features/spirit/data'
import { Glyph } from '@/features/spirit/ui'
import { cn } from '@/lib/cn'
import { useUI } from '../ui-store'
import { MenuRail, RailGroup, RailLink, RailPage } from './MenuRail'
import { useSpiritPlace } from './menuPlace'

/**
 * Os menus de Espiritualidade e de Bruxaria (28/12), na mesma lógica do de Estudos: dentro delas, o menu lateral vira o delas.
 * Espiritualidade traz todas as subpáginas; Bruxaria traz as partes dela e os capítulos dos dois livros. “Menu geral” volta ao de sempre.
 */
const useOpenState = create<{ seen: Record<string, boolean>; set: (k: string, open: boolean) => void }>()(
  persist((set) => ({ seen: {}, set: (k, open) => set((s) => ({ seen: { ...s.seen, [k]: open } })) }), { name: 'vidari:menu-espiritualidade' }),
)

function Toggle({ open, id, label, onClick }: { open: boolean; id: string; label: string; onClick: () => void }) {
  return (
    <button type="button" className="nav-sub-toggle" aria-expanded={open} aria-controls={id} aria-label={`${open ? 'Esconder' : 'Mostrar'} ${label}`} onClick={onClick}>
      {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
    </button>
  )
}

export function SpiritMenu({ collapsed, ...props }: { collapsed?: boolean; onNavigate?: () => void; className?: string }) {
  return collapsed ? <SpiritRail {...props} /> : <SpiritFull {...props} />
}

/** O menu encolhido: os mesmos lugares, só com os ícones. */
function SpiritRail({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  const place = useSpiritPlace() ?? 'espiritualidade'
  const setSpiritMenu = useUI((s) => s.setSpiritMenu)
  const order = usePageOrder()
  const kids = (key: string) => order.sorted(key, childrenOf(key).filter((p) => !p.hidden))
  return (
    <MenuRail home={pageByKey(place)!} onGeneral={() => setSpiritMenu(false)} onNavigate={onNavigate} className={className}>
      {place === 'bruxaria' ? (
        <WitchRail onNavigate={onNavigate} />
      ) : (
        <RailGroup label="Páginas de Espiritualidade">
          {kids('espiritualidade').flatMap((p) => [p, ...kids(p.key)]).map((p) => (
            <RailPage key={p.key} page={p} onNavigate={onNavigate} />
          ))}
        </RailGroup>
      )}
    </MenuRail>
  )
}

function WitchRail({ onNavigate }: { onNavigate?: () => void }) {
  const tokens = useGlobalTokens()
  const home = pageByKey('bruxaria')!
  const data = useSpirit()
  const search = useRouterState({ select: (s) => s.location.search }) as { p?: string }
  return (
    <>
      <RailGroup label="Partes de Bruxaria">
        <RailPage page={pageByKey('espiritualidade')!} onNavigate={onNavigate} />
        {PARTS.map((p) => (
          <RailLink key={p.id} to={home.path} search={{ parte: p.id }} label={p.label} exactSearch onNavigate={onNavigate}>
            <DuoIcon name={p.icon} color={pageIconColor(home, tokens)} />
          </RailLink>
        ))}
      </RailGroup>
      {BOOKS.map(({ book, page }) => (
        <RailGroup key={book} label={pageByKey(page)!.label}>
          <RailPage page={pageByKey(page)!} exactSearch onNavigate={onNavigate} />
          {(data.kids.get(`raiz:${book}`) ?? [])
            .filter((n) => TREE_KINDS.includes(n.kind))
            .map((n) => {
              const to = nodeRoute(n)
              return (
                <RailLink key={n.id} to={to.to} search={to.search} label={n.title} exactSearch active={search.p === n.id} onNavigate={onNavigate}>
                  <span className="study-nav-emoji" aria-hidden>
                    <Glyph name={n.icon ?? 'scroll-text'} />
                  </span>
                </RailLink>
              )
            })}
        </RailGroup>
      ))}
    </>
  )
}

function SpiritFull({ onNavigate, className }: { onNavigate?: () => void; className?: string }) {
  const place = useSpiritPlace() ?? 'espiritualidade'
  const setSpiritMenu = useUI((s) => s.setSpiritMenu)
  const tokens = useGlobalTokens()
  const iconOf = usePageIcon()
  const witch = place === 'bruxaria'
  const home = pageByKey(place)!
  return (
    <nav aria-label={`Menu de ${home.label}`} className={cn('menu-a study-menu flex h-full flex-col overflow-y-auto overflow-x-hidden px-2.5 py-4 text-menu-ink', className)} style={{ '--pillar-c': pageIconColor(home, tokens) } as CSSProperties}>
      <div className="spirit-menu-top">
        {witch && (
          <Link to={pageByKey('espiritualidade')!.path} className="study-menu-back">
            <ArrowLeft aria-hidden /> Espiritualidade
          </Link>
        )}
        <button type="button" className="study-menu-back" onClick={() => setSpiritMenu(false)}>
          {!witch && <ArrowLeft aria-hidden />} Menu geral
        </button>
      </div>
      <Link to={home.path} onClick={onNavigate} className="study-menu-title" activeOptions={{ exact: true, includeSearch: true }}>
        <DuoIcon name={iconOf(home)} color={pageIconColor(home, tokens)} />
        <span>{home.label}</span>
      </Link>
      {witch ? <WitchParts onNavigate={onNavigate} /> : <SpiritPages onNavigate={onNavigate} />}
    </nav>
  )
}

function PageLink({ page, onNavigate, sub }: { page: PageDef; onNavigate?: () => void; sub?: boolean }) {
  const tokens = useGlobalTokens()
  const iconOf = usePageIcon()
  return (
    <Link to={page.path} onClick={onNavigate} className={cn('nav-item', sub && 'is-sub')} activeOptions={{ exact: true, includeSearch: false }}>
      <DuoIcon name={iconOf(page)} color={pageIconColor(page, tokens)} size={sub ? 'sm' : undefined} />
      <span className="truncate">{page.label}</span>
    </Link>
  )
}

/** Espiritualidade: todas as subpáginas, na ordem dela; Bruxaria e Pombagira abrem os seus livros na setinha. */
function SpiritPages({ onNavigate }: { onNavigate?: () => void }) {
  const order = usePageOrder()
  const { seen, set } = useOpenState()
  const kids = (key: string) => order.sorted(key, childrenOf(key).filter((p) => !p.hidden))
  return (
    <ul className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label="Páginas de Espiritualidade">
      {kids('espiritualidade').map((p) => {
        const subs = kids(p.key)
        const open = subs.length > 0 && (seen[p.key] ?? true)
        const id = `menu-espirito-${p.key}`
        return (
          <li key={p.key}>
            <div className="flex items-center gap-0.5">
              <div className="min-w-0 flex-1">
                <PageLink page={p} onNavigate={onNavigate} />
              </div>
              {subs.length > 0 && <Toggle open={open} id={id} label={`as subpáginas de ${p.label}`} onClick={() => set(p.key, !open)} />}
            </div>
            {open && (
              <ul id={id} className="nav-sub">
                {subs.map((s) => (
                  <li key={s.key}>
                    <PageLink page={s} sub onNavigate={onNavigate} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}

const PARTS = [
  { id: 'estudos', label: 'Estudos', icon: 'book-open' },
  { id: 'biblioteca', label: 'Biblioteca', icon: 'library' },
  { id: 'rotina', label: 'Rotina', icon: 'repeat' },
]
const BOOKS: { book: SpiritBook; page: string }[] = [
  { book: 'bruxaria-grimorio', page: 'bruxaria-grimorio' },
  { book: 'bruxaria-sombras', page: 'bruxaria-sombras' },
]

/** Bruxaria: Estudos, Biblioteca, Rotina e os dois livros com os capítulos e, na setinha, o que tem dentro de cada um. */
function WitchParts({ onNavigate }: { onNavigate?: () => void }) {
  const tokens = useGlobalTokens()
  const home = pageByKey('bruxaria')!
  const color = pageIconColor(home, tokens)
  const { seen, set } = useOpenState()
  const data = useSpirit()
  const search = useRouterState({ select: (s) => s.location.search }) as { p?: string }
  const cur = search.p ? data.byId.get(search.p) : undefined
  const trail = new Set(cur ? pathOf(cur, data.byId).map((x) => x.id) : [])
  const row = (n: SpiritNode, depth: number): ReactNode => {
    const kids = (data.kids.get(n.id) ?? []).filter((x) => TREE_KINDS.includes(x.kind))
    const open = kids.length > 0 && (seen[n.id] ?? trail.has(n.id))
    const id = `menu-bruxaria-${n.id}`
    const to = nodeRoute(n)
    return (
      <li key={n.id}>
        <div className="flex items-center gap-0.5">
          <div className="min-w-0 flex-1">
            <Link to={to.to as never} search={to.search as never} onClick={onNavigate} className={cn('nav-item is-sub', cur?.id === n.id && 'active')} aria-current={cur?.id === n.id ? 'page' : undefined} activeOptions={{ exact: true, includeSearch: true }}>
              <span className="study-nav-emoji" aria-hidden>
                <Glyph name={n.icon ?? 'scroll-text'} />
              </span>
              <span className="truncate">{n.title}</span>
            </Link>
          </div>
          {kids.length > 0 && <Toggle open={open} id={id} label={`o que tem dentro de ${n.title}`} onClick={() => set(n.id, !open)} />}
        </div>
        {open && (
          <ul id={id} className={cn('nav-sub', depth > 2 && 'is-deep')}>
            {kids.map((k) => row(k, depth + 1))}
          </ul>
        )}
      </li>
    )
  }
  return (
    <>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label="Partes de Bruxaria">
        {PARTS.map((p) => (
          <li key={p.id}>
            <Link to={home.path as never} search={{ parte: p.id } as never} onClick={onNavigate} className="nav-item" activeOptions={{ exact: true, includeSearch: true }}>
              <DuoIcon name={p.icon} color={color} />
              <span className="truncate">{p.label}</span>
            </Link>
          </li>
        ))}
      </ul>
      {BOOKS.map(({ book, page }) => {
        const p = pageByKey(page)!
        const open = seen[book] ?? true
        const id = `menu-${book}`
        return (
          <div key={book} className="w-full">
            <div className="nav-section">
              <Link to={bookInfo(book)!.path as never} onClick={onNavigate} className="nav-section-name" activeOptions={{ exact: true, includeSearch: true }}>
                {p.label}
              </Link>
              <span className="nav-section-line" aria-hidden="true" />
              <Toggle open={open} id={id} label={p.label} onClick={() => set(book, !open)} />
            </div>
            {open && (
              <ul id={id} className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label={p.label}>
                {(data.kids.get(`raiz:${book}`) ?? []).filter((n) => TREE_KINDS.includes(n.kind)).map((n) => row(n, 1))}
              </ul>
            )}
          </div>
        )
      })}
    </>
  )
}
