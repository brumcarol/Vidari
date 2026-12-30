import { useDiaryMirror } from '../diary/useDiaryMirror'
import { DayPicker } from '../common/DayPicker'
import { useCollection } from '@/data/hooks'
import { useCalendarData } from '@/domain/calendar-hooks'
import { calendarItemsOn } from '@/domain/calendar'
import { useEffect, useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Settings2, Trash2 } from 'lucide-react'
import type { JournalDay, TherapyEntry } from '@/domain/entities'
import { dayProgress, type JournalCat } from '@/domain/journal'
import { Button } from '@/design-system/components'
import { addDaysISO, todayISO } from '@/lib/format'
import { CountChips } from '../common/Toolbar'
import { EMOTION_FIELDS } from '../diary/content/tools'
import { dataText } from '../diary/data'
import { EmotionForm, levelsOf } from '../diary/EmotionalPage'
import { useDeleteEntry } from '../diary/ui'
import { useDayWriter, useJournal } from './data'
import { ExtraPageEditor, ExtraPagesGrid } from './ExtraPages'
import { Answer, DayTitle, FreeWriting } from './Leaf'
import { DayMore } from './DayMore'
import { QuestionsEditor } from './QuestionsEditor'
import { WrittenDayWeather } from '../weather/JournalWeather'
import { dayMonthLong, EmotionChips, JournalFrame, longDay } from './ui'
import { MONTHS_SHORT } from '@/domain/journal'
import type { DaySearch } from './search'

const YEAR_ALL = (written: string[], today: string) => [...new Set([today.slice(0, 4), ...written.map((d) => d.slice(0, 4))])].sort().reverse()

/** Diário › Caderno (23/12): cada dia é uma página, com a faixa do que há para preencher e a folha de escrever; a página seguinte é a das páginas extras. */
export function DayPage() {
  const search = useSearch({ strict: false }) as DaySearch
  const navigate = useNavigate()
  const today = todayISO()
  const day = search.d ?? today
  const extras = search.aba === 'paginas'
  const j = useJournal()
  const rec = j.days.get(day)
  const pages = j.pages.get(day) ?? []
  const go = (patch: DaySearch, replace = false) => void navigate({ to: '/palavras/meu-diario/dia' as never, search: { d: day, ...patch } as never, replace })
  const open = pages.find((p) => p.id === search.pg)
  const [editing, setEditing] = useState(false)
  // ano e mês em abas: levam ao último dia escrito do período (ou ao dia 1)
  const year = day.slice(0, 4)
  const jump = (prefix: string) => {
    if (today.startsWith(prefix)) return go({ d: today })
    const last = j.written.filter((d) => d.startsWith(prefix)).sort().at(-1)
    go({ d: last ?? `${prefix.length === 4 ? `${prefix}-01` : prefix}-01` })
  }
  const inMonth = (ym: string) => j.written.filter((d) => d.startsWith(ym)).length
  return (
    <JournalFrame pageKey="diario-pessoal-dia">
      <div className="xbar">
        <div className="jd-when">
          <CountChips label="Ano" value={year} onChange={jump} options={[...new Set([year, ...YEAR_ALL(j.written, today)])].sort().reverse().map((y) => ({ value: y, label: y }))} />
          <CountChips label="Mês" value={day.slice(0, 7)} onChange={jump} options={MONTHS_SHORT.map((m, i) => ({ value: `${year}-${String(i + 1).padStart(2, '0')}`, label: m, n: inMonth(`${year}-${String(i + 1).padStart(2, '0')}`) || undefined }))} />
        </div>
        <div className="xbar-find">
          <DayPicker label="Ir para a data" value={day} onChange={(d) => go({ d })} marks={j.written} />
          {day !== today && (
            <Button size="sm" variant="secondary" onClick={() => go({ d: today })}>
              Hoje
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
            <Settings2 aria-hidden /> Editar perguntas
          </Button>
        </div>
      </div>
      {extras ? (
        <section className="jd-sheet is-extras" aria-label={`Páginas extras: ${longDay(day)}`}>
          <Turn onPrev={() => go({})} onNext={() => go({ d: addDaysISO(day, 1) })} prev="Voltar para a página do dia" next="Dia seguinte" label={longDay(day)} />
          {open ? <ExtraPageEditor key={open.id} page={open} onBack={() => go({ aba: 'paginas' }, true)} /> : <ExtraPagesGrid day={day} pages={pages} onOpen={(id) => go({ aba: 'paginas', pg: id })} />}
        </section>
      ) : (
        <MyDay key={day} day={day} j={j} rec={rec} toEmotion={search.aba === 'emocional'} onPrev={() => go({ d: addDaysISO(day, -1) })} onNext={() => go({ aba: 'paginas' })} />
      )}
      {editing && <QuestionsEditor onClose={() => setEditing(false)} />}
    </JournalFrame>
  )
}

/** As setas de passar a página, em cima da folha. */
function Turn({ onPrev, onNext, prev, next, label }: { onPrev: () => void; onNext: () => void; prev: string; next: string; label: string }) {
  return (
    <div className="jd-turn">
      <button type="button" className="icon-btn" onClick={onPrev} aria-label={prev} title={prev}>
        <ChevronLeft aria-hidden />
      </button>
      <span>{label}</span>
      <button type="button" className="icon-btn" onClick={onNext} aria-label={next} title={next}>
        <ChevronRight aria-hidden />
      </button>
    </div>
  )
}

/* ---------- A página do dia ---------- */

function MyDay({ day, rec, j, toEmotion, onPrev, onNext }: { day: string; rec: JournalDay | undefined; j: ReturnType<typeof useJournal>; toEmotion: boolean; onPrev: () => void; onNext: () => void }) {
  const writer = useDayWriter()
  // o que é a mesma pergunta no Diário terapêutico já fica respondido lá (31/12)
  const mirror = useDiaryMirror()
  const today = todayISO()
  const cats: JournalCat[] = j.cats
  const [opened, setOpened] = useState<string[]>([])
  // hoje as perguntas ficam à vista; num dia que passou, as não respondidas somem
  const [all, setAll] = useState(day >= today)
  const prog = dayProgress(rec, cats)
  const emos = j.emotions.get(day) ?? []
  const pages = j.pages.get(day) ?? []
  const has = (id: string) => !!rec?.answers[id]?.a.trim()
  // respostas a perguntas que saíram da lista continuam aparecendo (com a pergunta de então)
  const known = new Set(cats.flatMap((c) => c.qs.map((q) => q.id)))
  const orphans = Object.entries(rec?.answers ?? {}).filter(([id, v]) => !known.has(id) && v.a.trim())
  const to = (id: string) => {
    if (id.startsWith('jd-cat')) setAll(true)
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }
  useEffect(() => {
    if (toEmotion) document.getElementById('jd-emo')?.scrollIntoView({ block: 'start' })
  }, [toEmotion])
  const step = (id: string, label: string, done: boolean, n?: string) => (
    <li key={id} className={done ? 'is-done' : undefined}>
      <button type="button" onClick={() => (id === 'jd-pages' ? onNext() : to(id))}>
        <i aria-hidden>{done && <Check />}</i>
        <span>{label}</span>
        {n && <small>{n}</small>}
      </button>
    </li>
  )
  return (
    <div className="rp jd">
      <aside className="rp-band jd-band" aria-label="O que há para preencher">
        <small>{day === today ? 'hoje' : longDay(day).split(',')[0]}</small>
        <h2>{dayMonthLong(day)}</h2>
        <p className="rp-type">{prog.n ? `${prog.n} de ${prog.total} respondidas` : 'Responda só o que quiser.'}</p>
        <ul>
          {step('jd-emo', 'Meu emocional', emos.length > 0, emos.length > 1 ? String(emos.length) : undefined)}
          {prog.perCat.map((c) => step(`jd-cat-${c.id}`, c.name, c.n > 0, `${c.n}/${cats.find((x) => x.id === c.id)?.qs.length ?? 0}`))}
          {step('jd-free', 'Escrita livre', !!rec?.freeText?.trim())}
          {step('jd-pages', 'Páginas extras', pages.length > 0, pages.length ? String(pages.length) : undefined)}
        </ul>
      </aside>
      <article className="jd-sheet" aria-label={`Meu dia: ${longDay(day)}`}>
        <Turn onPrev={onPrev} onNext={onNext} prev="Dia anterior" next="Próxima página: páginas extras" label={longDay(day)} />
        <DayTitle day={day} rec={rec} />
        <WrittenDayWeather day={day} j={j} />
        <DaySummary day={day} />
        <DayMore day={day} />
        <section id="jd-emo" aria-label="Meu emocional">
          <h3>Como me senti</h3>
          <MyEmotions day={day} entries={emos} start={toEmotion} />
        </section>
        {cats.map((c) => {
          const qs = c.qs.filter((q) => all || has(q.id) || opened.includes(q.id))
          return qs.length ? (
            <section key={c.id} id={`jd-cat-${c.id}`} aria-label={c.name}>
              <h3>{c.name}</h3>
              {qs.map((q) =>
                has(q.id) || opened.includes(q.id) ? (
                  <Answer key={q.id} label={q.text} value={rec?.answers[q.id]?.a ?? ''} autoFocus={opened.includes(q.id) && !rec?.answers[q.id]} onSave={(a) => (mirror.fromJournal(day, q.text, a, rec?.answers[q.id]?.a), writer.answer(day, rec, q.id, { q: q.text, c: c.id, a }))} />
                ) : (
                  <button key={q.id} type="button" className="jn-qopen" onClick={() => setOpened((o) => [...o, q.id])}>
                    {q.text}
                  </button>
                ),
              )}
            </section>
          ) : null
        })}
        {orphans.length > 0 && (
          <section aria-label="Respostas a perguntas antigas">
            <h3>Perguntas que você mudou</h3>
            {orphans.map(([id, v]) => (
              <Answer key={id} label={v.q} value={v.a} onSave={(a) => writer.answer(day, rec, id, { ...v, a })} />
            ))}
          </section>
        )}
        <section id="jd-free" aria-label="Escrever livremente">
          <h3>Escrita livre</h3>
          <FreeWriting day={day} rec={rec} />
        </section>
        <footer>
          <Button size="sm" variant="secondary" onClick={() => (setAll((v) => !v), setOpened([]))}>
            {all ? 'Esconder as que não respondi' : 'Mostrar todas as perguntas'}
          </Button>
          <span>tudo se salva sozinho</span>
          <Button size="sm" onClick={onNext}>
            Páginas extras <ChevronRight aria-hidden />
          </Button>
        </footer>
      </article>
    </div>
  )
}

/** “Meu dia” (23/12): o que o resto do app registrou nesse dia, só para lembrar ao escrever (nada é salvo no Diário). */
function DaySummary({ day }: { day: string }) {
  const { data } = useCalendarData()
  const shop = useCollection('shop_items').data ?? []
  const items = calendarItemsOn(data, day, null)
  const doneOf = (k: string) => items.filter((i) => i.kind === k && i.done)
  const meals = items.filter((i) => i.kind === 'meal')
  const bought = shop.filter((x) => !x.deletedAt && x.status === 'comprado' && x.boughtOn === day)
  const parts = [
    meals.length ? `${meals.filter((m) => m.done).length} de ${meals.length} refeições` : null,
    doneOf('workout').length ? `treino: ${doneOf('workout').map((w) => w.title).join(', ')}` : null,
    doneOf('routine').length ? `${doneOf('routine').length} da rotina` : null,
    doneOf('habit').length ? `${doneOf('habit').length} ${doneOf('habit').length === 1 ? 'hábito' : 'hábitos'}` : null,
    doneOf('task').length ? `${doneOf('task').length} ${doneOf('task').length === 1 ? 'pendência' : 'pendências'}` : null,
    bought.length ? `comprou ${bought.map((b) => b.name).slice(0, 3).join(', ')}` : null,
  ].filter(Boolean)
  if (!parts.length) return null
  return <p className="jn-summary">Neste dia: {parts.join(' · ')}</p>
}

/* ---------- Meu emocional (os registros do Diário emocional) ---------- */

function MyEmotions({ day, entries, start }: { start: boolean; day: string; entries: TherapyEntry[] }) {
  const [adding, setAdding] = useState(start && entries.length === 0)
  const [editing, setEditing] = useState<TherapyEntry | null>(null)
  const del = useDeleteEntry()
  return (
    <div className="jn-emo-wrap">
      {entries.map((e) =>
        editing?.id === e.id ? (
          <EmotionForm key={e.id} entry={e} onDone={() => setEditing(null)} />
        ) : (
          <article key={e.id} className="jn-paper jn-erec" aria-label={`Registro emocional das ${new Date(e.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}>
            <div className="flex flex-wrap items-center gap-2">
              <EmotionChips entry={e} levels={levelsOf(e)} />
              <span className="flex-1" />
              <span className="text-xs text-muted">{new Date(e.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
              <button type="button" className="icon-btn icon-btn-sm" aria-label="Editar este registro" onClick={() => setEditing(e)}>
                <Pencil aria-hidden />
              </button>
              <button type="button" className="icon-btn icon-btn-sm" aria-label="Excluir este registro" onClick={() => del(e)}>
                <Trash2 aria-hidden />
              </button>
            </div>
            {EMOTION_FIELDS.filter((f) => dataText(e, f.id)).map((f) => (
              <div key={f.id} className="jn-qa">
                <span className="jn-q">{f.label}</span>
                <p className="jn-ans is-read">{dataText(e, f.id)}</p>
              </div>
            ))}
            {e.body?.trim() && (
              <div className="jn-qa">
                <span className="jn-q">Observações</span>
                <p className="jn-ans is-read">{e.body}</p>
              </div>
            )}
          </article>
        ),
      )}
      {adding ? (
        <EmotionForm entry={null} defaultDay={day} title={entries.length ? 'Mais um registro' : 'Como você se sentiu?'} onDone={() => setAdding(false)} />
      ) : (
        <div>
          <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>
            <Plus aria-hidden /> {entries.length ? 'Mais um registro' : 'Registrar como me senti'}
          </Button>
        </div>
      )}
    </div>
  )
}
