import { useEffect, useState } from 'react'
import { Pencil, Settings, Undo2 } from 'lucide-react'
import { Button } from '@/design-system/components'
import { moonInfo } from '@/lib/moon'
import { MoonDialog } from '@/features/moon/MoonDialog'
import { CloseDayStrip } from './CloseDayStrip'
import { SkyTop } from './SkyTop'
import { StatStrip } from '@/features/common/StatStrip'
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
  const [customizing, setCustomizing] = useState(false)
  const [editing, setEditing] = useState(false)
  const [moonOpen, setMoonOpen] = useState(false)
  const dash = useDashboard(now)
  const { byId, defaults } = useDashCounters()
  const counterIds = (dash.prefs.counters ?? defaults).filter((id) => byId.has(id))
  const { showGreeting, showMoon } = dash.prefs

  return (
    <div className="relative">
      <div className="relative mx-auto max-w-[1320px] px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36 tablet:pt-8">
        <header className="mb-5">
          <SkyTop
            now={now}
            moon={moon}
            showGreeting={showGreeting}
            image={dash.prefs.sky}
            photo={dash.prefs.skyPhoto}
            showMoon={showMoon}
            onMoon={() => setMoonOpen(true)}
            tools={
              <>
                <DrawButton dice />
                <button type="button" aria-label="Personalizar" title="Personalizar" onClick={() => setCustomizing(true)}>
                  <Settings aria-hidden />
                </button>
                <button type="button" aria-label="Editar página" title="Editar página (mover e mudar o tamanho dos blocos)" aria-pressed={editing} onClick={() => setEditing((v) => !v)}>
                  <Pencil aria-hidden />
                </button>
              </>
            }
          />
        </header>

        <CloseDayStrip now={now} />
        {counterIds.length > 0 && (
          <div className="dash-under">
            <StatStrip label="Resumo do dia" items={counterIds.map((id) => byId.get(id)!)} onOrder={editing ? (ids) => dash.change({ counters: ids }) : undefined} onHold={(ids) => dash.change({ counters: ids })} />
          </div>
        )}

        {editing && (
          <div className="dash-banner" role="status">
            <Pencil aria-hidden />
            <span className="flex-1">Editando: arraste a alça para mover, puxe a borda direita ou a de baixo para mudar o tamanho. Os números de cima também mudam de lugar pelo ⋮⋮. O ⋯ tem mais opções.</span>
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
            {dash.ready ? 'Nenhum bloco nesta arrumação. Abra a engrenagem (Personalizar) para escolher os blocos.' : 'Buscando os seus blocos…'}
          </p>
        )}
      </div>

      <MoonDialog open={moonOpen} onOpenChange={setMoonOpen} date={now} />
      <Customize open={customizing} onOpenChange={setCustomizing} dash={dash} counters={byId} counterIds={counterIds} />
    </div>
  )
}
