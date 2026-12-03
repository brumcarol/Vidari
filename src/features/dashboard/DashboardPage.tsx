import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, LayoutGrid, SlidersHorizontal } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { Toggle } from '@/design-system/components/Field'
import { Constellation, Corners, MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { formatLongDate, greeting } from '@/lib/format'
import { moonIllumination, moonPhase, moonPhaseName } from '@/lib/moon'
import { cn } from '@/lib/cn'
import { WIDGETS } from './registry'
import { useDashboardLayout } from './useDashboardLayout'
import type { WidgetPlacement } from './types'

const SPAN: Record<WidgetPlacement['size'], string> = {
  sm: '',
  md: '',
  lg: 'desktop:col-span-2',
  full: 'tablet:col-span-2 desktop:col-span-3',
}

export function DashboardPage() {
  const now = new Date()
  const phase = moonPhase(now)
  const { widgets, save } = useDashboardLayout()
  const [editing, setEditing] = useState(false)

  return (
    <div className="relative">
      <Constellation seed={11} stars={50} className="pointer-events-none absolute inset-x-0 top-0 h-48 w-full opacity-70" />
      <div className="relative mx-auto max-w-[1240px] px-4 pb-10 pt-6 tablet:px-8 tablet:pt-8">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="m-0 text-[0.8125rem] font-semibold text-ornament first-letter:uppercase">{formatLongDate(now)}</p>
            <h1 className="m-0 text-[clamp(2.25rem,4.5vw,3rem)] font-semibold leading-none">{greeting(now)}</h1>
            <div className="mt-3 flex items-center gap-2 text-[0.8125rem] text-muted">
              <div className="orn flex items-center gap-1.5">
                {[-3, -2, -1, 0, 1, 2, 3].map((d) => (
                  <MoonPhaseIcon key={d} phase={(phase + d / 29.53 + 1) % 1} className={d === 0 ? 'h-6 w-6' : 'h-4 w-4 opacity-80'} />
                ))}
              </div>
              <span>
                {moonPhaseName(phase)} · {moonIllumination(phase)}% iluminada
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <LayoutGrid /> Organizar blocos
            </Button>
            <Link to="/configuracoes" search={{ secao: 'aparencia', pagina: 'dashboard' }} className="btn btn-secondary no-underline">
              <SlidersHorizontal /> Personalizar
            </Link>
          </div>
        </header>

        <div className="relative">
          <Corners />
          <div className="grid grid-cols-1 gap-3.5 tablet:grid-cols-2 desktop:grid-cols-3">
            {widgets
              .filter((w) => w.visible)
              .map((w) => {
                const def = WIDGETS.find((d) => d.id === w.widgetId)!
                const C = def.component
                return (
                  <div key={w.widgetId} className={cn(SPAN[w.size])}>
                    <C />
                  </div>
                )
              })}
          </div>
        </div>
      </div>

      <LayoutDialog open={editing} onOpenChange={setEditing} widgets={widgets} onSave={save} />
    </div>
  )
}

function LayoutDialog({ open, onOpenChange, widgets, onSave }: { open: boolean; onOpenChange: (o: boolean) => void; widgets: WidgetPlacement[]; onSave: (w: WidgetPlacement[]) => Promise<void> }) {
  const [draft, setDraft] = useState<WidgetPlacement[] | null>(null)
  const list = draft ?? widgets
  const move = (i: number, d: -1 | 1) => {
    const next = [...list]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    setDraft(next)
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o)
        if (!o) setDraft(null)
      }}
      title="Organizar blocos"
      description="Escolha quais blocos aparecem no Dashboard e em que ordem. Os dados continuam nas páginas de origem."
    >
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {list.map((w, i) => {
          const def = WIDGETS.find((d) => d.id === w.widgetId)!
          return (
            <li key={w.widgetId} className="flex items-center gap-2 border-t border-line py-1.5 first:border-0">
              <Toggle checked={w.visible} onChange={(v) => setDraft(list.map((x) => (x.widgetId === w.widgetId ? { ...x, visible: v } : x)))} label={def.label} />
              <span className="ml-auto flex">
                <button type="button" className="icon-btn" onClick={() => move(i, -1)} aria-label={`Mover ${def.label} para cima`} disabled={i === 0}>
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" className="icon-btn" onClick={() => move(i, 1)} aria-label={`Mover ${def.label} para baixo`} disabled={i === list.length - 1}>
                  <ArrowDown className="h-4 w-4" />
                </button>
              </span>
            </li>
          )
        })}
      </ul>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Cancelar
        </Button>
        <Button
          onClick={async () => {
            await onSave(list)
            setDraft(null)
            onOpenChange(false)
          }}
        >
          Salvar
        </Button>
      </div>
    </Dialog>
  )
}
