import { Dialog } from '@/design-system/components'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import { LOCALE } from '@/config/locale'
import { moonInfo, upcomingPhases } from '@/lib/moon'
import { MoonPanel } from './MoonPanel'

const dayFmt = new Intl.DateTimeFormat(LOCALE.language, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: LOCALE.timeZone })
const phaseFmt = new Intl.DateTimeFormat(LOCALE.language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: LOCALE.hourCycle, timeZone: LOCALE.timeZone })

/** Detalhes da fase da Lua em um momento (hoje ou um dia do calendário). */
export function MoonDialog({ open, onOpenChange, date }: { open: boolean; onOpenChange: (o: boolean) => void; date: Date }) {
  const info = moonInfo(date)
  const next = upcomingPhases(date)
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={info.name}>
      <div className="flex items-center gap-4">
        <MoonPhaseIcon phase={info.phase} className="h-20 w-20 shrink-0" />
        <div className="text-sm">
          <p className="m-0 font-semibold text-ink first-letter:uppercase">{dayFmt.format(date)}</p>
          <p className="m-0 mt-1 text-muted">
            {info.illumination}% iluminada · {info.waxing ? 'crescendo' : 'diminuindo'}
          </p>
          <p className="m-0 text-muted">Dia {Math.floor(info.ageDays) + 1} do ciclo lunar (de 29,5 dias)</p>
        </div>
      </div>
      <p className="mb-0 mt-4 text-sm leading-relaxed">{info.description}</p>
      {open && <MoonPanel key={info.name} phase={info.name} date={date} />}
      <h3 className="mb-1.5 mt-5 text-[0.8125rem] font-semibold text-muted">Próximas fases principais</h3>
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0">
        {next.map((p) => (
          <li key={p.name} className="flex items-center gap-2 rounded-md border border-line px-2.5 py-2 text-sm">
            <MoonPhaseIcon phase={{ 'Lua nova': 0, 'Quarto crescente': 0.25, 'Lua cheia': 0.5, 'Quarto minguante': 0.75 }[p.name]} className="h-6 w-6 shrink-0" />
            <span>
              <span className="block font-semibold">{p.name}</span>
              <span className="block text-xs text-muted first-letter:uppercase">{phaseFmt.format(p.at)}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mb-0 mt-4 text-xs text-muted">Horários de Brasília. Imagem da Lua como vista do hemisfério sul.</p>
    </Dialog>
  )
}
