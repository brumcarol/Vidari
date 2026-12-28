import { useState, type CSSProperties, type ReactNode } from 'react'
import type { FavItem } from '@/domain/entities'
import { cap, FAV_COLOR, favNumbers, hasContent, monthLong, monthName, monthShort, refKey, sameItem, shiftMonth } from '@/domain/favorites'
import { todayISO } from '@/lib/format'
import { Photo } from '../explore/PhotoField'
import type { MonthFavs } from './data'
import { Card, groupRows, imagesOf, ItemRow, rowsOf, type Row } from './Edition'
import { resolveFav } from './sources'
import { bandColor, Cover, Note, num, Pills, ratingOf } from './ui'

type Open = (month: string, id?: string) => void
const thisMonth = () => todayISO().slice(0, 7)
const colorOf = (favs: MonthFavs, m: string) => ({ '--m': bandColor(favs.editions.get(m)?.color ?? FAV_COLOR) }) as CSSProperties
const filled = (favs: MonthFavs) => [...new Set([...favs.byMonth.keys(), ...[...favs.editions.values()].filter(hasContent).map((e) => e.month)])].sort()
const years = (favs: MonthFavs) => [...new Set([...filled(favs).map((m) => m.slice(0, 4)), thisMonth().slice(0, 4)])].sort().reverse()
const count = (n: number) => `${n} ${n === 1 ? 'favorito' : 'favoritos'}`
const Pick = ({ label, value, options, onChange }: { label: string; value: string; options: (readonly [string, string])[]; onChange: (v: string) => void }) => (
  <select className="input fm-pick" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
    {options.map(([v, l]) => (
      <option key={v} value={v}>
        {l}
      </option>
    ))}
  </select>
)
const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))

/** Todas as edições: por ano, ou o mesmo mês em todos os anos. */
export function Archive({ favs, onOpen }: { favs: MonthFavs; onOpen: Open }) {
  const ys = years(favs)
  const [year, setYear] = useState(ys[0]!)
  const [only, setOnly] = useState('')
  const have = new Set(filled(favs))
  const list = only ? ys.map((y) => `${y}-${only}`) : MONTHS.map((m) => `${year}-${m}`)
  const n = list.filter((m) => have.has(m)).length
  return (
    <>
      <div className="page-toolbar">
        {!only && <Pills label="Ano" value={year} options={ys.map((y) => [y, y] as const)} onChange={setYear} />}
        <Pick label="Mês" value={only} options={[['', 'Todos os meses'], ...MONTHS.map((m) => [m, cap(monthName(`2000-${m}`))] as const)]} onChange={setOnly} />
        <span className="fm-sm">
          {n} {n === 1 ? 'edição' : 'edições'}
        </span>
      </div>
      <div className="fm-yr">
        {list.map((m) => {
          const e = favs.editions.get(m)
          const rows = rowsOf(favs, m)
          const pics = e?.coverMode === 'foto' && e.cover ? [e.cover] : e?.coverMode === 'colagem' ? e.photos : imagesOf(rows)
          const name = only ? m.slice(0, 4) : cap(monthName(m))
          return (
            <button key={m} type="button" className={have.has(m) ? 'fm-cv' : 'fm-cv is-no'} style={colorOf(favs, m)} aria-label={have.has(m) ? `Abrir ${monthLong(m)}` : `Preencher ${monthLong(m)}`} onClick={() => onOpen(m)}>
              <span>
                <b>{name}</b>
                {e?.word && <i>{e.word}</i>}
              </span>
              {have.has(m) ? (
                <span>
                  <span className="fm-mn">
                    {pics.slice(0, 4).map((p, i) => <Photo key={`${p}${i}`} src={p} alt="" />)}
                  </span>
                  <small>
                    {count(rows.length)}
                    {e?.done && ' · concluído'}
                  </small>
                </span>
              ) : (
                <small>Preencher</small>
              )}
            </button>
          )
        })}
      </div>
    </>
  )
}

const MODES = [['meses', 'Dois meses'], ['anos', 'Dois anos'], ['categoria', 'Uma categoria'], ['item', 'Um favorito']] as const
const Side = ({ style, title, sub, children }: { style: CSSProperties; title: string; sub?: string; children: ReactNode }) => (
  <section aria-label={title}>
    <header style={style}>
      <h3>{title}</h3>
      {sub}
    </header>
    {children}
  </section>
)

export function Compare({ favs, month, onOpen }: { favs: MonthFavs; month: string; onOpen: Open }) {
  const [mode, setMode] = useState<(typeof MODES)[number][0]>('meses')
  const months = [...new Set([...filled(favs), month, shiftMonth(month, -1), shiftMonth(month, -12), thisMonth()])].sort().reverse()
  const [a, setA] = useState(month)
  const [b, setB] = useState(shiftMonth(month, -1))
  const ys = [...new Set([...years(favs), String(Number(thisMonth().slice(0, 4)) - 1)])].sort().reverse()
  const [ya, setYa] = useState(ys[0]!)
  const [yb, setYb] = useState(ys[1]!)
  const cats = favs.categories.filter((c) => !c.archived || favs.items.some((i) => i.categoryId === c.id))
  const [cat, setCat] = useState('')
  const repeated = [...new Map(favs.items.filter((i) => refKey(i) && new Set(sameItem(favs.items, i).map((x) => x.month)).size > 1).map((i) => [refKey(i)!, i])).entries()]
  const [key, setKey] = useState('')
  const item = repeated.find(([k]) => k === key) ?? repeated[0]
  const monthOpts = months.map((m) => [m, cap(monthLong(m))] as const)
  const catOpts = cats.map((c) => [c.id, c.name] as const)
  const catRows = (rows: Row[]) => groupRows(favs, rows).filter((g) => !cat || g.id === cat)
  const allCats = (...lists: Row[][]) => groupRows(favs, lists.flat()).filter((g) => !cat || g.id === cat)
  const list = (rows: Row[]) => (
    <ul className="fm-li">
      {rows.map((x) => <ItemRow key={x.i.id} x={x} favs={favs} why onOpen={() => onOpen(x.i.month, x.i.id)} />)}
      {!rows.length && <li className="fm-none">Nada aqui</li>}
    </ul>
  )
  const pair = (left: { t: string; s: string; style: CSSProperties; rows: Row[] }, right: typeof left) => {
    const gs = allCats(left.rows, right.rows)
    const keys = new Set(left.rows.map((x) => refKey(x.i)).filter(Boolean))
    const both = [...new Map(right.rows.filter((x) => keys.has(refKey(x.i))).map((x) => [refKey(x.i), x.r.title])).values()]
    return (
      <>
        <p className="fm-both">
          <b>{both.length ? 'Nos dois: ' : 'Nenhum favorito se repete entre eles.'}</b>
          {both.join(', ')}
        </p>
        <div className="fm-cmp">
          {[left, right].map((x, n) => (
            <Side key={n} style={x.style} title={x.t} sub={x.s}>
              {gs.map((g) => (
                <div key={g.id}>
                  <p className="fm-rowc">{g.name}</p>
                  {list(catRows(x.rows).find((y) => y.id === g.id)?.rows ?? [])}
                </div>
              ))}
              {!gs.length && <p className="fm-none">Nada aqui</p>}
            </Side>
          ))}
        </div>
      </>
    )
  }
  const ofYear = (y: string) => favs.items.filter((i) => i.month.startsWith(y)).map((i): Row => ({ i, r: resolveFav(i, favs.src) }))
  const side = (m: string) => {
    const rows = rowsOf(favs, m)
    return { t: cap(monthLong(m)), s: [count(rows.length), favs.editions.get(m)?.word].filter(Boolean).join(' · '), style: colorOf(favs, m), rows }
  }
  const yearSide = (y: string, i: number) => {
    const rows = ofYear(y)
    return { t: y, s: count(rows.length), style: { '--m': i ? '#33566b' : FAV_COLOR } as CSSProperties, rows }
  }
  const one = cat || cats[0]?.id
  return (
    <>
      <div className="page-toolbar">
        <Pills label="O que comparar" value={mode} options={MODES} onChange={setMode} />
      </div>
      <div className="page-toolbar">
        {mode === 'meses' && (
          <>
            <Pick label="Primeiro mês" value={a} options={monthOpts} onChange={setA} />
            <span className="fm-sm">com</span>
            <Pick label="Segundo mês" value={b} options={monthOpts} onChange={setB} />
          </>
        )}
        {mode === 'anos' && (
          <>
            <Pick label="Primeiro ano" value={ya} options={ys.map((y) => [y, y] as const)} onChange={setYa} />
            <span className="fm-sm">com</span>
            <Pick label="Segundo ano" value={yb} options={ys.map((y) => [y, y] as const)} onChange={setYb} />
          </>
        )}
        {mode !== 'item' && <Pick label="Categoria" value={mode === 'categoria' ? (one ?? '') : cat} options={mode === 'categoria' ? catOpts : [['', 'Todas as categorias'], ...catOpts]} onChange={setCat} />}
        {mode === 'item' && item && (
          <>
            <Pick label="Favorito" value={item[0]} options={repeated.map(([k, i]) => [k, resolveFav(i, favs.src).title] as const)} onChange={setKey} />
            <span className="fm-sm">{sameItem(favs.items, item[1]).length} vezes</span>
          </>
        )}
      </div>
      {mode === 'meses' && pair(side(a), side(b))}
      {mode === 'anos' && pair(yearSide(ya, 0), yearSide(yb, 1))}
      {mode === 'categoria' &&
        (filled(favs).reverse().some((m) => rowsOf(favs, m).some((x) => x.i.categoryId === one)) ? (
          filled(favs)
            .reverse()
            .map((m) => ({ m, rows: rowsOf(favs, m).filter((x) => x.i.categoryId === one) }))
            .filter((x) => x.rows.length)
            .map(({ m, rows }) => (
              <section className="fm-panel" key={m} aria-label={cap(monthLong(m))}>
                <h3>{cap(monthLong(m))}</h3>
                <div className="fm-gal">
                  {rows.map((x) => <Card key={x.i.id} x={x} sub={favs.subOf(x.i)?.name} onOpen={() => onOpen(m, x.i.id)} />)}
                </div>
              </section>
            ))
        ) : (
          <p className="fm-none">Esta categoria ainda não tem favoritos.</p>
        ))}
      {mode === 'item' &&
        (item ? (
          <div className="fm-cmp">
            {sameItem(favs.items, item[1]).map((i) => {
              const r = resolveFav(i, favs.src)
              return (
                <Side key={i.id} style={colorOf(favs, i.month)} title={cap(monthLong(i.month))}>
                  <button type="button" className="fm-same" onClick={() => onOpen(i.month, i.id)}>
                    <Cover r={r} type={i.refType} />
                    <span>
                      <b>{r.title}</b> <Note n={ratingOf(i, r)} />
                      {i.quote && <p>“{i.quote}”</p>}
                      {i.why && <p>{i.why}</p>}
                      {i.answers.map((q) => (
                        <p key={q.id}>
                          <strong>{q.q}</strong> {q.a}
                        </p>
                      ))}
                    </span>
                  </button>
                </Side>
              )
            })}
          </div>
        ) : (
          <p className="fm-none">Quando o mesmo registro for escolhido em meses diferentes, ele aparece aqui.</p>
        ))}
    </>
  )
}

const Bars = ({ rows }: { rows: { label: string; n: number; color?: string | null }[] }) => {
  const max = Math.max(1, ...rows.map((r) => r.n))
  return (
    <div className="fm-bars">
      {rows.map((r) => (
        <div key={r.label}>
          <span>{r.label}</span>
          <i style={{ width: `${(r.n / max) * 100}%`, ...(r.color ? { background: r.color } : {}) }} />
          <b>{r.n}</b>
        </div>
      ))}
    </div>
  )
}

/** Tudo contado dos favoritos de verdade; o que não tem nota fica fora da média. */
export function Numbers({ favs, month, onOpen }: { favs: MonthFavs; month: string; onOpen: Open }) {
  const ys = years(favs)
  const [period, setPeriod] = useState(month.slice(0, 4))
  const isMonth = period.length === 7
  const range = (p: string) => (p.length === 7 ? ([p, p] as const) : ([`${p}-01`, `${p}-12`] as const))
  const cache = new Map<string, number | null>()
  const rate = (i: FavItem) => {
    if (!cache.has(i.id)) cache.set(i.id, ratingOf(i, resolveFav(i, favs.src)) ?? null)
    return cache.get(i.id)
  }
  const d = favNumbers(favs.items, ...range(period), rate)
  const beforeP = isMonth ? shiftMonth(period, -1) : String(Number(period) - 1)
  const before = favNumbers(favs.items, ...range(beforeP), rate)
  // o histórico inteiro: quantas vezes cada um voltou, mesmo em outros anos
  const ever = favNumbers(favs.items, '2000-01', '2999-12', rate)
  const editions = filled(favs).filter((m) => m >= range(period)[0] && m <= range(period)[1]).length
  const names = (k: string) => (k ? favs.catName(k) : 'Sem categoria')
  const subName = (k: string) => {
    const [c, s] = k.split('|') as [string, string]
    return favs.catOf(c)?.subs.find((x) => x.id === s)?.name ?? 'Sem tipo'
  }
  const row = (i: FavItem): Row => ({ i, r: resolveFav(i, favs.src) })
  const diff = d.total - before.total
  const where = isMonth ? monthLong(period) : period
  return (
    <>
      <div className="page-toolbar">
        <Pick label="Período" value={period} options={[...new Set([...ys, period.slice(0, 4)])].flatMap((y) => [[y, `Ano de ${y}`] as const, ...[...new Set([...filled(favs), month])].filter((m) => m.startsWith(y)).sort().reverse().map((m) => [m, cap(monthLong(m))] as const)])} onChange={setPeriod} />
      </div>
      <div className="fm-num">
        <div>
          <b>{d.total}</b>
          <span>favoritos em {where}</span>
        </div>
        <div>
          <b>{isMonth ? d.byCategory.length : editions}</b>
          <span>{isMonth ? 'categorias preenchidas' : editions === 1 ? 'edição preenchida' : 'edições preenchidas'}</span>
        </div>
        <div>
          <b>{d.average === null ? 'Sem notas' : num(d.average)}</b>
          <span>{d.average === null ? 'nenhum tem nota ainda' : `média das notas, de ${d.rated} com nota`}</span>
        </div>
        <div>
          <b>
            {d.linked} e {d.manual}
          </b>
          <span>ligados e {d.manual === 1 ? 'manual' : 'manuais'}</span>
        </div>
      </div>
      {!d.total ? (
        <p className="fm-none">Ainda não há favoritos em {where}.</p>
      ) : (
        <div className="fm-two">
          <section aria-label="Por categoria">
            <h3>Por categoria</h3>
            <Bars rows={d.byCategory.map((c) => ({ label: names(c.key), n: c.n, color: favs.catOf(c.key)?.color }))} />
          </section>
          <section aria-label="Por tipo">
            <h3>Por tipo</h3>
            <Bars rows={d.bySub.slice(0, 12).map((c) => ({ label: subName(c.key), n: c.n }))} />
          </section>
          {!isMonth && (
            <section aria-label="Mês a mês">
              <h3>Mês a mês</h3>
              <div className="fm-cols">
                {d.months.map((m) => (
                  <button key={m.month} type="button" aria-label={`${cap(monthLong(m.month))}: ${count(m.n)}`} onClick={() => onOpen(m.month)}>
                    {m.n || ''}
                    <i style={{ height: `${(m.n / Math.max(...d.months.map((x) => x.n))) * 100}px` }} />
                    {monthName(m.month).slice(0, 3)}
                  </button>
                ))}
              </div>
            </section>
          )}
          <section aria-label="Comparado">
            <h3>Comparado com {isMonth ? monthLong(beforeP) : beforeP}</h3>
            <p className="fm-text">
              {before.total ? `${count(before.total)} antes, ${d.total} agora${diff ? ` (${diff > 0 ? '+' : ''}${diff})` : ', o mesmo tanto'}.` : `Não há favoritos em ${isMonth ? monthLong(beforeP) : beforeP} para comparar.`}
              {before.average !== null && d.average !== null && ` A média das notas foi de ${num(before.average)} para ${num(d.average)}.`}
            </p>
          </section>
          <section aria-label="Os que mais voltaram">
            <h3>Os que mais voltaram</h3>
            {ever.repeated.length ? (
              <ul className="fm-li">
                {ever.repeated.slice(0, 8).map((x) => (
                  <li key={x.key}>
                    <button type="button" onClick={() => onOpen(x.months.at(-1)!, sameItem(favs.items, x.item).at(-1)!.id)}>
                      <Cover thumb r={row(x.item).r} type={x.item.refType} />
                      <span>
                        <b>{row(x.item).r.title}</b>
                        <small>
                          {x.months.map(monthShort).join(', ')}
                          {x.streak > 1 && ` · ${x.streak} meses seguidos`}
                        </small>
                      </span>
                      <span className="fm-sm">{x.months.length} vezes</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="fm-sm">Nenhum favorito se repetiu ainda.</p>
            )}
          </section>
          <section aria-label="Novas descobertas">
            <h3>Novas descobertas</h3>
            <p className="fm-sm">Escolhidos pela primeira vez em {where}.</p>
            <ul className="fm-li">
              {[...d.discoveries].reverse().slice(0, 8).map((i) => <ItemRow key={i.id} x={row(i)} favs={favs} right={isMonth ? undefined : monthShort(i.month)} onOpen={() => onOpen(i.month, i.id)} />)}
            </ul>
          </section>
        </div>
      )}
    </>
  )
}
