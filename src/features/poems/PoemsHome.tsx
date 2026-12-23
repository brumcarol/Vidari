import { useMemo, useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { PenLine } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import type { Poem } from '@/domain/entities'
import { poemName, sortPoems, verses } from '@/domain/poems'
import { EmptyState } from '@/design-system/components'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { INVITES, LESSONS, PRACTICE } from './lab'
import { dayIndex } from '../dashboard/extra/shared'
import { todayISO } from '@/lib/format'
import { usePoemsData } from './data'
import { CoverArt, PoemThumb } from './look'
import { poemHref, PoemSheet, QuickFragment, whenText } from './cards'
import { toneOf } from '../common/tones'

/** Poemas: o começo de tudo. Escrever na hora, continuar de onde parou e achar o resto. */
export function PoemsHome() {
  const page = pageByKey('poemas')!
  const data = usePoemsData()
  const [shift, setShift] = useState(0)
  const active = useMemo(() => sortPoems(data.poems.filter((p) => !p.archived), 'editado'), [data.poems])
  const last = active[0]
  const favorites = active.filter((p) => p.favorite).slice(0, 6)
  const drafts = active.filter((p) => p.status === 'rascunho').slice(0, 6)
  const slips = useMemo(() => {
    const kept = data.fragments.filter((f) => f.status !== 'transformado')
    // quatro por dia (os mesmos o dia todo)
    const start = kept.length > 4 ? Math.floor(Date.now() / 86_400_000) % kept.length : 0
    return Array.from({ length: Math.min(4, kept.length) }, (_, i) => kept[(start + i) % kept.length]!)
  }, [data.fragments])
  const inCollections = last ? data.collections.filter((c) => c.poemIds.includes(last.id)).map((c) => c.name) : []
  const hubInfo = useMemo(() => {
    const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
    const year = String(new Date().getFullYear())
    const kept = data.fragments.filter((f) => f.status !== 'transformado').length
    const thisYear = active.filter((p) => p.createdAt.startsWith(year)).length
    const draftsN = active.filter((p) => p.status === 'rascunho').length
    return {
      'poemas-biblioteca': `${plural(active.length, 'poema', 'poemas')} · ${draftsN} ${draftsN === 1 ? 'rascunho' : 'rascunhos'}`,
      'poemas-fragmentos': plural(kept, 'fragmento guardado', 'fragmentos guardados'),
      'poemas-colecoes': plural(data.collections.length, 'coleção', 'coleções'),
      'poemas-laboratorio': `${LESSONS.length} lições · ${PRACTICE.length} práticas`,
      'poemas-oficina': 'revisar um poema',
      'poemas-mapa': plural(thisYear, `poema em ${year}`, `poemas em ${year}`),
    }
  }, [active, data.fragments, data.collections.length])
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <SubpageHub parent="poemas" label="Partes de Poemas" info={hubInfo} />
        <section className="pm-hero" aria-label="Começar">
          <div className="flex min-w-0 flex-col gap-2">
            <span className="pm-eyebrow">convite do dia</span>
            <h2 className="pm-hello" aria-live="polite">
              {INVITES[(dayIndex(todayISO(), INVITES.length) + shift) % INVITES.length]}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <p className="m-0 text-muted">Se este não servir, escreva outra coisa. O importante é começar.</p>
              <button type="button" className="pm-invite-next" onClick={() => setShift((n) => n + 1)}>
                Outro convite
              </button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link to={'/palavras/poemas/poema/novo' as never} search={{ modo: 'escrever' } as never} className="btn btn-primary">
                <PenLine aria-hidden /> Escrever um poema
              </Link>
            </div>
          </div>
          <div className="pm-slip">
            <QuickFragment />
          </div>
        </section>

        {data.error && !data.poems.length ? (
          <p role="alert" className="card m-0 p-4 text-sm">
            Não deu para carregar os poemas agora. Confira a internet: o que você escrever continua guardado no aparelho e sobe quando a conexão voltar.
          </p>
        ) : null}

        {data.loading && !data.poems.length ? (
          <p className="text-sm text-muted">Carregando os poemas…</p>
        ) : last ? (
          <>
            <div className="pm-tt">
              <h2>Você estava escrevendo</h2>
              <span>editado {whenText(last.editedAt)}</span>
            </div>
            <div className="pm-cont">
              <PoemSheet as="div" poem={last} lines={6} />
              <div>
                <p className="m-0 text-sm text-muted">
                  {verses(last.body).length} {verses(last.body).length === 1 ? 'verso' : 'versos'} · {last.status === 'rascunho' ? 'rascunho' : 'pronto'}
                  {inCollections.length ? ` · na coleção ${inCollections.join(', ')}` : ''}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link to={poemHref(last.id) as never} search={{ modo: 'escrever' } as never} className="btn btn-primary" aria-label={`Continuar escrevendo ${poemName(last)}`}>
                    Continuar
                  </Link>
                  <Link to={poemHref(last.id) as never} className="btn btn-secondary">
                    Ler
                  </Link>
                </div>
                {active.length > 1 && (
                  <section aria-labelledby="pm-recentes-h" className="flex flex-col gap-2">
                    <div className="pm-tt is-sm">
                      <h2 id="pm-recentes-h">Recentes</h2>
                      <Link to={'/palavras/poemas/biblioteca' as never}>ver todos ›</Link>
                    </div>
                    <ul className="pm-leafs is-3" aria-label="Poemas recentes">
                      {active.slice(1, 4).map((p) => (
                        <PoemSheet key={p.id} poem={p} lines={4} />
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            </div>
          </>
        ) : (
          <EmptyState title="Nenhum poema ainda.">Toque em “Escrever um poema”. Só o texto é preciso: título, capa e o resto são opcionais.</EmptyState>
        )}

        {slips.length > 0 && (
          <section aria-labelledby="pm-frag-h" className="flex flex-col gap-3">
            <div className="pm-tt">
              <h2 id="pm-frag-h">Fragmentos soltos</h2>
              <Link to={'/palavras/poemas/fragmentos' as never}>ver todos ›</Link>
            </div>
            <ul className="pm-slips" aria-label="Fragmentos soltos">
              {slips.map((f) => (
                <li key={f.id} style={{ '--c': toneOf(f.id) } as CSSProperties}>
                  <Link to={'/palavras/poemas/fragmentos' as never}>{f.text}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(favorites.length > 0 || drafts.length > 0) && (
          <div className="grid gap-4 tablet:grid-cols-2">
            <section className="pm-plain" aria-labelledby="pm-fav-h">
              <h2 id="pm-fav-h" className="pm-h2">
                Favoritos
              </h2>
              {favorites.length ? (
                <MiniCovers poems={favorites} label="Poemas favoritos" />
              ) : (
                <p className="pm-hint">Toque no coração de um poema para ele aparecer aqui.</p>
              )}
            </section>
            <section className="pm-plain" aria-labelledby="pm-draft-h">
              <h2 id="pm-draft-h" className="pm-h2">
                Rascunhos
              </h2>
              {drafts.length ? (
                <MiniCovers poems={drafts} label="Rascunhos" write />
              ) : (
                <p className="pm-hint">Nenhum rascunho: todos os poemas estão marcados como prontos.</p>
              )}
            </section>
          </div>
        )}
        {!last && !data.loading && (
          <p className="pm-hint text-center">
            Quer começar praticando?{' '}
            <Link to={'/palavras/poemas/laboratorio' as never} className="font-semibold text-brand">
              O Laboratório tem exercícios
            </Link>
            .
          </p>
        )}
      </div>
    </>
  )
}

/** As capinhas dos poemas (a que ela pôs, ou o começo do texto no papel dele), com o nome. */
function MiniCovers({ poems, label, write }: { poems: Poem[]; label: string; /** abre já para continuar escrevendo */ write?: boolean }) {
  return (
    <ul className="pm-covers" aria-label={label}>
      {poems.map((p) => (
        <li key={p.id}>
          <Link to={poemHref(p.id) as never} search={(write ? { modo: 'escrever' } : {}) as never}>
            <span className="pm-covers-art">{p.cover ? <CoverArt cover={p.cover} fallbackTitle={p.title ?? ''} size="sm" /> : <PoemThumb body={p.body} style={p.style} />}</span>
            <b>{poemName(p)}</b>
            <small>{whenText(p.editedAt)}</small>
          </Link>
        </li>
      ))}
    </ul>
  )
}
