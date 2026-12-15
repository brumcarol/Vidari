import { useState, type CSSProperties } from 'react'
import { weekRange } from '@/domain/house'
import { Button, Checkbox } from '@/design-system/components'
import { addDaysISO, todayISO } from '@/lib/format'
import { cn } from '@/lib/cn'
import { useOpenItem } from '@/features/item/useOpenItem'
import { useBeauty } from '@/features/beauty/useBeauty'
import { beautyDay, NearEndRow, nearEnd, productNames } from '@/features/beauty/parts'
import { PackDialog } from '@/features/beauty/dialogs'
import { dayLabel, money, WD_LETTER, XCard, XEmpty, XPic } from './shared'

/**
 * Blocos da Beleza na página inicial (B1 e B2, escolhidos em 14/12).
 * B1: os cuidados de hoje, com check direto (cada check conta um uso dos produtos do cuidado).
 * B2: os produtos perto de acabar; "Comprei" abre a embalagem nova.
 */

/** B1 · Cuidados de hoje. */
export function CuidadosHoje() {
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const today = todayISO()
  const day = beautyDay(beauty, today)
  return (
    <XCard page="beleza" title="Cuidados de hoje" to="/pilares/beleza/rotina">
      {!day.tasks.length && !day.late.length ? (
        <XEmpty>Nada de beleza para hoje.</XEmpty>
      ) : (
        <div className="flex flex-col gap-1.5">
          {day.tasks.map((i) => {
            const names = productNames(beauty, i.task)
            return (
              <div key={i.block.id} className={cn('xb-beauty', i.done && 'is-done')}>
                <div className="flex items-center gap-2">
                  <Checkbox checked={i.done} onChange={(v) => beauty.toggle(i.block.id, today, i.logId, v)} label={`Concluir: ${i.task.title}`} />
                  <button type="button" className="pend-title flex-1 truncate text-left" onClick={() => openItem('beleza', i.task.id)}>
                    {i.task.title}
                  </button>
                  {i.task.timeOfDay && <small className="text-muted">{i.task.timeOfDay}</small>}
                </div>
                {names.length > 0 && <small className="block truncate pl-7 text-muted">{names.join(' · ')}</small>}
              </div>
            )
          })}
          {day.late.map((l) => (
            <div key={l.block.id} className="xb-beauty is-late flex items-center gap-2">
              <Checkbox checked={false} onChange={(v) => beauty.toggle(l.block.id, today, null, v)} label={`Concluir: ${l.task.title}`} />
              <button type="button" className="pend-title flex-1 truncate text-left" onClick={() => openItem('beleza', l.task.id)}>
                {l.task.title}
              </button>
              <small>atrasado</small>
            </div>
          ))}
        </div>
      )}
    </XCard>
  )
}

/** B2 · Perto de acabar. */
export function PertoDeAcabar() {
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const [buying, setBuying] = useState<string | null>(null)
  const near = nearEnd(beauty)
  return (
    <XCard page="beleza" title="Perto de acabar" to="/pilares/beleza/produtos">
      {near.length ? (
        <div className="flex flex-col gap-1.5">
          {near.slice(0, 5).map((p) => (
            <NearEndRow
              key={p.id}
              product={p}
              stats={beauty.stats.get(p.id)!}
              onOpen={() => openItem('produto', p.id)}
              action={
                <Button size="sm" variant="secondary" onClick={() => setBuying(p.id)}>
                  Comprei
                </Button>
              }
            />
          ))}
        </div>
      ) : (
        <XEmpty>Nenhum produto perto de acabar (pelo que você registrou).</XEmpty>
      )}
      <PackDialog beauty={beauty} product={beauty.products.find((p) => p.id === buying) ?? null} onOpenChange={(o) => !o && setBuying(null)} />
    </XCard>
  )
}

/** B3 · Semana de beleza: cada dia com os cuidados da rotina, na cor da área (forte = feito). */
export function SemanaBeleza() {
  const today = todayISO()
  const beauty = useBeauty()
  const { from } = weekRange(today)
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(from, i))
  const byDay = days.map((d) => beautyDay(beauty, d, false).tasks)
  const used = beauty.areas.filter((a) => byDay.some((items) => items.some((it) => it.task.roomId === a.id)))
  return (
    <XCard page="beleza" title="Semana de beleza" to="/pilares/beleza/rotina">
      {byDay.every((x) => !x.length) ? (
        <XEmpty>Nada da rotina de beleza nesta semana.</XEmpty>
      ) : (
        <>
          <div className="xb-hweek">
            {days.map((d, i) => (
              <div key={d} className={cn('xb-hday', d === today && 'is-today')} role="group" aria-label={`${dayLabel(d)}: ${byDay[i]!.filter((x) => x.done).length} de ${byDay[i]!.length} feitos`}>
                <span className="xb-hday-l">{WD_LETTER[i]}</span>
                {byDay[i]!.map((it) => (
                  <i key={it.block.id} className={cn(it.done && 'is-on')} style={{ '--p': beauty.areas.find((a) => a.id === it.task.roomId)?.color ?? 'var(--v-no-pillar)' } as CSSProperties} title={`${it.task.title}${it.done ? ' (feito)' : ''}`} />
                ))}
              </div>
            ))}
          </div>
          {used.length > 0 && (
            <p className="xb-legend">
              {used.map((a) => (
                <span key={a.id} style={{ '--p': a.color ?? 'var(--v-no-pillar)' } as CSSProperties}>
                  {a.name}
                </span>
              ))}
            </p>
          )}
          <small className="text-muted">Cor forte: feito. Clarinho: ainda vai ser feito.</small>
        </>
      )}
    </XCard>
  )
}

/** B4 · Produtos favoritos (os que ela marcou com estrela e ainda usa ou quer). */
export function ProdutosFavoritos() {
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const list = beauty.products.filter((p) => p.favorite && p.status !== 'descartado' && p.status !== 'finalizado')
  return (
    <XCard page="beleza" title="Produtos favoritos" to="/pilares/beleza/produtos">
      {list.length ? (
        <ul className="xb-list">
          {list.slice(0, 6).map((p) => (
            <li key={p.id}>
              <button type="button" className="flex w-full items-center gap-2 border-0 bg-transparent p-0 text-left" onClick={() => openItem('produto', p.id)}>
                <XPic src={p.photo} page="beleza" />
                <span className="min-w-0 flex-1">
                  <b className="block truncate">{p.name}</b>
                  {p.brand && <small className="text-muted">{p.brand}</small>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <XEmpty>Nenhum produto favorito ainda.</XEmpty>
      )}
    </XCard>
  )
}

/** B5 · Quero comprar: os produtos marcados como “Quero comprar”, com preço quando ela anotou. */
export function QueroComprarBeleza() {
  const beauty = useBeauty()
  const openItem = useOpenItem()
  const list = beauty.products.filter((p) => p.status === 'quero')
  const total = list.reduce((s, p) => s + (p.price ?? 0), 0)
  return (
    <XCard page="beleza" title="Quero comprar" to="/pilares/beleza/produtos">
      {list.length ? (
        <>
          <ul className="xb-list">
            {list.slice(0, 6).map((p) => (
              <li key={p.id}>
                <button type="button" className="flex w-full items-center gap-2 border-0 bg-transparent p-0 text-left" onClick={() => openItem('produto', p.id)}>
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  {p.price != null && <small className="text-muted">{money(p.price)}</small>}
                </button>
              </li>
            ))}
          </ul>
          {total > 0 && <small className="text-muted">Total anotado: {money(total)}</small>}
        </>
      ) : (
        <XEmpty>Nenhum produto em “Quero comprar”.</XEmpty>
      )}
    </XCard>
  )
}
