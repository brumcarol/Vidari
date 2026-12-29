import { useMemo, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import * as Popover from '@radix-ui/react-popover'
import { CalendarCheck, NotebookPen, Plus } from 'lucide-react'
import { pageByKey, type PageDef } from '@/config/navigation'
import { Button } from '@/design-system/components'
import type { SpiritNode } from '@/domain/entities'
import type { SpiritArea } from '@/domain/practices'
import { CalendarBoard, type CalendarScope } from '../calendar/CalendarPage'
import { EventDialog } from '../calendar/EventDialog'
import { PageHeader } from '../common/PageHeader'
import { useSpirit, useSpiritActions } from './data'
import { PickPractice } from './PickPractice'
import { PracticeSheet, usePractices } from './Practices'
import { RecordDialog, type RecordDraft } from './RecordDialog'
import { spiritOnly } from './scope'
import { WRAP } from './ui'

export const SpiritCalendarPage = () => <SpiritCalendar />
export const WitchCalendarPage = () => <SpiritCalendar area="bruxaria" />
export const PombagiraCalendarPage = () => <SpiritCalendar area="pombagira" />

function SpiritCalendar({ area }: { area?: SpiritArea }) {
  const page = pageByKey(area ? `${area}-calendario` : 'calendario-espiritual')!
  const data = useSpirit()
  const p = usePractices(data, area)
  // em texto, para o calendário só refazer a conta quando uma cor mudar
  const colors = JSON.stringify(Object.fromEntries(p.blocks.map((b) => [b.id, p.colorOf(b)])))
  const [routine, setRoutine] = useState(false)
  const actions = useSpiritActions(data)
  const [draft, setDraft] = useState<RecordDraft | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const [event, setEvent] = useState<string | null>(null)
  const scope = useMemo<CalendarScope>(
    () => ({
      key: page.key,
      label: page.label,
      path: page.path,
      levels: ['mensal', 'semanal'],
      filter: (d) => ({ ...spiritOnly(d, area), routineColors: JSON.parse(colors) as Record<string, string> }),
      create: (date) => (
        <>
          <PageBtn page={pageByKey(area ? `${area}-praticas` : 'espiritual-praticas')!} label="Catálogo" icon={<NotebookPen aria-hidden />} />
          <PageBtn page={pageByKey(area ? `${area}-montar` : 'espiritual-montar')!} label="Montar a rotina" icon={<CalendarCheck aria-hidden />} />
          <NewMenu onRoutine={() => setRoutine(true)} onPractice={() => setPick(date)} {...(area ? {} : { onDream: () => setDraft({ kind: 'sonho', date }), onEvent: () => setEvent(date) })} />
        </>
      ),
    }),
    [page, area, colors],
  )
  return (
    <>
      <PageHeader page={page} />
      <div className={`${WRAP} sp-area${area ? ` is-${area}` : ''}`}>
        <CalendarBoard scope={scope} />
      </div>
      <PickPractice open={!!pick} area={area} data={data} onClose={() => setPick(null)} onPick={(n: SpiritNode) => (setDraft(practiceDraft(n, pick!)), setPick(null))} />
      <PracticeSheet block={null} draft={routine ? {} : null} area={area} data={data} p={p} onClose={() => setRoutine(false)} />
      <RecordDialog draft={draft} data={data} actions={actions} onClose={() => setDraft(null)} />
      <EventDialog event={null} draft={event ? { date: event, pillar: 'espiritualidade' } : null} onOpenChange={(o) => !o && setEvent(null)} />
    </>
  )
}

export const practiceDraft = (n: SpiritNode, date: string, done = false): RecordDraft => ({ kind: 'realizacao', nodeId: n.id, title: n.title, date, done, materials: n.materials.map((m) => ({ ...m, wishId: null })) })

function PageBtn({ page, label, icon }: { page: PageDef; label: string; icon: ReactNode }) {
  return (
    <Link to={page.path} className="btn btn-secondary btn-sm">
      {icon} {label}
    </Link>
  )
}

function NewMenu({ onRoutine, onPractice, onDream, onEvent }: { onRoutine: () => void; onPractice: () => void; onDream?: () => void; onEvent?: () => void }) {
  const [open, setOpen] = useState(false)
  const act = (f: () => void) => () => (setOpen(false), f())
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button size="sm">
          <Plus aria-hidden /> Novo
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="sp-menu" align="end" sideOffset={6}>
          <button type="button" onClick={act(onRoutine)}>
            Prática que se repete
          </button>
          <button type="button" onClick={act(onPractice)}>
            Prática do Livro das Sombras
          </button>
          {onDream && (
            <button type="button" onClick={act(onDream)}>
              Sonho
            </button>
          )}
          {onEvent && (
            <button type="button" onClick={act(onEvent)}>
              Evento espiritual
            </button>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
