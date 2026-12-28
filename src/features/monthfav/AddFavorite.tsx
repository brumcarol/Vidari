import { useMemo, useState } from 'react'
import { Button, Dialog, SelectField, StarSafe, TagInput, TextArea, TextField, toast } from './kit'
import type { FavAnswer, FavItem } from '@/domain/entities'
import { answerRows, monthName, questionsFor, setAnswer } from '@/domain/favorites'
import { matchesQuery } from '@/lib/search'

import { PhotoField } from '../explore/PhotoField'
import type { MonthFavs } from './data'
import { FAV_PHOTOS } from './data'
import { matchesSrc, ORIGIN, resolveFav, type FavSource } from './sources'
import { bandColor, Chips, Cover, Field, Note } from './ui'

const asResolved = (s: FavSource) => ({ image: s.image ?? null, title: s.title || 'Sem nome', tall: s.tall ?? false, color: s.color ?? '#7b6b96' })

/** A busca nos registros do app, com miniatura; a subcategoria já filtra o tipo certo. */
export function SourcePicker({ favs, src, month, onPick }: { favs: MonthFavs; src: string[]; month?: string; onPick: (s: FavSource) => void }) {
  const [q, setQ] = useState('')
  const [from, setFrom] = useState('')
  const [wide, setWide] = useState(false)
  const pool = useMemo(() => favs.src.sources.filter((s) => s.title && (wide || matchesSrc(s, src))), [favs.src.sources, src, wide])
  const origins = useMemo(() => [...new Set(pool.map((s) => ORIGIN[s.type] ?? 'Vidari'))].sort((a, b) => a.localeCompare(b)), [pool])
  const found = pool.filter((s) => (!from || (ORIGIN[s.type] ?? 'Vidari') === from) && (!q.trim() || matchesQuery([s.title, s.by, s.sub, s.facts].filter(Boolean).join(' '), q)))
  const here = new Set((month ? (favs.byMonth.get(month) ?? []) : []).map((i) => `${i.refType}:${i.refId}`))
  return (
    <Field label="Escolha entre os seus registros">
      <div className="fm-find">
        <input className="input" type="search" placeholder="Buscar pelo nome" aria-label="Buscar pelo nome" value={q} onChange={(e) => setQ(e.target.value)} />
        {origins.length > 1 && (
          <select className="input" aria-label="De qual página" value={from} onChange={(e) => setFrom(e.target.value)}>
            <option value="">Todas as páginas</option>
            {origins.map((o) => <option key={o}>{o}</option>)}
          </select>
        )}
      </div>
      <ul className="fm-li fm-res" aria-label="Registros encontrados">
        {found.slice(0, 80).map((s) => (
          <li key={`${s.type}:${s.id}`}>
            <button type="button" onClick={() => onPick(s)}>
              <Cover thumb r={asResolved(s)} type={s.type} />
              <span>
                <b>{s.title}</b>
                <small>{[s.by || s.sub, here.has(`${s.type}:${s.id}`) && 'já está neste mês'].filter(Boolean).join(' · ')}</small>
              </span>
              <Note n={favs.src.reviewsOf(s)[0]?.rating ?? s.rating} />
            </button>
          </li>
        ))}
        {!found.length && <li className="fm-none">{q.trim() ? 'Nada com esse nome aqui.' : 'Ainda não há registros deste tipo no app.'}</li>}
      </ul>
      {found.length > 80 && <small className="text-muted">Mostrando 80 de {found.length}. Escreva o nome para achar mais rápido.</small>}
      {!!src.length && (
        <button type="button" className="link-btn self-start justify-self-start" onClick={() => setWide(!wide)}>
          {wide ? 'Buscar só neste tipo' : 'Buscar no app inteiro'}
        </button>
      )}
    </Field>
  )
}

/** A lateral de adicionar: categoria, o que é, o registro (ou à mão) e a reflexão. Só o registro ou o nome é preciso. */
export function AddFavorite({ favs, month, color, onClose, onSaved }: { favs: MonthFavs; month: string; color: string; onClose: () => void; onSaved: (id: string, isNew: boolean) => void }) {
  const [catId, setCat] = useState<string | null>(null)
  const [subId, setSub] = useState<string | null>(null)
  const [source, setSource] = useState<FavSource | null>(null)
  const [manual, setManual] = useState(false)
  const [d, setD] = useState<Partial<FavItem>>({})
  const [answers, setAnswers] = useState<FavAnswer[]>([])
  const set = (p: Partial<FavItem>) => setD((x) => ({ ...x, ...p }))
  const cats = favs.categories.filter((c) => !c.archived)
  const cat = cats.find((c) => c.id === catId)
  const subs = (cat?.subs ?? []).filter((s) => !s.archived)
  const sub = subs.find((s) => s.id === subId)
  const src = useMemo(() => (sub ? sub.src : (cat?.subs ?? []).flatMap((s) => s.src)), [cat, sub])
  const reviews = favs.src.reviewsOf(source)
  const chosen = !!source || manual
  const rows = answerRows(questionsFor(favs.questions, { categoryId: catId, subId }), answers)
  const save = () => {
    const had = source ? (favs.byMonth.get(month) ?? []).find((i) => i.refType === source.type && i.refId === source.id && (i.categoryId ?? null) === catId) : undefined
    if (had) {
      // já estava: completa só o que ficou em branco lá e abre
      favs.patch(had, { ...(d.why && !had.why ? { why: d.why } : {}), ...(d.quote && !had.quote ? { quote: d.quote } : {}), answers: [...had.answers, ...answers.filter((a) => !had.answers.some((x) => x.id === a.id))], tags: [...new Set([...had.tags, ...(d.tags ?? [])])] })
      toast({ message: 'Ele já estava neste mês' })
      return onSaved(had.id, false)
    }
    const clean = (s: string | null | undefined) => s?.trim() || null
    const id = favs.add({ ...d, month, categoryId: catId, subId, why: clean(d.why), quote: clean(d.quote), answers, title: manual ? clean(d.title) || 'Sem nome' : null, description: clean(d.description) }, source)
    toast({ message: 'Guardado nos favoritos' })
    onSaved(id, true)
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Favorito de ${monthName(month)}`} side wide accent={bandColor(color)}>
      <div className="fm-form">
        <Chips label="Categoria" value={catId} options={cats.map((c) => [c.id, c.name] as const)} onChange={(v) => (setCat(v), setSub(null), source && !matchesSrc(source, []) && setSource(null))} />
        {cat && subs.length > 0 && <Chips label="O que é" value={subId} options={subs.map((s) => [s.id, s.name] as const)} onChange={(v) => setSub(v === subId ? null : v)} />}
        {cat && !chosen && (
          <>
            <SourcePicker key={`${catId}|${subId}`} favs={favs} src={src} month={month} onPick={setSource} />
            <Button variant="secondary" className="self-start justify-self-start" onClick={() => setManual(true)}>
              Não está no app: cadastrar à mão
            </Button>
          </>
        )}
        {source && (
          <ul className="fm-li">
            <li>
              <button type="button" onClick={() => setSource(null)}>
                <Cover thumb r={asResolved(source)} type={source.type} />
                <span>
                  <b>{source.title}</b>
                  <small>{[source.by || source.sub, 'trocar'].filter(Boolean).join(' · ')}</small>
                </span>
                <Note n={reviews[0]?.rating ?? source.rating} />
              </button>
            </li>
          </ul>
        )}
        {manual && (
          <>
            <TextField label="Nome" autoFocus maxLength={400} value={d.title ?? ''} onChange={(e) => set({ title: e.target.value })} />
            <PhotoField label="Imagem" value={d.image ? [d.image] : []} onChange={(v) => set({ image: v.at(-1) ?? null })} folder={FAV_PHOTOS} max={2} />
            <TextArea label="Descrição" rows={2} maxLength={8000} value={d.description ?? ''} onChange={(e) => set({ description: e.target.value })} />
            <button type="button" className="link-btn self-start justify-self-start" onClick={() => setManual(false)}>
              Voltar para a busca
            </button>
          </>
        )}
        {chosen && (
          <>
            {reviews.length > 1 && <SelectField label="Qual avaliação" value={d.reviewId ?? reviews[0]!.id} options={reviews.map((r) => ({ value: r.id, label: `${r.label}${r.rating ? ` · ★ ${String(r.rating).replace('.', ',')}` : ''}` }))} onChange={(e) => set({ reviewId: e.target.value })} />}
            <TextArea label="Por que foi um dos favoritos?" maxLength={20000} value={d.why ?? ''} onChange={(e) => set({ why: e.target.value })} />
            <TextArea label="Frase ou trecho" rows={2} maxLength={4000} value={d.quote ?? ''} onChange={(e) => set({ quote: e.target.value })} />
            {!!source?.quotes?.length && <SavedQuotes quotes={source.quotes} onPick={(quote) => set({ quote })} />}
            <StarSafe label="Nota deste favorito (opcional)" value={d.rating} onChange={(rating) => set({ rating })} />
            <TagInput label="Etiquetas" values={d.tags ?? []} onChange={(tags) => set({ tags })} suggestions={[...new Set(favs.items.flatMap((i) => i.tags))]} max={40} maxLength={60} />
            {rows.length > 0 && (
              <details className="fm-more">
                <summary>Perguntas ({rows.length}), se quiser</summary>
                <div className="fm-form">
                  {rows.map((r) => (
                    <TextArea key={r.id} label={r.text} rows={2} value={r.a} onChange={(e) => setAnswers((l) => setAnswer(l, r, e.target.value))} />
                  ))}
                </div>
              </details>
            )}
            <p className="fm-sm">Tudo é opcional. O que você escrever fica só neste mês e não muda a avaliação original.</p>
          </>
        )}
      </div>
      <div className="fm-foot">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button disabled={!chosen} onClick={save}>
          Salvar
        </Button>
      </div>
    </Dialog>
  )
}

/** As frases que ela já guardou no original (do livro, do filme): um toque preenche. */
export const SavedQuotes = ({ quotes, onPick }: { quotes: string[]; onPick: (q: string) => void }) => (
  <Field label="Frases que você já guardou">
    <div className="fm-quotes">
      {quotes.slice(0, 12).map((q, i) => (
        <button key={i} type="button" onClick={() => onPick(q)}>
          “{q}”
        </button>
      ))}
    </div>
  </Field>
)

/** Ligar um favorito manual a um registro que já existe. */
export function LinkManual({ favs, item, color, onClose }: { favs: MonthFavs; item: FavItem; color: string; onClose: () => void }) {
  const r = resolveFav(item, favs.src)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Ligar a um registro" description={r.title} side wide accent={bandColor(color)}>
      <div className="fm-form">
        <SourcePicker favs={favs} src={favs.subOf(item)?.src ?? []} onPick={(s) => (favs.link(item, s), toast({ message: 'Ligado. O que você escreveu continua aqui.' }), onClose())} />
      </div>
    </Dialog>
  )
}
