import { lazy, Suspense, useEffect, useState } from 'react'
import { useRecordAsk } from '@/domain/records'
import { RecordPrompt } from '@/features/records/Records'
import { useQueryClient } from '@tanstack/react-query'
import { warmCollections } from '@/data/warm'
import { Outlet, useMatches } from '@tanstack/react-router'
import { useMediaQuery, BREAKPOINTS } from '@/lib/useMediaQuery'
import { useUI } from '../ui-store'
import { MenuEdgeToggle, Sidebar } from './Sidebar'
import { useInStudies } from './StudyMenu'
import { ResizeHandle, useStoredSize } from '@/features/common/Resize'
import { MobileNav } from './MobileNav'
import { ThemeApplier } from './ThemeApplier'
import { DevModeBanner } from './DevModeBanner'
import { SaveStatus } from './SaveStatus'
import { Toaster } from '@/design-system/components/Toaster'
import { PageKeyContext } from '@/design-system/icons/OrnamentView'
import { MusicDock } from '@/features/music/MusicDock'
import { PeekDialog } from '@/features/item/PeekDialog'
import { QuickCapture } from '@/features/inbox/QuickCapture'
import { PageFabs } from '@/features/dashboard/PageFabs'
import { CapsuleColors } from '@/features/common/Capsule'
import { SpeedCheckBadge } from '@/features/settings/SpeedCheck'
import { AppearanceTourBar } from '@/features/settings/AppearanceTourBar'
import { TaskOptionsApplier } from '@/features/options/taskOptions'
import { useEventKinds } from '@/features/calendar/useEventKinds'
import { useBeautyUses } from '@/domain/beauty-ask'
import { useExpenseAsk } from '@/domain/expense-ask'
import { useWorkoutRun } from '@/features/health/runStore'
import { openSearch, useSearchBox, useSearchShortcut } from '@/features/search/searchStore'
import { Search } from 'lucide-react'

// Beleza: os usos dos produtos que vêm do check; o código só carrega quando há um check de um cuidado
const BeautyAutoUses = lazy(() => import('@/features/beauty/UsePrompt').then((m) => ({ default: m.AutoUses })))
function BeautyAsk() {
  const pending = useBeautyUses((s) => s.queue.length > 0)
  return pending ? (
    <Suspense fallback={null}>
      <BeautyAutoUses />
    </Suspense>
  ) : null
}

// "Lançar como gasto" de qualquer página: o código de Finanças só carrega quando ela pede
const WorkoutRunnerHost = lazy(() => import('@/features/health/WorkoutRunner'))
/** “Iniciar treino”: carrega só quando um treino é aberto (ou havia um em andamento). */
function WorkoutRun() {
  const open = useWorkoutRun((s) => s.sessionId != null)
  return open ? (
    <Suspense fallback={null}>
      <WorkoutRunnerHost />
    </Suspense>
  ) : null
}
// “Feito! Quer registrar?”: abre quando ela marca algo que tem registro
function RecordAsk() {
  const ask = useRecordAsk((s) => s.ask)
  return ask ? <RecordPrompt /> : null
}
// A busca geral: a janela só carrega quando abre (lupa ou Ctrl+K)
const SearchHost = lazy(() => import('@/features/search/SearchPalette'))
function SearchBox() {
  useSearchShortcut()
  const open = useSearchBox((s) => s.open)
  return open ? (
    <Suspense fallback={null}>
      <SearchHost />
    </Suspense>
  ) : null
}
const ExpenseAskHost = lazy(() => import('@/features/links/ExpenseAsk').then((m) => ({ default: m.ExpenseAsk })))
function ExpenseAsk() {
  const open = useExpenseAsk((s) => s.seed != null)
  return open ? (
    <Suspense fallback={null}>
      <ExpenseAskHost />
    </Suspense>
  ) : null
}

/**
 * Estrutura geral:
 * - computador (≥1280px): menu lateral expandido, recolhível
 * - tablet (768–1279px): trilho de ícones (pode expandir)
 * - celular (<768px): barra inferior + menu em tela cheia
 */
export function AppShell() {
  // os tipos de compromisso dela (nome e cor) valem no Calendário todo
  useEventKinds()
  // os dados das outras páginas vão sendo lidos com o aparelho parado: abrir uma página não pisca vazia
  const qc = useQueryClient()
  useEffect(() => warmCollections(qc), [qc])
  const matches = useMatches()
  const pageKey = [...matches].reverse().find((m) => m.staticData?.pageKey)?.staticData.pageKey ?? null
  const isTablet = useMediaQuery(BREAKPOINTS.tablet)
  const isDesktop = useMediaQuery(BREAKPOINTS.desktop)
  const { sidebarCollapsed, toggleSidebar } = useUI()
  // No tablet o padrão é o trilho recolhido; expandir ali não altera a preferência do computador.
  const [tabletExpanded, setTabletExpanded] = useState(false)
  const collapsed = isDesktop ? sidebarCollapsed : !tabletExpanded
  const onToggle = isDesktop ? toggleSidebar : () => setTabletExpanded((v) => !v)
  // arrastar a beirada do menu (21/12): o menu fica mais largo e a página mais estreita, ou o contrário
  const menuW = useStoredSize('menu', 0, 0, 480)
  const studyMenu = useUI((s) => s.studyMenu)
  const baseW = useInStudies() && studyMenu ? 256 : 224

  return (
    <CapsuleColors>
    <div className="flex min-h-svh bg-bg text-ink" data-menu={isTablet && !collapsed ? 'aberto' : undefined}>
      <ThemeApplier pageKey={pageKey} />
      <TaskOptionsApplier />
      <AppearanceTourBar />
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        Pular para o conteúdo
      </a>
      {isTablet && (
        <aside className="app-aside sticky top-0 z-[35] h-dvh shrink-0" style={!collapsed && menuW.size ? ({ '--menu-w': `${menuW.size}px` } as React.CSSProperties) : undefined}>
          <Sidebar collapsed={collapsed} />
          <MenuEdgeToggle collapsed={collapsed} onToggle={onToggle} />
          {!collapsed && <ResizeHandle label="Largura do menu" size={menuW.size || baseW} setSize={(v) => menuW.setSize(Math.max(190, v))} reset={menuW.reset} min={190} max={480} className="menu-resize" />}
        </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <DevModeBanner />
        <div className="search-dock pointer-events-none fixed right-3 z-30 flex justify-end" style={{ top: 'max(0.5rem, env(safe-area-inset-top))' }}>
          <div className="pointer-events-auto flex items-start gap-2">
            <SaveStatus />
            <button type="button" className="search-fab" onClick={openSearch} aria-label="Buscar em tudo (Ctrl+K)" title="Buscar em tudo (Ctrl+K)">
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="search-fab-text" aria-hidden>
                Buscar
              </span>
              <kbd className="search-fab-kbd" aria-hidden>
                Ctrl K
              </kbd>
            </button>
          </div>
        </div>
        <main id="conteudo" className="relative flex-1 pb-24 tablet:pb-0" data-page={pageKey ?? undefined}>
          {isDesktop && <PageWidth key={pageKey ?? 'x'} pageKey={pageKey ?? 'x'} />}
          <PageKeyContext.Provider value={pageKey}>
            <Outlet />
          </PageKeyContext.Provider>
        </main>
      </div>
      {!isTablet && <MobileNav />}
      {/* botões flutuantes em todas as páginas: captura rápida embaixo, música logo acima, os das páginas por cima (ou do lado esquerdo) */}
      <QuickCapture />
      <MusicDock />
      <PeekDialog />
      <BeautyAsk />
      <ExpenseAsk />
      <WorkoutRun />
      <SearchBox />
      <RecordAsk />
      <PageFabs />
      <Toaster />
      <SpeedCheckBadge />
    </div>
    </CapsuleColors>
  )
}

const WIDE = '.max-w-\\[1240px\\]'

/**
 * Largura de cada página (21/12): a beirada direita do conteúdo pode ser arrastada para alargar ou estreitar
 * a página (como no Notion). Fica guardada por página, no aparelho; dois cliques voltam à largura de sempre.
 * Só aparece nas páginas com a largura padrão (as de tela inteira, como o Fichário, já têm a própria).
 */
function PageWidth({ pageKey }: { pageKey: string }) {
  const w = useStoredSize(`pagina:${pageKey}`, 1240, 640, 2400)
  const [has, setHas] = useState(false)
  useEffect(() => {
    const main = document.getElementById('conteudo')
    if (!main) return
    const check = () => setHas(!!main.querySelector(WIDE))
    check()
    const mo = new MutationObserver(check)
    mo.observe(main, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [])
  useEffect(() => {
    const main = document.getElementById('conteudo')
    if (!main) return
    const on = w.size !== 1240
    main.classList.toggle('has-page-w', on)
    if (on) main.style.setProperty('--page-w', `${w.size}px`)
    else main.style.removeProperty('--page-w')
    return () => {
      main.classList.remove('has-page-w')
      main.style.removeProperty('--page-w')
    }
  }, [w.size])
  if (!has) return null
  return <ResizeHandle label="Largura desta página" {...w} factor={2} className="page-w-rs" />
}
