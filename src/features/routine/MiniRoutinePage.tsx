import { useEffect } from 'react'
import { formatHM } from '@/lib/format'
import { useNavigate } from '@tanstack/react-router'
import { ListChecks, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection, useRemove } from '@/data/hooks'
import { durationLabel, miniStepCount } from '@/domain/mini-routines'
import { PILLARS } from '@/domain/pillars'
import { StepsBar } from '../calendar/ItemDialog'
import { Empty, ItemBadge, ItemBody, ItemHero, ItemPage, Panel, useGoBack } from '../item/ItemShell'
import { useMiniDialog } from './miniBox'
import { MiniChecklist, useMiniDone } from './miniDone'
import { miniColor, miniMinutes, useMiniUsage } from './MiniRoutinesPage'

const EMPTY: never[] = []

/** Página grande de uma mini rotina (/ver/mini/<id>): marcar o que já fez hoje e ver onde é usada. Criar e editar é na janela (MiniDialog). */
export function MiniRoutinePage({ id, tab }: { id: string; tab?: string }) {
  const navigate = useNavigate()
  const minis = useCollection('mini_routines').data ?? EMPTY
  const loaded = useCollection('mini_routines').data !== undefined
  const mini = minis.find((m) => m.id === id) ?? null
  const isNew = id === 'nova'
  const toList = () => navigate({ to: '/calendario/montar-a-rotina', hash: 'mini-rotinas' } as never)
  const back = useGoBack(toList)
  const dialog = useMiniDialog((x) => x.open)
  // endereço antigo de criar (/ver/mini/nova) e “?aba=editar”: abrem a janela
  useEffect(() => {
    if (isNew) {
      dialog()
      navigate({ to: '/calendario/montar-a-rotina', replace: true } as never)
    } else if (tab === 'editar') dialog({ id })
  }, [isNew, tab, id, dialog, navigate])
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
            <>
            <Button size="sm" onClick={() => dialog({ id: mini.id })} data-edit>
              <Pencil /> Editar
            </Button>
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
            </>
          )
        }
      />
      <ItemBody
        main={
          mini && (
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
