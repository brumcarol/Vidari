import { useMemo, useState } from 'react'
import { Plus, Search, X } from 'lucide-react'
import { useCollection } from '@/data/hooks'
import { Button } from '@/design-system/components'
import { fold } from '@/lib/search'
import { Photo } from '../explore/PhotoField'

const EMPTY: never[] = []
type Thing = { name: string; sub: string; cover?: string | null }

/** O que ela tem no app para escolher: músicas e álbuns, ou filmes, séries e livros. */
function useThings(kind: 'musica' | 'midia'): Thing[] {
  const tracks = useCollection('music_tracks').data ?? EMPTY
  const albums = useCollection('music_albums').data ?? EMPTY
  const titles = useCollection('titles').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  return useMemo(() => {
    const all: (Thing & { gone?: unknown })[] =
      kind === 'musica'
        ? [...tracks.map((t) => ({ name: t.title, sub: ['música', t.artist].filter(Boolean).join(' · '), cover: albums.find((a) => a.id === t.albumId)?.cover, gone: t.deletedAt })), ...albums.map((a) => ({ name: a.title, sub: ['álbum', a.artist].filter(Boolean).join(' · '), cover: a.cover, gone: a.deletedAt }))]
        : [...titles.map((t) => ({ name: t.title, sub: t.kind === 'serie' ? 'série' : 'filme', cover: t.poster, gone: t.deletedAt })), ...books.map((b) => ({ name: b.title, sub: ['livro', b.author].filter(Boolean).join(' · '), cover: b.cover, gone: b.deletedAt }))]
    return all.filter((x) => !x.gone).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }, [kind, tracks, albums, titles, books])
}

/** Escolher entre o que ela tem no app (28/12); o que ainda não está pode ser escrito e fica como texto. */
export function PickNames({ label, kind, value, onChange, max }: { label: string; kind: 'musica' | 'midia'; value: string[]; onChange: (v: string[]) => void; max: number }) {
  const things = useThings(kind)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const has = (n: string) => value.some((v) => fold(v) === fold(n))
  const toggle = (n: string) => onChange(has(n) ? value.filter((v) => fold(v) !== fold(n)) : [...value, n.slice(0, 200)].slice(0, max))
  const shown = things.filter((t) => !q.trim() || fold(`${t.name} ${t.sub}`).includes(fold(q.trim())))
  const typed = q.trim()
  const add = () => {
    if (typed && !has(typed)) toggle(typed)
    setQ('')
  }
  return (
    <div className="flex flex-col gap-1.5" role="group" aria-label={label}>
      <span className="field-label">{label}</span>
      {value.length > 0 && (
        <ul className="gn-chips" aria-label={`${label}: escolhidos`}>
          {value.map((n) => (
            <li key={n} className="gn-chip">
              {n}
              <button type="button" className="gn-chip-x" aria-label={`Tirar ${n}`} onClick={() => toggle(n)}>
                <X aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!open ? (
        <button type="button" className="music-add" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden /> Escolher no app
        </button>
      ) : (
        <div className="flex flex-col gap-2 rounded-xl border border-[color:var(--v-line)] p-2">
          <label className="inspo-search">
            <Search className="h-4 w-4 text-muted" aria-hidden />
            <input
              type="search"
              aria-label={`Buscar: ${label}`}
              placeholder="Buscar no app ou escrever outro"
              value={q}
              maxLength={200}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                add()
              }}
            />
          </label>
          {typed && !things.some((t) => fold(t.name) === fold(typed)) && !has(typed) && (
            <button type="button" className="music-add" onClick={add}>
              <Plus className="h-4 w-4" aria-hidden /> Pôr “{typed}” <small className="text-muted">ainda não está no app</small>
            </button>
          )}
          <ul className="pick-list" aria-label={`Do app: ${label}`}>
            {shown.slice(0, 80).map((t, i) => (
              <li key={`${t.name}-${t.sub}-${i}`}>
                <label>
                  <input type="checkbox" checked={has(t.name)} onChange={() => toggle(t.name)} />
                  <Photo src={t.cover} alt="" className="gn-pick-cover" fallback={<span className="gn-pick-cover is-empty">{t.name.slice(0, 1)}</span>} />
                  <span className="min-w-0 flex-1 truncate">
                    {t.name}
                    <span className="text-muted"> · {t.sub}</span>
                  </span>
                </label>
              </li>
            ))}
            {!shown.length && !typed && <li className="text-sm text-muted">Nada no app ainda. Escreva um nome para pôr.</li>}
          </ul>
          <Button size="sm" variant="secondary" className="self-end" onClick={() => setOpen(false)}>
            Pronto
          </Button>
        </div>
      )}
    </div>
  )
}
