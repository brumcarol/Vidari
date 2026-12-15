import { useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { addDaysISO, dateShort, todayISO } from '@/lib/format'
import { defaultStatus, isAvailable, itemTitle, planState, PLAN_STATE_LABELS } from '@/domain/wardrobe'
import { useWardrobe, useWardrobeActions } from '@/features/wardrobe/useWardrobe'
import { ItemPhoto } from '@/features/wardrobe/parts'
import { LookCanvas } from '@/features/wardrobe/lookView'
import { WARDROBE_PATH } from '@/features/wardrobe/search'
import { Button } from '@/design-system/components'
import { dayIndex, XCard, XEmpty } from './shared'

/**
 * Blocos do Guarda-roupa na página inicial (16/12, regra D122). Só mostram as peças e looks dela.
 */
const PAGE = 'guarda-roupa'

/** G1 · Look de hoje (com “Usei”, que registra o uso de cada peça, sem repetir). */
export function LookDeHoje() {
  const w = useWardrobe()
  const act = useWardrobeActions()
  const today = todayISO()
  const plans = w.plans.filter((p) => p.date === today)
  const alive = useMemo(() => new Set(w.items.map((i) => i.id)), [w.items])
  return (
    <XCard page={PAGE} title="Look de hoje" to={WARDROBE_PATH} search={{ parte: 'calendario' }}>
      {plans.length ? (
        <div className="xb-gr-today">
          {plans.slice(0, 2).map((p) => {
            const l = p.lookId ? w.lookById.get(p.lookId) : undefined
            const st = planState(p, today)
            return (
              <div key={p.id} className="xb-gr-look">
                {l ? <LookCanvas look={l} itemById={w.itemById} o={w.o} /> : <span className="gr-canvas" />}
                <div className="flex min-w-0 flex-col gap-1">
                  <b className="truncate text-sm">{l?.name ?? 'Look excluído'}</b>
                  {p.period && <small className="text-muted">{p.period}</small>}
                  {st === 'usado' ? (
                    <small className="text-muted">{PLAN_STATE_LABELS.usado}</small>
                  ) : (
                    <Button size="sm" disabled={!l} onClick={() => act.confirmPlan(p, l, w.wears, alive)}>
                      Usei
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <XEmpty>Nenhum look planejado para hoje. Planeje no calendário do Guarda-roupa.</XEmpty>
      )}
    </XCard>
  )
}

/** G2 · Na lavanderia (e outros estados fora de uso), com “Voltou”. */
export function NaLavanderia() {
  const w = useWardrobe()
  const act = useWardrobeActions()
  const away = w.items.filter((i) => !i.archived && !isAvailable(i, w.o))
  const back = defaultStatus(w.o)
  return (
    <XCard page={PAGE} title="Na lavanderia" to={WARDROBE_PATH} search={{ parte: 'acervo' }}>
      {away.length ? (
        <ul className="xb-gr-list">
          {away.slice(0, 5).map((i) => (
            <li key={i.id}>
              <ItemPhoto item={i} o={w.o} className="xb-gr-pic" />
              <span className="min-w-0 flex-1 truncate text-sm">{itemTitle(i, w.o)}</span>
              {back && (
                <Button size="sm" variant="secondary" onClick={() => act.updateItem(i.id, { status: back })}>
                  Voltou
                </Button>
              )}
            </li>
          ))}
          {away.length > 5 && <small className="text-muted">e mais {away.length - 5}</small>}
        </ul>
      ) : (
        <XEmpty>Tudo disponível.</XEmpty>
      )}
    </XCard>
  )
}

/** G3 · Peça para redescobrir: uma que não aparece há 60 dias ou mais (ou nunca usada), trocando a cada dia. */
export function PecaRedescobrir() {
  const w = useWardrobe()
  const today = todayISO()
  const limit = addDaysISO(today, -60)
  const pool = w.items.filter((i) => !i.archived && isAvailable(i, w.o) && (w.usage.get(i.id)?.last ?? '0000') < limit)
  const it = pool[dayIndex(today, pool.length)]
  const last = it ? w.usage.get(it.id)?.last : null
  return (
    <XCard page={PAGE} title="Peça para redescobrir" to={WARDROBE_PATH} search={it ? { parte: 'looks', peca: it.id } : { parte: 'acervo' }}>
      {it ? (
        <div className="xb-gr-one">
          <ItemPhoto item={it} o={w.o} className="xb-gr-big" />
          <div className="flex min-w-0 flex-col gap-1">
            <b className="text-sm">{itemTitle(it, w.o)}</b>
            <small className="text-muted">{last ? `última vez em ${dateShort(last, today)}` : 'ainda não usada'}</small>
            <Link to={WARDROBE_PATH as never} search={{ parte: 'looks', peca: it.id } as never} className="btn btn-secondary btn-sm self-start">
              Combinar
            </Link>
          </div>
        </div>
      ) : (
        <XEmpty>{w.items.length ? 'Todas as peças foram usadas nos últimos 60 dias.' : 'Cadastre peças no Guarda-roupa.'}</XEmpty>
      )}
    </XCard>
  )
}

/** G4 · Looks favoritos. */
export function LooksFavoritos() {
  const w = useWardrobe()
  const favs = w.looks.filter((l) => l.favorite)
  return (
    <XCard page={PAGE} title="Looks favoritos" to={WARDROBE_PATH} search={{ parte: 'favoritos' }}>
      {favs.length ? (
        <div className="xb-gr-looks">
          {favs.slice(0, 4).map((l) => (
            <div key={l.id} className="flex min-w-0 flex-col gap-1">
              <LookCanvas look={l} itemById={w.itemById} o={w.o} />
              <small className="truncate">{l.name}</small>
            </div>
          ))}
        </div>
      ) : (
        <XEmpty>Nenhum look favorito ainda.</XEmpty>
      )}
    </XCard>
  )
}

/** G5 · Resumo do acervo. */
export function ResumoAcervo() {
  const w = useWardrobe()
  const alive = w.items.filter((i) => !i.archived)
  const used = alive.filter((i) => w.usage.get(i.id)).length
  const states = w.o.estado.map((s) => ({ s, n: alive.filter((i) => i.status === s.key).length })).filter((x) => x.n)
  return (
    <XCard page={PAGE} title="Resumo do acervo" to={WARDROBE_PATH} search={{ parte: 'estatisticas' }}>
      <div className="xb-gr-nums">
        <div>
          <b>{alive.length}</b>
          <small>peças</small>
        </div>
        <div>
          <b>{w.looks.length}</b>
          <small>looks</small>
        </div>
        <div>
          <b>{alive.length ? Math.round((used / alive.length) * 100) : 0}%</b>
          <small>já usadas</small>
        </div>
      </div>
      {states.length > 0 && (
        <ul className="gr-legend">
          {states.map((x) => (
            <li key={x.s.key}>
              <i style={{ background: x.s.color ?? '#5b3f94' }} aria-hidden />
              {x.s.name} <b>{x.n}</b>
            </li>
          ))}
        </ul>
      )}
    </XCard>
  )
}
