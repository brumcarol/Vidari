import { useRef, useState } from 'react'
import { Button, Dialog, Segmented, TextArea, TextField, Toggle } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import { renamedAuthor } from '@/domain/artists'
import { deletePhoto } from '@/data/media'
import type { MusicArtist } from '@/domain/entities'
import { ARTIST_COLOR, ARTIST_KINDS } from '@/domain/artists'
import { AndOpenButton, FlowAnother, useCreateFlow } from '../common/createFlow'
import { GenrePicker, PosterField, StarInput } from '../watch/parts'

export function ArtistDialog({ artist, open, onOpenChange }: { artist: MusicArtist | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog side open={open} onOpenChange={onOpenChange} title={artist ? artist.name : 'Novo artista'} eyebrow="Artista" accent={ARTIST_COLOR}>
      {open && <ArtistForm key={artist?.id ?? 'novo'} artist={artist} onDone={() => onOpenChange(false)} />}
    </Dialog>
  )
}

function ArtistForm({ artist: a, onDone }: { artist: MusicArtist | null; onDone: () => void }) {
  const flow = useCreateFlow('artista')
  const insert = useInsert('music_artists')
  const update = useUpdate('music_artists')
  const tracks = useCollection('music_tracks').data ?? []
  const albums = useCollection('music_albums').data ?? []
  const updateTrack = useUpdate('music_tracks')
  const updateAlbum = useUpdate('music_albums')
  const remove = useRemove('music_artists')
  const uploaded = useRef<string[]>([])
  const [name, setName] = useState(a?.name ?? '')
  const [kind, setKind] = useState<NonNullable<MusicArtist['kind']> | ''>(a ? (a.kind ?? '') : 'banda')
  const [photo, setPhoto] = useState<string | null>(a?.photo ?? null)
  const [genreIds, setGenreIds] = useState<string[]>(a?.genreIds ?? [])
  const [country, setCountry] = useState(a?.country ?? '')
  const [since, setSince] = useState(a?.since ?? '')
  const [url, setUrl] = useState(a?.url ?? '')
  const [notes, setNotes] = useState(a?.notes ?? '')
  const [rating, setRating] = useState<number | null>(a?.rating ?? null)
  const [favorite, setFavorite] = useState(a?.favorite ?? false)
  const [error, setError] = useState<string | null>(null)
  const cancel = () => {
    for (const r of uploaded.current) void deletePhoto(r)
    onDone()
  }
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return setError('Escreva o nome.')
        if (url.trim() && !/^https?:\/\/\S+$/i.test(url.trim())) return setError('O link precisa começar com https://')
        if (a?.photo && a.photo !== photo) void deletePhoto(a.photo)
        const data = { name: name.trim(), kind: kind || null, photo, genreIds, country: country.trim() || null, since: since.trim() || null, url: url.trim() || null, notes: notes.trim() || null, rating, favorite }
        if (!a) return flow.after(insert.mutate({ ...data, members: [], shows: [], position: Date.now() }), onDone, 'Artista cadastrado')
        update.mutate({ id: a.id, patch: data })
        // a música e o álbum guardam o nome do artista: mudar aqui muda lá também (31/12)
        if (data.name !== a.name) {
          for (const x of tracks) if (x.artist && renamedAuthor(x.artist, a.name, data.name) !== x.artist) updateTrack.mutate({ id: x.id, patch: { artist: renamedAuthor(x.artist, a.name, data.name) } })
          for (const x of albums) if (x.artist && renamedAuthor(x.artist, a.name, data.name) !== x.artist) updateAlbum.mutate({ id: x.id, patch: { artist: renamedAuthor(x.artist, a.name, data.name) } })
        }
        onDone()
      }}
    >
      <TextField label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} required autoFocus={!a} />
      <Segmented label="Tipo" value={kind} onChange={setKind} options={ARTIST_KINDS.map(({ value, label }) => ({ value, label }))} />
      <PosterField label="Foto" value={photo} onChange={setPhoto} folder="artistas" onUploaded={(r) => uploaded.current.push(r)} />
      <GenrePicker kind="musica" value={genreIds} onChange={setGenreIds} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="País" value={country} onChange={(e) => setCountry(e.target.value)} maxLength={80} />
        <TextField label="Ouço desde" value={since} onChange={(e) => setSince(e.target.value)} maxLength={80} placeholder="ex.: 2015" />
      </div>
      <TextField label="Link para ouvir" value={url} onChange={(e) => setUrl(e.target.value)} maxLength={2000} placeholder="https://open.spotify.com/artist/…" />
      <TextArea label="Por que eu gosto" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={20000} />
      <StarInput value={rating} onChange={setRating} />
      <Toggle checked={favorite} onChange={setFavorite} label="Favorito" />
      {error && (
        <p role="alert" className="m-0 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {a && (
          <Button variant="ghost" className="mr-auto" onClick={() => (remove.mutate(a, 'Artista excluído'), onDone())}>
            Excluir
          </Button>
        )}
        {!a && <FlowAnother flow={flow} />}
        <Button variant="secondary" onClick={cancel}>
          Cancelar
        </Button>
        {!a && <AndOpenButton flow={flow} />}
        <Button type="submit">{a ? 'Salvar' : 'Criar'}</Button>
      </div>
    </form>
  )
}
