import { useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { BookOpen, Plus } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { Button } from '@/design-system/components'
import type { SpiritRecord } from '@/domain/entities'
import { nodeRoute } from '@/domain/spirit'
import { dateWithWeekday } from '@/lib/format'
import { moonDay } from '@/lib/moon'
import { matchesQuery } from '@/lib/search'
import { PageHeader } from '../common/PageHeader'
import { SearchBox } from '../common/SearchBox'
import { PillSelect } from '../common/Toolbar'
import { Photo } from '../explore/PhotoField'
import { useSpirit, useSpiritActions, useSpiritSearch } from './data'
import { RecordDialog, type RecordDraft } from './RecordDialog'
import { Heading, Loading, monthTitle, WRAP } from './ui'

const words = (r: SpiritRecord, k: string) => (Array.isArray(r.data[k]) ? (r.data[k] as unknown[]).filter((x): x is string => typeof x === 'string') : [])
const KEYS = ['simbolos', 'emocoes', 'pessoas', 'animais', 'lugares', 'sensacoes']

/** O diário de sonhos. Os significados moram no Grimório; aqui fica só o que foi sonhado. */
export function DreamsPage() {
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const [search, go] = useSpiritSearch()
  const navigate = useNavigate()
  const [draft, setDraft] = useState<RecordDraft | null>(null)
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('')
  const [only, setOnly] = useState('tudo')
  const all = useMemo(() => data.records.filter((r) => r.kind === 'sonho').sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')), [data.records])
  const list = all.filter((r) => (only === 'tudo' || r.data.recorrente === true) && (!tag || KEYS.some((k) => words(r, k).includes(tag))) && (!q.trim() || matchesQuery([r.title, r.data.descricao, r.data.interpretacao, ...KEYS.flatMap((k) => words(r, k))].filter(Boolean).join(' '), q)))
  const months = new Map<string, SpiritRecord[]>()
  for (const r of list) months.set((r.date ?? '').slice(0, 7), [...(months.get((r.date ?? '').slice(0, 7)) ?? []), r])
  const tags = new Map<string, number>()
  for (const r of all) for (const k of ['simbolos', 'emocoes', 'animais', 'lugares']) for (const w of words(r, k)) tags.set(w, (tags.get(w) ?? 0) + 1)
  const themes = new Map<string, SpiritRecord[]>()
  for (const r of all) if (r.data.recorrente === true) { const t = String(r.data.tema || r.title || 'Sem nome'); themes.set(t, [...(themes.get(t) ?? []), r]) }
  const symbols = data.nodes.find((n) => n.builtinKey === 'bruxaria-grimorio:sonhos')
  const rec = search.r ? data.records.find((r) => r.id === search.r) : undefined
  return (
    <>
      <PageHeader page={pageByKey('sonhos')!} />
      <div className={WRAP}>
        <div className="page-toolbar">
          <PillSelect label="Mostrar" value={only} neutral="tudo" onChange={setOnly} options={[{ value: 'tudo', label: 'Todos os sonhos' }, { value: 'recorrentes', label: 'Recorrentes' }]} />
          <span className="ml-auto flex flex-wrap items-center gap-2">
            <SearchBox className="tb-search" label="Buscar nos sonhos" value={q} onChange={setQ} />
            {symbols && (
              <Button size="sm" variant="secondary" onClick={() => void navigate(nodeRoute(symbols) as never)}>
                <BookOpen aria-hidden /> Significados
              </Button>
            )}
            <Button size="sm" onClick={() => setDraft({ kind: 'sonho' })}>
              <Plus aria-hidden /> Sonho
            </Button>
          </span>
        </div>
        {tags.size > 0 && (
          <div className="sp-pills" role="group" aria-label="O que mais aparece">
            {[...tags.entries()].sort((a, b) => b[1] - a[1]).slice(0, 16).map(([t, n]) => (
              <button key={t} type="button" className="chip" aria-pressed={tag === t} onClick={() => setTag(tag === t ? '' : t)}>
                {t} · {n}
              </button>
            ))}
          </div>
        )}
        {data.loading && <Loading data={data} />}
        {only === 'recorrentes' && themes.size > 0 && (
          <section aria-label="Sonhos recorrentes" className="card">
            <Heading title="Sonhos recorrentes" count={themes.size} />
            <ul className="sp-checks">
              {[...themes.entries()].map(([t, xs]) => (
                <li key={t}>
                  <b>{t}</b>
                  <small>
                    {xs.length} {xs.length === 1 ? 'vez' : 'vezes'}: {xs.map((r) => (r.date ? r.date.split('-').reverse().join('/') : '')).join(', ')}
                  </small>
                </li>
              ))}
            </ul>
          </section>
        )}
        {[...months.entries()].map(([m, xs]) => (
          <section key={m} aria-label={m ? monthTitle(m) : 'Sem data'}>
            <Heading title={m ? monthTitle(m) : 'Sem data'} count={xs.length} />
            <ul className="sp-dreams">
              {xs.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => go({ r: r.id })}>
                    {r.photos[0] && <Photo src={r.photos[0]} alt="" />}
                    <small>{[r.date ? dateWithWeekday(r.date) : null, r.time, r.date ? moonDay(r.date).name : null, r.data.recorrente === true ? 'recorrente' : null].filter(Boolean).join(' · ')}</small>
                    <b>{r.title || 'Sonho'}</b>
                    {typeof r.data.descricao === 'string' && <span>{r.data.descricao}</span>}
                    <span className="sp-pills">
                      {[...words(r, 'simbolos'), ...words(r, 'emocoes'), ...r.nodeIds.map((id) => data.byId.get(id)?.title).filter((x): x is string => !!x)].slice(0, 6).map((t, i) => (
                        <small key={i} className="sp-tag">
                          {t}
                        </small>
                      ))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!data.loading && !list.length && <p className="item-empty">{all.length ? 'Nenhum sonho com esse filtro.' : 'O primeiro sonho entra em “+ Sonho”. Ele aparece também nos dois calendários.'}</p>}
      </div>
      <RecordDialog rec={rec} draft={rec ? null : draft} data={data} actions={actions} onOpenNode={(n) => void navigate(nodeRoute(n) as never)} onClose={() => (setDraft(null), search.r && go({}))} />
    </>
  )
}
