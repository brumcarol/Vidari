import { useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { Genre } from '@/domain/entities'
import { matchExamples } from '@/domain/genres'
import { Button } from '@/design-system/components'
import { LinkCard, PickLinksDialog, QUICK, useQuickCreate, useShownLinks } from '../links/LinksPanel'
import { useOpenRef } from '../links/useLinkables'

const EMPTY: never[] = []
/** O motivo das ligações gênero ↔ música feitas aqui. */
export const GENRE_MUSIC_RELATION = 'música que lembra'

/**
 * “Música que lembra” de um gênero de filmes, séries e livros (Etapa 3B): as músicas e álbuns de verdade do Ouvir,
 * ligados ao gênero (sem cópia). Os nomes que ela já tinha escrito e que existem no Ouvir viram ligação sozinhos;
 * os outros ficam em “Ainda não estão no Ouvir”, com o botão para cadastrar (já ligado).
 */
export function GenreMusicSection({ g }: { g: Genre }) {
  const linksQ = useCollection('entity_links')
  const tracksQ = useCollection('music_tracks')
  const albumsQ = useCollection('music_albums')
  const insert = useInsert('entity_links')
  const remove = useRemove('entity_links')
  const update = useUpdate('genres')
  const quick = useQuickCreate()
  const openRef = useOpenRef()
  const [picking, setPicking] = useState(false)
  const me = { type: 'genero', id: g.id }
  const shown = useShownLinks(me).filter((l) => (l.ref.type === 'musica' || l.ref.type === 'album') && l.source === 'voce')
  const names = g.music ?? EMPTY
  const done = useRef(new Set<string>())

  // os nomes escritos que batem com uma música ou álbum do Ouvir viram ligação (uma vez só)
  useEffect(() => {
    if (!names.length || !linksQ.data || !tracksQ.data || !albumsQ.data) return
    const pool = [...tracksQ.data.filter((t) => !t.deletedAt).map((t) => ({ name: t.title, type: 'musica', id: t.id })), ...albumsQ.data.filter((a) => !a.deletedAt).map((a) => ({ name: a.title, type: 'album', id: a.id }))]
    const res = matchExamples(names, pool)
    const matched = res.filter((r) => r.match && !done.current.has(`${g.id}:${r.name}`))
    if (!matched.length) return
    for (const r of matched) {
      done.current.add(`${g.id}:${r.name}`)
      const m = r.match!
      const exists = linksQ.data.some((l) => !l.deletedAt && ((l.fromType === 'genero' && l.fromId === g.id && l.toType === m.type && l.toId === m.id) || (l.toType === 'genero' && l.toId === g.id && l.fromType === m.type && l.fromId === m.id)))
      if (!exists) insert.mutate({ fromType: 'genero', fromId: g.id, toType: m.type, toId: m.id, relation: GENRE_MUSIC_RELATION, note: null })
    }
    update.mutate({ id: g.id, patch: { music: res.filter((r) => !r.match).map((r) => r.name) } })
  }, [names, linksQ.data, tracksQ.data, albumsQ.data, g.id, insert, update])

  const register = (name: string) => {
    const k = QUICK.find((x) => x.key === 'musica')!
    const id = quick(k, name)
    insert.mutate({ fromType: 'genero', fromId: g.id, toType: 'musica', toId: id, relation: GENRE_MUSIC_RELATION, note: null })
    update.mutate({ id: g.id, patch: { music: names.filter((n) => n !== name) } })
  }
  const pending = names.filter((n) => !done.current.has(`${g.id}:${n}`))

  return (
    <section className="gm-sec" aria-label="Música que lembra">
      <div className="gm-head">
        <h3>Música que lembra</h3>
        {shown.length > 0 && <small>{shown.length}</small>}
        <Button size="sm" variant="secondary" onClick={() => setPicking(true)}>
          <Plus /> Escolher no Ouvir
        </Button>
      </div>
      {shown.length > 0 ? (
        <ul className="lk-cards is-square" aria-label="Músicas que lembram este gênero">
          {shown.map((l) => (
            <LinkCard
              key={l.key}
              l={{ ...l, relation: l.relation === GENRE_MUSIC_RELATION ? 'lembra o gênero' : l.relation }}
              onOpen={() => openRef(l.ref)}
              onUnlink={() => {
                const rec = linksQ.data?.find((x) => x.id === l.linkId)
                if (rec) remove.mutate(rec, 'Ligação desfeita')
              }}
            />
          ))}
        </ul>
      ) : (
        !pending.length && <p className="item-empty">Nenhuma música ligada ainda. “Escolher no Ouvir” mostra as músicas e álbuns que você já tem.</p>
      )}
      {pending.length > 0 && (
        <div className="gm-pending">
          <span className="field-label">Ainda não estão no Ouvir</span>
          <ul aria-label="Ainda não estão no Ouvir">
            {pending.map((n) => (
              <li key={n} className="gn-chip">
                ♪ {n}
                <button type="button" className="link-btn" onClick={() => register(n)} aria-label={`Cadastrar ${n} no Ouvir`}>
                  Cadastrar no Ouvir
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <PickLinksDialog open={picking} me={me} title={`Músicas que lembram ${g.name}`} only={['musica', 'album']} relation={GENRE_MUSIC_RELATION} onClose={() => setPicking(false)} />
    </section>
  )
}

/** Na página da música ou do álbum: o gênero musical dela e os gêneros (de filmes, séries e livros) que ela lembra. */
export function MusicGenres({ me, genreIds, onEdit }: { me: { type: 'musica' | 'album'; id: string }; genreIds: string[]; onEdit?: () => void }) {
  const genres = useCollection('genres').data ?? EMPTY
  const openRef = useOpenRef()
  const linked = useShownLinks(me).filter((l) => l.ref.type === 'genero' && l.source !== 'auto')
  const own = genreIds.map((id) => genres.find((x) => x.id === id && !x.deletedAt)).filter((x): x is Genre => !!x)
  if (!own.length && !linked.length && !onEdit) return null
  const chip = (id: string, name: string, color: string | null | undefined) => (
    <button key={id} type="button" className="cat-tag gm-genre" style={{ '--c': color ?? '#6b3f7a' } as React.CSSProperties} onClick={() => openRef({ type: 'genero', id })}>
      {name}
    </button>
  )
  return (
    <section className="gm-genres" aria-label="Gêneros">
      <div className="gm-row">
        {own.length ? own.map((x) => chip(x.id, x.name, x.color)) : <span className="text-sm text-muted">Sem gênero musical.</span>}
        {onEdit && (
          <button type="button" className="link-btn" onClick={onEdit}>
            {own.length ? 'Mudar' : 'Escolher'}
          </button>
        )}
        <small className="text-muted">gênero {me.type === 'album' ? 'do álbum' : 'da música'}</small>
      </div>
      {linked.length > 0 && (
        <div className="gm-row">
          {linked.map((l) => chip(l.ref.id, l.o.title, l.o.color))}
          <small className="text-muted">lembra os gêneros</small>
        </div>
      )}
    </section>
  )
}
