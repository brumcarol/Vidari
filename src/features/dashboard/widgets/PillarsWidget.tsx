import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { Button, Card, Dialog, TextField } from '@/design-system/components'
import { DuoIcon } from '@/design-system/icons/Icon'
import { useGlobalTokens, useSaveDecor } from '@/design-system/theme/decor'
import { pillarList, pillarVar, type PillarKey } from '@/domain/pillars'
import { effectiveStatus, STATUSES } from '@/domain/statuses'
import { useHabitsForDay } from '@/domain/hooks'
import { todayISO } from '@/lib/format'

/** O que tem na página de cada pilar (dá para trocar no lápis do bloco). */
export const PILLAR_DESCRIPTIONS: Record<PillarKey, string> = {
  financas: 'Contas, orçamento, metas de dinheiro e comprovantes.',
  estudos: 'Cursos, leituras, revisões e o que está aprendendo.',
  espiritualidade: 'Rituais, Lua, Bruxaria, Pombagira e conexão.',
  saude: 'Consultas, exames, treinos e cuidados do corpo.',
  beleza: 'Skincare, cabelo, unhas e autocuidado.',
}
const descKey = (k: PillarKey) => `pillar.desc.${k}`

/** Pilares da vida em mini blocos: cor do pilar, descrição curta e o resumo do dia (dos seus dados reais). */
export function PillarsWidget() {
  const tasks = useCollection('tasks').data ?? []
  const goals = useCollection('goals').data ?? []
  const today = todayISO()
  const { items: habits } = useHabitsForDay(today)
  const tokens = useGlobalTokens()
  const [editing, setEditing] = useState(false)

  return (
    <Card icon="compass" title="Pilares da vida" action={{ label: 'Metas e projetos', to: '/metas-e-projetos' }}>
      <ul className="pillar-tiles">
        {pillarList().map((p) => {
          const open = tasks.filter((t) => t.pillar === p.key && t.area !== 'inbox' && !STATUSES[t.status].closed)
          const late = open.filter((t) => effectiveStatus(t, today) === 'atrasado').length
          const activeGoals = goals.filter((g) => g.pillar === p.key && !STATUSES[g.status].closed).length
          const h = habits.filter((x) => x.habit.pillar === p.key)
          const hLeft = h.filter((x) => !x.log?.done).length
          const facts = [
            open.length ? `${open.length} ${open.length === 1 ? 'pendência' : 'pendências'}` : null,
            late ? `${late} ${late === 1 ? 'atrasada' : 'atrasadas'}` : null,
            hLeft ? `${hLeft} ${hLeft === 1 ? 'hábito hoje' : 'hábitos hoje'}` : null,
            activeGoals ? `${activeGoals} ${activeGoals === 1 ? 'meta' : 'metas'}` : null,
          ].filter(Boolean)
          return (
            <li key={p.key}>
              <Link to={p.path} className="pillar-tile" style={{ '--p': pillarVar(p.key) } as React.CSSProperties}>
                <span className="flex items-center gap-2">
                  <DuoIcon name={p.icon} color={pillarVar(p.key)} />
                  <b className="pillar-tile-name">{p.name}</b>
                </span>
                <span className="pillar-tile-desc">{tokens[descKey(p.key)] || PILLAR_DESCRIPTIONS[p.key]}</span>
                <span className="pillar-tile-facts">{facts.length ? facts.join(' · ') : 'Tudo em dia'}</span>
              </Link>
            </li>
          )
        })}
      </ul>
      <div className="mt-1 flex justify-end">
        <button type="button" className="icon-btn icon-btn-sm" aria-label="Editar descrições" title="Editar descrições" onClick={() => setEditing(true)}>
          <Pencil />
        </button>
      </div>
      <DescriptionsDialog open={editing} onOpenChange={setEditing} />
    </Card>
  )
}

function DescriptionsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const tokens = useGlobalTokens()
  const save = useSaveDecor()
  const [draft, setDraft] = useState<Record<string, string>>({})
  const close = () => {
    setDraft({})
    onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())} title="Descrições dos pilares" description="Uma frase curta do que tem em cada página. Em branco, volta à descrição padrão.">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          save(Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, v.trim()])))
          close()
        }}
      >
        {pillarList().map((p) => (
          <TextField key={p.key} label={p.name} maxLength={120} placeholder={PILLAR_DESCRIPTIONS[p.key]} value={draft[descKey(p.key)] ?? tokens[descKey(p.key)] ?? ''} onChange={(e) => setDraft({ ...draft, [descKey(p.key)]: e.target.value })} />
        ))}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit">Salvar</Button>
        </div>
      </form>
    </Dialog>
  )
}
