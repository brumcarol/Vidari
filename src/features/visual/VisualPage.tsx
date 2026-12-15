import { lazy, Suspense, type CSSProperties } from 'react'
import { pageByKey } from '@/config/navigation'
import { PageHeader } from '../common/PageHeader'
import { useVisualNav, LoadState } from './parts'
import { useVisual } from './useVisual'
import { PARTS } from './meta'
import { VisualHome } from './Home'

const Journey = lazy(() => import('./Journey').then((m) => ({ default: m.JourneyPart })))
const AboutMe = lazy(() => import('./AboutMe').then((m) => ({ default: m.AboutMePart })))
const Library = lazy(() => import('./Library').then((m) => ({ default: m.LibraryPart })))
const Lab = lazy(() => import('./Lab').then((m) => ({ default: m.LabPart })))
const MyStyle = lazy(() => import('./MyStyle').then((m) => ({ default: m.MyStylePart })))
const ArchivePart = lazy(() => import('./Archive').then((m) => ({ default: m.ArchivePart })))
const Panels = lazy(() => import('./Panels').then((m) => ({ default: m.PanelsPart })))
const Evolution = lazy(() => import('./Evolution').then((m) => ({ default: m.EvolutionPart })))

export function VisualPage() {
  const page = pageByKey('identidade-visual')!
  const nav = useVisualNav()
  const v = useVisual()
  return (
    <>
      <PageHeader page={page} />
      <div className="vi-wrap">
        <nav className="vi-tabs" aria-label="Partes da Identidade Visual">
          {PARTS.map((p) => (
            <button key={p.key} type="button" className="vi-tab" aria-current={nav.part === p.key ? 'page' : undefined} style={{ '--c': p.color } as CSSProperties} onClick={() => nav.go(p.key)}>
              <p.icon aria-hidden />
              <span>{p.short}</span>
            </button>
          ))}
        </nav>
        <LoadState loading={v.loading} error={v.error} onRetry={v.refetch}>
          <Suspense fallback={<p className="vi-loading">Carregando…</p>}>
            {nav.part === 'inicio' && <VisualHome v={v} />}
            {nav.part === 'jornada' && <Journey v={v} />}
            {nav.part === 'sobre' && <AboutMe v={v} />}
            {nav.part === 'biblioteca' && <Library v={v} />}
            {nav.part === 'laboratorio' && <Lab v={v} />}
            {nav.part === 'estilo' && <MyStyle v={v} />}
            {nav.part === 'arquivo' && <ArchivePart v={v} />}
            {nav.part === 'paineis' && <Panels v={v} />}
            {nav.part === 'evolucao' && <Evolution v={v} />}
          </Suspense>
        </LoadState>
      </div>
    </>
  )
}
