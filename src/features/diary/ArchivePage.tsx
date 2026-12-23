import { useMemo, useState } from 'react'
import { ToPoemButton } from '../links/ToPoem'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { FileDown, Trash2 } from 'lucide-react'
import { enqueue } from '@/data/write-queue'
import { cn } from '@/lib/cn'
import { CountChips, PillSelect, ToolbarRow, ToolbarTop, useOwnViews } from '../common/Toolbar'
import { Button, Dialog } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { fold } from '@/domain/poems'
import { addDaysISO, localDayOf, todayISO, weekdayOfISO } from '@/lib/format'
import { SearchBox } from '../common/SearchBox'
import { ARCHIVE_TYPES, archiveOf, type ArchiveRecord, type ArchiveType } from './archive'
import { WEEKDAYS_SHORT } from '../journal/ui'
import { useDiaryData, whenShort } from './data'
import { DiaryPage } from './ui'
import type { ArchiveSearch } from './search'
import { LinksBlock } from '../links/LinksPanel'


const PERIODS = [
  { key: 'tudo', label: 'tudo', days: 0 },
  { key: '7', label: 'últimos 7 dias', days: 7 },
  { key: '30', label: 'últimos 30 dias', days: 30 },
  { key: '90', label: 'últimos 3 meses', days: 90 },
  { key: '365', label: 'último ano', days: 365 },
] as const
const MONTH_FMT = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' })

/** Gera o PDF no aparelho e baixa. */
export async function exportPdf(records: ArchiveRecord[], heading?: string) {
  try {
    const { diaryPdf } = await import('./pdf')
    const { downloadPdf } = await import('../poems/pdf')
    downloadPdf(await diaryPdf(records, heading), `diario-${todayISO()}`)
  } catch {
    toast({ message: 'Não deu para gerar o PDF agora. Confira a internet (as fontes do PDF são baixadas na primeira vez) e tente de novo.' })
  }
}

/** Diário › Arquivo pessoal: tudo o que ela escreveu no Diário, com busca, filtros, leitura e PDF. */
export function ArchivePage() {
  const data = useDiaryData()
  const search = useSearch({ strict: false }) as ArchiveSearch
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [type, setType] = useState<ArchiveType | 'tudo'>('tudo')
  const [period, setPeriod] = useState<(typeof PERIODS)[number]['key']>('tudo')
  const [day, setDay] = useState('')
  const [fav, setFav] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const all = useMemo(() => archiveOf(data), [data])
  const days = PERIODS.find((p) => p.key === period)!.days
  const from = days ? addDaysISO(todayISO(), -(days - 1)) : ''
  const k = fold(q.trim())
  const list = all.filter((r) => (type === 'tudo' || r.type === type) && (!fav || r.favorite) && (!from || localDayOf(r.at) >= from) && (!day || localDayOf(r.at) === day) && (!k || r.haystack.includes(k)))
  const opened = search.abrir ? all.find((r) => r.id === search.abrir) : undefined
  const chosen = all.filter((r) => picked.has(r.id))
  const toggle = (id: string) => setPicked((p) => (p.has(id) ? new Set([...p].filter((x) => x !== id)) : new Set([...p, id])))
  const allShown = list.length > 0 && list.every((r) => picked.has(r.id))
  const v = useOwnViews('diario-arquivo-2', 'Arquivo pessoal', ['timeline', 'list', 'cards'] as const, { oldKey: 'diario-arquivo', labels: { timeline: 'Livro', cards: 'Cartões' }, hints: { timeline: 'um capítulo por mês' } })
  const [monthPick, setMonthPick] = useState('')
  const dayOptions = useMemo(() => [...new Set(all.map((r) => localDayOf(r.at)))].sort().reverse(), [all])
  const openRec = (r: ArchiveRecord) => void navigate({ to: '/palavras/diario/arquivo' as never, search: { abrir: r.id } as never })
  const months: { key: string; label: string; items: ArchiveRecord[] }[] = []
  if (v.view === 'timeline')
    for (const r of list) {
      const key = localDayOf(r.at).slice(0, 7)
      let g = months.find((x) => x.key === key)
      if (!g) {
        const l = MONTH_FMT.format(new Date(`${key}-15T12:00:00`))
        months.push((g = { key, label: l.charAt(0).toUpperCase() + l.slice(1), items: [] }))
      }
      g.items.push(r)
    }
  const month = months.find((m) => m.key === monthPick) ?? months[0]
  const check = (r: ArchiveRecord) => <input type="checkbox" aria-label={`Selecionar ${r.typeLabel}: ${r.title}`} checked={picked.has(r.id)} onChange={() => toggle(r.id)} />
  const row = (r: ArchiveRecord) => (
    <li key={r.id}>
      {check(r)}
      <span className="dt-archive-type">{r.typeLabel}</span>
      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => openRec(r)}>
        <b>{r.title || '(sem título)'}</b>
        {r.sub && <span className="text-muted"> · {r.sub}</span>}
      </button>
      <span className="shrink-0 text-xs text-muted">{whenShort(r.at)}</span>
    </li>
  )
  return (
    <DiaryPage pageKey="diario-arquivo" wide>
      <ToolbarTop tabs={v.tabs}>
        {v.menu}
        <Button
          size="sm"
          disabled={!chosen.length || busy}
          onClick={async () => {
            setBusy(true)
            await exportPdf(chosen)
            setBusy(false)
          }}
        >
          <FileDown aria-hidden /> {busy ? 'Gerando…' : `Exportar em PDF${chosen.length ? ` (${chosen.length})` : ''}`}
        </Button>
      </ToolbarTop>
      <ToolbarRow>
        <CountChips label="Tipo de registro" value={type} onChange={setType} options={ARCHIVE_TYPES.map((t) => ({ value: t.key, label: t.label, n: t.key === 'tudo' ? all.length : all.filter((r) => r.type === t.key).length }))} />
        <SearchBox value={q} onChange={setQ} label="Buscar em tudo que você escreveu no Diário" />
      </ToolbarRow>
      <ToolbarRow label="Filtrar o arquivo">
        <PillSelect label="Período" value={period} neutral="tudo" onChange={setPeriod} options={PERIODS.map((p) => ({ value: p.key, label: p.label }))} />
        <PillSelect label="Dia" value={day} neutral="" onChange={setDay} options={[{ value: '', label: 'qualquer dia' }, ...dayOptions.map((d) => ({ value: d, label: d.split('-').reverse().join('/') }))]} />
        <button type="button" className="chip count-chip" aria-pressed={fav} onClick={() => setFav((f) => !f)}>
          ♥ Favoritos
        </button>
      </ToolbarRow>

      <section className={v.view === 'list' ? 'card dt-archive' : 'dt-archive-cards-wrap'} aria-label="Registros">
        {list.length ? (
          <>
            <label className="dt-archive-all">
              <input type="checkbox" checked={allShown} onChange={() => setPicked(allShown ? new Set([...picked].filter((id) => !list.some((r) => r.id === id))) : new Set([...picked, ...list.map((r) => r.id)]))} /> Selecionar todos os mostrados ({list.length})
            </label>
            {v.view === 'cards' ? (
              <ul className="dt-archive-cards">
                {list.map((r) => (
                  <li key={r.id} className={cn('card', picked.has(r.id) && 'is-picked')}>
                    <div className="flex items-center gap-2">
                      {check(r)}
                      <span className="dt-archive-type">{r.typeLabel}</span>
                      {r.favorite && <span aria-label="Favorito">♥</span>}
                      <span className="ml-auto text-xs text-muted">{whenShort(r.at)}</span>
                    </div>
                    <button type="button" className="text-left" onClick={() => openRec(r)}>
                      <b>{r.title || '(sem título)'}</b>
                      {r.sub && <span className="block text-sm text-muted">{r.sub}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            ) : v.view === 'timeline' ? (
              <div className="dt-abook">
                <div className="dt-abook-m">
                  <h3>{month?.label}</h3>
                  <small>
                    {month?.items.length} {month?.items.length === 1 ? 'registro' : 'registros'}
                  </small>
                  <div role="group" aria-label="Meses">
                    {months.map((m) => (
                      <button key={m.key} type="button" aria-pressed={m.key === month?.key} onClick={() => setMonthPick(m.key)}>
                        {m.label} <small>{m.items.length}</small>
                      </button>
                    ))}
                  </div>
                </div>
                <ul className="dt-abook-e">
                  {month?.items.map((r) => {
                    const day = localDayOf(r.at)
                    const text = r.blocks.find((b) => b.text.trim())?.text ?? r.sub
                    return (
                      <li key={r.id}>
                        <span className="dt-abook-d">
                          <b>{Number(day.slice(8))}</b>
                          <small>{WEEKDAYS_SHORT[weekdayOfISO(day)]}</small>
                          {check(r)}
                        </span>
                        <button type="button" onClick={() => openRec(r)}>
                          <small>
                            {r.typeLabel}
                            {r.favorite && ' · ♥'}
                          </small>
                          <b>{r.title || '(sem título)'}</b>
                          {text && text !== r.title && <span>{text}</span>}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ) : (
              <ul>{list.map(row)}</ul>
            )}
          </>
        ) : (
          <p className="m-0 text-sm text-muted">{all.length ? 'Nada encontrado com estes filtros.' : 'Ainda não há nada no Arquivo. Tudo o que você escrever no Diário aparece aqui.'}</p>
        )}
      </section>
      <p className="dt-hint m-0">Marque os registros e toque em “Exportar em PDF”. O PDF é feito no próprio aparelho; nada é enviado para fora.</p>
      <MyData records={all} />
      <RecordReader record={opened} onClose={() => void navigate({ to: '/palavras/diario/arquivo' as never, search: {} as never, replace: true })} />
    </DiaryPage>
  )
}

/** Cuidar dos meus dados (antes na página Privacidade): exportar tudo em PDF e apagar tudo do Diário (com confirmação). */
function MyData({ records }: { records: ArchiveRecord[] }) {
  const data = useDiaryData()
  const [confirm, setConfirm] = useState(false)
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const total = data.journeys.length + data.sessions.length + data.entries.length
  const eraseAll = () => {
    for (const r of data.entries) enqueue('therapy_entries', 'remove', r.id, { ...r })
    for (const r of data.sessions) enqueue('therapy_sessions', 'remove', r.id, { ...r })
    for (const r of data.journeys) enqueue('therapy_journeys', 'remove', r.id, { ...r })
    setConfirm(false)
    setWord('')
    toast({ message: 'Tudo do Diário foi para a Lixeira. Lá dá para restaurar por 30 dias; depois some de vez.' })
  }
  return (
    <section className="card dt-form" aria-labelledby="dt-mydata">
      <h2 id="dt-mydata" className="dt-h2">
        Cuidar dos meus dados
      </h2>
      <p className="m-0 text-sm text-muted">Com a conta conectada, o Diário fica no seu banco do Supabase e só a sua conta consegue ler; os dados viajam por conexão segura. Ele não tem a criptografia própria do Cofre: proteja a sua senha e o seu aparelho. Aqui você leva tudo num PDF ou apaga tudo do Diário.</p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          disabled={!records.length || busy}
          onClick={async () => {
            setBusy(true)
            await exportPdf(records, 'Diário terapêutico: tudo')
            setBusy(false)
          }}
        >
          <FileDown aria-hidden /> {busy ? 'Gerando…' : `Exportar tudo em PDF (${records.length})`}
        </Button>
        <Button variant="danger" disabled={!total} onClick={() => setConfirm(true)}>
          <Trash2 aria-hidden /> Apagar tudo do Diário…
        </Button>
      </div>
      <Dialog open={confirm} onOpenChange={setConfirm} title="Apagar tudo do Diário?" description={`São ${total} registros: jornadas, sessões, respostas, reflexões, registros emocionais, descobertas, revisões e ferramentas. Eles vão para a Lixeira e podem ser restaurados por 30 dias; depois somem de vez. Nada de outras páginas é mexido.`}>
        <div className="flex flex-col gap-3">
          <label className="dt-field">
            <span className="dt-label">Para confirmar, escreva APAGAR</span>
            <input className="input" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Cancelar
            </Button>
            <Button variant="danger-solid" disabled={word.trim().toUpperCase() !== 'APAGAR'} onClick={eraseAll}>
              Apagar tudo
            </Button>
          </div>
        </div>
      </Dialog>
    </section>
  )
}

/** Ler um registro inteiro, com o atalho para o lugar original. */
export function RecordReader({ record, onClose }: { record: ArchiveRecord | undefined; onClose: () => void }) {
  if (!record) return null
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={record.title || record.typeLabel} eyebrow={`${record.typeLabel} · ${whenShort(record.at)}`} side>
      <div className="flex flex-col gap-4">
        {record.sub && <p className="m-0 text-sm text-muted">{record.sub}</p>}
        {record.blocks.map((b, i) => (
          <div key={i} className="flex flex-col gap-1">
            {b.label && <span className="dt-label">{b.label}</span>}
            <p className="dt-book m-0 whitespace-pre-wrap">{b.text}</p>
          </div>
        ))}
        {record.entry && <LinksBlock me={{ type: 'diario', id: record.id }} name="este registro" title="Ligado a" />}
        <div className="flex flex-wrap gap-2">
          <Link to={record.to as never} search={record.search as never} className="btn btn-primary">
            Abrir no lugar original
          </Link>
          <ToPoemButton text={record.blocks.map((b) => b.text).join('\n\n')} from={record.entry ? { type: 'diario', id: record.id } : undefined} />
          <Button variant="ghost" onClick={() => void exportPdf([record])}>
            <FileDown aria-hidden /> PDF deste registro
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
