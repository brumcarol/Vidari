import { useState } from 'react'
import { Segmented, TextField } from '@/design-system/components'
import { useUpdate } from '@/data/hooks'
import type { RoutineBlock } from '@/domain/entities'
import { nextDates } from '@/domain/practices'
import { fullMoonPatch, type FullMoonPlan } from '@/domain/spirit'
import { dateFriendly, todayISO } from '@/lib/format'
import { usePreference } from '../prefs/usePreference'
import { Heading } from './ui'

/** O ritual da Lua Cheia pode ir junto, em sequência ou separado de outra conexão: ela escolhe quando quiser. */
export function FullMoon({ block }: { block: RoutineBlock }) {
  const pref = usePreference<FullMoonPlan & Record<string, unknown>>('pombagira-lua-cheia', {})
  const update = useUpdate('routine_blocks')
  const [other, setOther] = useState(pref.value.with ?? '')
  const save = (p: FullMoonPlan) => {
    const next = { mode: pref.value.mode, with: other, ...p }
    pref.save(next)
    update.mutate({ id: block.id, patch: fullMoonPatch(next, block.steps) })
  }
  return (
    <div className="card sp-fullmoon">
      <Heading title="Ritual da Lua Cheia com outra conexão" />
      <TextField label="Qual conexão" list="conexoes-lua-cheia" value={other} maxLength={120} placeholder="Exu Bará ou outra" onChange={(e) => setOther(e.target.value)} onBlur={() => other !== (pref.value.with ?? '') && save({ with: other })} />
      <datalist id="conexoes-lua-cheia">
        <option value="Exu Bará" />
      </datalist>
      <Segmented label="Como fazer" value={(pref.value.mode ?? '') as string} onChange={(mode) => save({ mode: (mode || undefined) as FullMoonPlan['mode'] })} options={[{ value: '', label: 'Ainda não decidi' }, { value: 'junto', label: 'Junto' }, { value: 'sequencia', label: 'Em sequência' }, { value: 'separado', label: 'Separado' }]} />
      <p className="m-0 text-sm text-muted">
        {pref.value.mode === 'separado' ? 'O ritual da Lua Cheia fica sozinho. Se a outra conexão tiver um dia dela, crie em “+ Atividade”.' : `Próxima Lua cheia: ${nextDates(block, 1, todayISO()).map((d) => dateFriendly(d))[0] ?? 'sem data'}.`}
      </p>
    </div>
  )
}
