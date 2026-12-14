import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { FileDown } from 'lucide-react'
import { Button, Dialog } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { fold } from '@/domain/poems'
import { addDaysISO, localDayOf, todayISO } from '@/lib/format'
import { SearchBox } from '../common/SearchBox'
import { ARCHIVE_TYPES, archiveOf, type ArchiveRecord, type ArchiveType } from './archive'
import { useDiaryData, whenShort } from './data'
import { DiaryPage } from './ui'

export type ArchiveSearch = { abrir?: string }
export const validateArchiveSearch = (s: Record<string, unknown>): ArchiveSearch => (typeof s.abrir === 'string' ? { abrir: s.abrir } : {})

const PERIODS = [
  { key: 'tudo', label: 'Período: tudo', days: 0 },
  { key: '7', label: 'Últimos 7 dias', days: 7 },
  { key: '30', label: 'Últimos 30 dias', days: 30 },
  { key: '90', label: 'Últimos 3 meses', days: 90 },
  { key: '365', label: 'Último ano', days: 365 },
] as const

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
  return (
    <DiaryPage pageKey="diario-arquivo" wide>
      <div className="filter-bar" role="group" aria-label="Filtrar o arquivo">
        <SearchBox value={q} onChange={setQ} label="Buscar em tudo que você escreveu no Diário" />
        <select className="input input-sm" aria-label="Período" value={period} onChange={(e) => setPeriod(e.target.value as typeof period)}>
          {PERIODS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1 text-xs text-muted">
          Dia
          <input type="date" className="input input-sm" value={day} max={todayISO()} onChange={(e) => setDay(e.target.value)} />
        </label>
        <button type="button" className="chip" aria-pressed={fav} onClick={() => setFav((f) => !f)}>
          ★ Favoritos
        </button>
      </div>
      <div className="filter-bar" role="group" aria-label="Tipo de registro">
        {ARCHIVE_TYPES.map((t) => (
          <button key={t.key} type="button" className="chip" aria-pressed={type === t.key} onClick={() => setType(t.key)}>
            {t.label} ({t.key === 'tudo' ? all.length : all.filter((r) => r.type === t.key).length})
          </button>
        ))}
      </div>

      <section className="card dt-archive" aria-label="Registros">
        {list.length ? (
          <>
            <label className="dt-archive-all">
              <input type="checkbox" checked={allShown} onChange={() => setPicked(allShown ? new Set([...picked].filter((id) => !list.some((r) => r.id === id))) : new Set([...picked, ...list.map((r) => r.id)]))} /> Selecionar todos os mostrados ({list.length})
            </label>
            <ul>
              {list.map((r) => (
                <li key={r.id}>
                  <input type="checkbox" aria-label={`Selecionar ${r.typeLabel}: ${r.title}`} checked={picked.has(r.id)} onChange={() => toggle(r.id)} />
                  <span className="dt-archive-type">{r.typeLabel}</span>
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => void navigate({ to: '/palavras/diario/arquivo' as never, search: { abrir: r.id } as never })}>
                    <b>{r.title || '(sem título)'}</b>
                    {r.sub && <span className="text-muted"> · {r.sub}</span>}
                  </button>
                  <span className="shrink-0 text-xs text-muted">{whenShort(r.at)}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="m-0 text-sm text-muted">{all.length ? 'Nada encontrado com estes filtros.' : 'Ainda não há nada no Arquivo. Tudo o que você escrever no Diário aparece aqui.'}</p>
        )}
      </section>
      <div className="dt-export">
        <b>
          {chosen.length} {chosen.length === 1 ? 'selecionado' : 'selecionados'}
        </b>
        <Button
          variant="primary"
          disabled={!chosen.length || busy}
          onClick={async () => {
            setBusy(true)
            await exportPdf(chosen)
            setBusy(false)
          }}
        >
          <FileDown aria-hidden /> {busy ? 'Gerando…' : 'Exportar em PDF'}
        </Button>
        <span className="dt-hint">o PDF é feito no próprio aparelho; nada é enviado para fora</span>
      </div>
      <RecordReader record={opened} onClose={() => void navigate({ to: '/palavras/diario/arquivo' as never, search: {} as never, replace: true })} />
    </DiaryPage>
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
        <div className="flex flex-wrap gap-2">
          <Link to={record.to as never} search={record.search as never} className="btn btn-primary">
            Abrir no lugar original
          </Link>
          <Button variant="ghost" onClick={() => void exportPdf([record])}>
            <FileDown aria-hidden /> PDF deste registro
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
