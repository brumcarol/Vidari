import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CalendarPlus, CalendarX, House, Pencil, Trash2 } from 'lucide-react'
import { Button, Checkbox } from '@/design-system/components'
import { HOUSE_EFFORT_LABELS } from '@/domain/entities'
import { blockOfTask, describeWhen, lastDoneOf, nextDueOf, perDayOf, roomLabel, timesDone } from '@/domain/house'
import { monthStats, sinceCreated, streakOf, type ItemDay } from '@/domain/item-days'
import { routineDueOn } from '@/domain/routine'
import { addDaysISO, dateWithWeekday, relativeDay, todayISO } from '@/lib/format'
import { HouseTaskDialog } from '../house/HouseTaskDialog'
import { roomColor } from '../house/HouseItem'
import { useTaskIcons } from '../house/taskIcons'
import { useHouse } from '../house/useHouse'
import { LooseStepsBox } from './StepsBoxes'
import { RoutineSteps } from '../calendar/ItemDialog'
import { RecordSpecPanel, RecordsHistory, useRecordSpecs } from '../records/Records'
import { Empty, HeatDots, ItemBadge, ItemBody, ItemHero, ItemPage, ItemTabs, Panel, Props, Stats, useGoBack } from './ItemShell'
import { TextNote } from './GoalPage'
import { usePreference } from '../prefs/usePreference'

type Tab = 'resumo' | 'registros' | 'historico' | 'notas'
const when = (iso: string | null, today: string) => (iso ? [dateWithWeekday(iso), relativeDay(iso, today)].filter(Boolean).join(' · ') : null)

/** Página completa de uma tarefa da casa (Catálogo, Casa e Rotina da casa abrem aqui). */
export function HouseTaskPage({ id }: { id: string }) {
  const navigate = useNavigate()
  const house = useHouse()
  const goBack = useGoBack(() => navigate({ to: '/casa/catalogo' } as never))
  const [tab, setTab] = useState<Tab>('resumo')
  const [editing, setEditing] = useState(false)
  const specs = useRecordSpecs()
  const icon = useTaskIcons()(id)
  const notes = usePreference<{ text: string }>(`notas:casa:${id}`, { text: '' })
  const today = todayISO()
  const task = house.tasks.find((t) => t.id === id) ?? null
  const block = task ? blockOfTask(house.blocks, task.id) : null
  const days = useMemo<ItemDay[]>(() => {
    if (!block) return []
    const done = new Set(house.logs.filter((l) => l.routineBlockId === block.id && l.done).map((l) => l.date))
    const out: ItemDay[] = []
    for (let d = addDaysISO(today, -89); d <= today; d = addDaysISO(d, 1)) out.push({ date: d, state: done.has(d) ? 'done' : !routineDueOn(block, d) ? 'off' : 'missed' })
    return sinceCreated(out, block.createdAt)
  }, [block, house.logs, today])

  if (!task) {
    return (
      <ItemPage color="var(--v-brand)" label="Não encontrado">
        <ItemHero back={{ label: 'Voltar', onClick: goBack }} kind="Casa" title={house.isLoading ? 'Carregando…' : 'Não encontrado'} subtitle={house.isLoading ? undefined : 'Pode ter sido excluída. Veja na Lixeira, em Configurações.'} />
      </ItemPage>
    )
  }

  const room = house.rooms.find((r) => r.id === task.roomId) ?? null
  const color = roomColor(house.rooms, task) ?? 'var(--v-brand)'
  const last = lastDoneOf(block, house.logs) ?? task.lastDone ?? null
  const next = nextDueOf(block, today)
  const todayLog = block ? (house.logs.find((l) => l.routineBlockId === block.id && l.date === today) ?? null) : null
  const dueToday = block ? routineDueOn(block, today) : false
  const doneToday = !!todayLog?.done
  const perDay = block ? perDayOf(block) : 1
  const timesToday = timesDone(todayLog, perDay)
  const ms = monthStats(days, today)
  const streak = streakOf(days, today)
  const doneDays = days.filter((d) => d.state === 'done').reverse()
  const tabs: { id: Tab; label: string }[] = [{ id: 'resumo', label: 'Resumo' }, ...(block ? [{ id: 'registros' as const, label: 'Registros' }, { id: 'historico' as const, label: 'Dias feitos' }] : []), { id: 'notas', label: 'Notas' }]
  const remove = () => {
    house.deleteTask(task)
    goBack()
  }

  return (
    <ItemPage color={color} label={`Tarefa da casa: ${task.title}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: goBack }}
        kind={`Casa · ${roomLabel(room)}`}
        title={task.title}
        media={<ItemBadge>{icon ? <span className="item-badge-emoji">{icon}</span> : room?.icon ? <span className="item-badge-emoji">{room.icon}</span> : <House />}</ItemBadge>}
        facts={[
          { k: 'Quando', v: describeWhen(task) },
          ...(task.minutes ? [{ k: 'Leva', v: `${task.minutes} min` }] : []),
          { k: 'Última vez', v: when(last, today) ?? 'ainda não' },
          ...(next ? [{ k: 'Próxima', v: when(next, today)! }] : []),
        ]}
        peekInfo={{
          facts: [
            { k: 'Próxima', v: next ? when(next, today) : null },
            { k: 'Última vez', v: when(last, today) ?? 'ainda não' },
            { k: 'Quando', v: describeWhen(task) },
            { k: 'Leva', v: task.minutes ? `${task.minutes} min` : null },
            { k: 'Passos', v: task.steps?.length ? `${task.steps.length}` : null },
            { k: 'Produtos', v: task.products?.join(', ') || null },
            { k: 'Neste mês', v: block ? `${ms.done} ${ms.done === 1 ? 'vez' : 'vezes'}` : null },
            { k: 'Sequência', v: streak > 1 ? `${streak} dias` : null },
            { k: 'Cuidado', v: task.cautions || null },
          ],
          text: task.description || task.tips || null,
        }}
        actions={
          <>
            <Button size="sm" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
            {block ? (
              <Button size="sm" variant="secondary" onClick={() => house.takeOffRoutine(task)}>
                <CalendarX /> Tirar da rotina
              </Button>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => house.putOnRoutine(task)}>
                <CalendarPlus /> Pôr na rotina
              </Button>
            )}
            <Button size="sm" variant="ghost" className="!text-[color:var(--v-status-atrasado)]" onClick={remove}>
              <Trash2 /> Excluir
            </Button>
          </>
        }
      />

      {block && (dueToday || doneToday) ? (
        <label className="item-done-big">
          <Checkbox checked={doneToday} onChange={(v) => house.toggle(block.id, today, todayLog?.id ?? null, v)} label="Feito hoje" />
          <span>
            Feito hoje
            <small>{perDay > 1 ? `${timesToday} de ${perDay} vezes${doneToday ? ' ✓' : ' · toque a cada vez que fizer'}` : doneToday ? 'feito ✓' : 'toque para marcar'}</small>
          </span>
        </label>
      ) : (
        <p className="item-empty">{block ? 'Hoje não é dia desta tarefa.' : 'Está só no Catálogo. Ponha na rotina para aparecer no Calendário e marcar quando fizer.'}</p>
      )}

      {/* o passo a passo logo em cima, com a caixinha: na rotina, marcado no dia; fora dela, até recomeçar */}
      {block && block.steps?.length ? (
        <div className="item-panel item-steps">
          <RoutineSteps blockId={block.id} date={today} />
        </div>
      ) : (
        <LooseStepsBox id={task.id} steps={task.steps} />
      )}

      <ItemTabs tabs={tabs} value={tab} onChange={setTab} label={`Partes de ${task.title}`} />

      <ItemBody
        main={
          <>
            {tab === 'resumo' && (
              <>
                {block && (
                  <Stats
                    items={[
                      { n: streak, label: streak === 1 ? 'vez seguida' : 'vezes seguidas' },
                      { n: ms.done, label: ms.done === 1 ? 'vez neste mês' : 'vezes neste mês' },
                      { n: `${ms.pct}%`, label: 'dos dias do mês' },
                    ]}
                  />
                )}
                {block && (
                  <Panel title="Últimos 30 dias">
                    <HeatDots days={days.slice(-30)} label={`Últimos 30 dias de ${task.title}: ${days.slice(-30).filter((d) => d.state === 'done').length} feitos`} />
                  </Panel>
                )}
                {task.products.length > 0 && (
                  <Panel title="Produtos">
                    <div className="item-chips">
                      {task.products.map((p) => (
                        <span key={p} className="chip">
                          {p}
                        </span>
                      ))}
                    </div>
                  </Panel>
                )}
                {task.description && (
                  <Panel title="Como fazer">
                    <p className="item-prose">{task.description}</p>
                  </Panel>
                )}
                {task.cautions && (
                  <Panel title="Cuidados">
                    <p className="item-prose">{task.cautions}</p>
                  </Panel>
                )}
                {task.tips && (
                  <Panel title="Dicas">
                    <p className="item-prose">{task.tips}</p>
                  </Panel>
                )}
                {!block && !task.steps.length && !task.products.length && !task.description && !task.cautions && !task.tips && <Empty>Toque em Editar para pôr o passo a passo, os produtos e dicas.</Empty>}
              </>
            )}
            {tab === 'historico' && (
              <Panel title="Histórico">
                <p className="item-empty">
                  Últimos 90 dias: {doneDays.length} {doneDays.length === 1 ? 'vez feita' : 'vezes feitas'}.
                </p>
                {doneDays.length ? (
                  <ul className="item-history">
                    {doneDays.map((d) => (
                      <li key={d.date}>
                        <b>{dateWithWeekday(d.date)}</b>
                        <span>feito ✓</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>Ainda não foi feita nenhuma vez.</Empty>
                )}
              </Panel>
            )}
            {tab === 'registros' && block && <RecordsHistory items={[{ kind: 'routine', id: block.id }]} title={task.title} spec={specs.get({ kind: 'casa', id })} />}
            {tab === 'notas' && <TextNote label="Notas" initial={notes.value.text} onSave={(text) => notes.save({ text: text ?? '' })} />}
          </>
        }
        side={
          <>
          <Panel title="Registro ao concluir">
            <RecordSpecPanel owner={{ kind: 'casa', id }} title={task.title} />
          </Panel>
          <Panel title="Detalhes">
            <Props
              rows={[
                { k: 'Cômodo', v: roomLabel(room) },
                { k: 'Quando', v: describeWhen(task) },
                { k: 'Tempo', v: task.minutes ? `${task.minutes} min` : null },
                { k: 'Esforço', v: task.effort ? HOUSE_EFFORT_LABELS[task.effort] : null },
                { k: 'Na rotina', v: block ? 'sim' : 'não' },
              ]}
            />
          </Panel>
          </>
        }
      />

      {editing && <HouseTaskDialog house={house} task={task} draft={null} onOpenChange={(o) => !o && setEditing(false)} />}
    </ItemPage>
  )
}
