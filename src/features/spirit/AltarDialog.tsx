import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { MoonPhaseIcon } from '@/design-system/icons/ornaments'
import type { SpiritNode } from '@/domain/entities'
import { celebrationsOf, nodeRoute, recordRoute, SPIRIT_COLOR } from '@/domain/spirit'
import { dateWithWeekday, relativeDay, todayISO } from '@/lib/format'
import { moonInfo } from '@/lib/moon'
import { SpiritualConnectionDialog } from '../spirituality/SpiritualConnectionDialog'
import { useSpiritualCount } from '../spirituality/useSpiritualDone'
import { useSpirit, useSpiritActions } from './data'
import { PickPractice } from './PickPractice'
import { RecordDialog, type RecordDraft } from './RecordDialog'
import { practiceDraft } from './SpiritCalendarPage'

const when = (iso: string, today: string) => {
  const n = Math.round((Date.parse(iso) - Date.parse(today)) / 86_400_000)
  return `${dateWithWeekday(iso)}, ${n > 1 ? `faltam ${n} dias` : (relativeDay(iso, today)?.toLowerCase() ?? '')}`
}

/** Altar de hoje (28/12): tocar no altar da paisagem mostra a Lua, a próxima data da Roda do Ano, a última carta e registra a prática. */
export default function AltarDialog({ open, onOpenChange, onMoon }: { open: boolean; onOpenChange: (o: boolean) => void; onMoon: () => void }) {
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const navigate = useNavigate()
  const today = todayISO()
  const count = useSpiritualCount(today)
  const [step, setStep] = useState<'pick' | 'moment' | null>(null)
  const [draft, setDraft] = useState<RecordDraft | null>(null)
  const moon = moonInfo(new Date())
  const next = useMemo(() => {
    const y = Number(today.slice(0, 4))
    return [...celebrationsOf(data.nodes, y), ...celebrationsOf(data.nodes, y + 1)].find((c) => c.date && c.date >= today)
  }, [data.nodes, today])
  const spread = useMemo(() => data.records.filter((r) => r.kind === 'tiragem' && r.cards.some((c) => c.cardId)).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.createdAt.localeCompare(a.createdAt))[0], [data.records])
  const cards = (spread?.cards ?? []).flatMap((c) => data.byId.get(c.cardId ?? '')?.title ?? [])
  const go = (r: { to: string; search: object }) => (onOpenChange(false), void navigate(r as never))
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange} title="Altar de hoje" eyebrow="Espiritualidade" accent={SPIRIT_COLOR}>
        <ul className="altar">
          <li>
            <button type="button" onClick={() => (onOpenChange(false), onMoon())}>
              <MoonPhaseIcon phase={moon.phase} className="h-10 w-10 shrink-0" />
              <span>
                <small>Lua de hoje</small>
                <b>{moon.name}</b>
              </span>
            </button>
          </li>
          {next && (
            <li>
              <button type="button" onClick={() => go(nodeRoute(next.node))}>
                <span>
                  <small>Próxima data da Roda do Ano</small>
                  <b>{next.node.title}</b>
                  <em>{when(next.date!, today)}</em>
                </span>
              </button>
            </li>
          )}
          <li>
            {spread ? (
              <button type="button" onClick={() => go(recordRoute(spread, data.byId))}>
                <span>
                  <small>Última carta tirada</small>
                  <b>{cards.slice(0, 3).join(', ')}{cards.length > 3 ? ` e mais ${cards.length - 3}` : ''}</b>
                  {spread.date && <em>{dateWithWeekday(spread.date)}</em>}
                </span>
              </button>
            ) : (
              <button type="button" onClick={() => go({ to: '/pilares/espiritualidade/taro', search: { parte: 'sombras' } })}>
                <span>
                  <small>Última carta tirada</small>
                  <em>Nenhuma tiragem registrada ainda. Registrar uma</em>
                </span>
              </button>
            )}
          </li>
        </ul>
        <p className="m-0 mt-3 text-sm text-muted">{count ? `${count} ${count === 1 ? 'prática hoje' : 'práticas hoje'}. Cada uma acende mais uma vela no altar.` : 'Cada prática de hoje acende mais uma vela no altar.'}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setStep('pick')}>
            <Plus aria-hidden /> Registrar prática
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setStep('moment')}>
            Só um momento de conexão
          </Button>
        </div>
      </Dialog>
      <PickPractice open={step === 'pick'} data={data} onClose={() => setStep(null)} onPick={(n: SpiritNode) => (setStep(null), setDraft(practiceDraft(n, today, true)))} />
      <SpiritualConnectionDialog open={step === 'moment'} onOpenChange={(o) => !o && setStep(null)} />
      <RecordDialog rec={null} draft={draft} data={data} actions={actions} onOpenNode={(n) => go(nodeRoute(n))} onClose={() => setDraft(null)} />
    </>
  )
}
