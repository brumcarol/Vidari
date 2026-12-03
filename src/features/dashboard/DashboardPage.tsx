import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, LayoutGrid, SlidersHorizontal } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { Segmented, Toggle } from '@/design-system/components/Field'
import { Constellation, Corners, MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { formatLongDate, greeting } from '@/lib/format'
import { moonInfo } from '@/lib/moon'
import { cn } from '@/lib/cn'
import { WIDGETS } from './registry'
import { DaySummary } from './DaySummary'
import { QuickCapture } from '@/features/inbox/QuickCapture'
import { MoonDialog } from '@/features/moon/MoonDialog'
import { useDashboardLayout } from './useDashboardLayout'
import type { WidgetPlacement, WidgetSize } from './types'
import { sizeOf } from './useDashboardLayout'

const SPAN: Record<WidgetSize, string> = {
  half: 'desktop:col-span-3',
  third: 'desktop:col-span-2',
  wide: 'tablet:col-span-2 desktop:col-span-4',
  full: 'tablet:col-span-2 desktop:col-span-6',
}

export function DashboardPage() {
  const now = new Date()
  const moon = moonInfo(now)
  const { widgets, save } = useDashboardLayout()
  const [editing, setEditing] = useState(false)
  const [moonOpen, setMoonOpen] = useState(false)
  const visible = widgets.filter((w) => w.visible)

  return (
    <div className="relative">
      <Constellation seed={11} stars={50} className="pointer-events-none absolute inset-x-0 top-0 h-48 w-full opacity-70" />
      <div className="relative mx-auto max-w-[1320px] px-4 pb-28 pt-6 tablet:px-8 tablet:pb-24 tablet:pt-8">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="m-0 text-[0.8125rem] font-semibold text-ornament first-letter:uppercase">{formatLongDate(now)}</p>
            <h1 className="m-0 text-[clamp(2.25rem,4.5vw,3rem)] font-semibold leading-none">{greeting(now)}</h1>
            <button type="button" onClick={() => setMoonOpen(true)} className="moon-chip mt-3" aria-label={`${moon.name}, ${moon.illumination}% iluminada. Ver detalhes da fase da Lua`}>
              <MoonPhaseIcon phase={moon.phase} className="h-8 w-8 shrink-0" />
              <span className="text-left leading-tight">
                <span className="block text-sm font-semibold text-ink">{moon.name}</span>
                <span className="block text-xs text-muted">{moon.illumination}% iluminada</span>
              </span>
            </button>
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

        <DaySummary />

        <div className="relative">
          <Corners />
          <div className="grid grid-cols-1 gap-3.5 tablet:grid-cols-2 desktop:grid-cols-6">
            {visible.map((w) => {
              const def = WIDGETS.find((d) => d.id === w.widgetId)!
              const C = def.component
              return (
                <div key={w.widgetId} className={cn('dash-cell min-w-0', SPAN[sizeOf(w)])}>
                  <C />
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <QuickCapture />
      <MoonDialog open={moonOpen} onOpenChange={setMoonOpen} date={now} />
      <LayoutDialog open={editing} onOpenChange={setEditing} widgets={widgets} onSave={save} />
    </div>
  )
}

const SIZE_OPTIONS: { value: WidgetSize; label: string }[] = [
  { value: 'third', label: 'P' },
  { value: 'half', label: 'M' },
  { value: 'wide', label: 'G' },
  { value: 'full', label: 'Inteiro' },
]

function LayoutDialog({ open, onOpenChange, widgets, onSave }: { open: boolean; onOpenChange: (o: boolean) => void; widgets: WidgetPlacement[]; onSave: (w: WidgetPlacement[]) => void }) {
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
      description="Escolha quais blocos aparecem, a ordem e o tamanho de cada um (P = 1/3, M = metade, G = 2/3 da largura). No celular todos ocupam a largura toda."
    >
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {list.map((w, i) => {
          const def = WIDGETS.find((d) => d.id === w.widgetId)!
          return (
            <li key={w.widgetId} className="flex flex-wrap items-center gap-2 border-t border-line py-1.5 first:border-0">
              <Toggle checked={w.visible} onChange={(v) => setDraft(list.map((x) => (x.widgetId === w.widgetId ? { ...x, visible: v } : x)))} label={def.label} />
              <span className="ml-auto flex flex-wrap items-center justify-end gap-1">
                <span className="filter-seg">
                  <Segmented<WidgetSize> label={`Tamanho de ${def.label}`} value={sizeOf(w)} onChange={(v) => setDraft(list.map((x) => (x.widgetId === w.widgetId ? { ...x, size: v } : x)))} options={SIZE_OPTIONS} />
                </span>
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
          onClick={() => {
            onSave(list)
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
