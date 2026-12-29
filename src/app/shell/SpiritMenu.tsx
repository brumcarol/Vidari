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
 * Os menus de Espiritualidade, de Bruxaria e de Pombagira (28/12), na mesma lógica do de Estudos: dentro delas, o menu lateral vira o delas.
 * Espiritualidade traz todas as subpáginas; Bruxaria e Pombagira trazem as partes e os capítulos dos dois livros. “Menu geral” volta ao de sempre.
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
  const kids = (key: string) => order.sorted(key, childrenOf(key).filter(inMenu))
  return (
    <MenuRail home={pageByKey(place)!} onGeneral={() => setSpiritMenu(false)} onNavigate={onNavigate} className={className}>
      {place !== 'espiritualidade' ? (
        <TraditionRail area={place} onNavigate={onNavigate} />
      ) : (
        <RailGroup label="Páginas de Espiritualidade">
          {kids('espiritualidade').flatMap((p) => [p, ...kids(p.key).filter((x) => !x.hidden)]).map((p) => (
            <RailPage key={p.key} page={p} onNavigate={onNavigate} />
          ))}
        </RailGroup>
      )}
    </MenuRail>
  )
}

function TraditionRail({ area, onNavigate }: { area: Area; onNavigate?: () => void }) {
  const data = useSpirit()
  const search = useRouterState({ select: (s) => s.location.search }) as { p?: string }
  return (
    <>
      <RailGroup label={`Partes de ${pageByKey(area)!.label}`}>
        <RailPage page={pageByKey('espiritualidade')!} onNavigate={onNavigate} />
        {partsOf(area).map((p) => (
          <RailPage key={p.key} page={p} onNavigate={onNavigate} />
        ))}
      </RailGroup>
      {booksOf(area).map(({ book, page }) => (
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
  const witch = place !== 'espiritualidade'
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
      {place !== 'espiritualidade' ? <TraditionParts area={place} onNavigate={onNavigate} /> : <SpiritPages onNavigate={onNavigate} />}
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
  const kids = (key: string) => order.sorted(key, childrenOf(key).filter(inMenu))
  return (
    <ul className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label="Páginas de Espiritualidade">
      {kids('espiritualidade').map((p) => {
        const subs = kids(p.key)
        const open = subs.length > 0 && (seen[p.key] ?? false)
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

type Area = 'bruxaria' | 'pombagira'
/** o que entra nestes menus: as páginas do menu geral e as que só têm bloco na página-mãe */
const inMenu = (p: PageDef) => !p.hidden || !!p.inHub
const partsOf = (area: Area) => childrenOf(area).filter((p) => p.inHub)
const booksOf = (area: Area) => (['grimorio', 'sombras'] as const).map((b) => ({ book: `${area}-${b}` as SpiritBook, page: `${area}-${b}` }))

/** Bruxaria ou Pombagira: as partes e os dois livros com os capítulos e, na setinha, o que tem dentro de cada um. */
function TraditionParts({ area, onNavigate }: { area: Area; onNavigate?: () => void }) {
  const { seen, set } = useOpenState()
  const data = useSpirit()
  const search = useRouterState({ select: (s) => s.location.search }) as { p?: string }
  const cur = search.p ? data.byId.get(search.p) : undefined
  const trail = new Set(cur ? pathOf(cur, data.byId).map((x) => x.id) : [])
  const row = (n: SpiritNode, depth: number): ReactNode => {
    const kids = (data.kids.get(n.id) ?? []).filter((x) => TREE_KINDS.includes(x.kind))
    const open = kids.length > 0 && (seen[n.id] ?? trail.has(n.id))
    const id = `menu-livro-${n.id}`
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
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0" aria-label={`Partes de ${pageByKey(area)!.label}`}>
        {partsOf(area).map((p) => (
          <li key={p.key}>
            <PageLink page={p} onNavigate={onNavigate} />
          </li>
        ))}
      </ul>
      {booksOf(area).map(({ book, page }) => {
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
