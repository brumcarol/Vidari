import { useMemo, useState } from 'react'
import { ArrowLeftRight, Camera, Trash2 } from 'lucide-react'
import { Button, Dialog, TextArea, TextField } from '@/design-system/components'
import { useCollection, useInsert, useRemove, useUpdate } from '@/data/hooks'
import type { VisualSnapshot } from '@/domain/entities'
import { LIBRARY_MARK_LABELS } from '@/domain/entities'
import { compareSnapshots, leanings, type SnapshotData } from '@/domain/visual'
import { dateShort, todayISO } from '@/lib/format'
import { FavStar } from '../common/FavStar'
import { Photo } from '../explore/PhotoField'
import { topicLabel, traitText } from './content/traits'
import { allEvidence } from './evidence'
import { confirmDelete, Empty, PaletteStrip, Swatches, useVisualNav, VHead } from './parts'
import { styleItems, styleNameOf, termItems, type Visual } from './useVisual'
import { useNavigate } from '@tanstack/react-router'
import { DiaryWriteButton } from '../links/DiaryWrite'

/** Monta o retrato de agora. Depois de salvo ele não muda mais, mesmo que o resto mude. */
export function buildSnapshot(v: Visual): SnapshotData {
  const acc = (side: 'perfil' | 'atual' | 'desejado') => v.traits.filter((t) => t.side === side && t.status === 'aceita').map((t) => ({ topic: t.topic, text: t.text }))
  const live = v.palettes.filter((p) => !p.archived)
  const favPal = live.filter((p) => p.favorite)
  const marked = <T extends { name: string; entry: { mark?: string | null } | null }>(l: T[]) => l.filter((s) => s.entry?.mark).map((s) => ({ name: s.name, mark: s.entry!.mark! }))
  const name = styleNameOf(v.library)
  return {
    profile: acc('perfil'),
    atual: acc('atual'),
    desejado: acc('desejado'),
    palettes: (favPal.length ? favPal : live).slice(0, 12).map((p) => ({ name: p.name, colors: p.colors.map((c) => c.hex) })),
    styles: marked(styleItems(v.library)),
    terms: marked(termItems(v.library)),
    refs: v.refs.filter((r) => r.favorite && !r.archived).slice(0, 24).map((r) => ({ id: r.id, title: r.title, image: r.image })),
    panels: v.panels.filter((p) => p.favorite && !p.archived).slice(0, 12).map((p) => ({ id: p.id, name: p.name })),
    likes: leanings(allEvidence(v.answers, v.library)).likes.slice(0, 20).map((k) => traitText(k, name).text),
  }
}

const dataOf = (s: VisualSnapshot) => s.data as Partial<SnapshotData>

export function EvolutionPart({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const [creating, setCreating] = useState(nav.aba === 'registrar')
  const [compare, setCompare] = useState<string[]>([])
  const update = useUpdate('visual_snapshots')
  // favoritar um retrato não muda o conteúdo dele
  const upd = (s: VisualSnapshot, favorite: boolean) => update.mutate({ id: s.id, patch: { favorite } })
  const open = v.snapshots.find((s) => s.id === nav.id)
  if (open) return <SnapshotView key={open.id} s={open} onBack={() => nav.setSub({ id: undefined })} />
  const pair = compare.length === 2 ? compare.map((id) => v.snapshots.find((s) => s.id === id)!).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)) : null
  return (
    <div className="flex flex-col gap-4">
      <VHead title="Minha evolução" text="Registre como está o seu universo visual em cada momento. Cada registro fica guardado do jeito que estava; depois você compara dois momentos.">
        <Button size="sm" onClick={() => setCreating(true)}>
          <Camera className="h-4 w-4" aria-hidden /> Registrar este momento
        </Button>
      </VHead>
      {pair && <Compare a={pair[0]!} b={pair[1]!} onClose={() => setCompare([])} />}
      {v.snapshots.length ? (
        <>
          {v.snapshots.length > 1 && !pair && <p className="m-0 text-sm text-muted">Para comparar, marque dois momentos com o botão “Comparar”.</p>}
          <ol className="vi-timeline">
            {v.snapshots.map((s) => {
              const d = dataOf(s)
              const colors = [...new Set((d.palettes ?? []).flatMap((p) => p.colors))].slice(0, 10)
              const on = compare.includes(s.id)
              return (
                <li key={s.id} className="vi-moment">
                  <span className="vi-moment-date">{dateShort(s.date)}</span>
                  <div className="vi-card vi-moment-card">
                    <div className="flex items-start gap-2">
                      <button type="button" className="vi-link-title" onClick={() => nav.setSub({ id: s.id })}>
                        {s.title}
                      </button>
                      <FavStar className="ml-auto" on={s.favorite} label={s.title} onChange={(f) => upd(s, f)} />
                    </div>
                    {colors.length > 0 && <Swatches colors={colors} size="sm" />}
                    {s.note && <p className="vi-quote">{s.note}</p>}
                    <p className="m-0 text-xs text-muted">
                      {(d.profile ?? []).length} no perfil · {(d.styles ?? []).filter((x) => x.mark === 'gostei').length} estilos de que gosta · {(d.refs ?? []).length} referências favoritas
                    </p>
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => nav.setSub({ id: s.id })}>
                        Ver
                      </Button>
                      <Button size="sm" variant={on ? 'secondary' : 'ghost'} aria-pressed={on} onClick={() => setCompare((c) => (on ? c.filter((x) => x !== s.id) : [...c.slice(-1), s.id]))}>
                        <ArrowLeftRight className="h-4 w-4" aria-hidden /> Comparar
                      </Button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        </>
      ) : (
        <Empty action={<Button onClick={() => setCreating(true)}>Registrar o primeiro momento</Button>}>Nenhum momento registrado ainda. O primeiro registro guarda seu perfil, estilos, paletas e referências favoritas de hoje.</Empty>
      )}
      <FromDiary />
      {creating && (
        <CreateDialog
          v={v}
          onClose={() => {
            setCreating(false)
            if (nav.aba) nav.setSub({ aba: undefined })
          }}
        />
      )}
    </div>
  )
}

function CreateDialog({ v, onClose }: { v: Visual; onClose: () => void }) {
  const ins = useInsert('visual_snapshots')
  const nav = useVisualNav()
  const [title, setTitle] = useState(`Meu universo em ${new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}`)
  const [date, setDate] = useState(todayISO())
  const [note, setNote] = useState('')
  const data = useMemo(() => buildSnapshot(v), [v])
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Registrar este momento">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!title.trim()) return
          const id = ins.mutate({ title: title.trim(), date, note: note.trim() || null, data, favorite: false })
          onClose()
          nav.setSub({ id })
        }}
      >
        <TextField label="Nome do momento" value={title} maxLength={160} required onChange={(e) => setTitle(e.target.value)} />
        <TextField label="Data" type="date" value={date} required onChange={(e) => setDate(e.target.value)} />
        <TextArea label="Como você está se sentindo com o seu estilo agora? (opcional)" value={note} maxLength={8000} onChange={(e) => setNote(e.target.value)} />
        <p className="m-0 text-sm text-muted">
          Vai junto: {data.profile.length} itens do perfil, {data.atual.length + data.desejado.length} de estilo atual e desejado, {data.palettes.length} paletas, {data.styles.length} estilos marcados, {data.refs.length} referências favoritas e {data.panels.length} painéis favoritos.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit">Registrar</Button>
        </div>
      </form>
    </Dialog>
  )
}

function Group({ title, items }: { title: string; items: { topic: string; text: string }[] }) {
  if (!items.length) return null
  return (
    <section className="vi-card">
      <h3 className="vi-h3">{title}</h3>
      <ul className="vi-list">
        {items.map((t, i) => (
          <li key={i}>
            <small className="text-muted">{topicLabel(t.topic)} · </small>
            {t.text}
          </li>
        ))}
      </ul>
    </section>
  )
}

function SnapshotView({ s, onBack }: { s: VisualSnapshot; onBack: () => void }) {
  const remove = useRemove('visual_snapshots')
  const update = useUpdate('visual_snapshots')
  const d = dataOf(s)
  return (
    <article className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" onClick={onBack}>
          ← Todos os momentos
        </Button>
        <div className="ml-auto flex gap-1.5">
          <FavStar on={s.favorite} label={s.title} onChange={(f) => update.mutate({ id: s.id, patch: { favorite: f } })} />
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              if (!confirmDelete(`o momento “${s.title}”`)) return
              remove.mutate(s, 'Momento excluído')
              onBack()
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden /> Excluir
          </Button>
        </div>
      </div>
      <header className="vi-hero is-soft">
        <p className="vi-eyebrow">{dateShort(s.date)} · registro guardado</p>
        <h2 className="vi-display">{s.title}</h2>
        {s.note && <p className="vi-quote">{s.note}</p>}
      </header>
      {!Object.values(d).some((x) => Array.isArray(x) && x.length) && <Empty>Neste momento ainda não havia perfil, estilos marcados, paletas nem favoritos. Os próximos registros vão mostrar o que for chegando.</Empty>}
      <div className="vi-grid-2">
        <Group title="Perfil" items={d.profile ?? []} />
        <Group title="Estilo atual" items={d.atual ?? []} />
        <Group title="Estilo desejado" items={d.desejado ?? []} />
        {(d.palettes ?? []).length > 0 && (
          <section className="vi-card">
            <h3 className="vi-h3">Paletas</h3>
            {d.palettes!.map((p, i) => (
              <div key={i} className="flex flex-col gap-1">
                <small className="font-semibold">{p.name}</small>
                <PaletteStrip colors={p.colors} />
              </div>
            ))}
          </section>
        )}
        {((d.styles ?? []).length > 0 || (d.terms ?? []).length > 0) && (
          <section className="vi-card">
            <h3 className="vi-h3">Estilos e palavras</h3>
            <div className="flex flex-wrap gap-1.5">
              {[...(d.styles ?? []), ...(d.terms ?? [])].map((x, i) => (
                <span key={i} className={`vi-pill is-${x.mark}`}>
                  {x.name} <small>· {LIBRARY_MARK_LABELS[x.mark as keyof typeof LIBRARY_MARK_LABELS] ?? x.mark}</small>
                </span>
              ))}
            </div>
          </section>
        )}
        {(d.likes ?? []).length > 0 && (
          <section className="vi-card">
            <h3 className="vi-h3">O que mais apareceu nas respostas</h3>
            <ul className="vi-list">
              {d.likes!.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {(d.refs ?? []).length > 0 && (
        <section className="vi-card">
          <h3 className="vi-h3">Referências favoritas</h3>
          <div className="vi-ref-grid is-small">
            {d.refs!.map((r) => (
              <figure key={r.id} className="vi-ref">
                {r.image ? <Photo src={r.image} alt={r.title} /> : <span className="vi-ref-ph" />}
                <figcaption className="truncate">{r.title}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      {(d.panels ?? []).length > 0 && (
        <p className="m-0 text-sm text-muted">Painéis favoritos naquele momento: {d.panels!.map((p) => p.name).join(', ')}.</p>
      )}
    </article>
  )
}

function Diff({ title, d }: { title: string; d: { added: { topic?: string; text?: string; name?: string }[]; removed: { topic?: string; text?: string; name?: string }[]; kept: unknown[] } }) {
  if (!d.added.length && !d.removed.length && !d.kept.length) return null
  const line = (x: { topic?: string; text?: string; name?: string }) => `${x.topic ? `${topicLabel(x.topic)}: ` : ''}${x.text ?? x.name ?? ''}`
  return (
    <section className="vi-card">
      <h3 className="vi-h3">{title}</h3>
      {d.added.length > 0 && (
        <>
          <span className="vi-diff-label is-add">Entrou</span>
          <ul className="vi-list">
            {d.added.map((x, i) => (
              <li key={i}>{line(x)}</li>
            ))}
          </ul>
        </>
      )}
      {d.removed.length > 0 && (
        <>
          <span className="vi-diff-label is-out">Saiu</span>
          <ul className="vi-list">
            {d.removed.map((x, i) => (
              <li key={i}>{line(x)}</li>
            ))}
          </ul>
        </>
      )}
      {d.kept.length > 0 && <small className="text-muted">{d.kept.length} continuam iguais.</small>}
    </section>
  )
}

function Compare({ a, b, onClose }: { a: VisualSnapshot; b: VisualSnapshot; onClose: () => void }) {
  const c = compareSnapshots(dataOf(a), dataOf(b))
  const nothing = [c.profile, c.atual, c.desejado, c.styles].every((x) => !x.added.length && !x.removed.length) && !c.colors.added.length && !c.colors.removed.length
  return (
    <section className="vi-compare" aria-label="Comparação de dois momentos">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="vi-h3 m-0">
          {a.title} <small className="text-muted">({dateShort(a.date)})</small> → {b.title} <small className="text-muted">({dateShort(b.date)})</small>
        </h3>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={onClose}>
          Fechar comparação
        </Button>
      </div>
      <p className="m-0 text-sm text-muted">Mudar não é melhor nem pior: é só o caminho que você está fazendo.</p>
      {nothing && <p className="m-0">Nada mudou entre esses dois momentos.</p>}
      <div className="vi-grid-2">
        <Diff title="Perfil" d={c.profile} />
        <Diff title="Estilo atual" d={c.atual} />
        <Diff title="Estilo desejado" d={c.desejado} />
        <Diff title="Estilos de que gosta" d={c.styles} />
        {(c.colors.added.length > 0 || c.colors.removed.length > 0) && (
          <section className="vi-card">
            <h3 className="vi-h3">Cores das paletas</h3>
            {c.colors.added.length > 0 && (
              <>
                <span className="vi-diff-label is-add">Entraram</span>
                <Swatches colors={c.colors.added} size="sm" />
              </>
            )}
            {c.colors.removed.length > 0 && (
              <>
                <span className="vi-diff-label is-out">Saíram</span>
                <Swatches colors={c.colors.removed} size="sm" />
              </>
            )}
          </section>
        )}
      </div>
    </section>
  )
}

const VISUAL_TYPES = new Set(['referencia', 'painel', 'paleta', 'combinacao', 'peca', 'look'])

/** Do Diário: o que você escreveu sobre a sua imagem (pelo “Escrever no Diário”, ligado a algo daqui ou do Guarda-roupa, e as reflexões do tema Minha imagem). Toque abre no Diário. */
function FromDiary() {
  const entries = useCollection('therapy_entries').data ?? []
  const navigate = useNavigate()
  const list = entries
    .filter((e) => !e.deletedAt && (e.tags.includes('imagem') || VISUAL_TYPES.has(String((e.data?.about as { type?: string } | undefined)?.type ?? '')) || (e.kind === 'reflexao' && e.data?.theme === 'imagem' && e.body.trim())))
    .sort((a, b) => b.at.localeCompare(a.at))
  return (
    <section className="vi-card flex flex-col gap-3" aria-label="Do Diário">
      <VHead title="Do Diário" level={3} text="O que você escreveu no Diário sobre a sua imagem, em ordem de data.">
        <DiaryWriteButton label="a minha imagem" title="Minha imagem" prompt="Como você está se sentindo com a sua imagem?" tags={['imagem']} />
      </VHead>
      {list.length ? (
        <ul className="vi-list">
          {list.slice(0, 12).map((e) => {
            const about = e.data?.about as { label?: string } | undefined
            return (
              <li key={e.id}>
                <button type="button" className="vi-link-title text-left" onClick={() => void navigate({ to: '/palavras/diario/arquivo', search: { abrir: e.id } } as never)}>
                  {e.title || (e.kind === 'reflexao' ? 'Reflexão: Minha imagem' : 'Registro do Diário')}
                </button>
                <small className="text-muted"> · {dateShort(e.at.slice(0, 10))}{about?.label ? ` · sobre ${about.label}` : ''}</small>
              </li>
            )
          })}
        </ul>
      ) : (
        <Empty>Nada ainda. Use “Escrever no Diário” aqui, no Criar ou em qualquer painel, referência, paleta ou peça.</Empty>
      )}
    </section>
  )
}

