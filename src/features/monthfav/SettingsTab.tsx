import { useState } from 'react'
import { Archive as ArchiveIcon, ArchiveRestore, ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react'
import { ColorField } from '@/design-system/components'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { FavCategory, FavQuestion, FavSub } from '@/domain/entities'
import { FAV_COLOR, foldKey } from '@/domain/favorites'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import type { MonthFavs } from './data'
import { Button, Dialog, SelectField, TextArea, TextField, toast, Toggle } from './kit'
import { ORIGIN } from './sources'
import { Chips, Field } from './ui'

const Ic = ({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" className="fm-ic" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
    {children}
  </button>
)
/** Os tipos de registro que uma subcategoria nova pode mostrar no seletor. */
const KINDS: [string, string][] = [['livro', 'Livros'], ['autor', 'Autores'], ['filme', 'Filmes'], ['serie', 'Séries'], ['musica', 'Músicas'], ['album', 'Álbuns'], ['artista', 'Artistas'], ['receita', 'Receitas'], ['item', 'Itens de lugares'], ['lugar', 'Lugares'], ['hobby', 'Hobbies'], ['produto', 'Beleza'], ['look', 'Looks'], ['estudo', 'Estudos'], ['desejo', 'Wishlist'], ['compra', 'Compras'], ['poema', 'Poemas'], ['dia', 'Dias do Diário'], ['espirito', 'Livros da Espiritualidade'], ['espirito_registro', 'Práticas e sonhos'], ['meta', 'Metas'], ['habito', 'Hábitos']]

export function SettingsTab({ favs }: { favs: MonthFavs }) {
  const insC = useInsert('fav_categories')
  const updC = useUpdate('fav_categories')
  const remC = useRemove('fav_categories')
  const insQ = useInsert('fav_questions')
  const updQ = useUpdate('fav_questions')
  const remQ = useRemove('fav_questions')
  const [cat, setCat] = useState<FavCategory | 'nova' | null>(null)
  const [quest, setQuest] = useState<Partial<FavQuestion> | null>(null)
  const [of, setOf] = useState('')
  const [dropping, setDropping] = useState<FavCategory | null>(null)
  const [to, setTo] = useState('')
  const [old, setOld] = useState(false)
  const cats = favs.categories.filter((c) => old || !c.archived)
  const qs = favs.questions.filter((q) => (of === 'edicao' ? q.scope === 'edicao' : q.scope === 'favorito' && (q.categoryId ?? '') === of) && (old || !q.archived))
  const swap = <T extends { id: string }>(list: T[], i: number, s: number, save: (id: string, position: number) => void) => {
    const out = [...list]
    ;[out[i], out[i + s]] = [out[i + s]!, out[i]!]
    out.forEach((x, n) => save(x.id, n))
  }
  const inCat = (c: FavCategory) => favs.items.filter((i) => i.categoryId === c.id)
  const drop = (c: FavCategory) => {
    if (inCat(c).length) return setDropping(c)
    remC.mutate(c, 'Categoria excluída')
  }
  const p = favs.prefs.value
  return (
    <>
      <div className="fm-two is-set">
        <section aria-label="Categorias">
          <div className="page-toolbar">
            <h3>Categorias</h3>
            <Button variant="secondary" size="sm" className="ml-auto" onClick={() => setCat('nova')}>
              <Plus aria-hidden className="size-4" /> Categoria
            </Button>
          </div>
          <ul className="fm-li fm-ql">
            {cats.map((c, i) => (
              <li key={c.id} className={cn(c.archived && 'is-off')}>
                <span>
                  <b>{c.name}</b>
                  <small>{c.archived ? 'Arquivada' : c.subs.filter((s) => !s.archived).slice(0, 5).map((s) => s.name).join(', ') || 'Ainda sem subcategorias'}</small>
                </span>
                <Ic label={`Subir ${c.name}`} disabled={!i} onClick={() => swap(cats, i, -1, (id, position) => updC.mutate({ id, patch: { position } }))}>
                  <ArrowUp aria-hidden />
                </Ic>
                <Ic label={`Descer ${c.name}`} disabled={i === cats.length - 1} onClick={() => swap(cats, i, 1, (id, position) => updC.mutate({ id, patch: { position } }))}>
                  <ArrowDown aria-hidden />
                </Ic>
                <Ic label={`Editar ${c.name}`} onClick={() => setCat(c)}>
                  <Pencil aria-hidden />
                </Ic>
              </li>
            ))}
          </ul>
          <p className="fm-sm">Ao excluir uma categoria com favoritos, eles ficam guardados e você escolhe para onde vão.</p>
        </section>
        <section aria-label="Perguntas">
          <div className="page-toolbar">
            <h3>Perguntas</h3>
            <Button variant="secondary" size="sm" className="ml-auto" onClick={() => setQuest({ scope: of === 'edicao' ? 'edicao' : 'favorito', categoryId: of && of !== 'edicao' ? of : null })}>
              <Plus aria-hidden className="size-4" /> Pergunta
            </Button>
          </div>
          <select className="input fm-pick" aria-label="Perguntas de" value={of} onChange={(e) => setOf(e.target.value)}>
            <option value="">Gerais, em todos os favoritos</option>
            {favs.categories.filter((c) => !c.archived).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="edicao">Da edição, uma vez por mês</option>
          </select>
          <ul className="fm-li fm-ql">
            {qs.map((q, i) => (
              <li key={q.id} className={cn((!q.active || q.archived) && 'is-off')}>
                <span>
                  {q.text}
                  <small>{q.archived ? 'Arquivada' : !q.active ? 'Desligada' : q.scope === 'edicao' ? 'Uma vez por mês' : `Em cada favorito${q.subId ? ` · só ${favs.catOf(q.categoryId)?.subs.find((s) => s.id === q.subId)?.name ?? ''}` : ''}`}</small>
                </span>
                <Ic label={`Subir: ${q.text}`} disabled={!i} onClick={() => swap(qs, i, -1, (id, position) => updQ.mutate({ id, patch: { position } }))}>
                  <ArrowUp aria-hidden />
                </Ic>
                <Ic label={`Descer: ${q.text}`} disabled={i === qs.length - 1} onClick={() => swap(qs, i, 1, (id, position) => updQ.mutate({ id, patch: { position } }))}>
                  <ArrowDown aria-hidden />
                </Ic>
                <Ic label={`${q.active ? 'Desligar' : 'Ligar'}: ${q.text}`} onClick={() => updQ.mutate({ id: q.id, patch: { active: !q.active } })}>
                  {q.active ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
                </Ic>
                <Ic label={`Editar: ${q.text}`} onClick={() => setQuest(q)}>
                  <Pencil aria-hidden />
                </Ic>
              </li>
            ))}
            {!qs.length && <li className="fm-none">Nenhuma pergunta aqui.</li>}
          </ul>
          <p className="fm-sm">Mudar ou apagar uma pergunta não mexe nas respostas dos meses que já passaram.</p>
        </section>
        <section aria-label="Tarefa no Calendário">
          <h3>A tarefa no Calendário</h3>
          <div className="fm-form">
            <Toggle label="Lembrar de fechar os favoritos de cada mês" checked={p.on} onChange={(on) => favs.prefs.save({ on })} />
            {p.on && <SelectField label="Em que dia" value={String(p.day)} options={[{ value: '0', label: 'Último dia do mês' }, ...Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: `Dia ${i + 1}` }))]} onChange={(e) => favs.prefs.save({ day: Number(e.target.value) })} />}
            <p className="fm-sm">Aparece no dia, na semana e no mês, e abre a edição do mês que termina. Para mudar só um mês, use o lápis da capa dele.</p>
          </div>
        </section>
        <section aria-label="Arquivadas">
          <h3>O que está arquivado</h3>
          <Toggle label="Mostrar as categorias e perguntas arquivadas" checked={old} onChange={setOld} />
        </section>
      </div>
      {cat && (
        <CategoryDialog
          key={cat === 'nova' ? 'nova' : cat.id}
          cat={cat === 'nova' ? null : cat}
          onClose={() => setCat(null)}
          onSave={(d) => (cat === 'nova' ? insC.mutate({ ...d, archived: false, position: favs.categories.length }) : updC.mutate({ id: cat.id, patch: d }), setCat(null))}
          onArchive={() => cat !== 'nova' && (updC.mutate({ id: cat.id, patch: { archived: !cat.archived } }), setCat(null))}
          onDelete={() => cat !== 'nova' && (setCat(null), drop(cat))}
        />
      )}
      {quest && (
        <QuestionDialog
          favs={favs}
          q={quest}
          onClose={() => setQuest(null)}
          onSave={(d) => (quest.id ? updQ.mutate({ id: quest.id, patch: d }) : insQ.mutate({ text: d.text!, scope: d.scope!, categoryId: d.categoryId ?? null, subId: d.subId ?? null, active: true, archived: false, position: favs.questions.length }), setQuest(null))}
          onArchive={() => (updQ.mutate({ id: quest.id!, patch: { archived: !quest.archived } }), setQuest(null))}
          onDelete={() => (remQ.mutate(quest as FavQuestion, 'Pergunta excluída'), setQuest(null))}
        />
      )}
      {dropping && (
        <Dialog open onOpenChange={(o) => !o && setDropping(null)} title={`Excluir ${dropping.name}`} description={`Ela tem ${inCat(dropping).length} ${inCat(dropping).length === 1 ? 'favorito' : 'favoritos'}. Eles continuam guardados.`}>
          <div className="fm-form">
            <SelectField label="Levar os favoritos para" value={to} options={[{ value: '', label: 'Deixar sem categoria' }, ...favs.categories.filter((c) => c.id !== dropping.id && !c.archived).map((c) => ({ value: c.id, label: c.name }))]} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="fm-foot">
            <Button variant="secondary" onClick={() => setDropping(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                const target = favs.catOf(to)
                for (const i of inCat(dropping)) {
                  const name = favs.subOf(i)?.name
                  favs.patch(i, { categoryId: to || null, subId: target?.subs.find((s) => s.name === name)?.id ?? null, main: false })
                }
                remC.mutate(dropping, 'Categoria excluída')
                setDropping(null)
                setTo('')
              }}
            >
              Excluir a categoria
            </Button>
          </div>
        </Dialog>
      )}
    </>
  )
}

function CategoryDialog({ cat, onClose, onSave, onArchive, onDelete }: { cat: FavCategory | null; onClose: () => void; onSave: (d: { name: string; color: string | null; subs: FavSub[] }) => void; onArchive: () => void; onDelete: () => void }) {
  const [name, setName] = useState(cat?.name ?? '')
  const [color, setColor] = useState<string | null>(cat?.color ?? null)
  const [subs, setSubs] = useState<FavSub[]>(cat?.subs ?? [])
  const [neu, setNeu] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const patch = (id: string, p: Partial<FavSub>) => setSubs((l) => l.map((s) => (s.id === id ? { ...s, ...p } : s)))
  const add = () => {
    if (!neu.trim()) return
    const base = foldKey(neu).slice(0, 32) || 'sub'
    setSubs((l) => [...l, { id: l.some((s) => s.id === base) ? `${base}-${newId().slice(0, 6)}` : base, name: neu.trim(), src: [] }])
    setNeu('')
  }
  const move = (i: number, d: number) =>
    setSubs((l) => {
      const out = [...l]
      ;[out[i], out[i + d]] = [out[i + d]!, out[i]!]
      return out
    })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={cat ? 'Editar categoria' : 'Nova categoria'} side wide accent={color ?? FAV_COLOR}>
      <div className="fm-form">
        <TextField label="Nome da categoria" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        <Field label="Cor nos números">
          <ColorField label="Cor da categoria" value={color} allowNone onChange={setColor} />
        </Field>
        <Field label="Subcategorias">
          <ul className="fm-li fm-ql">
            {subs.map((s, i) => (
              <li key={s.id} className={cn('is-wrap', s.archived && 'is-off')}>
                <input className="input" aria-label={`Nome de ${s.name}`} maxLength={120} value={s.name} onChange={(e) => patch(s.id, { name: e.target.value })} />
                <Ic label={`Subir ${s.name}`} disabled={!i} onClick={() => move(i, -1)}>
                  <ArrowUp aria-hidden />
                </Ic>
                <Ic label={`Descer ${s.name}`} disabled={i === subs.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown aria-hidden />
                </Ic>
                <Ic label={`${s.archived ? 'Desarquivar' : 'Arquivar'} ${s.name}`} onClick={() => patch(s.id, { archived: !s.archived })}>
                  {s.archived ? <ArchiveRestore aria-hidden /> : <ArchiveIcon aria-hidden />}
                </Ic>
                <Ic label={`Excluir ${s.name}`} onClick={() => setSubs((l) => l.filter((x) => x.id !== s.id))}>
                  <Trash2 aria-hidden />
                </Ic>
                <button type="button" className="link-btn fm-src" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>
                  {s.src.length ? `Busca em: ${[...new Set(s.src.map((k) => KINDS.find(([x]) => x === k)?.[1] ?? ORIGIN[k.split(':')[0]!] ?? 'Espiritualidade'))].join(', ')}` : 'Busca em todas as páginas'}
                </button>
                {open === s.id && (
                  <div className="fm-ch">
                    {KINDS.map(([k, l]) => (
                      <button key={k} type="button" className="chip" aria-pressed={s.src.includes(k)} onClick={() => patch(s.id, { src: s.src.includes(k) ? s.src.filter((x) => x !== k) : [...s.src, k] })}>
                        {l}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="fm-find">
            <input className="input" aria-label="Nova subcategoria" placeholder="Nova subcategoria" maxLength={120} value={neu} onChange={(e) => setNeu(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} />
            <Button variant="secondary" onClick={add}>
              Pôr
            </Button>
          </div>
        </Field>
        {cat && (
          <div className="fm-ch">
            <Button variant="secondary" size="sm" onClick={onArchive}>
              {cat.archived ? 'Desarquivar' : 'Arquivar'}
            </Button>
            <Button variant="secondary" size="sm" onClick={onDelete}>
              Excluir
            </Button>
          </div>
        )}
      </div>
      <div className="fm-foot">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          disabled={!name.trim()}
          onClick={() => {
            const extra = neu.trim() ? [{ id: `${foldKey(neu).slice(0, 32) || 'sub'}-${newId().slice(0, 6)}`, name: neu.trim(), src: [] }] : []
            onSave({ name: name.trim(), color, subs: [...subs.filter((s) => s.name.trim()), ...extra] })
            toast({ message: 'Categoria salva' })
          }}
        >
          Salvar
        </Button>
      </div>
    </Dialog>
  )
}

function QuestionDialog({ favs, q, onClose, onSave, onArchive, onDelete }: { favs: MonthFavs; q: Partial<FavQuestion>; onClose: () => void; onSave: (d: Partial<FavQuestion>) => void; onArchive: () => void; onDelete: () => void }) {
  const [d, setD] = useState<Partial<FavQuestion>>({ text: q.text ?? '', scope: q.scope ?? 'favorito', categoryId: q.categoryId ?? null, subId: q.subId ?? null })
  const cat = favs.catOf(d.categoryId)
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={q.id ? 'Editar pergunta' : 'Nova pergunta'} side accent={FAV_COLOR}>
      <div className="fm-form">
        <TextArea label="Pergunta" rows={2} maxLength={400} value={d.text ?? ''} onChange={(e) => setD({ ...d, text: e.target.value })} />
        <Chips label="Quando ela aparece" value={d.scope ?? 'favorito'} options={[['favorito', 'Em cada favorito'], ['edicao', 'Uma vez por mês']] as const} onChange={(scope) => setD({ ...d, scope, ...(scope === 'edicao' ? { categoryId: null, subId: null } : {}) })} />
        {d.scope === 'favorito' && <SelectField label="De qual categoria" value={d.categoryId ?? ''} options={[{ value: '', label: 'Todas' }, ...favs.categories.filter((c) => !c.archived).map((c) => ({ value: c.id, label: c.name }))]} onChange={(e) => setD({ ...d, categoryId: e.target.value || null, subId: null })} />}
        {d.scope === 'favorito' && cat && <SelectField label="Só em uma subcategoria" value={d.subId ?? ''} options={[{ value: '', label: 'Em todas' }, ...cat.subs.map((s) => ({ value: s.id, label: s.name }))]} onChange={(e) => setD({ ...d, subId: e.target.value || null })} />}
        {q.id && (
          <div className="fm-ch">
            <Button variant="secondary" size="sm" onClick={onArchive}>
              {q.archived ? 'Desarquivar' : 'Arquivar'}
            </Button>
            <Button variant="secondary" size="sm" onClick={onDelete}>
              Excluir
            </Button>
          </div>
        )}
      </div>
      <div className="fm-foot">
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button disabled={!d.text?.trim()} onClick={() => onSave({ ...d, text: d.text!.trim() })}>
          Salvar
        </Button>
      </div>
    </Dialog>
  )
}
