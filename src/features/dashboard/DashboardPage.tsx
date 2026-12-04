import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, SlidersHorizontal } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { Segmented, Toggle } from '@/design-system/components/Field'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { formatLongDate, formatTime, greeting, toISODateInTZ } from '@/lib/format'
import { moonInfo } from '@/lib/moon'
import { cn } from '@/lib/cn'
import { WIDGETS } from './registry'
import { DaySummary } from './DaySummary'
import { MoonDialog } from '@/features/moon/MoonDialog'
import { phaseColor, useMoonPrefs } from '@/features/moon/MoonPanel'
import { SpiritualConnectionDialog } from '@/features/spirituality/SpiritualConnectionDialog'
import { Candle } from './Candle'
import { PageHelp, PageHelpToggle } from '@/features/common/PageHelp'
import { useSpiritualDone } from '@/features/spirituality/useSpiritualDone'
import { useDashboardLayout } from './useDashboardLayout'
import type { WidgetPlacement, WidgetSize } from './types'
import { sizeOf } from './useDashboardLayout'
import { DrawButton } from '../draw/DrawDialog'

const SPAN: Record<WidgetSize, string> = {
  half: 'desktop:col-span-3',
  third: 'desktop:col-span-2',
  wide: 'tablet:col-span-2 desktop:col-span-4',
  full: 'tablet:col-span-2 desktop:col-span-6',
}

/** Hora atual, atualizada a cada 15 s (relógio e saudação). */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(id)
  }, [])
  return now
}

export function DashboardPage() {
  const now = useNow()
  const moon = moonInfo(now)
  const { value: moonPrefs } = useMoonPrefs()
  const [connecting, setConnecting] = useState(false)
  const { widgets, save } = useDashboardLayout()
  const [editing, setEditing] = useState(false)
  const [moonOpen, setMoonOpen] = useState(false)
  const visible = widgets.filter((w) => w.visible)
  const litToday = useSpiritualDone(toISODateInTZ(now))

  return (
    <div className="relative">
      <div className="relative mx-auto max-w-[1320px] px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36 tablet:pt-8">
        <header className="mb-5">
          <div className="dash-top">
            <div>
              <p className="m-0 text-[0.78rem] font-semibold text-ornament first-letter:uppercase">{formatLongDate(now)}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className="m-0 mt-0.5 text-[clamp(1.75rem,3.4vw,2.15rem)] font-semibold leading-none">{greeting(now)}</h1>
                <PageHelpToggle pageKey="dashboard" />
              </div>
            </div>
            <div className="dash-clock" role="timer" aria-label={`Agora são ${formatTime(now)}, horário de Brasília`}>
              <span className="dash-clock-time">{formatTime(now)}</span>
              <span className="dash-clock-tz">horário de Brasília</span>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
            <button type="button" onClick={() => setMoonOpen(true)} className="moon-strip" style={{ '--c': phaseColor(moonPrefs, moon.name) } as React.CSSProperties} aria-label={`${moon.name}. Ver o painel da Lua`}>
              <MoonPhaseIcon phase={moon.phase} className="h-[30px] w-[30px] shrink-0" />
              <span className="moon-strip-name">{moon.name}</span>
            </button>
            <Candle onClick={() => setConnecting(true)} lit={litToday} />
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <DrawButton dice />
              <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                <SlidersHorizontal /> Personalizar
              </Button>
            </div>
          </div>
          <PageHelp pageKey="dashboard" />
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
  const [tab, setTab] = useState<'blocos' | 'aparencia'>('blocos')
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
      title="Personalizar a página principal"
    >
      <div className="filter-seg mb-3">
        <Segmented<'blocos' | 'aparencia'> label="Parte da personalização" value={tab} onChange={setTab} options={[{ value: 'blocos', label: 'Organizar blocos' }, { value: 'aparencia', label: 'Aparência' }]} />
      </div>
      {tab === 'aparencia' ? (
        <div className="flex flex-col items-start gap-3">
          <p className="m-0 text-sm text-muted">Cores, fontes, cantos, ícone e cor desta página ficam na tela de Aparência.</p>
          <Link to="/configuracoes" search={{ secao: 'aparencia', pagina: 'dashboard' }} className="btn btn-primary btn-sm no-underline" onClick={() => onOpenChange(false)}>
            Abrir a Aparência da página principal
          </Link>
        </div>
      ) : (
      <>
      <p className="mb-2 mt-0 text-sm text-muted">Escolha quais blocos aparecem, a ordem e o tamanho de cada um (P = 1/3, M = metade, G = 2/3 da largura). No celular todos ocupam a largura toda.</p>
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
      </>
      )}
    </Dialog>
  )
}
