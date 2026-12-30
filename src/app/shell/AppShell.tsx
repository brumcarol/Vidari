import { Fragment, lazy, Suspense, useEffect, useState } from 'react'
import { useMealAsk } from '@/domain/meal-ask'
import { usePreference } from '@/features/prefs/usePreference'
import { DEFAULT_REGION, regionPrefs, setRegionPrefs } from '@/lib/format'
import { useRecordAsk } from '@/domain/records'
import { RecordPrompt } from '@/features/records/Records'
import { useQueryClient } from '@tanstack/react-query'
import { warmCollections } from '@/data/warm'
import { createPortal } from 'react-dom'
import { Outlet, useMatches } from '@tanstack/react-router'
import { BootGate } from '../BootGate'
import { useMediaQuery, BREAKPOINTS } from '@/lib/useMediaQuery'
import { useUI } from '../ui-store'
import { MenuEdgeToggle, Sidebar } from './Sidebar'
import { useInStudies } from './StudyMenu'
import { useMenuAway, useMenuNarrow, useSpiritPlace } from './menuPlace'
import { AwayMenu, MenuPin } from './AwayMenu'
import { ResizeHandle, useStoredSize } from '@/features/common/Resize'
import { MobileNav } from './MobileNav'
import { ThemeApplier } from './ThemeApplier'
import { DevModeBanner } from './DevModeBanner'
import { SaveStatus } from './SaveStatus'
import { Toaster } from '@/design-system/components/Toaster'
import { QuickWrite } from '@/features/inbox/QuickWrite'
import { HabitAuto } from '@/features/habits/HabitAuto'
import { SaveUpNotice } from '@/features/wishlist/SaveUp'
import { PlayedLog } from '@/features/music/played'
import { OpenFromIcon } from './OpenFromIcon'
import { PageKeyContext } from '@/design-system/icons/OrnamentView'
import { MusicDock } from '@/features/music/MusicDock'
import { AltarHost } from '@/features/spirituality/AltarHost'
import { PlanReturn } from '@/features/planning/PlanReturn'
import { PeekDialog } from '@/features/item/PeekDialog'
import { MiniDialog } from '@/features/routine/MiniDialog'
import { AddButton } from '@/features/inbox/AddButton'
import { QuickCapture } from '@/features/inbox/QuickCapture'
import { QuickExpense } from '@/features/finance/QuickExpense'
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
import { FoldHorizontal, Search, UnfoldHorizontal } from 'lucide-react'

// Beleza: os usos dos produtos que vêm do check; o código só carrega quando há um check de um cuidado
const BeautyAutoUses = lazy(() => import('@/features/beauty/UsePrompt').then((m) => ({ default: m.AutoUses })))
const HouseAutoUses = lazy(() => import('@/features/house/StockUses').then((m) => ({ default: m.HouseAutoUses })))
function BeautyAsk() {
  const beauty = useBeautyUses((s) => s.queue.some((e) => e.beautyTaskId))
  const house = useBeautyUses((s) => s.queue.some((e) => e.houseTaskId))
  return beauty || house ? (
    <Suspense fallback={null}>
      {beauty && <BeautyAutoUses />}
      {house && <HouseAutoUses />}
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
const ApptSync = lazy(() => import('@/features/calendar/ApptSync'))
const FinSync = lazy(() => import('@/features/finance/FinSync'))
const MealDone = lazy(() => import('@/features/food/MealDone').then((m) => ({ default: m.MealDone })))
function MealAsk() {
  const open = useMealAsk((s) => s.req != null)
  return open ? (
    <Suspense fallback={null}>
      <MealDone />
    </Suspense>
  ) : null
}
const NoticeSync = lazy(() => import('@/features/notices/NoticeSync'))
const CopyReminder = lazy(() => import('@/features/backup/CopyReminder'))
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
  // horário 12/24 h, primeiro dia da semana e jeito da data (Sistema › Configurações): quando mudam, a página redesenha
  const regionPref = usePreference('regiao', DEFAULT_REGION)
  if (!regionPref.loading) setRegionPrefs(regionPref.value)
  const regionSig = JSON.stringify(regionPrefs())
  const matches = useMatches()
  const pageKey = [...matches].reverse().find((m) => m.staticData?.pageKey)?.staticData.pageKey ?? null
  // a largura é de cada página; nas páginas dos itens, de cada tipo (ex.: /ver/lugar)
  const widthKey = pageKey ?? ((matches[matches.length - 1]?.pathname ?? '').split('/').slice(1, 3).join('-') || 'x')
  const isTablet = useMediaQuery(BREAKPOINTS.tablet)
  const isDesktop = useMediaQuery(BREAKPOINTS.desktop)
  const { sidebarCollapsed, toggleSidebar } = useUI()
  // No tablet o padrão é o trilho recolhido; expandir ali não altera a preferência do computador.
  const [tabletExpanded, setTabletExpanded] = useState(false)
  // no caderno dos sonhos o menu já vem encolhido, para a folha ficar maior; abrir ali vale só ali (28/12)
  const narrow = useMenuNarrow()
  const [narrowOpen, setNarrowOpen] = useState(false)
  const collapsed = isDesktop ? (narrow ? !narrowOpen : sidebarCollapsed) : !tabletExpanded
  const onToggle = isDesktop ? (narrow ? () => setNarrowOpen((v) => !v) : toggleSidebar) : () => setTabletExpanded((v) => !v)
  // arrastar a beirada do menu (21/12): o menu fica mais largo e a página mais estreita, ou o contrário
  const menuW = useStoredSize('menu', 0, 0, 480)
  const studyMenu = useUI((s) => s.studyMenu)
  const spiritMenu = useUI((s) => s.spiritMenu)
  const inStudies = useInStudies()
  const spirit = useSpiritPlace()
  const baseW = (inStudies && studyMenu) || (spirit && spiritMenu) ? 256 : 224
  // o menu some e volta com a seta na beirada; o alfinete deixa ele aberto (29/12)
  const { away, canPin } = useMenuAway()

  return (
    <CapsuleColors>
    <div className="flex min-h-svh bg-bg text-ink" data-menu={isTablet && !collapsed && !away ? 'aberto' : undefined}>
      <ThemeApplier pageKey={pageKey} />
      <TaskOptionsApplier />
      <AppearanceTourBar />
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        Pular para o conteúdo
      </a>
      {isTablet && away && <AwayMenu canPin={canPin} />}
      {isTablet && !away && (
        <aside className="app-aside sticky top-0 z-[35] h-dvh shrink-0" style={!collapsed && menuW.size ? ({ '--menu-w': `${menuW.size}px` } as React.CSSProperties) : undefined}>
          <Sidebar collapsed={collapsed} />
          <MenuEdgeToggle collapsed={collapsed} onToggle={onToggle} />
          {!collapsed && <MenuPin />}
          {!collapsed && <ResizeHandle label="Largura do menu" size={menuW.size || baseW} setSize={(v) => menuW.setSize(Math.max(190, v))} reset={menuW.reset} min={190} max={480} className="menu-resize" />}
        </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <DevModeBanner />
        <div className="search-dock pointer-events-none fixed right-3 z-30 flex justify-end" style={{ top: 'max(0.5rem, env(safe-area-inset-top))' }}>
          <div className="pointer-events-auto flex items-start gap-2">
            <SaveStatus />
            <span id="pagina-largura" className="contents" />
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
        <main id="conteudo" className="relative flex-1 pb-72 tablet:pb-0" data-page={pageKey ?? undefined}>
          {isTablet && <PageWidth key={widthKey} pageKey={widthKey} />}
          <PageKeyContext.Provider value={pageKey}>
            <Fragment key={regionSig}>
              <BootGate>
                <Outlet />
              </BootGate>
            </Fragment>
          </PageKeyContext.Provider>
        </main>
      </div>
      {!isTablet && <MobileNav />}
      {/* botões flutuantes em todas as páginas: captura rápida embaixo, música logo acima, os das páginas por cima (ou do lado esquerdo) */}
      {!isTablet && <AddButton />}
      <QuickCapture />
      <QuickWrite />
      <QuickExpense />
      <HabitAuto />
      <SaveUpNotice />
      <PlayedLog />
      <OpenFromIcon />
      <Suspense fallback={null}>
        <FinSync />
        <ApptSync />
        <NoticeSync />
        <CopyReminder />
      </Suspense>
      <MusicDock />
      <AltarHost />
      <PeekDialog />
      <PlanReturn />
      <MiniDialog />
      <BeautyAsk />
      <ExpenseAsk />
      <MealAsk />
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

/** os jeitos de largura das páginas (a classe do contêiner e a largura de sempre) */
const WIDTHS: [string, number][] = [
  ['.max-w-\\[1240px\\]', 1240],
  ['.max-w-\\[1320px\\]', 1320],
  // as páginas grandes dos itens e dos poemas
  ['.item-page', 1240],
  ['.pm-page', 1240],
  // tela inteira (Fichário, Materiais, Biblioteca de estudos): começa ocupando tudo
  ['.fch', 2400],
  ['.max-w-\\[960px\\]', 960],
  ['.max-w-2xl', 672],
]

/**
 * Largura de cada página (21/12): as duas beiradas do conteúdo podem ser arrastadas para alargar ou estreitar
 * a página (23/12: também a da esquerda); os dois lados abrem juntos. Fica guardada por página, no aparelho; dois cliques voltam à largura de sempre.
 */
function PageWidth({ pageKey }: { pageKey: string }) {
  const [box, setBox] = useState<{ els: HTMLElement[]; def: number } | null>(null)
  useEffect(() => {
    const main = document.getElementById('conteudo')
    if (!main) return
    const check = () => {
      for (const [sel, def] of WIDTHS) {
        // o cabeçalho e o conteúdo da página: os dois crescem juntos
        const els = [...main.querySelectorAll<HTMLElement>(`:scope > ${sel}, :scope > * > ${sel}, :scope > * > * > ${sel}`)]
        if (els.length) {
          setBox((b) => (b && b.def === def && b.els.length === els.length && b.els.every((x, i) => x === els[i]) ? b : { els, def }))
          return
        }
      }
      setBox(null)
    }
    check()
    const mo = new MutationObserver(check)
    mo.observe(main, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [])
  if (!box) return null
  return <PageWidthHandle key={`${pageKey}:${box.def}`} pageKey={pageKey} els={box.els} def={box.def} />
}

function PageWidthHandle({ pageKey, els, def }: { pageKey: string; els: HTMLElement[]; def: number }) {
  const w = useStoredSize(`pagina:${pageKey}`, def, Math.min(def, 560), 2400)
  useEffect(() => {
    const main = document.getElementById('conteudo')
    if (!main) return
    main.style.setProperty('--page-w', `${w.size}px`)
    const on = w.size !== def
    if (on) for (const el of els) el.style.maxWidth = `${w.size}px`
    return () => {
      main.style.removeProperty('--page-w')
      for (const el of els) el.style.maxWidth = ''
    }
  }, [w.size, def, els])
  const limit = () => document.getElementById('conteudo')?.clientWidth ?? w.max
  // o botão de cima (28/12): alarga a página de uma vez e volta à largura de sempre, com o menu aberto ou encolhido
  const slot = document.getElementById('pagina-largura')
  const wide = w.size > def || (def >= w.max && w.size === def)
  return (
    <>
      {slot &&
        createPortal(
          <button type="button" className="search-fab is-icon" aria-pressed={wide} aria-label={wide ? 'Estreitar a página' : 'Alargar a página'} title={wide ? 'Voltar a página à largura de sempre' : 'Alargar a página para a tela toda'} onClick={() => w.setSize(wide ? (def >= w.max ? 1240 : def) : w.max)}>
            {wide ? <FoldHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden /> : <UnfoldHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden />}
          </button>,
          slot,
        )}
      <ResizeHandle label="Largura desta página (lado esquerdo)" {...w} factor={2} side="left" limit={limit} className="page-w-rs is-l" />
      <ResizeHandle label="Largura desta página (lado direito)" {...w} factor={2} limit={limit} className="page-w-rs" />
    </>
  )
}
