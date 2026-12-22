import { useState } from 'react'
import { formatHM } from '@/lib/format'
import { useNavigate } from '@tanstack/react-router'
import { ListChecks, Trash2 } from 'lucide-react'
import { Button, SelectField, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { MiniRoutine, RoutineStep } from '@/domain/entities'
import { durationLabel, miniStepCount, nestableMinis, stepTree } from '@/domain/mini-routines'
import { PILLAR_KEYS, PILLARS, type PillarKey } from '@/domain/pillars'
import { StepsBar } from '../calendar/ItemDialog'
import { Empty, ItemBadge, ItemBody, ItemHero, ItemPage, ItemTabs, Panel, useGoBack } from '../item/ItemShell'
import { cleanSteps, StepsEditor } from './StepsEditor'
import { MiniChecklist, useMiniDone } from './miniDone'
import { miniColor, miniMinutes, useMiniUsage } from './MiniRoutinesPage'

const EMPTY: never[] = []
const PILLAR_OPTIONS = [{ value: '', label: 'Sem pilar' }, ...PILLAR_KEYS.map((k) => ({ value: k, label: PILLARS[k].name }))]
type Tab = 'fazer' | 'editar'

/** Página grande de uma mini rotina (/ver/mini/<id>): marcar o que já fez hoje e editar tudo; /ver/mini/nova cria uma. */
export function MiniRoutinePage({ id, tab }: { id: string; tab?: string }) {
  const navigate = useNavigate()
  const minis = useCollection('mini_routines').data ?? EMPTY
  const loaded = useCollection('mini_routines').data !== undefined
  const mini = minis.find((m) => m.id === id) ?? null
  const isNew = id === 'nova'
  const toList = () => navigate({ to: '/calendario/montar-a-rotina', hash: 'mini-rotinas' } as never)
  const back = useGoBack(toList)
  const [view, setView] = useState<Tab>(tab === 'editar' || isNew ? 'editar' : 'fazer')
  const usage = useMiniUsage()(id)
  const done = useMiniDone(mini, minis)
  const remove = useRemove('mini_routines')

  if (!isNew && !mini) {
    return (
      <ItemPage color="var(--v-brand)" label="Mini rotina">
        <ItemHero back={{ label: 'Mini rotinas', onClick: toList }} kind="Mini rotina" title={loaded ? 'Esta mini rotina não existe mais' : 'Carregando…'} />
      </ItemPage>
    )
  }
  const color = miniColor(mini)
  const min = mini ? miniMinutes(mini, minis) : 0
  const where = usage.blocks.length + usage.minis.length
  return (
    <ItemPage color={color} label={mini ? `Mini rotina ${mini.title}` : 'Nova mini rotina'}>
      <ItemHero
        back={{ label: 'Voltar', onClick: back }}
        kind={
          <>
            <ItemBadge>
              <ListChecks aria-hidden />
            </ItemBadge>{' '}
            Mini rotina
          </>
        }
        title={mini?.title ?? 'Nova mini rotina'}
        facts={
          mini
            ? [
                { k: 'Passos', v: String(miniStepCount(mini, minis)) },
                ...(min ? [{ k: 'Tempo', v: durationLabel(min) }] : []),
                ...(mini.pillar ? [{ k: 'Pilar', v: PILLARS[mini.pillar].name }] : []),
                { k: 'Usada em', v: where ? `${where} ${where === 1 ? 'lugar' : 'lugares'}` : 'nenhum lugar ainda' },
              ]
            : undefined
        }
        actions={
          mini && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                remove.mutate(mini, 'Mini rotina excluída')
                toList()
              }}
            >
              <Trash2 /> Excluir
            </Button>
          )
        }
      >
        {mini && (
          <ItemTabs
            label="Partes da mini rotina"
            value={view}
            onChange={setView}
            tabs={[
              { id: 'fazer', label: 'Fazer hoje' },
              { id: 'editar', label: 'Editar' },
            ]}
          />
        )}
      </ItemHero>
      <ItemBody
        main={
          view === 'fazer' && mini ? (
            <Panel title="O que já fiz hoje">
              <div className="flex flex-col gap-2">
                <b className="text-xs text-muted">
                  {done.count} de {done.total} passos
                </b>
                <StepsBar done={done.count} total={done.total} />
                <MiniChecklist mini={mini} minis={minis} />
                {done.count > 0 && (
                  <button type="button" className="btn btn-ghost btn-sm self-start" onClick={done.reset}>
                    Recomeçar
                  </button>
                )}
                <p className="m-0 text-xs text-muted">O que você marca aqui vale para hoje; amanhã começa de novo.</p>
              </div>
            </Panel>
          ) : (
            <Panel title={mini ? 'Editar' : 'Criar'}>
              <MiniEditor
                key={mini?.id ?? 'nova'}
                mini={mini}
                minis={minis}
                onSaved={(newId) => {
                  if (newId) navigate({ to: '/ver/$tipo/$id', params: { tipo: 'mini', id: newId }, replace: true } as never)
                  else setView('fazer')
                }}
                onCancel={() => (mini ? setView('fazer') : back())}
              />
            </Panel>
          )
        }
        side={
          mini ? (
            <Panel title="Onde é usada">
              {where ? (
                <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
                  {usage.blocks.map((b) => (
                    <li key={b.id}>
                      <button type="button" className="link-btn" onClick={() => navigate({ to: '/ver/$tipo/$id', params: { tipo: 'atividade', id: b.id } } as never)}>
                        {b.title}
                      </button>
                      <span className="text-muted"> · atividade{b.startTime ? ` às ${formatHM(b.startTime)}` : ''}</span>
                    </li>
                  ))}
                  {usage.minis.map((m) => (
                    <li key={m.id}>
                      <button type="button" className="link-btn" onClick={() => navigate({ to: '/ver/$tipo/$id', params: { tipo: 'mini', id: m.id } } as never)}>
                        {m.title}
                      </button>
                      <span className="text-muted"> · mini rotina</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>Ainda não está em nenhuma atividade. Para pôr, abra uma atividade da rotina e escolha esta mini rotina nos passos.</Empty>
              )}
            </Panel>
          ) : undefined
        }
      />
    </ItemPage>
  )
}

/** Criar ou editar a mini rotina completa: nome, pilar e passos (com produto, minutos e outras mini rotinas dentro). */
function MiniEditor({ mini, minis, onSaved, onCancel }: { mini: MiniRoutine | null; minis: MiniRoutine[]; onSaved: (newId?: string) => void; onCancel: () => void }) {
  const insert = useInsert('mini_routines')
  const update = useUpdate('mini_routines')
  const [title, setTitle] = useState(mini?.title ?? '')
  const [pillar, setPillar] = useState<string>(mini?.pillar ?? '')
  const [steps, setSteps] = useState<RoutineStep[]>(mini?.steps ?? [])
  const [error, setError] = useState<string | null>(null)
  // uma mini rotina que já está dentro de outra não pode receber outra (limite de 2 níveis)
  const isInside = !!mini && minis.some((m) => m.steps.some((s) => s.miniId === mini.id))
  const options = isInside ? [] : mini ? nestableMinis(minis, mini) : minis.filter((m) => !m.steps.some((s) => s.miniId))
  const total = stepTree(steps, minis).reduce((a, n) => a + n.minutes, 0)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Dê um nome à mini rotina.')
    const clean = cleanSteps(steps)
    if (!clean.length) return setError('Ponha pelo menos um passo.')
    const data = { title: t, pillar: (pillar || null) as PillarKey | null, steps: clean }
    if (mini) {
      update.mutate({ id: mini.id, patch: data })
      onSaved()
    } else {
      const last = minis.reduce((a, m) => Math.max(a, m.position), 0)
      onSaved(insert.mutate({ ...data, position: last + 1 }))
    }
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-3 tablet:grid-cols-[1fr_12rem]">
        <TextField label="Nome" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!mini} required maxLength={200} placeholder="Ex.: Skincare da manhã" />
        <SelectField label="Pilar (dá a cor)" value={pillar} onChange={(e) => setPillar(e.target.value)} options={PILLAR_OPTIONS} />
      </div>
      <StepsEditor value={steps} onChange={setSteps} minis={options} allMinis={minis} />
      {total > 0 && <p className="m-0 text-xs text-muted">Tempo total: {durationLabel(total)}. Cada passo pode ter um produto (opcional) e quantos minutos leva.</p>}
      {isInside && <p className="m-0 text-xs text-muted">Esta mini rotina já está dentro de outra, então ela só pode ter passos (limite de 2 níveis).</p>}
      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit">{mini ? 'Salvar' : 'Criar mini rotina'}</Button>
      </div>
    </form>
  )
}
