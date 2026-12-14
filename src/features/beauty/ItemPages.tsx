import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CalendarPlus, CalendarX, ExternalLink, ListPlus, PackagePlus, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { Button, Checkbox, Dialog } from '@/design-system/components'
import { useRemove, useUpdate } from '@/data/hooks'
import { BEAUTY_PRODUCT_STATUS_LABELS, PRIORITY_LABELS, type BeautyCare, type BeautyCareLog, type RoutineBlock } from '@/domain/entities'
import { areaLabel, careProductIds, daysBetween, durationLabel, packsNewestFirst, perWeekLabel } from '@/domain/beauty'
import { describeWhen, lastDoneOf, nextDueOf, perDayOf, timesDone } from '@/domain/house'
import { monthStats, sinceCreated, streakOf, type ItemDay } from '@/domain/item-days'
import { routineDueOn } from '@/domain/routine'
import { addDaysISO, dateShort, dateWithWeekday, formatCurrency, relativeDay, todayISO } from '@/lib/format'
import { Photo } from '../explore/PhotoField'
import { RoutineSteps } from '../calendar/ItemDialog'
import { Empty, HeatDots, ItemBadge, ItemBody, ItemHero, ItemPage, ItemTabs, Panel, Props, Stats, useGoBack } from '../item/ItemShell'
import { useOpenItem } from '../item/useOpenItem'
import { BeautyRoutineDialog, BeautyTaskDialog, CareDialog, CareLogDialog, PackDialog, ProductDialog, UseDialog } from './dialogs'
import { areaOf, BEAUTY_COLOR, productTail } from './parts'
import { useBeauty, type Beauty } from './useBeauty'

const when = (iso: string | null, today: string) => (iso ? [dateWithWeekday(iso), relativeDay(iso, today)].filter(Boolean).join(' · ') : null)
const stars = (n: number | null | undefined) => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : null)

function NotFound({ kind, loading, back }: { kind: string; loading: boolean; back: () => void }) {
  return (
    <ItemPage color={BEAUTY_COLOR} label="Não encontrado">
      <ItemHero back={{ label: 'Voltar', onClick: back }} kind={kind} title={loading ? 'Carregando…' : 'Não encontrado'} subtitle={loading ? undefined : 'Pode ter sido excluído. Veja na Lixeira, em Configurações.'} />
    </ItemPage>
  )
}

/* ---------- Cuidado ---------- */

type CareTab = 'resumo' | 'historico'

/** Página do cuidado: passo a passo com os produtos, onde ele é usado e o histórico de resultados. */
export function CarePage({ id, tab: tabParam }: { id: string; tab?: string }) {
  const navigate = useNavigate()
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const goBack = useGoBack(() => navigate({ to: '/pilares/beleza/cuidados' } as never))
  const [tab, setTab] = useState<CareTab>(tabParam === 'historico' ? 'historico' : 'resumo')
  const [editing, setEditing] = useState(false)
  const [logging, setLogging] = useState(false)
  const [toRoutine, setToRoutine] = useState(false)
  const [newRoutine, setNewRoutine] = useState(false)
  const [asTask, setAsTask] = useState(false)
  const today = todayISO()
  const care = beauty.careOf(id)
  if (!care) return <NotFound kind="Cuidado" loading={beauty.isLoading} back={goBack} />

  const area = areaOf(beauty, care.areaId)
  const color = area?.color ?? BEAUTY_COLOR
  const productIds = careProductIds(care)
  const tasks = beauty.tasks.filter((t) => t.careId === care.id)
  const routines = beauty.routines.filter((b) => b.steps?.some((s) => s.careId === care.id))
  const loose = beauty.loose.filter((t) => t.beautyCareId === care.id)
  // as vezes em que foi feito: os checks das tarefas dele e das etapas de rotina com ele
  const taskBlocks = tasks.map((t) => beauty.blockOf(t)).filter((b): b is RoutineBlock => !!b)
  const doneDates = [
    ...beauty.logs.filter((l) => l.done && taskBlocks.some((b) => b.id === l.routineBlockId)).map((l) => l.date),
    ...beauty.logs.filter((l) => routines.some((b) => b.id === l.routineBlockId && (l.done || b.steps?.some((s) => s.careId === care.id && l.stepsDone?.includes(s.id))))).map((l) => l.date),
  ]
  const results = beauty.careLogs.filter((l) => l.careId === care.id)
  const history = [...new Set([...doneDates, ...results.map((r) => r.date)])].sort().reverse()
  const last = history.find((d) => d <= today) ?? null

  return (
    <ItemPage color={color} label={`Cuidado: ${care.title}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: goBack }}
        kind={`Cuidado · ${areaLabel(area)}`}
        title={care.title}
        subtitle={care.description ?? undefined}
        media={care.photos[0] ? <Photo src={care.photos[0]} alt="" className="item-hero-photo" /> : <ItemBadge>{area?.icon ? <span className="item-badge-emoji">{area.icon}</span> : <Sparkles />}</ItemBadge>}
        facts={[
          ...(care.category ? [{ k: 'Categoria', v: care.category }] : []),
          ...(care.frequency ? [{ k: 'Frequência', v: care.frequency }] : []),
          ...(care.minutes ? [{ k: 'Tempo', v: `${care.minutes} min` }] : []),
          { k: 'Última vez', v: when(last, today) ?? 'ainda não' },
        ]}
        actions={
          <>
            <Button size="sm" onClick={() => setEditing(true)} data-edit>
              <Pencil /> Editar
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setToRoutine(true)}>
              <ListPlus /> Pôr numa rotina
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setAsTask(true)}>
              <CalendarPlus /> Virar tarefa
            </Button>
          </>
        }
      />

      <ItemTabs tabs={[{ id: 'resumo' as const, label: 'Resumo' }, { id: 'historico' as const, label: 'Histórico e resultados' }]} value={tab} onChange={setTab} label={`Partes de ${care.title}`} />
      <ItemBody
        main={
          tab === 'resumo' ? (
            <>
              <Panel title="Passo a passo">
                {care.steps.length ? (
                  <ol className="beauty-steps">
                    {care.steps.map((s) => {
                      const p = s.productId ? beauty.products.find((x) => x.id === s.productId) : null
                      return (
                        <li key={s.id}>
                          <span>{s.title || p?.name}</span>
                          {(p || s.amount) && (
                            <span className="beauty-step-meta">
                              {s.amount && <small>{s.amount}</small>}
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
                  <Empty>Toque em Editar para escrever o passo a passo e escolher os produtos de cada etapa.</Empty>
                )}
              </Panel>
              {care.application && (
                <Panel title="Aplicação">
                  <p className="item-prose">{care.application}</p>
                </Panel>
              )}
              {care.photos.length > 0 && (
                <Panel title="Fotos">
                  <div className="beauty-photos">
                    {care.photos.map((ph) => (
                      <Photo key={ph} src={ph} alt={`Foto de ${care.title}`} />
                    ))}
                  </div>
                </Panel>
              )}
              {care.notes && (
                <Panel title="Anotações">
                  <p className="item-prose">{care.notes}</p>
                </Panel>
              )}
            </>
          ) : (
            <Panel title="Histórico e resultados">
              <Button size="sm" variant="secondary" className="self-start" onClick={() => setLogging(true)}>
                <Plus /> Anotar resultado
              </Button>
              {history.length ? (
                <ul className="item-history">
                  {history.map((d) => {
                    const rs = results.filter((r) => r.date === d)
                    return (
                      <li key={d} className="beauty-hist">
                        <b>{dateWithWeekday(d)}</b>
                        <span className="flex min-w-0 flex-col gap-1">
                          {doneDates.includes(d) && <span>feito ✓</span>}
                          {rs.map((r) => (
                            <ResultRow key={r.id} result={r} />
                          ))}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <Empty>Quando fizer (pelo check da tarefa ou da rotina) ou anotar um resultado, aparece aqui.</Empty>
              )}
            </Panel>
          )
        }
        side={
          <>
            <Panel title="Produtos usados">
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
                <Empty>Nenhum produto escolhido.</Empty>
              )}
            </Panel>
            <Panel title="Quando e onde">
              <Props
                rows={[
                  { k: 'Área', v: areaLabel(area) },
                  { k: 'Frequência sugerida', v: care.frequency },
                  ...tasks.map((t) => ({ k: 'Tarefa', v: <button type="button" className="pend-title text-left" onClick={() => openItem('beleza', t.id)}>{`${t.title} · ${describeWhen(t)}`}</button> })),
                  ...routines.map((b) => ({ k: 'Rotina', v: `${b.title} (etapa ${(b.steps?.findIndex((s) => s.careId === care.id) ?? 0) + 1})` })),
                  ...loose.map((t) => ({ k: 'Uma vez', v: `${t.title}${t.dueDate ? ` · ${dateShort(t.dueDate)}` : ''}` })),
                ]}
              />
              {!tasks.length && !routines.length && !loose.length && <Empty>Ainda não está numa tarefa nem numa rotina.</Empty>}
            </Panel>
          </>
        }
      />

      <CareDialog beauty={beauty} care={editing ? care : null} draft={null} onOpenChange={(o) => !o && setEditing(false)} />
      <CareLogDialog care={logging ? care : null} onOpenChange={(o) => !o && setLogging(false)} />
      <BeautyTaskDialog beauty={beauty} task={null} loose={null} draft={asTask ? { careId: care.id, areaId: care.areaId } : null} onOpenChange={(o) => !o && setAsTask(false)} />
      <AddToRoutine beauty={beauty} care={toRoutine ? care : null} onClose={() => setToRoutine(false)} onNew={() => setNewRoutine(true)} />
      <BeautyRoutineDialog beauty={beauty} routine={null} draft={newRoutine ? { careId: care.id } : null} onOpenChange={(o) => !o && setNewRoutine(false)} />
    </ItemPage>
  )
}

function ResultRow({ result }: { result: BeautyCareLog }) {
  const remove = useRemove('beauty_care_logs')
  return (
    <span className="beauty-result">
      {stars(result.rating) && <span className="beauty-stars" aria-label={`${result.rating} de 5`}>{stars(result.rating)}</span>}
      {result.note && <span>“{result.note}”</span>}
      {result.photos.length > 0 && (
        <span className="beauty-photos is-small">
          {result.photos.map((ph) => (
            <Photo key={ph} src={ph} alt="Foto do resultado" />
          ))}
        </span>
      )}
      <button type="button" className="text-xs text-muted underline" onClick={() => remove.mutate(result, 'Resultado excluído')}>
        excluir
      </button>
    </span>
  )
}

/** Pôr o cuidado como etapa de uma rotina que já existe (no fim), ou criar uma rotina nova com ele. */
function AddToRoutine({ beauty, care, onClose, onNew }: { beauty: Beauty; care: BeautyCare | null; onClose: () => void; onNew: () => void }) {
  const update = useUpdate('routine_blocks')
  const add = (b: RoutineBlock) => {
    if (!care) return
    const product = careProductIds(care).map((pid) => beauty.products.find((p) => p.id === pid)?.name).filter(Boolean).join(', ') || null
    update.mutate({ id: b.id, patch: { steps: [...(b.steps ?? []), { id: crypto.randomUUID().slice(0, 8), title: care.title, careId: care.id, product, minutes: care.minutes ?? null }] } })
    onClose()
  }
  return (
    <Dialog open={!!care} onOpenChange={(o) => !o && onClose()} title="Pôr numa rotina" eyebrow={care?.title} accent={BEAUTY_COLOR}>
      <div className="flex flex-col gap-2">
        {beauty.routines.map((b) => (
          <button key={b.id} type="button" className="beauty-pick-row" onClick={() => add(b)} disabled={!!care && !!b.steps?.some((s) => s.careId === care.id)}>
            <b>{b.title}</b>
            <small>{b.steps?.some((s) => s.careId === care?.id) ? 'já está nela' : `${b.steps?.length ?? 0} etapas · entra no fim`}</small>
          </button>
        ))}
        {!beauty.routines.length && <p className="m-0 text-sm text-muted">Você ainda não tem rotinas de beleza.</p>}
        <Button
          variant="secondary"
          className="self-start"
          onClick={() => {
            onClose()
            onNew()
          }}
        >
          <Plus /> Nova rotina com este cuidado
        </Button>
      </div>
    </Dialog>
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
  const removePack = useRemove('beauty_packs')
  const removeUse = useRemove('beauty_uses')
  const today = todayISO()
  const product = beauty.products.find((p) => p.id === id) ?? null
  if (!product) return <NotFound kind="Produto" loading={beauty.isLoading} back={goBack} />

  const area = areaOf(beauty, product.areaId)
  const s = beauty.stats.get(product.id)!
  const packs = packsNewestFirst(beauty.packs.filter((k) => k.productId === product.id))
  const uses = beauty.uses.filter((u) => u.productId === product.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  const cares = beauty.cares.filter((c) => careProductIds(c).includes(product.id))
  const explain =
    s.perPackFrom === 'embalagens'
      ? `“Uma embalagem dura ~${s.perPack} usos” é a média das ${s.finishedPacks === 1 ? 'embalagem que já terminou' : `${s.finishedPacks} embalagens que já terminaram`}.`
      : s.perPackFrom === 'rende'
        ? `Enquanto nenhuma embalagem termina, a conta usa o que você disse: rende ${s.perPack} usos.`
        : 'Sem embalagem terminada e sem dizer quanto rende, fica “sem previsão ainda”: o app não chuta.'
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
                        <button type="button" className="icon-btn" aria-label="Excluir esta embalagem" onClick={() => removePack.mutate(k, 'Embalagem excluída')}>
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
                        {u.careId ? (beauty.careOf(u.careId)?.title ?? 'cuidado') : 'registrado à mão'}
                        <button type="button" className="text-xs text-muted underline" onClick={() => removeUse.mutate(u, 'Uso excluído')}>
                          excluir
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty>Nenhum uso ainda. Registre aqui ou ao dar check numa tarefa ou rotina com este produto.</Empty>
              )}
            </Panel>
          </>
        }
        side={
          <>
            <Panel title="Usado em">
              {cares.length ? (
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {cares.map((c) => {
                    const step = c.steps.findIndex((x) => x.productId === product.id)
                    return (
                      <li key={c.id}>
                        <button type="button" className="pend-title text-left" onClick={() => openItem('cuidado', c.id)}>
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
          </>
        }
      />

      <ProductDialog beauty={beauty} product={editing ? product : null} draft={null} onOpenChange={(o) => !o && setEditing(false)} />
      <PackDialog beauty={beauty} product={packing ? product : null} onOpenChange={(o) => !o && setPacking(false)} />
      <UseDialog beauty={beauty} product={using ? product : null} onOpenChange={(o) => !o && setUsing(false)} />
    </ItemPage>
  )
}

/* ---------- Tarefa de beleza ---------- */

type TaskTab = 'resumo' | 'historico'

/** Página da tarefa de beleza que se repete (como a da Casa): check, etapas do cuidado, histórico. */
export function BeautyTaskPage({ id }: { id: string }) {
  const navigate = useNavigate()
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const goBack = useGoBack(() => navigate({ to: '/pilares/beleza/tarefas' } as never))
  const [tab, setTab] = useState<TaskTab>('resumo')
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
  if (!task) return <NotFound kind="Tarefa de beleza" loading={beauty.isLoading} back={goBack} />

  const area = areaOf(beauty, task.areaId)
  const care = beauty.careOf(task.careId)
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
    <ItemPage color={area?.color ?? BEAUTY_COLOR} label={`Tarefa de beleza: ${task.title}`}>
      <ItemHero
        back={{ label: 'Voltar', onClick: goBack }}
        kind={`Beleza · ${areaLabel(area)}`}
        title={task.title}
        media={<ItemBadge>{area?.icon ? <span className="item-badge-emoji">{area.icon}</span> : <Sparkles />}</ItemBadge>}
        facts={[
          { k: 'Quando', v: describeWhen(task) },
          ...(task.minutes ? [{ k: 'Leva', v: `${task.minutes} min` }] : []),
          { k: 'Última vez', v: when(last, today) ?? 'ainda não' },
          ...(next ? [{ k: 'Próxima', v: when(next, today)! }] : []),
        ]}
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
        <p className="item-empty">{block ? 'Hoje não é dia desta tarefa.' : 'Fora da rotina. Ponha na rotina para aparecer no Calendário e marcar quando fizer.'}</p>
      )}
      {block && block.steps?.length ? (
        <div className="item-panel item-steps">
          <RoutineSteps blockId={block.id} date={today} />
        </div>
      ) : null}

      <ItemTabs tabs={[{ id: 'resumo' as const, label: 'Resumo' }, ...(block ? [{ id: 'historico' as const, label: 'Histórico' }] : [])]} value={tab} onChange={setTab} label={`Partes de ${task.title}`} />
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
              {care && (
                <Panel title="Cuidado">
                  <button type="button" className="pend-title text-left" onClick={() => openItem('cuidado', care.id)}>
                    {care.title} ›
                  </button>
                  <p className="m-0 text-xs text-muted">O passo a passo e os produtos ficam no cuidado.</p>
                </Panel>
              )}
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
            </>
          ) : (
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
          )
        }
        side={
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
        }
      />
      <BeautyTaskDialog beauty={beauty} task={editing ? task : null} loose={null} draft={null} onOpenChange={(o) => !o && setEditing(false)} />
    </ItemPage>
  )
}
