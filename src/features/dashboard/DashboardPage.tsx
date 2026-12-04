import { useEffect, useState } from 'react'
import { Pencil, Settings, Undo2 } from 'lucide-react'
import { Button } from '@/design-system/components'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { formatLongDate, formatTime, greeting, toISODateInTZ } from '@/lib/format'
import { moonInfo } from '@/lib/moon'
import { MoonDialog } from '@/features/moon/MoonDialog'
import { phaseColor, useMoonPrefs } from '@/features/moon/MoonPanel'
import { SpiritualConnectionDialog } from '@/features/spirituality/SpiritualConnectionDialog'
import { Candle } from './Candle'
import { PageHelp, PageHelpToggle } from '@/features/common/PageHelp'
import { StatStrip } from '@/features/common/StatStrip'
import { useSpiritualDone } from '@/features/spirituality/useSpiritualDone'
import { DrawButton } from '../draw/DrawDialog'
import { useDashboard } from './useDashboard'
import { useDashCounters } from './counters'
import { DashGrid } from './DashGrid'
import { Customize } from './Customize'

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
  const [customizing, setCustomizing] = useState(false)
  const [editing, setEditing] = useState(false)
  const [moonOpen, setMoonOpen] = useState(false)
  const litToday = useSpiritualDone(toISODateInTZ(now))
  const dash = useDashboard(now)
  const { byId, defaults } = useDashCounters()
  const counterIds = (dash.prefs.counters ?? defaults).filter((id) => byId.has(id))
  const { showGreeting, showMoon } = dash.prefs

  return (
    <div className="relative">
      <div className="relative mx-auto max-w-[1320px] px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36 tablet:pt-8">
        <header className="mb-5">
          <div className="dash-top">
            <div>
              {showGreeting && <p className="m-0 text-[0.78rem] font-semibold text-ornament first-letter:uppercase">{formatLongDate(now)}</p>}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h1 className={showGreeting ? 'm-0 mt-0.5 text-[clamp(1.75rem,3.4vw,2.15rem)] font-semibold leading-none' : 'sr-only'}>{greeting(now)}</h1>
                <PageHelpToggle pageKey="dashboard" />
              </div>
            </div>
            <div className="dash-clock" role="timer" aria-label={`Agora são ${formatTime(now)}, horário de Brasília`}>
              <span className="dash-clock-time">{formatTime(now)}</span>
              <span className="dash-clock-tz">horário de Brasília</span>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
            {showMoon && (
              <>
                <button type="button" onClick={() => setMoonOpen(true)} className="moon-strip" style={{ '--c': phaseColor(moonPrefs, moon.name) } as React.CSSProperties} aria-label={`${moon.name}. Ver o painel da Lua`}>
                  <MoonPhaseIcon phase={moon.phase} className="h-[30px] w-[30px] shrink-0" />
                  <span className="moon-strip-name">{moon.name}</span>
                </button>
                <Candle onClick={() => setConnecting(true)} lit={litToday} />
              </>
            )}
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <DrawButton dice />
              <span className="dash-split" role="group" aria-label="Mudar a página principal">
                <button type="button" aria-label="Personalizar" title="Personalizar" onClick={() => setCustomizing(true)}>
                  <Settings aria-hidden />
                </button>
                <button type="button" aria-label="Editar página" title="Editar página (mover e mudar o tamanho dos blocos)" aria-pressed={editing} onClick={() => setEditing((v) => !v)}>
                  <Pencil aria-hidden />
                </button>
              </span>
            </div>
          </div>
          <PageHelp pageKey="dashboard" />
        </header>

        {counterIds.length > 0 && (
          <div className="mb-5">
            <StatStrip label="Resumo do dia" items={counterIds.map((id) => byId.get(id)!)} />
          </div>
        )}

        {editing && (
          <div className="dash-banner" role="status">
            <Pencil aria-hidden />
            <span className="flex-1">Editando: arraste a alça para mover, puxe a borda direita ou a de baixo para mudar o tamanho. O ⋯ tem mais opções.</span>
            <Button size="sm" variant="secondary" onClick={dash.undo} disabled={!dash.canUndo}>
              <Undo2 /> Desfazer
            </Button>
            <Button size="sm" onClick={() => setEditing(false)}>
              Pronto
            </Button>
          </div>
        )}

        <DashGrid dash={dash} editing={editing} counters={byId} />
        {dash.blocks.length === 0 && (
          <p className="text-center text-sm text-muted">
            Nenhum bloco nesta arrumação. Abra a engrenagem (Personalizar) para escolher os blocos.
          </p>
        )}
      </div>

      <MoonDialog open={moonOpen} onOpenChange={setMoonOpen} date={now} />
      <SpiritualConnectionDialog open={connecting} onOpenChange={setConnecting} />
      <Customize open={customizing} onOpenChange={setCustomizing} dash={dash} counters={byId} counterIds={counterIds} />
    </div>
  )
}
