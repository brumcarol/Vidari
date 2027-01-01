import { useState, type CSSProperties } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Gift, PackageCheck, Plus } from 'lucide-react'
import { FlowAnother, useCreateFlow } from '../common/createFlow'
import { Button, Dialog, SelectField, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { Person } from '@/domain/entities'
import { CENTRAL_COLOR, CENTRAL_PATH, CIRCLES, colorOfPerson, dm, faltam, initial, labelOf, line, nextBirthday, PERSON_COLORS } from '@/domain/central'
import { dateShort, todayISO } from '@/lib/format'
import { CountChips } from '../common/Toolbar'
import { AddRow, CentralPage, CheckBox, EditText, FavBtn, Lines, PencilBtn, XBtn } from '../central/kit'
import { Photo, PhotoField } from '../explore/PhotoField'
import { toast } from '@/design-system/components/Toaster'
import { wishAreaOfCat } from '@/domain/wishlist'
import { useOpenItem } from '../item/useOpenItem'
import { useWishCats } from '../wishlist/useWishCats'
import { LinksPanel } from '../links/LinksPanel'

const EMPTY: never[] = []
const Avatar = ({ p, big }: { p: Person; big?: boolean }) => (
  <span className={big ? 'ce-av is-g' : 'ce-av'} style={{ '--k': colorOfPerson(p) } as CSSProperties} aria-hidden>
    <Photo src={p.photo} alt="" fallback={initial(p.name)} />
  </span>
)

/** Pessoas (28/12): datas, gostos, conversas, presentes e o que viveram juntos. O aniversário entra sozinho no Calendário. */
export function PeoplePage() {
  const today = todayISO()
  const { id } = useSearch({ strict: false }) as { id?: string }
  const navigate = useNavigate()
  const q = useCollection('people')
  const people = q.data ?? EMPTY
  const [circle, setCircle] = useState('todas')
  const [form, setForm] = useState<'novo' | 'editar' | null>(null)
  const next = (p: Person) => nextBirthday(p, today)
  const sorted = [...people].sort((a, b) => Number(b.favorite) - Number(a.favorite) || (next(a)?.in ?? 999) - (next(b)?.in ?? 999) || a.name.localeCompare(b.name, 'pt-BR'))
  const list = sorted.filter((p) => circle === 'todas' || p.circle === circle)
  const cur = people.find((p) => p.id === id) ?? list[0]
  const soon = [...people].filter((p) => p.birthday).sort((a, b) => next(a)!.in - next(b)!.in)[0]
  const go = (pid?: string) => void navigate({ to: CENTRAL_PATH.pessoa, search: pid ? { id: pid } : {}, resetScroll: false } as never)
  const own = [...new Set(people.map((p) => p.circle))].filter((c) => !CIRCLES.some(([k]) => k === c))
  return (
    <CentralPage pageKey="pessoas" color={CENTRAL_COLOR.pessoas}>
      <div className="ce-bar">
        <CountChips label="Grupo" value={circle} onChange={(v) => (setCircle(v), go())} options={[{ value: 'todas', label: 'Todas', n: people.length }, ...[...CIRCLES, ...own.map((c) => [c, c] as const)].map(([value, label]) => ({ value: value as string, label: label as string, n: people.filter((p) => p.circle === value).length }))]} />
        <Button onClick={() => setForm('novo')}>
          <Plus aria-hidden /> Pessoa
        </Button>
      </div>
      {!people.length ? (
        <div className="ce-pan">
          <p>{q.isLoading ? 'Carregando…' : 'Comece por quem você ama. Guarde o aniversário, do que gosta, ideias de presente e o que te contou.'}</p>
        </div>
      ) : (
        <div className="ce-ed">
          <aside className="ce-band">
            <h2>
              {list.length} {list.length === 1 ? 'pessoa' : 'pessoas'}
            </h2>
            <p>{soon ? `Próximo aniversário: ${soon.name}, ${dm(next(soon)!.date)}` : 'Nenhum aniversário guardado ainda'}</p>
            <ul className="ce-pick" aria-label="Pessoas">
              {list.map((p) => {
                const b = next(p)
                return (
                  <li key={p.id}>
                    <button type="button" aria-current={p.id === cur?.id} onClick={() => go(p.id)}>
                      <Avatar p={p} />
                      <span>
                        {p.name}
                        <small>{b ? `${dm(b.date)}, ${faltam(b.in)}` : 'sem aniversário'}</small>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </aside>
          {cur ? <Sheet key={cur.id} p={cur} today={today} onEdit={() => setForm('editar')} /> : <div className="ce-leaf ce-none">Ninguém neste grupo ainda.</div>}
        </div>
      )}
      <Dialog side open={!!form} onOpenChange={(o) => !o && setForm(null)} title={form === 'editar' && cur ? `Editar ${cur.name}` : 'Nova pessoa'} eyebrow="Pessoas" accent={CENTRAL_COLOR.pessoas}>
        {form && <PersonForm p={form === 'editar' ? cur : undefined} own={own} onDone={(pid) => (setForm(null), pid !== undefined && go(pid || undefined))} />}
      </Dialog>
    </CentralPage>
  )
}

function Sheet({ p, today, onEdit }: { p: Person; today: string; onEdit: () => void }) {
  const update = useUpdate('people')
  const set = (patch: Partial<Person>) => update.mutate({ id: p.id, patch })
  const b = nextBirthday(p, today)
  const wishes = useCollection('wishlist_items').data ?? EMPTY
  const insertWish = useInsert('wishlist_items')
  const insertLink = useInsert('entity_links')
  const { cats } = useWishCats()
  const openItem = useOpenItem()
  const wishOf = (g: Person['gifts'][number]) => (g.wish ? wishes.find((w) => w.id === g.wish && !w.deletedAt) : undefined)
  /** A ideia vira um desejo da Wishlist (na categoria de presentes dela, se houver), ligado à pessoa. */
  const toWish = (g: Person['gifts'][number]) => {
    const cat = cats.find((c) => /presente/i.test(c.name))
    const id = insertWish.mutate({ title: g.t.slice(0, 200), area: cat ? wishAreaOfCat(cat.id) : null, status: 'quero', notes: `Presente para ${p.name}`, position: Date.now() })
    insertLink.mutate({ fromType: 'desejo', fromId: id, toType: 'pessoa', toId: p.id, relation: 'presente para', note: null })
    set({ gifts: p.gifts.map((x) => (x.id === g.id ? { ...x, wish: id } : x)) })
    toast({ message: `${g.t} está na Wishlist.`, action: { label: 'Abrir', onClick: () => openItem('desejo', id) } })
  }
  return (
    <section className="ce-leaf" aria-label={p.name}>
      <div className="ce-hd">
        <Avatar p={p} big />
        <div>
          <h2>{p.name}</h2>
          <p className="ce-sm">
            {labelOf(CIRCLES, p.circle)}
            {b ? `. Aniversário em ${dm(b.date)}${b.age ? `, faz ${b.age}` : ''}, já no Calendário.` : '. Sem aniversário guardado.'}
          </p>
        </div>
        <FavBtn on={p.favorite} name={p.name} onChange={(favorite) => set({ favorite })} />
        <PencilBtn label={`Editar ${p.name}`} onClick={onEdit} />
      </div>
      {p.notes && <p className="mb-5 whitespace-pre-line">{p.notes}</p>}
      <div className="ce-two">
        <section aria-label="Gosta de">
          <h3 className="ce-h">Gosta de</h3>
          <Lines label="Gosta de" items={p.likes} onChange={(likes) => set({ likes })} add="Do que gosta" />
        </section>
        <section aria-label="Presentes">
          <h3 className="ce-h">Presentes</h3>
          {p.gifts.length > 0 && (
            <ul className="ce-li" aria-label="Presentes">
              {[...p.gifts].sort((a, x) => Number(!!a.given) - Number(!!x.given) || (x.given ?? '').localeCompare(a.given ?? '')).map((g) => (
                <li key={g.id}>
                  {g.given ? <PackageCheck aria-hidden /> : <Gift aria-hidden />}
                  <EditText value={g.t} max={300} sub={g.given ? `dado, ${dateShort(g.given, today)}` : 'ideia'} onSave={(t) => set({ gifts: p.gifts.map((x) => (x.id === g.id ? { ...x, t } : x)) })} />
                  {wishOf(g) ? (
                    <button type="button" className="ce-b" aria-label={`Abrir na Wishlist: ${g.t}`} onClick={() => openItem('desejo', g.wish!)}>
                      {wishOf(g)!.status === 'comprado' ? 'Comprado' : 'Na Wishlist'}
                    </button>
                  ) : (
                    !g.given && (
                      <button type="button" className="ce-b" aria-label={`Pôr na Wishlist: ${g.t}`} onClick={() => toWish(g)}>
                        + Wishlist
                      </button>
                    )
                  )}
                  <button type="button" className="ce-b" onClick={() => set({ gifts: p.gifts.map((x) => (x.id === g.id ? { ...x, given: g.given ? null : today } : x)) })}>
                    {g.given ? 'Voltar a ideia' : 'Já dei'}
                  </button>
                  <XBtn label={`Tirar: ${g.t}`} onClick={() => set({ gifts: p.gifts.filter((x) => x.id !== g.id) })} />
                </li>
              ))}
            </ul>
          )}
          <AddRow label="Uma ideia de presente" onAdd={(t) => set({ gifts: [...p.gifts, { id: line('x').id, t }] })} />
        </section>
        <section aria-label="Me contou">
          <h3 className="ce-h">Me contou</h3>
          {p.told.length > 0 && (
            <ul className="ce-li" aria-label="Me contou">
              {p.told.map((x) => (
                <li key={x.id}>
                  <i className="ce-dot" aria-hidden />
                  <EditText value={x.t} sub={x.at ? dateShort(x.at, today) : undefined} onSave={(t) => set({ told: p.told.map((y) => (y.id === x.id ? { ...y, t } : y)) })} />
                  <XBtn label={`Tirar: ${x.t}`} onClick={() => set({ told: p.told.filter((y) => y.id !== x.id) })} />
                </li>
              ))}
            </ul>
          )}
          <AddRow label="O que me contou" max={1000} onAdd={(t) => set({ told: [line(t, { at: today }), ...p.told] })} />
        </section>
        <section aria-label="Quero perguntar">
          <h3 className="ce-h">Quero perguntar</h3>
          <Lines label="Quero perguntar" checks items={p.asks} onChange={(asks) => set({ asks })} add="Uma pergunta para depois" />
        </section>
      </div>
      <section aria-label="Nossos momentos">
        <h3 className="ce-h">Nossos momentos</h3>
        <p className="ce-sm mb-3">Ligue {p.name} a um lugar, um filme visto junto, uma viagem, um compromisso ou qualquer coisa do app.</p>
        <LinksPanel me={{ type: 'pessoa', id: p.id }} name={p.name} />
      </section>
    </section>
  )
}

function PersonForm({ p, own, onDone }: { p?: Person; own: string[]; onDone: (id?: string) => void }) {
  const flow = useCreateFlow()
  const insert = useInsert('people')
  const update = useUpdate('people')
  const remove = useRemove('people')
  const [name, setName] = useState(p?.name ?? '')
  const [circle, setCircle] = useState(p?.circle ?? 'familia')
  const [newCircle, setNewCircle] = useState('')
  const [birthday, setBirthday] = useState(p?.birthday ?? '')
  const [noYear, setNoYear] = useState(p?.noYear ?? false)
  const [color, setColor] = useState(p ? colorOfPerson(p) : PERSON_COLORS[0]!)
  const [photo, setPhoto] = useState<string[]>(p?.photo ? [p.photo] : [])
  const [notes, setNotes] = useState(p?.notes ?? '')
  return (
    <form
      className="ce flex flex-col gap-3"
      style={{ '--c': CENTRAL_COLOR.pessoas } as CSSProperties}
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        const data = { name: name.trim(), circle: circle === '+' ? newCircle.trim() || 'familia' : circle, birthday: birthday || null, noYear, color, photo: photo[0] ?? null, notes: notes.trim() || null }
        if (p) return update.mutate({ id: p.id, patch: data }), onDone(p.id)
        const id = insert.mutate({ ...data, likes: [], gifts: [], told: [], asks: [], favorite: false, position: Date.now() })
        flow.after(id, () => onDone(id), 'Pessoa guardada')
      }}
    >
      <TextField label="Nome" value={name} maxLength={120} autoFocus required onChange={(e) => setName(e.target.value)} />
      <SelectField label="Grupo" value={circle} onChange={(e) => setCircle(e.target.value)} options={[...CIRCLES.map(([value, label]) => ({ value, label })), ...own.map((c) => ({ value: c, label: c })), { value: '+', label: 'Outro grupo…' }]} />
      {circle === '+' && <TextField label="Nome do grupo" value={newCircle} maxLength={40} onChange={(e) => setNewCircle(e.target.value)} />}
      <TextField label="Aniversário" type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} hint="Entra sozinho no Calendário, todo ano." />
      {birthday && (
        <label className="flex items-center gap-2 text-sm">
          <CheckBox on={noYear} label="Não sei o ano" onChange={setNoYear} /> Não sei o ano (a idade não aparece)
        </label>
      )}
      <div className="field">
        <span className="field-label">Cor</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cor">
          {PERSON_COLORS.map((c, i) => (
            <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={`Cor ${i + 1}`} className="ce-av" style={{ '--k': c, boxShadow: color === c ? '0 0 0 3px var(--v-surface), 0 0 0 5px var(--v-brand)' : 'none', cursor: 'pointer', border: 0 } as CSSProperties} onClick={() => setColor(c)} />
          ))}
        </div>
      </div>
      <PhotoField label="Foto" value={photo} onChange={(v) => setPhoto(v.slice(-1))} folder="pessoas" max={1} />
      <TextArea label="Anotações" rows={3} value={notes} maxLength={20000} onChange={(e) => setNotes(e.target.value)} />
      <div className="flex flex-wrap justify-end gap-2">
        {!p && <FlowAnother flow={flow} />}
        {p && (
          <Button variant="danger" onClick={() => (remove.mutate(p, 'Pessoa excluída'), onDone(''))}>
            Excluir
          </Button>
        )}
        <Button variant="secondary" onClick={() => onDone()}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!name.trim()}>
          Salvar
        </Button>
      </div>
    </form>
  )
}
