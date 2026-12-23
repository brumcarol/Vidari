import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { pageByKey } from '@/config/navigation'
import { activityOf, collectionPoems, inRange, perMonth, poemName, topPairs, topWords, type DateRange } from '@/domain/poems'
import { EmptyState, Segmented } from '@/design-system/components'
import { PageHeader } from '../common/PageHeader'
import { PanelBars } from '../common/HubPanel'
import { usePoemsData } from './data'
import { poemHref, whenText } from './cards'
import { toneOf } from '../common/tones'

type Period = Extract<DateRange, '30d' | 'ano' | 'tudo'>

/** Poemas › Mapa da escrita: só números do que ela fez. Sem metas, sem cobrança, sem interpretar. */
export function PoemMapPage() {
  const page = pageByKey('poemas-mapa')!
  const data = usePoemsData()
  const [period, setPeriod] = useState<Period>('tudo')
  const inP = (iso: string) => inRange(iso, period)
  const poems = data.poems.filter((p) => inP(p.createdAt))
  const texts = useMemo(() => poems.map((p) => p.body), [poems])
  const words = useMemo(() => topWords(texts, 12), [texts])
  const pairs = useMemo(() => topPairs(texts, 8), [texts])
  const months = perMonth(data.poems.map((p) => p.createdAt), 12)
  const maxMonth = Math.max(1, ...months.map((m) => m.count))
  const themes = useMemo(() => {
    const m = new Map<string, { label: string; n: number }>()
    for (const p of poems) {
      if (p.category?.trim()) {
        const k = `c:${p.category.trim().toLowerCase()}`
        m.set(k, { label: p.category.trim(), n: (m.get(k)?.n ?? 0) + 1 })
      }
      for (const t of p.tags) {
        const k = `t:${t.toLowerCase()}`
        m.set(k, { label: `#${t}`, n: (m.get(k)?.n ?? 0) + 1 })
      }
    }
    return [...m.entries()].map(([key, v]) => ({ key, ...v })).sort((a, b) => b.n - a.n).slice(0, 12)
  }, [poems])
  const favLines = data.poems.flatMap((p) => p.favLines.map((l) => ({ line: l.trim(), p }))).slice(0, 12)
  const byVersions = data.poems
    .map((p) => ({ p, n: data.versions.filter((v) => v.poemId === p.id).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 6)
  const activity = activityOf(data, 20)
  const nums = [
    { label: 'Poemas', n: poems.length },
    { label: 'Fragmentos', n: data.fragments.filter((f) => inP(f.createdAt)).length },
    { label: 'Favoritos', n: poems.filter((p) => p.favorite).length },
    { label: 'Coleções', n: data.collections.filter((c) => inP(c.createdAt)).length },
    { label: 'Versões salvas', n: data.versions.filter((v) => inP(v.createdAt)).length },
  ]
  const empty = !data.poems.length && !data.fragments.length
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <div className="page-toolbar">
          <Segmented label="Período" value={period} onChange={setPeriod} options={[{ value: '30d', label: 'Últimos 30 dias' }, { value: 'ano', label: 'Último ano' }, { value: 'tudo', label: 'Tudo' }]} />
          <p className="m-0 text-sm text-muted">Só números do que você fez. Sem metas, sem cobrança.</p>
        </div>
        {data.loading && empty ? (
          <p className="text-sm text-muted">Carregando…</p>
        ) : empty ? (
          <div className="card">
            <EmptyState title="O mapa começa no primeiro poema.">Quando você escrever, aqui aparecem os números, os temas e as palavras que mais voltam.</EmptyState>
          </div>
        ) : (
          <>
            <dl className="pm-nums">
              {nums.map((x) => (
                <div key={x.label}>
                  <dt>{x.label}</dt>
                  <dd>{x.n.toLocaleString('pt-BR')}</dd>
                </div>
              ))}
            </dl>
            <section className="pm-plain" aria-labelledby="pm-m-mes">
              <h2 id="pm-m-mes" className="pm-h2">
                Poemas começados por mês
              </h2>
              <div className="pm-months" role="img" aria-label={`Poemas por mês nos últimos 12 meses: ${months.map((m) => `${m.label}: ${m.count}`).join(', ')}`}>
                {months.map((m) => (
                  <div key={m.key} className={m.count && m.count === maxMonth ? 'pm-month is-max' : 'pm-month'} tabIndex={0} title={`${m.label}: ${m.count} ${m.count === 1 ? 'poema' : 'poemas'}`}>
                    <span className="pm-month-n">{m.count}</span>
                    <span className="pm-month-bar" style={{ height: `${(m.count / maxMonth) * 100}%` }} />
                    <span className="pm-month-label">{m.label}</span>
                  </div>
                ))}
              </div>
              <details className="text-sm">
                <summary className="cursor-pointer text-muted">ver em tabela</summary>
                <table className="pm-table">
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>Poemas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {months.map((m) => (
                      <tr key={m.key}>
                        <td>{m.key.split('-').reverse().join('/')}</td>
                        <td>{m.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </section>
            <div className="grid gap-4 tablet:grid-cols-2">
              <section className="pm-plain" aria-labelledby="pm-m-temas">
                <h2 id="pm-m-temas" className="pm-h2">
                  Temas (categorias e etiquetas)
                </h2>
                {themes.length ? <PanelBars label="Temas" rows={themes.map((t) => ({ key: t.key, label: t.label, n: t.n, max: themes[0]!.n }))} /> : <p className="pm-hint">Ponha categoria ou etiquetas nos poemas (Editar › Detalhes) para os temas aparecerem.</p>}
              </section>
              <section className="pm-plain" aria-labelledby="pm-m-pal">
                <h2 id="pm-m-pal" className="pm-h2">
                  Palavras e expressões que mais aparecem
                </h2>
                {words.length || pairs.length ? (
                  <>
                    <p className="pm-cloud">
                      {words.map((w, i) => (
                        <span key={w.word} title={`${w.count} vezes`} style={{ '--c': toneOf(w.word), '--s': `${(1 + 1.5 * (w.count / words[0]!.count) * (1 - i / (words.length * 1.6))).toFixed(2)}rem` } as CSSProperties}>
                          {w.word} <small>{w.count}</small>
                        </span>
                      ))}
                    </p>
                    {pairs.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {pairs.map((w) => (
                          <span key={w.words} className="pm-badge is-tag">
                            {w.words} · {w.count}
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="pm-hint">Ainda nenhuma palavra se repete.</p>
                )}
                <p className="pm-hint">Conta só palavras com sentido (tira “de”, “que”, “o”…).</p>
              </section>
              <section className="pm-plain" aria-labelledby="pm-m-fav">
                <h2 id="pm-m-fav" className="pm-h2">
                  Versos favoritos
                </h2>
                {favLines.length ? (
                  <ul className="pm-mini-list">
                    {favLines.map((x, i) => (
                      <li key={i}>
                        <Link to={poemHref(x.p.id) as never} className="pm-fav-line">
                          {x.line}
                        </Link>
                        <span className="text-xs text-muted">{poemName(x.p)}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="pm-hint">Na página do poema, toque num verso para marcar como favorito.</p>
                )}
              </section>
              <section className="pm-plain" aria-labelledby="pm-m-col">
                <h2 id="pm-m-col" className="pm-h2">
                  Coleções
                </h2>
                {data.collections.length ? (
                  <ul className="pm-mini-list">
                    {data.collections.map((c) => (
                      <li key={c.id}>
                        <Link to={'/palavras/poemas/colecoes' as never} search={{ c: c.id } as never}>
                          {c.name}
                        </Link>
                        <span className="text-xs text-muted">
                          {collectionPoems(c, data.poems).length} poemas · {c.status === 'concluida' ? 'concluída' : 'em andamento'}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="pm-hint">Nenhuma coleção ainda.</p>
                )}
              </section>
              <section className="pm-plain" aria-labelledby="pm-m-ver">
                <h2 id="pm-m-ver" className="pm-h2">
                  Poemas mais trabalhados (versões)
                </h2>
                {byVersions.length ? <PanelBars label="Versões por poema" rows={byVersions.map((x) => ({ key: x.p.id, label: poemName(x.p), n: x.n, max: byVersions[0]!.n }))} /> : <p className="pm-hint">Nenhuma versão salva ainda.</p>}
              </section>
              <section className="pm-plain" aria-labelledby="pm-m-hist">
                <h2 id="pm-m-hist" className="pm-h2">
                  Histórico de atividade
                </h2>
                <ul className="pm-mini-list">
                  {activity.map((x, i) => (
                    <li key={i}>
                      <span className="min-w-0 text-sm">{x.text}</span>
                      <span className="shrink-0 text-xs text-muted">{whenText(x.at)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </>
        )}
      </div>
    </>
  )
}
