import { useMemo, useState } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import type { CalendarData } from '@/domain/calendar'
import type { SpiritNode } from '@/domain/entities'
import { CalendarBoard, type CalendarScope } from '../calendar/CalendarPage'
import { EventDialog } from '../calendar/EventDialog'
import { PageHeader } from '../common/PageHeader'
import { useSpirit, useSpiritActions } from './data'
import { PickPractice } from './PickPractice'
import { RecordDialog, type RecordDraft } from './RecordDialog'
import { WRAP } from './ui'

/** Só o que é espiritual, dos mesmos registros do Calendário geral. */
export const spiritOnly = (d: CalendarData): CalendarData => ({
  ...d,
  events: d.events.filter((e) => e.pillar === 'espiritualidade'),
  tasks: d.tasks.filter((t) => t.area === 'espiritualidade' || t.pillar === 'espiritualidade'),
  routine: d.routine.filter((b) => b.spiritual || !!b.spiritArea || b.pillar === 'espiritualidade'),
  habits: d.habits.filter((h) => h.pillar === 'espiritualidade'),
  houseTasks: [],
  fitSessions: [],
  foodMeals: [],
  shopLists: [],
  places: [],
  healthItems: [],
})

export function SpiritCalendarPage() {
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const [draft, setDraft] = useState<RecordDraft | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const [event, setEvent] = useState<string | null>(null)
  const scope = useMemo<CalendarScope>(
    () => ({
      key: 'calendario-espiritual',
      label: 'Calendário espiritual',
      path: '/pilares/espiritualidade/calendario-espiritual',
      filter: spiritOnly,
      create: (date) => <NewMenu onPractice={() => setPick(date)} onDream={() => setDraft({ kind: 'sonho', date })} onEvent={() => setEvent(date)} />,
    }),
    [],
  )
  return (
    <>
      <PageHeader page={pageByKey('calendario-espiritual')!} />
      <div className={WRAP}>
        <CalendarBoard scope={scope} />
      </div>
      <PickPractice open={!!pick} data={data} onClose={() => setPick(null)} onPick={(n: SpiritNode) => (setDraft(practiceDraft(n, pick!)), setPick(null))} />
      <RecordDialog draft={draft} data={data} actions={actions} onClose={() => setDraft(null)} />
      <EventDialog event={null} draft={event ? { date: event, pillar: 'espiritualidade' } : null} onOpenChange={(o) => !o && setEvent(null)} />
    </>
  )
}

export const practiceDraft = (n: SpiritNode, date: string, done = false): RecordDraft => ({ kind: 'realizacao', nodeId: n.id, title: n.title, date, done, materials: n.materials.map((m) => ({ ...m, wishId: null })) })

function NewMenu({ onPractice, onDream, onEvent }: { onPractice: () => void; onDream: () => void; onEvent: () => void }) {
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
          <button type="button" onClick={act(onPractice)}>
            Prática do Livro das Sombras
          </button>
          <button type="button" onClick={act(onDream)}>
            Sonho
          </button>
          <button type="button" onClick={act(onEvent)}>
            Evento espiritual
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
