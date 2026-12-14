import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { PenLine } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import { poemName, sortPoems } from '@/domain/poems'
import { EmptyState } from '@/design-system/components'
import { PageHeader } from '../common/PageHeader'
import { SubpageHub } from '../common/SubpageHub'
import { INVITES, LESSONS, PRACTICE } from './lab'
import { dayIndex } from '../dashboard/extra/shared'
import { todayISO } from '@/lib/format'
import { usePoemsData } from './data'
import { PoemCard, poemHref, QuickFragment, whenText } from './cards'
import { fullStyle, fontById, useFont } from './look'



/** Poemas: o começo de tudo. Escrever na hora, continuar de onde parou e achar o resto. */
export function PoemsHome() {
  const page = pageByKey('poemas')!
  const data = usePoemsData()
  const [shift, setShift] = useState(0)
  const active = useMemo(() => sortPoems(data.poems.filter((p) => !p.archived), 'editado'), [data.poems])
  const last = active[0]
  const favorites = active.filter((p) => p.favorite).slice(0, 6)
  const drafts = active.filter((p) => p.status === 'rascunho').slice(0, 6)
  const versionsOf = (id: string) => data.versions.filter((v) => v.poemId === id).length
  const fragment = useMemo(() => {
    const kept = data.fragments.filter((f) => f.status !== 'transformado')
    if (!kept.length) return null
    // um fragmento por dia (o mesmo o dia todo)
    const day = Math.floor(Date.now() / 86_400_000)
    return kept[day % kept.length]!
  }, [data.fragments])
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
  const lastStyle = fullStyle(last?.style)
  useFont(lastStyle.font)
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
            <QuickFragment />
          </div>
          {fragment && (
            <Link to={'/palavras/poemas/fragmentos' as never} className="pm-hero-frag" title="Um fragmento seu (muda a cada dia)">
              <span className="pm-eyebrow">um fragmento seu</span>
              <span className="pm-hero-frag-text">{fragment.text}</span>
            </Link>
          )}
        </section>

        {data.error && !data.poems.length ? (
          <p role="alert" className="card m-0 p-4 text-sm">
            Não deu para carregar os poemas agora. Confira a internet: o que você escrever continua guardado no aparelho e sobe quando a conexão voltar.
          </p>
        ) : null}

        {last && (
          <Link to={poemHref(last.id) as never} search={{ modo: 'escrever' } as never} className="card pm-continue">
            <span className="pm-eyebrow">Continuar escrevendo</span>
            <span className="pm-continue-name">
              {poemName(last)} · {whenText(last.editedAt)}
            </span>
            <span className="pm-continue-text" style={{ fontFamily: fontById(lastStyle.font).stack }}>
              {lastLines(last.body, last.caret)}
            </span>
            <span className="text-xs text-muted">Volta no mesmo lugar onde você parou.</span>
          </Link>
        )}

        <section aria-labelledby="pm-recentes-h" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="pm-recentes-h" className="pm-h2">
              Recentes
            </h2>
            {active.length > 0 && (
              <Link to={'/palavras/poemas/biblioteca' as never} className="text-sm font-semibold text-brand">
                ver todos ›
              </Link>
            )}
          </div>
          {data.loading && !data.poems.length ? (
            <p className="text-sm text-muted">Carregando os poemas…</p>
          ) : active.length ? (
            <ul className="pm-grid" aria-label="Poemas recentes">
              {active.slice(0, 8).map((p) => (
                <PoemCard key={p.id} poem={p} versions={versionsOf(p.id)} />
              ))}
            </ul>
          ) : (
            <div className="card">
              <EmptyState title="Nenhum poema ainda.">Toque em “Escrever um poema”. Só o texto é preciso: título, capa e o resto são opcionais.</EmptyState>
            </div>
          )}
        </section>

        {(favorites.length > 0 || drafts.length > 0) && (
          <div className="grid gap-4 tablet:grid-cols-2">
            <section className="card pm-side-card" aria-labelledby="pm-fav-h">
              <h2 id="pm-fav-h" className="pm-h2">
                Favoritos
              </h2>
              {favorites.length ? (
                <ul className="pm-mini-list">
                  {favorites.map((p) => (
                    <li key={p.id}>
                      <Link to={poemHref(p.id) as never}>{poemName(p)}</Link>
                      <span className="text-xs text-muted">{whenText(p.editedAt)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="pm-hint">Toque na estrela de um poema para ele aparecer aqui.</p>
              )}
            </section>
            <section className="card pm-side-card" aria-labelledby="pm-draft-h">
              <h2 id="pm-draft-h" className="pm-h2">
                Rascunhos
              </h2>
              {drafts.length ? (
                <ul className="pm-mini-list">
                  {drafts.map((p) => (
                    <li key={p.id}>
                      <Link to={poemHref(p.id) as never}>{poemName(p)}</Link>
                      <Link to={poemHref(p.id) as never} search={{ modo: 'escrever' } as never} className="text-xs font-semibold text-brand">
                        continuar ›
                      </Link>
                    </li>
                  ))}
                </ul>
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

/** As linhas antes do ponto onde ela parou (até 3). */
function lastLines(body: string, caret: number | null | undefined) {
  const upto = body.slice(0, Math.min(caret ?? body.length, body.length))
  const lines = upto.split('\n').filter((l, i, a) => l.trim() || i === a.length - 1)
  return lines.slice(-3).join('\n') || 'Página em branco.'
}
