import { useMemo, useState } from 'react'
import { ExpenseButton } from '../links/ExpenseButton'
import { useNavigate } from '@tanstack/react-router'
import { CalendarPlus, CalendarX, ExternalLink, PackagePlus, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { Button, Checkbox } from '@/design-system/components'
import { useRemove, useUpdate } from '@/data/hooks'
import { BEAUTY_PRODUCT_STATUS_LABELS, PRIORITY_LABELS } from '@/domain/entities'
import { areaLabel, daysBetween, durationLabel, packsNewestFirst, perWeekLabel, taskProductIds } from '@/domain/beauty'
import { describeWhen, lastDoneOf, nextDueOf, perDayOf, timesDone } from '@/domain/house'
import { monthStats, sinceCreated, streakOf, type ItemDay } from '@/domain/item-days'
import { routineDueOn } from '@/domain/routine'
import { addDaysISO, dateShort, dateWithWeekday, formatCurrency, relativeDay, todayISO } from '@/lib/format'
import { Photo } from '../explore/PhotoField'
import { Empty, HeatDots, ItemBadge, ItemBody, ItemHero, ItemPage, ItemTabs, Panel, Props, Stats, useGoBack } from '../item/ItemShell'
import { useOpenItem } from '../item/useOpenItem'
import { BeautyTaskDialog, PackDialog, ProductDialog, UseDialog } from './dialogs'
import { areaOf, BEAUTY_COLOR, productTail } from './parts'
import { useBeauty } from './useBeauty'
import { RecordSpecPanel, RecordsHistory, useRecordSpecs } from '../records/Records'
import { LinksPanel, SpentHere } from '../links/LinksPanel'

const when = (iso: string | null, today: string) => (iso ? [dateWithWeekday(iso), relativeDay(iso, today)].filter(Boolean).join(' · ') : null)
const stars = (n: number | null | undefined) => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : null)

function NotFound({ kind, loading, back }: { kind: string; loading: boolean; back: () => void }) {
  return (
    <ItemPage color={BEAUTY_COLOR} label="Não encontrado">
      <ItemHero back={{ label: 'Voltar', onClick: back }} kind={kind} title={loading ? 'Carregando…' : 'Não encontrado'} subtitle={loading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Configurações.'} />
    </ItemPage>
  )
}

/* ---------- Produto ---------- */

/** Página do produto: usos, quanto dura, quando deve acabar, as embalagens e onde ele é usado. */
export function ProductPage({ id }: { id: string }) {
  const navigate = useNavigate()
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const goBack = useGoBack(() => navigate({ to: '/pilares/beleza/produtos' } as never))
  const [editing, setEditing] = useState(false)
  const [packing, setPacking] = useState(false)
  const [using, setUsing] = useState(false)
  const updatePack = useUpdate('beauty_packs')
  const removeUse = useRemove('beauty_uses')
  const today = todayISO()
  const product = beauty.products.find((p) => p.id === id) ?? null
  if (!product) return <NotFound kind="Produto" loading={beauty.isLoading} back={goBack} />

  const area = areaOf(beauty, product.areaId)
  const s = beauty.stats.get(product.id)!
  const packs = packsNewestFirst(beauty.packs.filter((k) => k.productId === product.id))
  const uses = beauty.uses.filter((u) => u.productId === product.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  const usedIn = beauty.tasks.filter((t) => taskProductIds(t).includes(product.id))
  const explain =
    s.perPackFrom === 'embalagens'
      ? `“Uma embalagem dura ~${s.perPack} usos” é a média das ${s.finishedPacks === 1 ? 'embalagem que já terminou' : `${s.finishedPacks} embalagens que já terminaram`}.`
      : s.perPackFrom === 'rende'
        ? `Enquanto nenhuma embalagem termina, a conta usa o que você disse: rende ${s.perPack} usos.`
        : 'Sem embalagem terminada e sem dizer quanto rende, fica “sem previsão ainda”: o app não chuta.'
  const source = ' Os usos vêm dos checks dos cuidados que usam este produto (e dos que você registra à mão).'
  const pace = s.perWeek ? ` Você usa ~${String(s.perWeek).replace('.', ',')} por semana.` : s.uses ? ' Com mais um uso registrado já dá para saber o ritmo.' : ''

  return (
    <ItemPage color={area?.color ?? BEAUTY_COLOR} label={`Produto: ${product.name}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: goBack }}
        kind={`Produto · ${areaLabel(area)}`}
        title={product.name}
        subtitle={[product.brand, product.size, product.price != null ? formatCurrency(product.price) : null, product.store].filter(Boolean).join(' · ') || undefined}
        media={product.photo ? <Photo src={product.photo} alt="" className="item-hero-photo" /> : <ItemBadge>{area?.icon ? <span className="item-badge-emoji">{area.icon}</span> : <Sparkles />}</ItemBadge>}
        facts={[
          { k: 'Status', v: BEAUTY_PRODUCT_STATUS_LABELS[product.status] },
          { k: 'Usos', v: String(s.uses) },
          ...(s.endsOn ? [{ k: 'Deve acabar', v: `~ ${dateShort(s.endsOn)}` }] : []),
        ]}
        actions={
          <>
            <Button size="sm" onClick={() => setUsing(true)}>
              <Plus /> Registrar uso
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setPacking(true)}>
              <PackagePlus /> Nova embalagem
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
            {product.price != null && product.price > 0 && <ExpenseButton me={{ type: 'produto', id: product.id }} kind="beleza" description={[product.name, product.brand].filter(Boolean).join(' · ')} amount={product.price} />}
          </>
        }
      />

      <Stats
        items={[
          { n: s.current ? s.usesInCurrent : s.uses, label: s.current ? 'usos nesta embalagem' : 'usos' },
          { n: s.daysInUse !== null ? durationLabel(s.daysInUse) : '—', label: 'em uso há' },
          { n: s.perWeek ? perWeekLabel(s.perWeek) : '—', label: 'frequência média' },
          { n: s.perPack ? `~ ${s.perPack} usos` : '—', label: s.packDays ? `uma embalagem (~${durationLabel(s.packDays)})` : 'uma embalagem dura' },
          { n: s.endsOn ? `~ ${dateShort(s.endsOn)}` : 'sem previsão ainda', label: 'deve acabar' },
        ]}
      />
      <p className="item-empty">
        Como a conta é feita: {explain}
        {source}
        {pace}
        {s.remaining !== null && s.endsOn ? ` Faltam ~${s.remaining} usos nesta embalagem.` : ''}
      </p>

      <ItemBody
        main={
          <>
            <Panel title="Embalagens">
              {packs.length ? (
                <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                  {packs.map((k, i) => {
                    const n = beauty.uses.filter((u) => u.packId === k.id).length
                    const isCur = k.id === s.current?.id
                    return (
                      <li key={k.id} className={`beauty-pack${isCur ? ' is-current' : ''}`}>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <b>{isCur ? 'Atual' : `${packs.length - i}ª`} {k.openedOn ? `· aberta em ${dateShort(k.openedOn)}` : k.boughtOn ? `· comprada em ${dateShort(k.boughtOn)}` : ''}</b>
                          <small className="text-muted">
                            {[`${n} ${n === 1 ? 'uso' : 'usos'}`, k.finishedOn ? `acabou em ${dateShort(k.finishedOn)}` : null, k.openedOn && k.finishedOn ? durationLabel(Math.max(1, daysBetween(k.openedOn, k.finishedOn))) : null, k.price != null ? formatCurrency(k.price) : null, k.store].filter(Boolean).join(' · ')}
                          </small>
                        </span>
                        {!k.finishedOn && (
                          <Button size="sm" variant="ghost" onClick={() => updatePack.mutate({ id: k.id, patch: { finishedOn: today } })}>
                            Acabou hoje
                          </Button>
                        )}
                        <button type="button" className="icon-btn" aria-label="Excluir esta embalagem" onClick={() => beauty.removePack(k)}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <Empty>Nenhuma embalagem registrada. “Nova embalagem” guarda a compra; as próximas guardam o histórico das anteriores.</Empty>
              )}
            </Panel>
            <Panel title="Últimos usos">
              {uses.length ? (
                <ul className="item-history">
                  {uses.slice(0, 30).map((u) => (
                    <li key={u.id}>
                      <b>{dateWithWeekday(u.date)}</b>
                      <span className="flex items-center gap-2">
                        {(u.routineBlockId && beauty.tasks.find((t) => beauty.blockOf(t)?.id === u.routineBlockId)?.title) || (u.routineBlockId ? 'cuidado' : 'registrado à mão')}
                        <button type="button" className="text-xs text-muted underline" onClick={() => removeUse.mutate(u, 'Uso excluído')}>
                          excluir
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>Nenhum uso ainda. Cada check de um cuidado com este produto conta um uso. Também dá para registrar à mão.</Empty>
              )}
            </Panel>
          </>
        }
        side={
          <>
            <Panel title="Usado em">
              {usedIn.length ? (
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {usedIn.map((c) => {
                    const step = c.steps.findIndex((x) => x.productId === product.id)
                    return (
                      <li key={c.id}>
                        <button type="button" className="pend-title text-left" onClick={() => openItem('beleza', c.id)}>
                          {c.title}
                          {step >= 0 ? ` (etapa ${step + 1})` : ''}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <Empty>Ainda não está em nenhum cuidado.</Empty>
              )}
            </Panel>
            <Panel title="Detalhes">
              <Props
                rows={[
                  { k: 'Categoria', v: product.category },
                  { k: 'Área', v: areaLabel(area) },
                  { k: 'Tamanho', v: product.size },
                  { k: 'Preço', v: product.price != null ? formatCurrency(product.price) : null },
                  { k: 'Loja', v: product.store },
                  {
                    k: 'Link',
                    v: product.url ? (
                      <a href={product.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand">
                        abrir <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                      </a>
                    ) : null,
                  },
                  { k: 'Rende', v: product.yieldUses ? `${product.yieldUses} usos` : null },
                  { k: 'Avaliação', v: stars(product.rating) },
                  { k: 'Observações', v: product.notes },
                ]}
              />
            </Panel>
            <SpentHere me={{ type: 'produto', id: product.id }} />
            <Panel title="Ligações">
              <LinksPanel me={{ type: 'produto', id: product.id }} name="este produto" />
            </Panel>
          </>
        }
      />

      <ProductDialog beauty={beauty} product={editing ? product : null} draft={null} onOpenChange={(o) => !o && setEditing(false)} />
      <PackDialog beauty={beauty} product={packing ? product : null} onOpenChange={(o) => !o && setPacking(false)} />
      <UseDialog beauty={beauty} product={using ? product : null} onOpenChange={(o) => !o && setUsing(false)} />
    </ItemPage>
  )
}

/* ---------- Cuidado (o item do Catálogo de beleza) ---------- */

type TaskTab = 'resumo' | 'registros' | 'historico'

/** Página do cuidado (como a tarefa da Casa): check, passo a passo, produtos e histórico. */
export function BeautyTaskPage({ id }: { id: string }) {
  const navigate = useNavigate()
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const goBack = useGoBack(() => navigate({ to: '/pilares/beleza/catalogo' } as never))
  const [tab, setTab] = useState<TaskTab>('resumo')
  const specs = useRecordSpecs()
  const [editing, setEditing] = useState(false)
  const today = todayISO()
  const task = beauty.tasks.find((t) => t.id === id) ?? null
  const block = task ? beauty.blockOf(task) : null
  const days = useMemo<ItemDay[]>(() => {
    if (!block) return []
    const done = new Set(beauty.logs.filter((l) => l.routineBlockId === block.id && l.done).map((l) => l.date))
    const out: ItemDay[] = []
    for (let d = addDaysISO(today, -89); d <= today; d = addDaysISO(d, 1)) out.push({ date: d, state: done.has(d) ? 'done' : !routineDueOn(block, d) ? 'off' : 'missed' })
    return sinceCreated(out, block.createdAt)
  }, [block, beauty.logs, today])
  if (!task) return <NotFound kind="Cuidado" loading={beauty.isLoading} back={goBack} />

  const area = areaOf(beauty, task.roomId)
  const productIds = taskProductIds(task)
  const last = lastDoneOf(block, beauty.logs)
  const next = nextDueOf(block, today)
  const todayLog = block ? (beauty.logs.find((l) => l.routineBlockId === block.id && l.date === today) ?? null) : null
  const dueToday = block ? routineDueOn(block, today) : false
  const doneToday = !!todayLog?.done
  const perDay = block ? perDayOf(block) : 1
  const timesToday = timesDone(todayLog, perDay)
  const ms = monthStats(days, today)
  const streak = streakOf(days, today)
  const doneDays = days.filter((d) => d.state === 'done').reverse()

  return (
    <ItemPage color={area?.color ?? BEAUTY_COLOR} label={`Cuidado: ${task.title}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: goBack }}
        kind={`Cuidado · ${areaLabel(area)}`}
        title={task.title}
        media={<ItemBadge>{area?.icon ? <span className="item-badge-emoji">{area.icon}</span> : <Sparkles />}</ItemBadge>}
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
            { k: 'Produtos', v: taskProductIds(task).map((x) => beauty.products.find((p) => p.id === x)?.name).filter(Boolean).join(', ') || null },
            { k: 'Passos', v: task.steps?.length ? `${task.steps.length}` : null },
          ],
          text: task.description || task.notes || null,
        }}
        actions={
          <>
            <Button size="sm" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
            {block ? (
              <Button size="sm" variant="secondary" onClick={() => beauty.takeOffRoutine(task)}>
                <CalendarX /> Tirar da rotina
              </Button>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => beauty.putOnRoutine(task)}>
                <CalendarPlus /> Pôr na rotina
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="!text-[color:var(--v-status-atrasado)]"
              onClick={() => {
                beauty.deleteTask(task)
                goBack()
              }}
            >
              <Trash2 /> Excluir
            </Button>
          </>
        }
      />

      {block && (dueToday || doneToday) ? (
        <label className="item-done-big">
          <Checkbox checked={doneToday} onChange={(v) => beauty.toggle(block.id, today, todayLog?.id ?? null, v)} label="Feito hoje" />
          <span>
            Feito hoje
            <small>{perDay > 1 ? `${timesToday} de ${perDay} vezes${doneToday ? ' ✓' : ' · toque a cada vez que fizer'}` : doneToday ? 'feito ✓' : 'toque para marcar'}</small>
          </span>
        </label>
      ) : (
        <p className="item-empty">{block ? 'Hoje não é dia deste cuidado.' : 'Fora da rotina. Ponha na rotina para aparecer no Calendário e marcar quando fizer.'}</p>
      )}

      <ItemTabs tabs={[{ id: 'resumo' as const, label: 'Resumo' }, ...(block ? [{ id: 'registros' as const, label: 'Registros' }, { id: 'historico' as const, label: 'Dias feitos' }] : [])]} value={tab} onChange={setTab} label={`Partes de ${task.title}`} />
      <ItemBody
        main={
          tab === 'resumo' ? (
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
              <Panel title="Passo a passo">
                {task.steps.length ? (
                  <ol className="beauty-steps">
                    {task.steps.map((st) => {
                      const p = st.productId ? beauty.products.find((x) => x.id === st.productId) : null
                      return (
                        <li key={st.id}>
                          <span>{st.title || p?.name}</span>
                          {(p || st.amount) && (
                            <span className="beauty-step-meta">
                              {st.amount && <small>{st.amount}</small>}
                              {p && (
                                <button type="button" className="chip" onClick={() => openItem('produto', p.id)}>
                                  {p.name}
                                </button>
                              )}
                            </span>
                          )}
                        </li>
                      )
                    })}
                  </ol>
                ) : (
                  <Empty>Toque em Editar para escrever o passo a passo e escolher o produto de cada etapa.</Empty>
                )}
              </Panel>
              {task.description && (
                <Panel title="Descrição">
                  <p className="item-prose">{task.description}</p>
                </Panel>
              )}
              {task.notes && (
                <Panel title="Observações">
                  <p className="item-prose">{task.notes}</p>
                </Panel>
              )}
              <LinksPanel me={{ type: 'beleza', id }} name={`“${task.title}”`} />
            </>
          ) : tab === 'registros' && block ? (
            <RecordsHistory items={[{ kind: 'routine', id: block.id }]} title={task.title} spec={specs.get({ kind: 'beleza', id })} />
          ) : (
            <Panel title="Histórico">
              <p className="item-empty">
                Últimos 90 dias: {doneDays.length} {doneDays.length === 1 ? 'vez feito' : 'vezes feito'}.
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
                <Empty>Ainda não foi feito nenhuma vez.</Empty>
              )}
            </Panel>
          )
        }
        side={
          <>
            <Panel title="Registro ao concluir">
              <RecordSpecPanel owner={{ kind: 'beleza', id }} title={task.title} />
            </Panel>
            <Panel title="Produtos que uso">
              {productIds.length ? (
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {productIds.map((pid) => {
                    const p = beauty.products.find((x) => x.id === pid)
                    if (!p) return null
                    return (
                      <li key={pid} className="beauty-mini-row">
                        <button type="button" className="pend-title flex-1 text-left" onClick={() => openItem('produto', p.id)}>
                          {p.name}
                        </button>
                        <small className="text-muted">{productTail(p, beauty.stats.get(p.id))}</small>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <Empty>Nenhum produto escolhido. Com produtos, cada check conta um uso deles.</Empty>
              )}
            </Panel>
            <Panel title="Detalhes">
              <Props
                rows={[
                  { k: 'Área', v: areaLabel(area) },
                  { k: 'Quando', v: describeWhen(task) },
                  { k: 'Duração', v: task.minutes ? `${task.minutes} min` : null },
                  { k: 'Prioridade', v: task.priority ? PRIORITY_LABELS[task.priority] : null },
                  { k: 'Na rotina', v: block ? 'sim' : 'não' },
                ]}
              />
            </Panel>
          </>
        }
      />
      <BeautyTaskDialog beauty={beauty} task={editing ? task : null} draft={null} onOpenChange={(o) => !o && setEditing(false)} />
    </ItemPage>
  )
}
