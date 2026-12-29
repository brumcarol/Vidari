import { useMemo, useState } from 'react'
import * as RD from '@radix-ui/react-dialog'
import { BookOpen, Flame, Search, Sparkles, X } from 'lucide-react'
import { Button, PillGroup, TextArea, TextField } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { useInsert } from '@/data/hooks'
import { candleLeaves, goodToday, weekdayName } from '@/domain/altar'
import type { SpiritNode } from '@/domain/entities'
import { AREA_NAME, areaOfBook, pathOf } from '@/domain/spirit'
import { formatTime, todayISO } from '@/lib/format'
import { moonInfo } from '@/lib/moon'
import { matchesQuery } from '@/lib/search'
import { MomentForm } from '../spirituality/SpiritualConnectionDialog'
import { useAltar } from '../spirituality/altarState'
import { CandleArt } from './AltarParts'
import { CardArt, iconOf } from './BookSheet'
import { useSpirit, useSpiritActions } from './data'
import { Glyph } from './ui'

const AREAS = ['bruxaria', 'pombagira', 'taro', 'cigano'] as const
const DURATIONS = [5, 10, 15, 30, 60]
const KIND: Partial<Record<SpiritNode['kind'], string>> = { pratica: 'Prática', pagina: 'Folha', ficha: 'Ficha' }

/** Acender a vela (29/12, prévia aprovada): uma folha dos Livros das Sombras ou só um momento de conexão. */
export default function CandlePanel() {
  const { vela, close, openAltar } = useAltar()
  const data = useSpirit()
  const actions = useSpiritActions(data)
  const insert = useInsert('spiritual_connections')
  const [tab, setTab] = useState(vela?.tab ?? 'livros')
  const [picked, setPicked] = useState(vela?.nodeId ?? '')
  const [q, setQ] = useState('')
  const [area, setArea] = useState<string>('')
  const [more, setMore] = useState(false)
  const today = todayISO()
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay()
  const moon = moonInfo(new Date())
  const node = picked ? data.byId.get(picked) : undefined
  const [good, rest] = useMemo(() => {
    const list = candleLeaves(data.nodes)
      .filter((n) => (!area || areaOfBook(n.book) === area) && (!q.trim() || matchesQuery([n.title, ...pathOf(n, data.byId).map((x) => x.title)].join(' '), q)))
      .map((n) => ({ n, why: goodToday(n, moon.name, weekday) }))
      .sort((a, b) => b.why.length - a.why.length || b.n.updatedAt.localeCompare(a.n.updatedAt))
    return [list.filter((x) => x.why.length), list.filter((x) => !x.why.length).slice(0, 60)]
  }, [data.nodes, data.byId, area, q, moon.name, weekday])
  const lit = () => {
    toast({ message: 'Vela acesa no altar.' })
    openAltar()
  }
  const light = (v: { title: string; time: string; minutes: number | null; notes: string }) => {
    if (node) actions.addRecord({ kind: 'realizacao', nodeId: node.id, area: areaOfBook(node.book), title: node.title, date: today, time: v.time || null, done: true, data: { ...(v.notes ? { experiencia: v.notes } : {}), ...(v.minutes ? { duracao: v.minutes } : {}) }, nodeIds: node.kind === 'pratica' ? [] : [node.id] })
    else insert.mutate({ type: 'Conexão', title: v.title || null, notes: v.notes || null, date: today, time: v.time || null, durationMinutes: v.minutes, extraNotes: null })
    if (node?.kind === 'pratica' && (node.status === 'experimentar' || node.status === 'preparado')) actions.patch(node, { status: 'realizado' })
    lit()
  }
  const row = ({ n, why }: { n: SpiritNode; why: string[] }) => (
    <button key={n.id} type="button" className="vela-row" onClick={() => setPicked(n.id)}>
      <CardArt n={n} />
      <span>
        <b>
          <Glyph name={iconOf(n)} /> {n.title}
        </b>
        <small>{[KIND[n.kind], [AREA_NAME[areaOfBook(n.book) ?? ''], pathOf(n, data.byId).at(-1)?.title].filter(Boolean).join(' › ')].filter(Boolean).join(' · ')}</small>
        {why.length > 0 && <small className="alt-why">{why.join(' · ')}</small>}
      </span>
    </button>
  )
  return (
    <RD.Root open onOpenChange={(o) => !o && close()}>
      <RD.Portal>
        <RD.Overlay className="dialog-overlay" />
        <RD.Content className="dialog-content dialog-side vela" aria-describedby={undefined}>
          <header className="mp-now">
            <span className="mp-now-pic" aria-hidden>
              <CandleArt />
            </span>
            <div className="min-w-0">
              <small>Espiritualidade</small>
              <RD.Title>Acender a vela</RD.Title>
              <small>
                {moon.name} · {weekdayName(weekday)}
              </small>
            </div>
            <span className="mp-now-acts">
              <RD.Close className="mp-x" aria-label="Fechar">
                <X aria-hidden />
              </RD.Close>
            </span>
          </header>
          <div className="vela-in">
            {node ? (
              <>
                <div className="vela-leaf">
                  <CardArt n={node} />
                  <div>
                    <b>
                      <Glyph name={iconOf(node)} /> {node.title}
                    </b>
                    <small>{['Livro das Sombras', AREA_NAME[areaOfBook(node.book) ?? ''], pathOf(node, data.byId).at(-1)?.title].filter(Boolean).join(' › ')}</small>
                  </div>
                </div>
                <Light key={node.id} label="Como foi" onLight={light} onBack={() => setPicked('')} />
                <p className="alt-none">Fica no histórico desta folha, no Livro das Sombras.</p>
              </>
            ) : (
              <>
                <PillGroup active={tab} className="flex flex-wrap gap-1.5" aria-label="O que acende a vela">
                  <button type="button" className="chip" aria-pressed={tab === 'livros'} aria-label="Dos meus livros" title="Dos meus livros" onClick={() => setTab('livros')}>
                    <BookOpen aria-hidden />
                  </button>
                  <button type="button" className="chip" aria-pressed={tab === 'momento'} onClick={() => setTab('momento')}>
                    <Sparkles aria-hidden /> Momento de conexão
                  </button>
                </PillGroup>
                {tab === 'livros' ? (
                  <>
                    <label className="vela-find">
                      <Search aria-hidden />
                      <input type="search" aria-label="Buscar nos livros" placeholder="Buscar prática, ritual ou folha" value={q} onChange={(e) => setQ(e.target.value)} />
                    </label>
                    <PillGroup active={area} className="flex flex-wrap gap-1.5" aria-label="Livro">
                      {['', ...AREAS].map((a) => (
                        <button key={a} type="button" className="chip" aria-pressed={area === a} onClick={() => setArea(a)}>
                          {a ? AREA_NAME[a] : 'Todos os livros'}
                        </button>
                      ))}
                    </PillGroup>
                    {good.length > 0 && <h3>Boas para hoje</h3>}
                    {good.length > 0 && <div>{good.map(row)}</div>}
                    {rest.length > 0 && <h3>Outras folhas</h3>}
                    {rest.length > 0 && <div>{rest.map(row)}</div>}
                    {!good.length && !rest.length && <p className="alt-none">{q.trim() ? 'Nenhuma folha com esse nome neste livro.' : 'Ainda não há folhas neste Livro das Sombras.'}</p>}
                  </>
                ) : more ? (
                  <MomentForm edit={null} onDone={(saved) => (saved ? lit() : setMore(false))} />
                ) : (
                  <>
                    <Light withName label="Anotações" onLight={light} />
                    <button type="button" className="link-btn justify-self-start text-sm" onClick={() => setMore(true)}>
                      Mais detalhes
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}

function Light({ withName, label, onLight, onBack }: { withName?: boolean; label: string; onLight: (v: { title: string; time: string; minutes: number | null; notes: string }) => void; onBack?: () => void }) {
  const [title, setTitle] = useState('')
  const [time, setTime] = useState(() => formatTime(new Date()))
  const [minutes, setMinutes] = useState('')
  const [notes, setNotes] = useState('')
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const m = Math.round(Number(minutes))
    onLight({ title: title.trim(), time: /^\d{2}:\d{2}$/.test(time) ? time : '', minutes: m > 0 ? Math.min(1440, m) : null, notes: notes.trim() })
  }
  return (
    <form className="vela-form" onSubmit={submit}>
      {withName && <TextField label="Nome (opcional)" placeholder="Oração, meditação, leitura…" maxLength={300} value={title} onChange={(e) => setTitle(e.target.value)} />}
      <div className="vela-two">
        <TextField label="Horário" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        <TextField label="Duração (minutos)" type="number" inputMode="numeric" min={0} max={1440} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
      </div>
      <PillGroup active={minutes} className="flex flex-wrap gap-1.5" aria-label="Durações rápidas">
        {DURATIONS.map((d) => (
          <button key={d} type="button" className="chip" aria-pressed={minutes === String(d)} onClick={() => setMinutes(String(d))}>
            {d} min
          </button>
        ))}
      </PillGroup>
      <TextArea label={label} rows={3} maxLength={20000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit">
          <Flame aria-hidden /> Acender a vela
        </Button>
        {onBack && (
          <Button type="button" variant="secondary" onClick={onBack}>
            Trocar a folha
          </Button>
        )}
      </div>
    </form>
  )
}
