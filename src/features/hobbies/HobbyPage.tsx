import { Capsule } from '../common/Capsule'
import { offerExpense } from '../links/ExpenseButton'
import { useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { CalendarPlus, ImagePlus, Pencil } from 'lucide-react'
import { Button, Dialog, TagInput, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto, MediaError, uploadPhoto } from '@/data/media'
import { HOBBY_STATUSES, type Hobby, type HobbyLink, type HobbyLog, type HobbyPhoto, type HobbyStatus } from '@/domain/entities'
import { agoLabel, fmtMinutes, HOBBY_FEELINGS, HOBBY_STATUS_LABELS, hobbyStatusPatch, hobbyWishArea, logPractice, logsInOrder, materialsOf, materialsToText, minutesInMonth, photosInOrder, removePractice } from '@/domain/hobbies'
import { PILLARS, pillarVar } from '@/domain/pillars'
import { genreHue } from '@/domain/genres'
import { dayMonth, todayISO, formatHM } from '@/lib/format'
import { describeRuleLong } from '@/lib/recurrence'
import { newId } from '@/lib/id'
import { ScheduleDialog } from '../common/ScheduleDialog'
import { Photo } from '../explore/PhotoField'
import { CountsFor } from '../goals/CountsFor'
import { HobbyIcon } from './HobbyIcon'
import { HobbyDialog } from './HobbyDialog'
import { FavStar } from '../common/FavStar'
import { HobbyStatusChip } from '../catalog/StatusChips'
import { useInPeek } from '../item/peek'
import { ItemBody, ItemPage, ItemTabs, Panel, Props } from '../item/ItemShell'
import { ShelfHero } from '../item/ShelfHero'
import { priceLabel } from '../house/WishDialog'
import { WishItemDialog } from '../wishlist/WishItemDialog'
import { WriteQ, WritingArea, WritingStyleToggle } from '../reviews/WritingBox'
import { LinksPanel, SpentHere } from '../links/LinksPanel'
import { useWritingStyle } from '../reviews/writing'
import { PrefNotes } from '../common/SectionedNote'
import { CropButton } from '../common/CropButton'
import { MaterialsToBuy } from './MaterialsToBuy'

const sid = () => newId().slice(0, 8)
type HobbyTab = 'diario' | 'notas' | 'fotos' | 'materiais' | 'aprender' | 'ligacoes'

/** A página do hobby: informações, materiais, wishlist, links para aprender, agenda, metas, diário e as fotos do que ela fez. */
export function HobbyPage({ hobby, onBack }: { hobby: Hobby; onBack: () => void }) {
  const update = useUpdate('hobbies')
  const inPeek = useInPeek()
  const [editing, setEditing] = useState(false)
  const [tab, setTab] = useState<HobbyTab>('diario')
  const today = todayISO()
  const patch = (p: Partial<Hobby>) => update.mutate({ id: hobby.id, patch: p })
  const month = minutesInMonth(hobby.journal, today.slice(0, 7))
  const ago = agoLabel(hobby.lastPracticed, today)

  const lastLog = [...hobby.journal].sort((a, b) => b.date.localeCompare(a.date))[0]
  const tabs: { id: HobbyTab; label: string }[] = [
    { id: 'diario', label: 'Diário' },
    { id: 'notas', label: 'Notas' },
    { id: 'fotos', label: 'Fotos' },
    { id: 'materiais', label: 'Materiais e wishlist' },
    { id: 'aprender', label: 'Aprender' },
    { id: 'ligacoes', label: 'Ligações' },
  ]
  return (
    <ItemPage color={hobby.pillar ? pillarVar(hobby.pillar) : `oklch(0.55 0.11 ${genreHue(hobby.name)})`} label={`Hobby: ${hobby.name}`}>
      <ShelfHero
        bc={hobby.pillar ? pillarVar(hobby.pillar) : `oklch(0.55 0.11 ${genreHue(hobby.name)})`}
        back={{ label: 'Hobbies', onClick: onBack }}
        kind={['Hobby', hobby.category, hobby.pillar ? PILLARS[hobby.pillar].name : null].filter(Boolean).join(' · ')}
        title={hobby.name}
        sub={hobby.description ? <span className="line-clamp-2">{hobby.description}</span> : undefined}
        media={<HobbyIcon h={hobby} size="xl" />}
        extra={
          (ago || month > 0 || hobby.startedOn || hobby.photos.length > 0) && (
            <div className="sh-chips">
              {ago && <span className="sh-chip">Última vez: {ago}</span>}
              {month > 0 && <span className="sh-chip">Este mês: {fmtMinutes(month)}</span>}
              {hobby.startedOn && <span className="sh-chip">Desde {dayMonth(hobby.startedOn)}/{hobby.startedOn.slice(0, 4)}</span>}
              {hobby.photos.length > 0 && <span className="sh-chip">{hobby.photos.length} {hobby.photos.length === 1 ? 'foto' : 'fotos'}</span>}
            </div>
          )
        }
        buttons={
          <>
            <select className="bk-status" aria-label="Status" value={hobby.status} onChange={(e) => patch(hobbyStatusPatch(hobby, e.target.value as HobbyStatus, today))}>
              {HOBBY_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {HOBBY_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
            <button type="button" className="bk-btn is-main" onClick={() => setTab('diario')}>
              Registrar o que fiz
            </button>
            <button type="button" className="bk-btn" onClick={() => setEditing(true)} data-edit>
              <Pencil aria-hidden /> Editar
            </button>
            <FavStar className="bk-fav" on={!!hobby.favorite} label={hobby.name} onChange={(favorite) => patch({ favorite })} />
          </>
        }
        peek={{
          media: <HobbyIcon h={hobby} size="xl" />,
          subtitle: null,
          info: {
          caps: (
            <>
              <HobbyStatusChip hobby={hobby} className="ph-cap is-main" />
              {hobby.category && <Capsule text={hobby.category} className="ph-cap" />}
            </>
          ),
          facts: [
            { k: 'Última vez', v: ago },
            { k: 'Da última vez', v: lastLog?.note || null },
            { k: 'Continuar com', v: lastLog?.next || null },
            { k: 'Este mês', v: month ? fmtMinutes(month) : null },
            { k: 'Comecei', v: hobby.startedOn ? dayMonth(hobby.startedOn) : null },
            { k: 'Fotos', v: hobby.photos.length ? String(hobby.photos.length) : null },
            { k: 'Materiais', v: materialsOf(hobby.materials).slice(0, 4).join(', ') || null },
          ],
          text: hobby.description,
        },
          actions: (
            <>
              <FavStar on={!!hobby.favorite} label={hobby.name} onChange={(favorite) => patch({ favorite })} />
              <Button size="sm" onClick={() => setEditing(true)} data-edit>
                <Pencil /> Editar
              </Button>
            </>
          ),
        }}
      />

      {hobby.cover && <Photo src={hobby.cover} alt={`Capa de ${hobby.name}`} className="hobby-cover-banner" />}
      <ItemTabs tabs={tabs} value={tab} onChange={setTab} label="Partes do hobby" />

      <ItemBody
        main={
          <>
            {tab === 'ligacoes' && (
              <Panel title="Ligações">
              <LinksPanel me={{ type: 'hobby', id: hobby.id }} name="este hobby" />
            </Panel>
            )}
            {tab === 'diario' && <Journal hobby={hobby} patch={patch} today={today} />}
            {tab === 'fotos' && <Photos hobby={hobby} patch={patch} today={today} />}
            {tab === 'materiais' && (
              <>
                <section className="card flex flex-col gap-2" aria-label="Materiais">
                  <TagInput label="Materiais" values={materialsOf(hobby.materials)} onChange={(v) => patch({ materials: materialsToText(v) })} max={80} maxLength={200} placeholder="+ material e Enter" />
                  <MaterialsToBuy hobby={hobby} />
                </section>
                <Wishlist hobby={hobby} />
              </>
            )}
            {tab === 'aprender' && <Learn hobby={hobby} patch={patch} />}
            {tab === 'notas' && <PrefNotes prefKey={`notas:hobby:${hobby.id}`} />}
          </>
        }
        side={
          <>
            <Panel title="Detalhes">
              <div className="flex flex-col gap-3">
                {inPeek && (
                  <select className="select-sm title-status self-start" aria-label="Status" value={hobby.status} onChange={(e) => patch(hobbyStatusPatch(hobby, e.target.value as HobbyStatus, today))}>
                    {HOBBY_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {HOBBY_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                )}
                <Props
                  rows={[
                    { k: 'Categoria', v: hobby.category },
                    { k: 'Pilar', v: hobby.pillar ? PILLARS[hobby.pillar].name : null },
                    { k: 'Desde', v: hobby.startedOn ? `${dayMonth(hobby.startedOn)}/${hobby.startedOn.slice(0, 4)}` : null },
                    { k: 'Fotos', v: hobby.photos.length ? String(hobby.photos.length) : null },
                  ]}
                />
                <CountsFor kind="hobby" refId={hobby.id} />
                <SpentHere me={{ type: 'hobby', id: hobby.id }} onAll={() => setTab('ligacoes')} />
              </div>
            </Panel>
            <Schedule hobby={hobby} patch={patch} />
          </>
        }
      />

      <HobbyDialog hobby={hobby} open={editing} onOpenChange={setEditing} />
    </ItemPage>
  )
}

/** Diário guiado: o que fez, o que aprendeu, como se sentiu, o tempo, a próxima coisa e uma foto. No jeito de escrever escolhido. */
function Journal({ hobby, patch, today }: { hobby: Hobby; patch: (p: Partial<Hobby>) => void; today: string }) {
  const [style, setStyle] = useWritingStyle()
  const [date, setDate] = useState(today)
  const [minutes, setMinutes] = useState('')
  const [note, setNote] = useState('')
  const [learned, setLearned] = useState('')
  const [feelings, setFeelings] = useState<string[]>([])
  const [next, setNext] = useState('')
  const [photo, setPhoto] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const pick = async (f: File | undefined) => {
    if (!f) return
    setBusy(true)
    setError(null)
    try {
      setPhoto(await uploadPhoto(f, 'hobbies'))
    } catch (e) {
      setError(e instanceof MediaError ? e.message : 'Não deu para enviar a foto.')
    }
    setBusy(false)
    if (input.current) input.current.value = ''
  }
  const empty = !minutes.trim() && !note.trim() && !learned.trim() && !feelings.length && !next.trim() && !photo
  const add = (e: React.FormEvent) => {
    e.preventDefault()
    if (!date) return
    const m = minutes.trim() ? Math.min(1440, Number(minutes)) : null
    const entry: HobbyLog = { id: sid(), date, minutes: m, note: note.trim() || undefined, learned: learned.trim() || undefined, feelings: feelings.length ? feelings : undefined, next: next.trim() || undefined, photo: photo ?? undefined }
    const p = logPractice(hobby, entry, today)
    // a foto do dia entra também nas fotos do hobby (a evolução)
    if (photo) p.photos = [...hobby.photos, { id: sid(), ref: photo, date, caption: note.trim().slice(0, 300) || undefined }]
    patch(p)
    setMinutes('')
    setNote('')
    setLearned('')
    setFeelings([])
    setNext('')
    setPhoto(null)
    setDate(today)
  }
  const rows = logsInOrder(hobby.journal)
  const lastNext = rows.find((l) => l.next)?.next
  return (
    <section className="card flex flex-col gap-3" aria-label="Diário">
      <div className="flex flex-wrap items-center gap-2">
        <span className="lab">Diário</span>
        <span className="ml-auto">
          <WritingStyleToggle value={style} onChange={setStyle} />
        </span>
      </div>
      {lastNext && (
        <p className="m-0 text-sm">
          <b>Da última vez você quis tentar:</b> {lastNext}
        </p>
      )}
      <form onSubmit={add} className="flex flex-col gap-3">
        <WritingArea style={style} label="Anotar um dia">
          <WriteQ kicker="Diário · 1" title="O que você fez hoje?" htmlFor={`hj-fez-${hobby.id}`}>
            <textarea id={`hj-fez-${hobby.id}`} value={note} maxLength={2000} placeholder="Escreva aqui…" onChange={(e) => setNote(e.target.value)} />
          </WriteQ>
          <WriteQ kicker="Diário · 2" title="O que aprendeu? O que foi difícil?" htmlFor={`hj-apr-${hobby.id}`}>
            <textarea id={`hj-apr-${hobby.id}`} value={learned} maxLength={2000} placeholder="Escreva aqui…" onChange={(e) => setLearned(e.target.value)} />
          </WriteQ>
          <WriteQ kicker="Diário · 3" title="Como se sentiu?">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Como se sentiu?">
              {HOBBY_FEELINGS.map((f) => (
                <button key={f} type="button" className="chip" aria-pressed={feelings.includes(f)} onClick={() => setFeelings((c) => (c.includes(f) ? c.filter((x) => x !== f) : [...c, f]))}>
                  {f}
                </button>
              ))}
            </div>
          </WriteQ>
          <WriteQ kicker="Diário · 4" title="Quando e quanto tempo?">
            <div className="flex flex-wrap items-center gap-2">
              <input className="input input-sm" type="date" aria-label="Dia da prática" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
              <input className="input input-sm w-20" inputMode="numeric" placeholder="min" aria-label="Minutos de prática" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, '').slice(0, 4))} />
              <span className="text-xs text-muted">minutos</span>
            </div>
          </WriteQ>
          <WriteQ kicker="Diário · 5" title="Próxima coisa para tentar" htmlFor={`hj-prox-${hobby.id}`}>
            <input id={`hj-prox-${hobby.id}`} value={next} maxLength={500} placeholder="ex.: misturar verde com marrom" onChange={(e) => setNext(e.target.value)} />
          </WriteQ>
          <WriteQ kicker="Diário · 6" title="Foto do que fez">
            <div className="flex flex-wrap items-center gap-2">
              {photo && <Photo src={photo} alt="Foto do dia" className="hobby-log-photo" />}
              <Button size="sm" variant="secondary" onClick={() => input.current?.click()} disabled={busy}>
                <ImagePlus /> {busy ? 'Enviando…' : photo ? 'Trocar a foto' : 'Pôr uma foto'}
              </Button>
              <CropButton src={photo} folder="hobbies" className="btn btn-ghost btn-sm" onDone={setPhoto} />
              {photo && (
                <Button size="sm" variant="ghost" onClick={() => (void deletePhoto(photo), setPhoto(null))}>
                  Tirar
                </Button>
              )}
              <input ref={input} type="file" accept="image/*" hidden aria-label="Foto do dia no diário" onChange={(e) => void pick(e.target.files?.[0])} />
            </div>
          </WriteQ>
        </WritingArea>
        {error && (
          <p role="alert" className="m-0 text-xs text-[color:var(--v-status-atrasado)]">
            {error}
          </p>
        )}
        <Button size="sm" type="submit" className="self-end" disabled={empty}>
          Anotar o dia
        </Button>
      </form>
      {rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">Anote os dias em que praticou. Anotar passa o hobby para Praticando e conta para as metas ligadas a ele.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="Dias de prática">
          {rows.map((l) => (
            <li key={l.id} className="hobby-log">
              <div className="flex flex-wrap items-center gap-2">
                <b className="text-sm">{dayMonth(l.date)}</b>
                {l.minutes ? <span className="text-xs font-semibold text-muted">{fmtMinutes(l.minutes)}</span> : null}
                {(l.feelings ?? []).map((f) => (
                  <span key={f} className="tag">
                    {f}
                  </span>
                ))}
                <button type="button" className="icon-btn icon-btn-sm ml-auto" aria-label={`Tirar o dia ${dayMonth(l.date)}`} onClick={() => patch(removePractice(hobby, l.id))}>
                  ×
                </button>
              </div>
              <div className="flex gap-2">
                {l.photo && <Photo src={l.photo} alt="" className="hobby-log-photo" />}
                <div className="flex min-w-0 flex-col gap-0.5 text-sm">
                  {l.note && <span>“{l.note}”</span>}
                  {l.learned && <span className="text-muted">Aprendi: {l.learned}</span>}
                  {l.next && <span className="text-muted">Próxima: {l.next}</span>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Fotos do que ela fez, em ordem de data (a evolução). Cada uma tem data e legenda e pode virar a capa. */
function Photos({ hobby, patch, today }: { hobby: Hobby; patch: (p: Partial<Hobby>) => void; today: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<HobbyPhoto | null>(null)
  const list = photosInOrder(hobby.photos)
  const max = 60
  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    setError(null)
    const added: HobbyPhoto[] = []
    for (const f of [...files].slice(0, max - hobby.photos.length)) {
      try {
        added.push({ id: sid(), ref: await uploadPhoto(f, 'hobbies'), date: today })
      } catch (e) {
        setError(e instanceof MediaError ? e.message : 'Não deu para enviar a foto.')
      }
    }
    if (added.length) patch({ photos: [...hobby.photos, ...added] })
    setBusy(false)
    if (input.current) input.current.value = ''
    if (added.length === 1) setOpen(added[0]!)
  }
  return (
    <section className="card flex flex-col gap-2.5" aria-label="Fotos do que você fez">
      <span className="lab">Fotos do que você fez</span>
      <ul className="hobby-photos" aria-label="Fotos">
        {list.map((p, i) => (
          <li key={p.id}>
            <button type="button" className={hobby.cover === p.ref ? 'hobby-photo is-cover' : 'hobby-photo'} onClick={() => setOpen(p)} aria-label={`Foto ${i + 1}${p.date ? ` de ${dayMonth(p.date)}` : ''}${p.caption ? `: ${p.caption}` : ''}`}>
              <Photo src={p.ref} alt="" />
              <span className="hobby-photo-cap">
                {p.date ? dayMonth(p.date) : ''}
                {p.caption ? ` · ${p.caption}` : ''}
              </span>
            </button>
          </li>
        ))}
        {hobby.photos.length < max && (
          <li>
            <button type="button" className="photo-add hobby-photo-add" onClick={() => input.current?.click()} disabled={busy}>
              <ImagePlus className="h-5 w-5" aria-hidden />
              {busy ? 'Enviando…' : '+ foto'}
            </button>
          </li>
        )}
      </ul>
      <input ref={input} type="file" accept="image/*" multiple hidden aria-label="Enviar fotos do hobby" onChange={(e) => void pick(e.target.files)} />
      {error && (
        <p role="alert" className="m-0 text-xs text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <p className="m-0 text-xs text-muted">Cada foto tem data e legenda. Ficam em ordem, para você ver a evolução, e uma pode ser a capa.</p>
      <PhotoDialog hobby={hobby} photo={open} onClose={() => setOpen(null)} patch={patch} />
    </section>
  )
}

function PhotoDialog({ hobby, photo, onClose, patch }: { hobby: Hobby; photo: HobbyPhoto | null; onClose: () => void; patch: (p: Partial<Hobby>) => void }) {
  return (
    <Dialog open={!!photo} onOpenChange={(o) => !o && onClose()} title="Foto" eyebrow={hobby.name}>
      {photo && <PhotoForm key={photo.id} hobby={hobby} photo={photo} onDone={onClose} patch={patch} />}
    </Dialog>
  )
}

function PhotoForm({ hobby, photo, onDone, patch }: { hobby: Hobby; photo: HobbyPhoto; onDone: () => void; patch: (p: Partial<Hobby>) => void }) {
  const [date, setDate] = useState(photo.date ?? '')
  const [caption, setCaption] = useState(photo.caption ?? '')
  const isCover = hobby.cover === photo.ref
  const photos = () => hobby.photos.map((p) => (p.id === photo.id ? { ...p, date: date || null, caption: caption.trim() || undefined } : p))
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    patch({ photos: photos() })
    onDone()
  }
  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <Photo src={photo.ref} alt={caption || 'Foto do hobby'} className="hobby-photo-big" />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <TextField label="Legenda" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={300} placeholder="ex.: primeira rosa" />
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="ghost"
          className="mr-auto"
          onClick={() => {
            patch({ photos: hobby.photos.filter((p) => p.id !== photo.id), ...(isCover ? { cover: null } : {}) })
            void deletePhoto(photo.ref)
            onDone()
          }}
        >
          Tirar a foto
        </Button>
        <CropButton
          src={photo.ref}
          folder="hobbies"
          className="btn btn-secondary btn-md"
          onDone={(ref) => {
            patch({ photos: photos().map((p) => (p.id === photo.id ? { ...p, ref } : p)), ...(isCover ? { cover: ref } : {}) })
            onDone()
          }}
        />
        <Button variant="secondary" onClick={() => (patch({ photos: photos(), cover: isCover ? null : photo.ref }), onDone())}>
          {isCover ? 'Deixar de ser a capa' : 'Usar como capa'}
        </Button>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}

/** Wishlist do hobby: o que ela quer comprar para ele. Fica na Wishlist com a área do hobby; tocar abre a mini página do item. */
function Wishlist({ hobby }: { hobby: Hobby }) {
  const area = hobbyWishArea(hobby.id)
  const items = (useCollection('wishlist_items').data ?? []).filter((w) => w.area === area).sort((a, b) => a.position - b.position)
  const insert = useInsert('wishlist_items')
  const update = useUpdate('wishlist_items')
  const [text, setText] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const t = text.trim()
    if (!t) return
    insert.mutate({ title: t, area, status: 'quero', position: Date.now() })
    setText('')
  }
  return (
    <section className="card flex flex-col gap-2" aria-label="Wishlist do hobby">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="lab">Wishlist</span>
        <Link to="/pilares/financas/wishlist" className="ml-auto text-xs font-semibold text-brand">
          ver na Wishlist ›
        </Link>
      </div>
      {items.length === 0 && <p className="m-0 text-sm text-muted">O que você quer comprar para este hobby. Fica guardado também na Wishlist.</p>}
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {items.map((w) => (
          <li key={w.id} className="ep">
            <input type="checkbox" className="ep-check" checked={w.status === 'comprado'} aria-label={`Comprei ${w.title}`} onChange={(e) => {
                update.mutate({ id: w.id, patch: { status: e.target.checked ? 'comprado' : 'quero' } })
                if (e.target.checked) offerExpense(`${w.title}: comprado.`, { description: [w.title, w.store].filter(Boolean).join(' · '), amount: w.price, kind: 'compras', from: { type: 'desejo', id: w.id } })
              }} />
            <button type="button" className={w.status === 'comprado' ? 'wish-row-title is-done' : 'wish-row-title'} onClick={() => setOpenId(w.id)}>
              {w.title}
            </button>
            {w.status === 'pesquisando' && <span className="tag">pesquisando</span>}
            {w.price != null && <span className="text-xs font-semibold text-muted">{priceLabel(w.price)}</span>}
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="flex items-center gap-1.5">
        <input className="input input-sm min-w-0 flex-1" placeholder="ex.: pincel chato 1/2”" aria-label="Item da wishlist do hobby" maxLength={200} value={text} onChange={(e) => setText(e.target.value)} />
        <Button size="sm" variant="secondary" type="submit" disabled={!text.trim()}>
          Adicionar
        </Button>
      </form>
      <WishItemDialog itemId={openId} onClose={() => setOpenId(null)} />
    </section>
  )
}

/** Links para aprender (cursos, vídeos, tutoriais). */
function Learn({ hobby, patch }: { hobby: Hobby; patch: (p: Partial<Hobby>) => void }) {
  const links = hobby.links.filter((l) => l.kind === 'aprender')
  const [label, setLabel] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const add = (e: React.FormEvent) => {
    e.preventDefault()
    const u = url.trim()
    if (!/^https?:\/\//i.test(u)) return setError('O link precisa começar com http:// ou https://')
    const l: HobbyLink = { id: sid(), kind: 'aprender', label: label.trim(), url: u }
    patch({ links: [...hobby.links, l] })
    setLabel('')
    setUrl('')
    setError(null)
  }
  return (
    <section className="card flex flex-col gap-2" aria-label="Aprender">
      <span className="lab">Aprender</span>
      {links.length === 0 && <p className="m-0 text-sm text-muted">Links de cursos, vídeos e tutoriais. Para referências visuais, use as Inspirações.</p>}
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {links.map((l) => (
          <li key={l.id} className="ep">
            <a href={l.url} target="_blank" rel="noreferrer noopener" className="min-w-0 flex-1 truncate text-sm text-brand">
              {l.label || l.url.replace(/^https?:\/\/(www\.)?/, '')}
            </a>
            <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar o link ${l.label || l.url}`} onClick={() => patch({ links: hobby.links.filter((x) => x.id !== l.id) })}>
              ×
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="flex flex-wrap items-center gap-1.5">
        <input className="input input-sm w-40" placeholder="nome (opcional)" aria-label="Nome do link" maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} />
        <input className="input input-sm min-w-0 flex-1" inputMode="url" placeholder="https://" aria-label="Link para aprender" maxLength={2000} value={url} onChange={(e) => setUrl(e.target.value)} />
        <Button size="sm" variant="secondary" type="submit" disabled={!url.trim()}>
          Adicionar
        </Button>
      </form>
      {error && (
        <p role="alert" className="m-0 text-xs text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <Link to="/inspiracoes" className="self-start text-xs text-brand">
        ver Inspirações ›
      </Link>
    </section>
  )
}

/** Na rotina: as práticas marcadas no Calendário (pode repetir toda semana). */
function Schedule({ hobby, patch }: { hobby: Hobby; patch: (p: Partial<Hobby>) => void }) {
  const events = useCollection('events').data ?? []
  const removeEvent = useRemove('events')
  const [open, setOpen] = useState(false)
  const marks = hobby.links.filter((l) => l.kind === 'agenda').map((l) => ({ l, e: events.find((e) => e.id === l.eventId) })).filter((x) => !!x.e)
  const timeOf = (e: (typeof events)[number]) => (e.startTime ? `${formatHM(e.startTime)}${e.endTime ? `–${formatHM(e.endTime)}` : ''}` : 'dia todo')
  return (
    <section className="card flex flex-col gap-2" aria-label="Na rotina">
      <span className="lab">Na rotina</span>
      {marks.length === 0 && <p className="m-0 text-sm text-muted">Marque quando praticar: um dia só, dias da semana, a cada N dias ou todo mês. Aparece no Calendário.</p>}
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {marks.map(({ l, e }) => (
          <li key={l.id} className="ep">
            <span className="min-w-0 flex-1 text-sm">
              {e!.recurrence ? (describeRuleLong(e!.recurrence, e!.date) ?? dayMonth(e!.date)) : dayMonth(e!.date)} · {timeOf(e!)}
            </span>
            <button
              type="button"
              className="icon-btn icon-btn-sm"
              aria-label="Tirar do Calendário"
              onClick={() => {
                removeEvent.mutate(e!, 'Prática tirada do Calendário')
                patch({ links: hobby.links.filter((x) => x.id !== l.id) })
              }}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <Button size="sm" variant="secondary" className="self-start" onClick={() => setOpen(true)}>
        <CalendarPlus /> Pôr no Calendário
      </Button>
      <p className="m-0 text-xs text-muted">
        Quer uma meta, como “Desenhar 30 dias”?{' '}
        <Link to="/metas-e-projetos" className="text-brand">
          Crie em Metas
        </Link>{' '}
        com “Dias praticando um hobby”.
      </p>
      <ScheduleDialog open={open} onOpenChange={setOpen} title={`Hobby: ${hobby.name}`} notes="Hobbies" eyebrow="Hobbies" repeat onCreated={(eventId) => patch({ links: [...hobby.links, { id: sid(), kind: 'agenda', label: '', url: '', eventId }] })} />
    </section>
  )
}

