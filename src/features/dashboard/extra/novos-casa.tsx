import { useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Button, Checkbox } from '@/design-system/components'
import { useCollection } from '@/data/hooks'
import { calendarItemsOn } from '@/domain/calendar'
import { useCalendarData } from '@/domain/calendar-hooks'
import type { FoodItem, FoodMeal, HealthEpisode, HealthSituation, HouseTask } from '@/domain/entities'
import { consolidate, daysBetween, fmtMoney, MEAL_SLOT_LABELS, needsOf, PLAN_SLOTS, purchasesOf, STOCK_STATE_COLORS, STOCK_STATE_LABELS, stockState, weekStart } from '@/domain/food'
import { houseItemsOn, roomLabel } from '@/domain/house'
import { measureSeries } from '@/domain/health'
import { episodeDays } from '@/domain/occurrences'
import { isDry, SKY_LABELS, skyKind } from '@/domain/weather'
import { addDaysISO, dateShort, relativeDay, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useFood } from '@/features/food/useFood'
import { useHealthData } from '@/features/health/parts'
import { useHouse } from '@/features/house/useHouse'
import { useOpenItem } from '@/features/item/useOpenItem'
import { SkyIcon } from '@/features/weather/WeatherParts'
import { useWeather } from '@/features/weather/useWeather'
import { Big, NoCity, Row, Rows } from './novos-ui'
import { dayIndex, dayLabel, money, WD_LETTER, XBar, XCard, XEmpty, XPic } from './shared'

const NONE: never[] = []
const near = (iso: string) => relativeDay(iso) ?? dateShort(iso)

/* ---------------- Casa ---------------- */

export function ComodoDoDia() {
  const today = todayISO()
  const house = useHouse()
  const items = houseItemsOn(house.tasks, house.blocks, house.logs, today, true)
  // o cômodo com mais coisa ainda por fazer hoje
  const rooms = house.rooms.map((r) => ({ r, list: items.filter((i) => i.task.roomId === r.id) })).filter((x) => x.list.length).sort((a, b) => b.list.filter((i) => !i.done).length - a.list.filter((i) => !i.done).length)
  const x = rooms[0]
  return (
    <XCard page="casa" title="Cômodo do dia">
      {x ? (
        <div className="flex flex-col gap-2">
          <Big value={roomLabel(x.r)} text sub={`${x.list.filter((i) => i.done).length} de ${x.list.length} feitas`} />
          <Rows>{x.list.map((i) => <Row key={i.block.id} color={x.r.color} done={i.done} title={i.task.title} right={i.task.minutes ? `${i.task.minutes} min` : null} left={<Checkbox checked={i.done} onChange={(v) => house.toggle(i.block.id, today, i.logId, v)} label={`Feita: ${i.task.title}`} />} />)}</Rows>
        </div>
      ) : (
        <XEmpty>Nada da casa para hoje.</XEmpty>
      )}
    </XCard>
  )
}

function StockList({ page, title, foods, to }: { page: string; title: string; foods: boolean; to: string }) {
  const food = useFood()
  const list = food.items.filter((i) => food.isFood({ category: i.marketCat ?? null, itemId: i.id } as never) === foods && ['acabando', 'acabou'].includes(stockState(i)))
  return (
    <XCard page={page} title={title} to={to}>
      {list.length ? (
        <Rows>
          {list.slice(0, 7).map((i) => {
            const st = stockState(i)
            return <Row key={i.id} title={i.name} color={STOCK_STATE_COLORS[st]} right={STOCK_STATE_LABELS[st].toLowerCase()} />
          })}
        </Rows>
      ) : (
        <XEmpty>Nada acabando. Só entra aqui o que tem quantidade e mínimo anotados no Estoque.</XEmpty>
      )}
    </XCard>
  )
}
export const AcabandoCasa = () => <StockList page="casa" title="Acabando em casa" foods={false} to="/corpo/alimentacao/estoque" />
export const AcabandoEstoque = () => <StockList page="alimentacao" title="Acabando no estoque" foods to="/corpo/alimentacao/estoque" />

export function TarefaRapida() {
  const today = todayISO()
  const house = useHouse()
  const [more, setMore] = useState(0)
  const todayItems = houseItemsOn(house.tasks, house.blocks, house.logs, today, true)
  const quick = house.tasks.filter((t) => t.minutes != null && t.minutes > 0 && t.minutes <= 10 && !todayItems.some((i) => i.task.id === t.id && i.done))
  // primeiro as de hoje, depois as outras rápidas
  const list = [...quick.filter((t) => todayItems.some((i) => i.task.id === t.id)), ...quick.filter((t) => !todayItems.some((i) => i.task.id === t.id))]
  const t = list.length ? list[more % list.length]! : null
  const it = t && todayItems.find((i) => i.task.id === t.id)
  const room = t && house.rooms.find((r) => r.id === t.roomId)
  return (
    <XCard page="casa" title="Tarefa rápida (até 10 min)">
      {t ? (
        <div className="flex flex-col gap-2">
          <Big value={t.title} text sub={[room && roomLabel(room), `${t.minutes} min`, it ? 'para hoje' : null].filter(Boolean).join(' · ')} />
          <span className="flex flex-wrap gap-2">
            {it && (
              <Button size="sm" onClick={() => house.toggle(it.block.id, today, it.logId, true)}>
                Feita
              </Button>
            )}
            {list.length > 1 && (
              <Button size="sm" variant="ghost" onClick={() => setMore((n) => n + 1)}>
                Ver outra
              </Button>
            )}
          </span>
        </div>
      ) : (
        <XEmpty>Nenhuma tarefa de até 10 minutos. O tempo de cada uma fica no Catálogo de cômodos.</XEmpty>
      )}
    </XCard>
  )
}

export function DiaBomLavar() {
  const today = todayISO()
  const { weather, hasCity, day } = useWeather()
  const days = (weather?.days ?? []).filter((d) => d.date >= today).slice(0, 7)
  const good = days.find((d) => {
    const n = day(addDaysISO(d.date, 1))
    return isDry(d) && (!n || isDry(n))
  })
  return (
    <XCard page="casa" title="Dia bom para lavar roupa">
      {!hasCity ? (
        <NoCity />
      ) : !days.length ? (
        <XEmpty>Sem a previsão agora.</XEmpty>
      ) : (
        <div className="flex flex-col gap-2.5">
          {good ? <Big value={near(good.date).replace(/^./, (c) => c.toUpperCase())} text sub={`${SKY_LABELS[skyKind(good.code)]}, máxima de ${good.max}°`} /> : <XEmpty>Chance de chuva em todos os próximos dias.</XEmpty>}
          <ul className="xn-wash" aria-label="Próximos dias">
            {days.map((d) => (
              <li key={d.date} className={cn(isDry(d) && 'is-good')} aria-label={`${dayLabel(d.date)}: ${isDry(d) ? 'sem chuva' : `${Math.round(d.rain)}% de chance de chuva`}`}>
                <small>{WD_LETTER[new Date(`${d.date}T12:00:00`).getDay()]}</small>
                <SkyIcon code={d.code} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </XCard>
  )
}

export function MaisTempoSemFazer() {
  const today = todayISO()
  const house = useHouse()
  const last = (t: HouseTask) => {
    const b = house.blocks.find((x) => x.houseTaskId === t.id)
    const logs = b ? house.logs.filter((l) => l.routineBlockId === b.id && l.done).map((l) => l.date) : []
    return [...logs, t.lastDone ?? ''].sort().pop() || null
  }
  const list = house.tasks.map((t) => ({ t, d: last(t) })).filter((x) => x.d && x.d < today).sort((a, b) => a.d!.localeCompare(b.d!)).slice(0, 5)
  return (
    <XCard page="casa" title="Há mais tempo sem fazer" to="/casa/catalogo">
      {list.length ? (
        <Rows>
          {list.map(({ t, d }) => {
            const n = Math.round((Date.parse(today) - Date.parse(d!)) / 86400000)
            const room = house.rooms.find((r) => r.id === t.roomId)
            return <Row key={t.id} color={room?.color} title={t.title} sub={room && roomLabel(room)} right={n === 1 ? 'ontem' : `há ${n} dias`} />
          })}
        </Rows>
      ) : (
        <XEmpty>Aparece aqui quando houver tarefas já feitas alguma vez.</XEmpty>
      )}
    </XCard>
  )
}

/* ---------------- Alimentação ---------------- */

const sortMeals = (list: FoodMeal[]) => [...list].sort((a, b) => a.day.localeCompare(b.day) || [...PLAN_SLOTS, 'extra'].indexOf(a.slot) - [...PLAN_SLOTS, 'extra'].indexOf(b.slot) || a.position - b.position)

export function ProximaRefeicao() {
  const today = todayISO()
  const food = useFood()
  const m = sortMeals(food.meals.filter((x) => !x.done && x.day >= today && x.day <= addDaysISO(today, 7) && (x.items.length || x.title)))[0]
  const names = m?.items.flatMap((i) => food.byId.get(i.id)?.name ?? []) ?? []
  return (
    <XCard page="alimentacao" title="Próxima refeição" to="/corpo/alimentacao/refeicoes">
      {m ? (
        <div className="flex flex-col items-start gap-2">
          <Big value={m.title || names[0] || MEAL_SLOT_LABELS[m.slot]} text sub={`${MEAL_SLOT_LABELS[m.slot]} · ${near(m.day)}`} />
          {names.length > (m.title ? 0 : 1) && <small className="text-muted">{(m.title ? names : names.slice(1)).join(', ')}</small>}
          {m.day === today && (
            <Button size="sm" variant="secondary" onClick={() => food.setMealDone(m, true)}>
              Já comi
            </Button>
          )}
        </div>
      ) : (
        <XEmpty>Nenhuma refeição planejada para os próximos dias.</XEmpty>
      )}
    </XCard>
  )
}

export function SemanaNoPrato() {
  const today = todayISO()
  const food = useFood()
  const start = weekStart(today)
  const days = daysBetween(start, addDaysISO(start, 6))
  const slots = PLAN_SLOTS.slice(0, 4)
  return (
    <XCard page="alimentacao" title="Semana no prato" to="/corpo/alimentacao/refeicoes">
      <div className="xn-plate" role="table" aria-label="Refeições da semana">
        <div role="row">
          <span role="columnheader" />
          {days.map((d, i) => (
            <span key={d} role="columnheader" className={cn(d === today && 'is-today')}>
              {WD_LETTER[i]}
            </span>
          ))}
        </div>
        {slots.map((s) => (
          <div key={s} role="row">
            <span role="rowheader">{MEAL_SLOT_LABELS[s].replace(' da manhã', '').replace(' da tarde', '')}</span>
            {days.map((d) => {
              const ms = food.meals.filter((m) => m.day === d && m.slot === s && (m.items.length || m.title))
              const st = !ms.length ? 'vazio' : ms.every((m) => m.done) ? 'feita' : 'planejada'
              return <span key={d} role="cell" aria-label={`${MEAL_SLOT_LABELS[s]}, ${dayLabel(d)}: ${st}`} className={cn('xn-plate-c', st !== 'vazio' && `is-${st}`)} title={ms.map((m) => m.title || m.items.map((i) => food.byId.get(i.id)?.name).filter(Boolean).join(', ')).join(' · ') || undefined} />
            })}
          </div>
        ))}
      </div>
      <small className="text-muted">Cheio: feita · claro: planejada</small>
    </XCard>
  )
}

const LIB = '/corpo/alimentacao/biblioteca'

export function ReceitaFavorita() {
  const food = useFood()
  const list = food.items.filter((i) => i.favorite && i.kind !== 'ingrediente')
  const [n, setN] = useState(0)
  const r = list.length ? list[(dayIndex(todayISO(), list.length) + n) % list.length]! : null
  return (
    <XCard page="alimentacao" title="Receita favorita" to="/corpo/alimentacao/biblioteca">
      {r ? (
        <div className="flex flex-col items-start gap-2">
          <Link to={LIB as never} search={{ item: r.id } as never} className="xb-now no-underline">
            <XPic src={r.photo} page="alimentacao" />
            <Big value={r.name} text sub={[food.catOf(r.category)?.label, r.minutes ? `${r.minutes} min` : null].filter(Boolean).join(' · ')} />
          </Link>
          {list.length > 1 && (
            <Button size="sm" variant="ghost" onClick={() => setN((x) => x + 1)}>
              Ver outra
            </Button>
          )}
        </div>
      ) : (
        <XEmpty>Marque uma receita como favorita para ela aparecer aqui.</XEmpty>
      )}
    </XCard>
  )
}

export function DaParaFazer() {
  const food = useFood()
  const navigate = useNavigate()
  // só entra a receita com quantidade de tudo no Estoque; o que está sem controle não é adivinhado
  const can = (i: FoodItem) => {
    const needs = consolidate(needsOf(i, i.servings, food.byId, { t: 'receita', id: i.id, label: i.name }))
    return needs.length > 0 && needs.every((n) => { const it = food.byId.get(n.itemId); return it?.stock != null && it.stock > 0 && (!n.unit || !it.unit || n.unit.toLowerCase() !== it.unit.toLowerCase() || it.stock >= n.need) })
  }
  const list = food.items.filter((i) => i.kind !== 'ingrediente' && i.ingredients.length > 0 && can(i)).slice(0, 6)
  return (
    <XCard page="alimentacao" title="Dá para fazer com o que tem" to="/corpo/alimentacao/biblioteca">
      {list.length ? <Rows>{list.map((i) => <Row key={i.id} title={i.name} right={i.minutes ? `${i.minutes} min` : null} onClick={() => void navigate({ to: LIB, search: { item: i.id } } as never)} />)}</Rows> : <XEmpty>Nenhuma receita com todos os ingredientes anotados no Estoque agora.</XEmpty>}
    </XCard>
  )
}

/* ---------------- Compras ---------------- */

export function ListaAberta() {
  const food = useFood()
  const l = food.lists.filter((x) => x.status === 'aberta').sort((a, b) => (a.plannedFor ?? '9').localeCompare(b.plannedFor ?? '9'))[0]
  const t = l && food.listTotals(l.id)
  const left = t?.rows.filter((r) => r.status !== 'comprado') ?? []
  return (
    <XCard page="mercado" title="Lista aberta" to="/pilares/financas/compras/listas" search={l ? { lista: l.id } : undefined}>
      {l && t ? (
        <div className="flex flex-col gap-2">
          <Big value={l.name} text sub={[l.plannedFor ? near(l.plannedFor) : null, `${t.done} de ${t.rows.length} comprados`, t.est ? `estimado ${fmtMoney(t.est)}` : null].filter(Boolean).join(' · ')} />
          <XBar pct={t.rows.length ? (t.done / t.rows.length) * 100 : 0} label={`${l.name}: ${t.done} de ${t.rows.length}`} />
          {left.length > 0 && <Rows>{left.slice(0, 5).map((r) => <Row key={r.id} title={r.name} right={r.qty ? `${r.qty}${r.unit ? ` ${r.unit}` : ''}` : null} />)}</Rows>}
        </div>
      ) : (
        <XEmpty>Nenhuma lista aberta.</XEmpty>
      )}
    </XCard>
  )
}

export function GastoCompras() {
  const food = useFood()
  const ym = todayISO().slice(0, 7)
  const prev = addDaysISO(`${ym}-01`, -1).slice(0, 7)
  const sum = (m: string) => food.shop.filter((s) => s.status === 'comprado' && s.boughtOn?.startsWith(m)).reduce((n, s) => n + (s.paid ?? 0), 0)
  return (
    <XCard page="mercado" title="Gasto do mês em compras">
      <Big value={money(sum(ym))} sub="pagos neste mês" />
      <small className="text-muted">Mês passado inteiro: {money(sum(prev))}</small>
    </XCard>
  )
}

export function SelecionadosMes() {
  const food = useFood()
  const list = food.shop.filter((s) => s.kind === 'geral' && s.status === 'selecionado')
  const total = list.reduce((n, s) => n + (s.priceEst ?? 0), 0)
  return (
    <XCard page="mercado" title="Selecionados do mês" to="/pilares/financas/compras/gerais">
      {list.length ? (
        <div className="flex flex-col gap-2">
          {total > 0 && <Big value={money(total)} sub={list.length === 1 ? '1 item selecionado' : `${list.length} itens selecionados`} />}
          <Rows>{list.slice(0, 6).map((s) => <Row key={s.id} title={s.name} right={s.priceEst != null ? money(s.priceEst) : null} />)}</Rows>
        </div>
      ) : (
        <XEmpty>Nada selecionado. Em Compras gerais, mude a situação para “Selecionado”.</XEmpty>
      )}
    </XCard>
  )
}

export function PrecoMudou() {
  const food = useFood()
  const list = food.items
    .flatMap((i) => {
      const [a, b] = purchasesOf(food.moves, i.id).filter((m) => m.price != null && m.delta > 0)
      if (!a || !b) return []
      const now = a.price! / a.delta
      const before = b.price! / b.delta
      const pct = before > 0 ? Math.round(((now - before) / before) * 100) : 0
      return pct ? [{ i, now, before, pct, day: a.day }] : []
    })
    .sort((a, b) => b.day.localeCompare(a.day))
    .slice(0, 6)
  return (
    <XCard page="mercado" title="Preço que subiu ou baixou" to="/pilares/financas/compras/mercado">
      {list.length ? (
        <Rows>{list.map((x) => <Row key={x.i.id} color={x.pct > 0 ? 'var(--v-status-atrasado)' : '#4e8a6a'} title={x.i.name} sub={`${fmtMoney(x.before)} → ${fmtMoney(x.now)}${x.i.unit ? ` por ${x.i.unit}` : ''}`} right={`${x.pct > 0 ? 'subiu' : 'baixou'} ${Math.abs(x.pct)}%`} />)}</Rows>
      ) : (
        <XEmpty>Aparece quando a mesma coisa for comprada duas vezes com o preço anotado.</XEmpty>
      )}
    </XCard>
  )
}

export function PresentesChegando() {
  const today = todayISO()
  const food = useFood()
  const { data } = useCalendarData()
  const gifts = food.shop.filter((s) => s.category === 'Presentes' && s.status !== 'comprado' && s.status !== 'cancelado').map((s) => ({ key: s.id, title: s.name, day: s.dueDate ?? null, note: 'comprar', ref: s.originId ?? null }))
  const birthdays = Array.from({ length: 31 }, (_, i) => addDaysISO(today, i)).flatMap((d) => calendarItemsOn(data, d, null).filter((i) => i.kind === 'event' && i.eventKind === 'aniversario').map((i) => ({ key: `${i.id}${d}`, title: i.title, day: d as string | null, note: 'aniversário', ref: i.id })))
  const list = [...gifts, ...birthdays.filter((b) => !gifts.some((g) => g.ref === b.ref) && !food.shop.some((s) => s.originId === b.ref && s.dueDate === b.day))].sort((a, b) => (a.day ?? '9').localeCompare(b.day ?? '9'))
  return (
    <XCard page="mercado" title="Presentes chegando">
      {list.length ? <Rows>{list.slice(0, 6).map((x) => <Row key={x.key} title={x.title} sub={x.note} right={x.day ? near(x.day) : 'sem data'} />)}</Rows> : <XEmpty>Nenhum presente ou aniversário nos próximos 30 dias.</XEmpty>}
    </XCard>
  )
}

/* ---------------- Saúde ---------------- */

function useEpisodes() {
  const episodes = ((useCollection('health_episodes').data ?? NONE) as HealthEpisode[]).filter((e) => !e.deletedAt)
  const situations = ((useCollection('health_situations').data ?? NONE) as HealthSituation[]).filter((s) => !s.deletedAt)
  return { episodes, situations, nameOf: (e: HealthEpisode) => situations.find((s) => s.id === e.situationId) }
}
const OCC = '/pilares/saude/ocorrencias'

export function OcorrenciaAndamento() {
  const today = todayISO()
  const { episodes, nameOf } = useEpisodes()
  const open = useOpenItem()
  const list = episodes.filter((e) => !e.endDate && e.startDate <= today).sort((a, b) => b.startDate.localeCompare(a.startDate))
  return (
    <XCard page="saude" title="Ocorrência em andamento" to={OCC}>
      {list.length ? <Rows>{list.map((e) => <Row key={e.id} color={nameOf(e)?.color} title={nameOf(e)?.name ?? 'Ocorrência'} sub={`desde ${dateShort(e.startDate)}`} right={`dia ${episodeDays(e, today).days}`} onClick={() => open('episodio', e.id)} />)}</Rows> : <XEmpty>Nenhuma ocorrência em andamento.</XEmpty>}
    </XCard>
  )
}

export function RemediosHoje() {
  const today = todayISO()
  const { episodes, nameOf } = useEpisodes()
  const list = episodes.filter((e) => !e.endDate || e.endDate >= today).flatMap((e) => e.meds.filter((m) => !!m.start && m.start <= today && (!m.end || m.end >= today)).map((m) => ({ e, m })))
  return (
    <XCard page="saude" title="Remédios de hoje" to={OCC}>
      {list.length ? <Rows>{list.map(({ e, m }) => <Row key={e.id + m.id} color={nameOf(e)?.color} title={m.name} sub={[m.dose, nameOf(e)?.name].filter(Boolean).join(' · ')} right={m.end ? (m.end === today ? 'último dia' : `até ${dateShort(m.end)}`) : null} />)}</Rows> : <XEmpty>Nenhum remédio anotado para hoje nas suas ocorrências.</XEmpty>}
    </XCard>
  )
}

export function DiasSemEpisodio() {
  const today = todayISO()
  const { episodes, situations } = useEpisodes()
  const list = situations.flatMap((s) => {
    const mine = episodes.filter((e) => e.situationId === s.id)
    if (!mine.length || mine.some((e) => !e.endDate)) return []
    const last = mine.map((e) => e.endDate!).sort().pop()!
    return [{ s, n: Math.max(0, Math.round((Date.parse(today) - Date.parse(last)) / 86400000)) }]
  }).sort((a, b) => b.n - a.n)
  return (
    <XCard page="saude" title="Dias sem episódio" to={OCC}>
      {list.length ? <Rows>{list.map(({ s, n }) => <Row key={s.id} color={s.color} title={s.name} right={n === 1 ? '1 dia' : `${n} dias`} />)}</Rows> : <XEmpty>Aparece quando uma ocorrência terminar.</XEmpty>}
    </XCard>
  )
}

export function PesoMedidas() {
  const { checkins } = useHealthData()
  const keys = ['peso', ...new Set(checkins.flatMap((c) => Object.keys(c.measures)))]
  const rows = keys.flatMap((k) => {
    const s = measureSeries(checkins, k, 'semana')
    const a = s[s.length - 1]
    const b = s[s.length - 2]
    return a ? [{ k, a, diff: b ? Math.round((a.value - b.value) * 10) / 10 : null }] : []
  })
  const n = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  return (
    <XCard page="saude" title="Peso e medidas" to="/pilares/saude/progresso">
      {rows.length ? <Rows>{rows.slice(0, 6).map(({ k, a, diff }) => <Row key={k} title={k === 'peso' ? 'Peso' : k.charAt(0).toUpperCase() + k.slice(1)} sub={dateShort(a.date)} right={`${n(a.value)} ${k === 'peso' ? 'kg' : 'cm'}${diff ? ` (${diff > 0 ? '+' : ''}${n(diff)})` : ''}`} />)}</Rows> : <XEmpty>Nenhum registro no Progresso ainda.</XEmpty>}
    </XCard>
  )
}

export function ExamesAgendar() {
  const today = todayISO()
  const { items } = useHealthData()
  const open = useOpenItem()
  const list = items.filter((i) => i.kind === 'exame' && ['preciso_pesquisar', 'pesquisando', 'preciso_agendar'].includes(i.status)).sort((a, b) => (a.deadline ?? '9').localeCompare(b.deadline ?? '9'))
  return (
    <XCard page="saude" title="Exames para agendar" to="/pilares/saude/medicos">
      {list.length ? <Rows>{list.slice(0, 6).map((i) => <Row key={i.id} title={i.name} right={i.deadline ? (i.deadline < today ? 'atrasado' : `até ${dateShort(i.deadline)}`) : null} onClick={() => open('consulta', i.id)} />)}</Rows> : <XEmpty>Nenhum exame para agendar.</XEmpty>}
    </XCard>
  )
}

