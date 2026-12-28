import { useState, type CSSProperties } from 'react'
import { ArrowDown, ArrowUp, Check, ChevronLeft, Heart, Pencil, Trash2 } from 'lucide-react'
import type { FavItem } from '@/domain/entities'
import { answerRows, cap, FAV_COLOR, monthLong, monthName, namesakes, questionsFor, sameItem, setAnswer } from '@/domain/favorites'
import { cn } from '@/lib/cn'
import { CropButton } from '../common/CropButton'
import { PhotoField } from '../explore/PhotoField'
import { LinkManual, SavedQuotes } from './AddFavorite'
import { FAV_PHOTOS, type MonthFavs } from './data'
import { Button, SelectField, StarSafe, TagInput, TextField, toast } from './kit'
import { ORIGIN, resolveFav, useOpenSource } from './sources'
import { Auto, bandColor, Chips, Cover, num, shapeOf, useLatest } from './ui'

const IN: Record<string, string> = { Biblioteca: 'na Biblioteca', Alimentação: 'na Alimentação', Wishlist: 'na Wishlist', Beleza: 'na Beleza', 'Identidade Visual': 'na Identidade Visual', Espiritualidade: 'na Espiritualidade', Rotina: 'na Rotina', Saúde: 'na Saúde', Compras: 'nas Compras', Finanças: 'nas Finanças', Metas: 'nas Metas', 'Metas e projetos': 'nas Metas', Pendências: 'nas Pendências', Inspirações: 'nas Inspirações', Estudos: 'nos Estudos', Hobbies: 'nos Hobbies', Hábitos: 'nos Hábitos', Poemas: 'nos Poemas', Treinos: 'nos Treinos', Gêneros: 'nos Gêneros', 'Guarda-roupa': 'no Guarda-roupa', Calendário: 'no Calendário', Diário: 'no Diário', 'Diário terapêutico': 'no Diário terapêutico' }

/** Um favorito aberto: a faixa com o original e a folha com o que ela escreveu naquele mês. */
export function Detail({ favs, item: i, editing, onEditing, onBack, onMonth }: { favs: MonthFavs; item: FavItem; editing: boolean; onEditing: (v: boolean) => void; onBack: () => void; onMonth: (m: string, id?: string) => void }) {
  const [linking, setLinking] = useState(false)
  const open = useOpenSource()
  const r = resolveFav(i, favs.src)
  const color = favs.editions.get(i.month)?.color ?? FAV_COLOR
  const cat = favs.catOf(i.categoryId)
  const sub = favs.subOf(i)
  const note = r.original
  const others = sameItem(favs.items, i).filter((x) => x.month !== i.month)
  const twins = namesakes(favs.items, i)
  const wide = shapeOf(i.refType, r.tall) !== 'tall' && !!r.image
  return (
    <>
      <div className="page-toolbar">
        <Button variant="secondary" size="sm" onClick={onBack}>
          <ChevronLeft aria-hidden className="size-4" /> {cap(monthName(i.month))}
        </Button>
      </div>
      <article className="fm-ed is-det" style={{ '--c': bandColor(color) } as CSSProperties} aria-label={r.title}>
        <aside className={cn('fm-band', wide && 'is-wide')}>
          <Cover r={r} type={i.refType} />
          {note ? (
            <div className="fm-note">
              <b>{num(note)}</b>
              <small>a nota que você deu</small>
            </div>
          ) : null}
          <h2>{r.title}</h2>
          {(r.by || r.facts) && (
            <p>
              {r.by}
              {r.by && r.facts && <br />}
              {r.facts}
            </p>
          )}
          {r.source?.place && <p>{r.source.place}</p>}
          {i.rating ? <p className="fm-mine">Nota neste mês: ★ {num(i.rating)}</p> : null}
          {i.tags.length > 0 && (
            <div className="fm-tags">
              {i.tags.map((t) => <span key={t}>{t}</span>)}
            </div>
          )}
        </aside>
        <div className="fm-leaf">
          <div className="fm-headr">
            <span>
              <b>{cat?.name ?? 'Sem categoria'}</b>
              {sub && ` · ${sub.name}`} · {monthLong(i.month)}
              {i.top ? ' · favorito do mês' : i.main ? ' · principal da categoria' : ''}
            </span>
            <span>
              <button type="button" className="fm-ic" aria-label="Favorito principal da categoria" aria-pressed={i.main} title="Favorito principal da categoria" onClick={() => (favs.toggle(i, 'main'), toast({ message: i.main ? 'Continua nos favoritos' : 'Principal da categoria' }))}>
                <Heart aria-hidden />
              </button>
              <button type="button" className="fm-ic" aria-label={editing ? 'Terminar a edição' : 'Editar'} onClick={() => onEditing(!editing)}>
                {editing ? <Check aria-hidden /> : <Pencil aria-hidden />}
              </button>
              <button type="button" className="fm-ic" aria-label="Tirar dos favoritos" onClick={() => (favs.remove(i), onBack())}>
                <Trash2 aria-hidden />
              </button>
            </span>
          </div>
          {editing ? <Edit favs={favs} item={i} /> : <Read favs={favs} item={i} onEdit={() => onEditing(true)} />}
          <div>
            <button type="button" className="chip" aria-pressed={i.top} onClick={() => favs.toggle(i, 'top')}>
              {i.top ? 'É o favorito do mês' : 'Marcar como favorito do mês'}
            </button>
          </div>
          {others.length > 0 && (
            <section>
              <h4>Também foi favorito em</h4>
              <div className="fm-ch">
                {others.map((x) => (
                  <button key={x.id} type="button" className="chip" onClick={() => onMonth(x.month, x.id)}>
                    {monthLong(x.month)}
                  </button>
                ))}
              </div>
            </section>
          )}
          {twins.length > 0 && (
            <section>
              <h4>É o mesmo favorito?</h4>
              <p>Há um favorito manual com este nome em {[...new Set(twins.map((x) => monthLong(x.month)))].join(', ')}.</p>
              <button type="button" className="chip mt-2" onClick={() => favs.same(i, twins)}>
                Sim, é o mesmo
              </button>
            </section>
          )}
          <section className="fm-org">
            {r.manual ? (
              <>
                <h4>Favorito manual</h4>
                <p>Se um dia ele existir em outra página, dá para ligar.</p>
                <div className="fm-bs">
                  <Button variant="secondary" size="sm" onClick={() => setLinking(true)}>
                    Ligar a um registro
                  </Button>
                </div>
              </>
            ) : r.gone ? (
              <>
                <h4>O registro original não está mais no app</h4>
                <p>O que você escreveu continua aqui, com o resumo guardado no dia da escolha.</p>
                {r.review?.text && <p className="fm-text">{r.review.text}</p>}
                <div className="fm-bs">
                  <Button variant="secondary" size="sm" onClick={() => setLinking(true)}>
                    Ligar a outro registro
                  </Button>
                </div>
              </>
            ) : (
              <>
                <h4>{r.review ? 'A sua avaliação' : 'O registro original'}</h4>
                <p className="fm-text">{r.review?.text ?? r.source?.note ?? r.source?.snippet ?? r.source?.sub}</p>
                {r.reviews.length > 1 && editing && <SelectField label="Qual avaliação" value={r.review?.id ?? ''} options={r.reviews.map((x) => ({ value: x.id, label: `${x.label}${x.rating ? ` · ★ ${num(x.rating)}` : ''}` }))} onChange={(e) => favs.patch(i, { reviewId: e.target.value })} />}
                <div className="fm-bs">
                  <Button variant="secondary" size="sm" onClick={() => open.source(r.source!)}>
                    Abrir {IN[r.origin!] ?? `em ${r.origin ?? ORIGIN[i.refType!]}`}
                  </Button>
                  {r.review && (
                    <Button variant="secondary" size="sm" onClick={() => open.review(r.review!.id)}>
                      Ver a avaliação
                    </Button>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </article>
      {linking && <LinkManual favs={favs} item={i} color={color} onClose={() => setLinking(false)} />}
    </>
  )
}

function Read({ favs, item: i, onEdit }: { favs: MonthFavs; item: FavItem; onEdit: () => void }) {
  const lead = i.quote ? `“${i.quote}”` : i.why
  const empty = !lead && !i.answers.length && !i.notes && !i.description
  return (
    <>
      {lead && <p className="fm-q">{lead}</p>}
      {i.description && <p className="fm-text">{i.description}</p>}
      {i.quote && i.why && (
        <section>
          <h4>Por que escolhi</h4>
          <p className="fm-text">{i.why}</p>
        </section>
      )}
      {i.answers.map((a) => (
        <section key={a.id}>
          <h4>{a.q}</h4>
          <p className="fm-text">{a.a}</p>
        </section>
      ))}
      {i.notes && (
        <section>
          <h4>Observações</h4>
          <p className="fm-text">{i.notes}</p>
        </section>
      )}
      {empty && (
        <button type="button" className="link-btn self-start justify-self-start" onClick={onEdit}>
          Escrever por que escolhi
        </button>
      )}
      {!favs.catOf(i.categoryId) && <p className="fm-sm">Está sem categoria. Toque no lápis para escolher uma.</p>}
    </>
  )
}

function Edit({ favs, item: i }: { favs: MonthFavs; item: FavItem }) {
  const save = (p: Partial<FavItem>) => favs.patch(i, p)
  const answers = useLatest(i.answers)
  const r = resolveFav(i, favs.src)
  const cat = favs.catOf(i.categoryId)
  const list = (favs.byMonth.get(i.month) ?? []).filter((x) => (x.categoryId ?? null) === (i.categoryId ?? null))
  const at = list.findIndex((x) => x.id === i.id)
  return (
    <div className="fm-form" key={i.id}>
      {(r.manual || r.gone) && <Auto single label="Nome" value={i.title ?? (r.gone ? r.title : '')} max={400} onSave={(title) => save({ title: title.trim() || null })} />}
      <Auto label="Por que escolhi" value={i.why} onSave={(why) => save({ why: why.trim() || null })} />
      <Auto label="Frase ou trecho" value={i.quote} max={4000} onSave={(quote) => save({ quote: quote.trim() || null })} />
      {!!r.source?.quotes?.length && <SavedQuotes quotes={r.source.quotes} onPick={(quote) => save({ quote })} />}
      {answerRows(questionsFor(favs.questions, i), i.answers).map((q) => <Auto key={q.id} label={q.text} value={q.a} onSave={(a) => save({ answers: (answers.current = setAnswer(answers.current, q, a)) })} />)}
      <Auto label="Descrição" value={i.description} max={8000} onSave={(d) => save({ description: d.trim() || null })} />
      <Auto label="Observações" value={i.notes} onSave={(notes) => save({ notes: notes.trim() || null })} />
      <StarSafe label="Nota deste favorito (opcional)" value={i.rating} onChange={(rating) => save({ rating })} />
      <TagInput label="Etiquetas" values={i.tags} onChange={(tags) => save({ tags })} suggestions={[...new Set(favs.items.flatMap((x) => x.tags))]} max={40} maxLength={60} />
      <Chips label="Categoria" value={i.categoryId ?? null} options={favs.categories.filter((c) => !c.archived || c.id === i.categoryId).map((c) => [c.id, c.name] as const)} onChange={(categoryId) => categoryId !== i.categoryId && save({ categoryId, subId: null, main: false })} />
      {cat && cat.subs.length > 0 && <Chips label="O que é" value={i.subId ?? null} options={cat.subs.filter((s) => !s.archived || s.id === i.subId).map((s) => [s.id, s.name] as const)} onChange={(v) => save({ subId: v === i.subId ? null : v })} />}
      <PhotoField label={r.source?.image ? 'Outra imagem para este mês (o original não muda)' : 'Imagem'} value={i.image ? [i.image] : []} onChange={(v) => save({ image: v.at(-1) ?? null })} folder={FAV_PHOTOS} max={2} />
      <CropButton src={i.image} folder={FAV_PHOTOS} onDone={(image) => save({ image })} className="link-btn self-start justify-self-start" />
      <TextField label="Data da escolha" type="date" value={i.chosenOn ?? ''} onChange={(e) => save({ chosenOn: e.target.value || null })} />
      {list.length > 1 && (
        <div className="fm-order">
          <span className="field-label">
            Ordem na categoria: {at + 1} de {list.length}
          </span>
          <button type="button" className="fm-ic" aria-label="Subir na categoria" disabled={at === 0} onClick={() => favs.move(i, -1)}>
            <ArrowUp aria-hidden />
          </button>
          <button type="button" className="fm-ic" aria-label="Descer na categoria" disabled={at === list.length - 1} onClick={() => favs.move(i, 1)}>
            <ArrowDown aria-hidden />
          </button>
        </div>
      )}
      <p className="fm-sm">Nenhuma é obrigatória. Salva sozinho.</p>
    </div>
  )
}
