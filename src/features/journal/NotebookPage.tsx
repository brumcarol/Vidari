import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { answered } from '@/domain/journal'
import { addDaysISO, todayISO } from '@/lib/format'
import { EMOTION_FIELDS } from '../diary/content/tools'
import { dataText } from '../diary/data'
import { levelsOf } from '../diary/EmotionalPage'
import { useJournal } from './data'
import { templateOf } from './templates'
import { DayLink, EmotionChips, isISODay, JournalFrame, longDay } from './ui'

/** Diário › Caderno: folhear os dias como num caderno (dia sem nada aparece em branco, sem criar página). */
export function NotebookPage() {
  const search = useSearch({ strict: false }) as { d?: string }
  const navigate = useNavigate()
  const j = useJournal()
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
      <div className="jn-spread" aria-label={`Caderno: ${longDay(day)}`}>
        <section className="jn-leaf">
          <span className="jn-leaf-day">{longDay(day)}</span>
          <h2 className="jn-leaf-title">{rec?.title || (empty ? 'Um dia em branco' : 'Sem título')}</h2>
          {empty && <p className="jn-leaf-empty">Nada foi escrito neste dia. Tudo bem: o caderno guarda só o que você quiser.</p>}
          {ans.map(([id, v]) => (
            <p key={id} className="jn-leaf-qa">
              <span className="jn-leaf-q">{v.q}</span>
              {v.a}
            </p>
          ))}
          {rec?.freeText?.trim() && (
            <p className="jn-leaf-qa">
              <span className="jn-leaf-q">Escrita livre</span>
              {rec.freeText}
            </p>
          )}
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
                    <DayLink day={day} aba="paginas" className="jn-leaf-page">
                      <i aria-hidden>{templateOf(p.template).emoji}</i>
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
      </div>
      <div className="jn-nbbar" role="group" aria-label="Folhear">
        <button type="button" className="jn-turn" onClick={() => step(-1)} disabled={!canPrev} aria-label={skip ? 'Dia escrito anterior' : 'Dia anterior'}>
          <ChevronLeft aria-hidden /> <span>dia anterior</span>
        </button>
        <label className="jn-goto">
          <span className="sr-only">Ir para a data</span>
          <input type="date" className="input input-sm" value={day} onChange={(e) => isISODay(e.target.value) && go(e.target.value)} />
        </label>
        <button type="button" className="jn-turn" onClick={() => step(1)} disabled={!canNext} aria-label={skip ? 'Próximo dia escrito' : 'Dia seguinte'}>
          <span>dia seguinte</span> <ChevronRight aria-hidden />
        </button>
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
