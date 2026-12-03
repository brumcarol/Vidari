import * as RD from '@radix-ui/react-dialog'
import { Link } from '@tanstack/react-router'
import { Menu, X } from 'lucide-react'
import { DEFAULT_MOBILE_SHORTCUTS, pageByKey } from '@/config/navigation'
import { Icon } from '@/design-system/icons/Icon'
import { usePageIcon } from '@/design-system/theme/decor'
import { useUI } from '../ui-store'
import { Sidebar } from './Sidebar'

/** Celular: barra inferior com 4 atalhos + botão Menu que abre o mesmo menu numa gaveta. */
export function MobileNav() {
  const { mobileMenuOpen, setMobileMenu } = useUI()
  const shortcuts = DEFAULT_MOBILE_SHORTCUTS.map(pageByKey).filter((p) => !!p)
  const iconOf = usePageIcon()
  return (
    <>
      <nav
        aria-label="Atalhos"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-menu px-1 pt-1.5 text-[0.6875rem] text-menu-ink"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        {shortcuts.map((p) => (
          <Link
            key={p.key}
            to={p.path}
            activeOptions={{ exact: p.path === '/' }}
            className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-md text-menu-ink no-underline data-[status=active]:text-strong"
          >
            <Icon name={iconOf(p)} className="h-5 w-5" />
            <span className="max-w-full truncate">{p.label === 'Dashboard' ? 'Início' : p.label}</span>
          </Link>
        ))}
        <button type="button" onClick={() => setMobileMenu(true)} className="flex min-h-12 flex-col items-center justify-center gap-0.5 border-0 bg-transparent text-[0.6875rem] text-menu-ink">
          <Menu className="h-5 w-5" aria-hidden="true" />
          Menu
        </button>
      </nav>
      <RD.Root open={mobileMenuOpen} onOpenChange={setMobileMenu}>
        <RD.Portal>
          <RD.Overlay className="dialog-overlay" />
          <RD.Content className="menu-drawer fixed inset-y-0 left-0 z-[51] flex w-[min(20rem,88vw)] flex-col" aria-describedby={undefined}>
            <RD.Title className="sr-only">Menu</RD.Title>
            <RD.Close className="icon-btn absolute right-3 top-3 z-10" aria-label="Fechar menu" style={{ top: 'max(0.75rem, env(safe-area-inset-top))' }}>
              <X className="h-5 w-5" />
            </RD.Close>
            <Sidebar collapsed={false} onNavigate={() => setMobileMenu(false)} className="w-full pb-8 [&_.nav-item]:min-h-11" />
          </RD.Content>
        </RD.Portal>
      </RD.Root>
    </>
  )
}
