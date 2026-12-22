import { useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button, CreateFoot, Dialog, FormMore, FormTwo, TextArea, TextField, PillGroup } from '@/design-system/components'
import { useCreateFlow } from '../common/createFlow'
import { useInsert, useRemove, useUpdate } from '@/data/hooks'
import { deletePhoto } from '@/data/media'
import { PLACE_AGAIN, PLACE_AGAIN_LABELS, type Place, type PlaceLink, type PlaceReview } from '@/domain/entities'
import { type PlaceState } from '@/domain/places'
import { newId } from '@/lib/id'
import { todayISO } from '@/lib/format'
import { PhotoField } from './PhotoField'
import { visitLabel } from './visit'

/** Mini página do lugar: tudo o que é útil antes e depois de ir. */
export function PlaceDialog({ place, state, creating, kinds, cities, onOpenChange, onSchedule }: { place: Place | null; state: PlaceState | null; creating: boolean; kinds: string[]; cities: string[]; onOpenChange: (o: boolean) => void; onSchedule: (p: Place) => void }) {
  const open = !!place || creating
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={place ? place.name : 'Novo lugar'} eyebrow={place ? 'Explorar · lugar' : 'Explorar · novo lugar'}>
      {open && <Form key={place?.id ?? 'novo'} place={place} state={state} kinds={kinds} cities={cities} onDone={() => onOpenChange(false)} onSchedule={onSchedule} />}
    </Dialog>
  )
}

const http = (u: string) => !u || /^https?:\/\//i.test(u)

function Form({ place, state, kinds, cities, onDone, onSchedule }: { place: Place | null; state: PlaceState | null; kinds: string[]; cities: string[]; onDone: () => void; onSchedule: (p: Place) => void }) {
  const flow = useCreateFlow('lugar')
  const insert = useInsert('places')
  const update = useUpdate('places')
  const remove = useRemove('places')
  const original = [place?.photo, ...(place?.photos ?? [])].filter((x): x is string => !!x)
  const uploaded = useRef<string[]>([])
  const [name, setName] = useState(place?.name ?? '')
  const [kind, setKind] = useState(place?.kind ?? '')
  const [city, setCity] = useState(place?.city ?? '')
  const [address, setAddress] = useState(place?.address ?? '')
  const [mapUrl, setMapUrl] = useState(place?.mapUrl ?? '')
  const [photos, setPhotos] = useState<string[]>(original)
  const [hours, setHours] = useState(place?.hours ?? '')
  const [price, setPrice] = useState(place?.price ?? '')
  const [bestTime, setBestTime] = useState(place?.bestTime ?? '')
  const [withWhom, setWithWhom] = useState(place?.withWhom ?? '')
  const [tags, setTags] = useState((place?.tags ?? []).join(', '))
  const [links, setLinks] = useState<PlaceLink[]>(place?.links ?? [])
  const [notes, setNotes] = useState(place?.notes ?? '')
  const [description, setDescription] = useState(place?.description ?? '')
  const [visited, setVisited] = useState(state?.status === 'visitado')
  const [visitedOn, setVisitedOn] = useState(place?.visitedOn ?? state?.visit?.date ?? todayISO())
  const [rating, setRating] = useState(place?.rating ?? 0)
  const [review, setReview] = useState<PlaceReview>(place?.review ?? {})
  const [error, setError] = useState<string | null>(null)

  const cancel = () => {
    for (const r of uploaded.current) void deletePhoto(r)
    onDone()
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Dê um nome ao lugar.')
    if (!http(mapUrl.trim())) return setError('O link do mapa precisa começar com http:// ou https://')
    const cleanLinks = links.map((l) => ({ ...l, label: l.label.trim(), url: l.url.trim() })).filter((l) => l.url)
    if (cleanLinks.some((l) => !http(l.url))) return setError('Os links precisam começar com http:// ou https://')
    const data = {
      name: n,
      kind: kind.trim() || null,
      city: city.trim() || null,
      address: address.trim() || null,
      mapUrl: mapUrl.trim() || null,
      photo: photos[0] ?? null,
      photos: photos.slice(1),
      hours: hours.trim() || null,
      price: price.trim() || null,
      bestTime: bestTime.trim() || null,
      withWhom: withWhom.trim() || null,
      tags: [...new Set(tags.split(',').map((t) => t.trim()).filter(Boolean))].slice(0, 30),
      links: cleanLinks,
      notes: notes.trim() || null,
      description: description.trim() || null,
      status: visited ? ('visitado' as const) : state?.visit ? ('planejado' as const) : ('quero' as const),
      visitedOn: visited ? visitedOn || todayISO() : null,
      rating: visited && rating ? rating : null,
      review: visited ? review : {},
    }
    for (const r of original) if (!photos.includes(r)) void deletePhoto(r)
    if (place) {
      update.mutate({ id: place.id, patch: data })
      return onDone()
    }
    flow.after(insert.mutate({ ...data, position: Date.now() }), onDone, 'Lugar criado')
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <TextField label="Nome do lugar" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} autoFocus={!place} required />
      <PhotoField label="Fotos" value={photos} onChange={setPhotos} folder="lugares" onUploaded={(r) => uploaded.current.push(r)} />
      <FormTwo>
        <TextField label="Tipo" value={kind} onChange={(e) => setKind(e.target.value)} maxLength={60} list="place-kinds" placeholder="ex.: Café, Museu, Natureza" />
        <TextField label="Cidade" value={city} onChange={(e) => setCity(e.target.value)} maxLength={120} list="place-cities" placeholder="ex.: São Paulo" />
      </FormTwo>
      {kinds.length > 0 && !kind && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipos que você já usou">
          {kinds.slice(0, 6).map((k) => (
            <button key={k} type="button" className="chip chip-sm" onClick={() => setKind(k)}>
              {k}
            </button>
          ))}
        </div>
      )}
      <datalist id="place-kinds">{kinds.map((k) => <option key={k} value={k} />)}</datalist>
      <datalist id="place-cities">{cities.map((k) => <option key={k} value={k} />)}</datalist>
      <TextField label="Endereço" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={400} placeholder="rua, número" hint="O botão “abrir no mapa” procura por este endereço." />
      <TextArea label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={4000} rows={2} placeholder="O que é o lugar, com as suas palavras." />

      <FormMore title="Mais detalhes" hint="link do mapa, funcionamento, preço, melhor época, com quem, etiquetas, links" open={!!place && !!(mapUrl || hours || price || bestTime || withWhom || tags || links.length || notes)}>
        <TextField label="Link do mapa" type="url" value={mapUrl} onChange={(e) => setMapUrl(e.target.value)} maxLength={2000} placeholder="https://" hint="Opcional: cole o link do Google Maps ou outro." />
        <FormTwo>
          <TextField label="Funcionamento" value={hours} onChange={(e) => setHours(e.target.value)} maxLength={300} placeholder="ex.: ter a dom, 10h–18h" />
          <TextField label="Preço" value={price} onChange={(e) => setPrice(e.target.value)} maxLength={200} placeholder="ex.: R$ 30 · grátis às terças" />
          <TextField label="Melhor época ou horário" value={bestTime} onChange={(e) => setBestTime(e.target.value)} maxLength={300} />
          <TextField label="Com quem" value={withWhom} onChange={(e) => setWithWhom(e.target.value)} maxLength={200} />
        </FormTwo>
        <TextField label="Etiquetas" value={tags} onChange={(e) => setTags(e.target.value)} hint="Separe com vírgula, ex.: ótimo de manhã, dia inteiro" />
        <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
          <legend className="field-label mb-1">Links (site, Instagram…)</legend>
          {links.map((l, i) => (
            <div key={l.id} className="flex flex-wrap items-center gap-2">
              <input className="input w-32" aria-label={`Nome do link ${i + 1}`} placeholder="ex.: site" value={l.label} maxLength={80} onChange={(e) => setLinks(links.map((x) => (x.id === l.id ? { ...x, label: e.target.value } : x)))} />
              <input className="input min-w-0 flex-1" type="url" aria-label={`Endereço do link ${i + 1}`} placeholder="https://" value={l.url} maxLength={2000} onChange={(e) => setLinks(links.map((x) => (x.id === l.id ? { ...x, url: e.target.value } : x)))} />
              <button type="button" className="icon-btn" aria-label={`Tirar o link ${i + 1}`} onClick={() => setLinks(links.filter((x) => x.id !== l.id))}>
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
          <Button variant="ghost" size="sm" className="self-start" onClick={() => setLinks([...links, { id: newId().slice(0, 8), label: '', url: '' }])}>
            <Plus /> Link
          </Button>
        </fieldset>
        <TextArea label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} />
      </FormMore>

      {place && (
        <div className="place-visit-box">
          <span className="field-label">Visita</span>
          {state?.visit ? (
            <span className="text-sm">
              {visitLabel(state.visit)} · no Calendário (Mensal, Semanal e Diária)
            </span>
          ) : (
            <span className="text-sm text-muted">Nenhuma visita marcada.</span>
          )}
          {!visited && (
            <Button variant="secondary" size="sm" className="self-start" onClick={() => onSchedule(place)}>
              {state?.visit ? 'Mudar a data' : 'Agendar visita'}
            </Button>
          )}
        </div>
      )}

      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={visited} onChange={(e) => setVisited(e.target.checked)} /> Já visitei
      </label>
      {visited && (
        <fieldset className="m-0 flex flex-col gap-3 rounded-xl border border-line p-3">
          <legend className="field-label px-1">Depois de ir</legend>
          <TextField label="Quando fui" type="date" value={visitedOn} onChange={(e) => setVisitedOn(e.target.value)} />
          <div className="field">
            <span className="field-label">Nota</span>
            <div className="flex items-center gap-1" role="group" aria-label="Nota">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" className={n <= rating ? 'star-btn is-on' : 'star-btn'} aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}`} aria-pressed={n === rating} onClick={() => setRating(n === rating ? 0 : n)}>
                  ★
                </button>
              ))}
            </div>
          </div>
          <TextField label="O que mais gostei" value={review.liked ?? ''} onChange={(e) => setReview({ ...review, liked: e.target.value })} maxLength={4000} />
          <PillGroup active={review.again} className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Voltaria?">
            <span className="mr-1 text-xs font-semibold text-muted">Voltaria?</span>
            {PLACE_AGAIN.map((a) => (
              <button key={a} type="button" className="chip" aria-pressed={review.again === a} onClick={() => setReview({ ...review, again: review.again === a ? undefined : a })}>
                {PLACE_AGAIN_LABELS[a]}
              </button>
            ))}
          </PillGroup>
          <TextArea label="Como foi" value={review.text ?? ''} onChange={(e) => setReview({ ...review, text: e.target.value })} maxLength={20000} />
          <p className="m-0 text-xs text-muted">As fotos que você tirou podem ir junto em “Fotos”, lá em cima.</p>
        </fieldset>
      )}

      {error && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
      <CreateFoot
        creating={!place}
        submitLabel={place ? 'Salvar' : 'Criar lugar'}
        onCancel={cancel}
        onDelete={place ? () => (remove.mutate(place, 'Lugar excluído'), onDone()) : undefined}
        onAndOpen={() => (flow.andOpen.current = true)}
        another={flow.ctx?.another}
        onAnother={flow.ctx?.setAnother}
      />
    </form>
  )
}
