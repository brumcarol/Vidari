import { useState, type CSSProperties } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { answered } from '@/domain/journal'
import { addDaysISO, todayISO } from '@/lib/format'
import { EMOTION_FIELDS } from '../diary/content/tools'
import { dataText } from '../diary/data'
import { levelsOf } from '../diary/EmotionalPage'
import { useDayWriter, useJournal } from './data'
import { Answer, Book, DayTitle, FreeWriting } from './Leaf'
import { Sticker } from './Sticker'
import { templateOf } from './templates'
import { DayLink, EmotionChips, isISODay, JournalFrame, longDay } from './ui'

/** Diário › Caderno: folhear os dias como num caderno (dia sem nada aparece em branco, sem criar página). */
export function NotebookPage() {
  const search = useSearch({ strict: false }) as { d?: string }
  const navigate = useNavigate()
  const j = useJournal()
  const writer = useDayWriter()
  const today = todayISO()
  const [skip, setSkip] = useState(true)
  const day = search.d ?? (j.written.includes(today) || !j.written.length ? today : j.written[j.written.length - 1]!)
  const go = (d: string) => void navigate({ to: '/palavras/meu-diario/caderno' as never, search: { d } as never, replace: true })
  const step = (dir: -1 | 1) => {
    if (!skip) return go(addDaysISO(day, dir))
    const next = dir < 0 ? [...j.written].reverse().find((d) => d < day) : j.written.find((d) => d > day)
    if (next) go(next)
  }
  const canPrev = !skip || j.written.some((d) => d < day)
  const canNext = !skip || j.written.some((d) => d > day)
  const rec = j.days.get(day)
  const emos = j.emotions.get(day) ?? []
  const pages = j.pages.get(day) ?? []
  const ans = rec ? answered(rec) : []
  const empty = !rec && !emos.length && !pages.length
  const idx = j.written.indexOf(day)
  return (
    <JournalFrame pageKey="diario-pessoal-caderno">
      <Book label={`Caderno: ${longDay(day)}`} onPrev={() => step(-1)} onNext={() => step(1)} canPrev={canPrev} canNext={canNext} prevLabel={skip ? 'Dia escrito anterior' : 'Dia anterior'} nextLabel={skip ? 'Próximo dia escrito' : 'Dia seguinte'}>
        <section key={day} className="jn-leaf" aria-label="A folha do dia">
          <span className="jn-leaf-day">{longDay(day)}</span>
          <DayTitle day={day} rec={rec} />
          {ans.map(([id, v]) => (
            <Answer key={id} label={v.q} value={v.a} onSave={(a) => writer.answer(day, rec, id, { ...v, a })} />
          ))}
          <FreeWriting day={day} rec={rec} />
          <span className="jn-leaf-pn">{idx >= 0 ? `dia ${idx + 1} de ${j.written.length}` : '—'}</span>
        </section>
        <section className="jn-leaf">
          {emos.length > 0 && (
            <>
              <span className="jn-leaf-day">como me senti</span>
              {emos.map((e) => (
                <div key={e.id} className="jn-leaf-emo">
                  <EmotionChips entry={e} levels={levelsOf(e)} />
                  {EMOTION_FIELDS.filter((f) => dataText(e, f.id)).map((f) => (
                    <p key={f.id} className="jn-leaf-qa">
                      <span className="jn-leaf-q">{f.label}</span>
                      {dataText(e, f.id)}
                    </p>
                  ))}
                  {e.body?.trim() && <p className="jn-leaf-qa">{e.body}</p>}
                </div>
              ))}
            </>
          )}
          {pages.length > 0 && (
            <>
              <span className="jn-leaf-day">páginas extras</span>
              <ul className="jn-leaf-pages">
                {pages.map((p) => (
                  <li key={p.id}>
                    <DayLink day={day} aba="paginas" className="jn-leaf-page" style={{ '--c': templateOf(p.template).color } as CSSProperties}>
                      <Sticker id={p.template} />
                      <span>
                        <b>{p.title || 'Página sem título'}</b>
                        <small>{(p.plain ?? '').slice(0, 120)}</small>
                      </span>
                    </DayLink>
                  </li>
                ))}
              </ul>
            </>
          )}
          {!emos.length && !pages.length && <p className="jn-leaf-empty">{empty ? '' : 'Sem registro emocional nem páginas extras neste dia.'}</p>}
        </section>
      </Book>
      <div className="jn-nbbar" role="group" aria-label="Folhear">
        <label className="jn-goto">
          <span className="sr-only">Ir para a data</span>
          <input type="date" className="input input-sm" value={day} onChange={(e) => isISODay(e.target.value) && go(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} /> Pular dias vazios
        </label>
        <span className="flex-1" />
        <DayLink day={day} className="btn btn-ghost btn-sm">
          {empty ? 'Escrever neste dia' : 'Abrir o dia'}
        </DayLink>
      </div>
    </JournalFrame>
  )
}
