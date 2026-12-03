import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, LayoutGrid, SlidersHorizontal } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { Segmented, Toggle } from '@/design-system/components/Field'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { dayMonth, formatLongDate, formatTime, greeting, toISODateInTZ } from '@/lib/format'
import { moonInfo, upcomingPhases, type PrincipalPhase } from '@/lib/moon'
import { cn } from '@/lib/cn'
import { WIDGETS } from './registry'
import { DaySummary } from './DaySummary'
import { QuickCapture } from '@/features/inbox/QuickCapture'
import { MoonDialog } from '@/features/moon/MoonDialog'
import { SpiritualConnectionDialog } from '@/features/spirituality/SpiritualConnectionDialog'
import { Candle } from './Candle'
import { useRoutineForDay, useSpiritualForDay } from '@/domain/day'
import { useDashboardLayout } from './useDashboardLayout'
import type { WidgetPlacement, WidgetSize } from './types'
import { sizeOf } from './useDashboardLayout'

const SPAN: Record<WidgetSize, string> = {
  half: 'desktop:col-span-3',
  third: 'desktop:col-span-2',
  wide: 'tablet:col-span-2 desktop:col-span-4',
  full: 'tablet:col-span-2 desktop:col-span-6',
}

const SHORT: Record<PrincipalPhase, string> = { 'Lua nova': 'nova', 'Quarto crescente': 'crescente', 'Lua cheia': 'cheia', 'Quarto minguante': 'minguante' }

/** Hora atual, atualizada a cada 15 s (relógio e saudação). */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

/** Houve prática espiritual no dia? Conexão registrada ou atividade espiritual da rotina feita. (A data muda à meia-noite e a vela apaga.) */
function useSpiritualDone(iso: string) {
  const { items: connections } = useSpiritualForDay(iso)
  const { items: routine } = useRoutineForDay(iso)
  return connections.length > 0 || routine.some((r) => r.block.spiritual && !!r.log?.done)
}

export function DashboardPage() {
  const now = useNow()
  const moon = moonInfo(now)
  const next = upcomingPhases(now)[0]!
  const [connecting, setConnecting] = useState(false)
  const { widgets, save } = useDashboardLayout()
  const [editing, setEditing] = useState(false)
  const [moonOpen, setMoonOpen] = useState(false)
  const visible = widgets.filter((w) => w.visible)
  const litToday = useSpiritualDone(toISODateInTZ(now))

  return (
    <div className="relative">
      <div className="relative mx-auto max-w-[1320px] px-4 pb-28 pt-6 tablet:px-8 tablet:pb-24 tablet:pt-8">
        <header className="mb-5">
          <div className="dash-top">
            <div>
              <p className="m-0 text-[0.78rem] font-semibold text-ornament first-letter:uppercase">{formatLongDate(now)}</p>
              <h1 className="m-0 mt-0.5 text-[clamp(1.75rem,3.4vw,2.15rem)] font-semibold leading-none">{greeting(now)}</h1>
            </div>
            <div className="dash-clock" role="timer" aria-label={`Agora são ${formatTime(now)}, horário de Brasília`}>
              <span className="dash-clock-time">{formatTime(now)}</span>
              <span className="dash-clock-tz">horário de Brasília</span>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
            <button type="button" onClick={() => setMoonOpen(true)} className="moon-strip" aria-label={`${moon.name}, ${moon.illumination}% iluminada. Ver detalhes da fase da Lua`}>
              <MoonPhaseIcon phase={moon.phase} className="h-[30px] w-[30px] shrink-0" />
              <span className="moon-strip-name">{moon.name}</span>
              <span className="moon-strip-meta">
                {moon.illumination}% · {SHORT[next.name]} em {dayMonth(toISODateInTZ(next.at))}
              </span>
            </button>
            <Candle onClick={() => setConnecting(true)} lit={litToday} />
            <div className="ml-auto flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                <LayoutGrid /> Organizar blocos
              </Button>
              <Link to="/configuracoes" search={{ secao: 'aparencia', pagina: 'dashboard' }} className="btn btn-secondary btn-sm no-underline">
                <SlidersHorizontal /> Personalizar
              </Link>
            </div>
          </div>
        </header>

        <DaySummary />

        <div className="relative">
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
      <SpiritualConnectionDialog open={connecting} onOpenChange={setConnecting} />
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
