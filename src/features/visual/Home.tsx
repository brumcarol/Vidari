import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, Camera, Compass, ImagePlus, Images, LayoutDashboard, Lightbulb, NotebookPen, Palette, Shirt, UserRound } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useInsert } from '@/data/hooks'
import { matches } from '@/domain/visual'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { SearchBox } from '../common/SearchBox'
import { Empty, HypothesisCard, PaletteStrip, useImportImages, useVisualNav, VHead } from './parts'
import { DiaryWriteDialog } from '../links/DiaryWrite'
import { styleItems, termItems, useAnswerMap, useHypotheses, useVisualActions, type Visual } from './useVisual'
import { journeyTotals, nextStep, stageProgress } from './journeyState'
import { STAGES, questionById } from './content/journey'
import { topicLabel } from './content/traits'
import { PanelView } from './PanelView'
import { newPalette } from './palettes'
import { seasonByKey } from './content/seasons'
import { BODY_SHAPE_LABELS, type BodyShape } from '@/domain/aboutMe'
import type { VisualAnswer } from '@/domain/entities'
import { useOpenItem } from '../item/useOpenItem'

/** Meu universo visual: o início da Identidade Visual (15/12: sem o seletor Descoberta/Criação, as duas partes juntas). */
export function VisualHome({ v }: { v: Visual }) {
  const [q, setQ] = useState('')
  return (
    <div className="flex flex-col gap-6">
      <StyleHero v={v} search={<SearchBox value={q} onChange={setQ} label="Buscar em toda a Identidade Visual" className="tb-search" />} />
      {q.trim() ? (
        <SearchResults v={v} q={q} />
      ) : (
        <>
          <CreateCards v={v} />
          <section className="flex flex-col gap-3" aria-label="Descobrir do que eu gosto">
            <Discovery v={v} />
          </section>
          <section className="flex flex-col gap-3" aria-label="O que você já criou">
            <Creation v={v} />
          </section>
        </>
      )}
    </div>
  )
}

const EMPTY_COLORS = ['var(--v-brand)', 'color-mix(in srgb, var(--v-brand) 55%, var(--v-surface))', 'color-mix(in srgb, var(--v-brand) 30%, var(--v-surface))', 'color-mix(in srgb, var(--v-brand) 18%, var(--v-surface))', 'color-mix(in srgb, var(--v-brand) 75%, var(--v-ink))']

/** O alto da página: as cores dela (da paleta favorita ou da mais recente) e o que o estilo parece até agora, sempre das respostas dela. */
function StyleHero({ v, search }: { v: Visual; search: ReactNode }) {
  const nav = useVisualNav()
  const openItem = useOpenItem()
  const map = useAnswerMap(v.answers)
  const totals = journeyTotals(map)
  const next = nextStep(map)
  const hyps = useHypotheses(v)
  const profile = v.traits.filter((t) => t.side === 'perfil' && t.status === 'aceita').map((t) => t.text)
  const words = (profile.length ? profile : hyps.map((h) => h.text)).slice(0, 3).map((t, i) => (i ? t.charAt(0).toLowerCase() + t.slice(1) : t))
  const pal = v.palettes.filter((p) => !p.archived && p.colors.length).sort((a, b) => Number(b.favorite) - Number(a.favorite))[0]
  const colors = pal ? pal.colors.map((c) => c.hex) : EMPTY_COLORS
  const about = aboutInfo(map)
  return (
    <section className="vi-card vi-style" aria-label="Até agora, o seu estilo">
      <button type="button" className="vi-style-colors" onClick={() => (pal ? openItem('paleta', pal.id) : nav.go('biblioteca', { aba: 'paletas' }))} aria-label={pal ? `Abrir a paleta ${pal.name}` : 'Criar a primeira paleta'}>
        {Array.from({ length: 5 }, (_, i) => (
          <i key={i} style={{ background: colors[i % colors.length] }} />
        ))}
      </button>
      <div>
        {search}
        <small>{words.length ? 'Até agora, o seu estilo parece' : 'O seu estilo'}</small>
        <h2>{words.length ? `${words.slice(0, -1).join(', ')}${words.length > 1 ? ' e ' : ''}${words[words.length - 1]}` : 'Ainda em descoberta'}</h2>
        <small>{profile.length ? 'do que você aceitou no seu perfil' : words.length ? 'hipóteses das suas respostas; você aceita ou recusa' : 'responda a Jornada e as hipóteses aparecem aqui'}</small>
        <small>
          {totals.stagesDone} de {totals.stages} etapas da jornada{about ? ` · ${about}` : ''}
        </small>
        <span>
          <Button onClick={() => nav.go('jornada', next ? { aba: next.stage.key } : {})}>{totals.stagesDone || map.size ? 'Continuar a jornada' : 'Começar a jornada'}</Button>
          <Button variant="secondary" onClick={() => nav.go('estilo', { aba: 'perfil' })}>
            Ver hipóteses
          </Button>
        </span>
      </div>
    </section>
  )
}

function CreateCards({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const insPal = useInsert('visual_palettes')
  const insLook = useInsert('visual_looks')
  return (
    <ul className="create-blocks is-3 vi-create" aria-label="Criar">
      <li>
        <button type="button" className="create-block" style={{ '--c': '#6b4a9a' } as CSSProperties} onClick={() => nav.go('biblioteca', { aba: 'paletas', id: insPal.mutate(newPalette(v.palettes.length)) })}>
          <span className="create-block-icon"><Palette aria-hidden /></span>
          <b>Nova paleta</b>
          <small>Escolher cores, dar nomes e papéis.</small>
        </button>
      </li>
      <li>
        <button type="button" className="create-block" style={{ '--c': '#a8335f' } as CSSProperties} onClick={() => nav.go('paineis', { aba: 'novo' })}>
          <span className="create-block-icon"><LayoutDashboard aria-hidden /></span>
          <b>Novo painel</b>
          <small>Colar referências, com modelo ou livre.</small>
        </button>
      </li>
      <li>
        <button type="button" className="create-block" style={{ '--c': '#3f6799' } as CSSProperties} onClick={() => nav.go('laboratorio', { id: insLook.mutate({ name: `Combinação ${v.looks.length + 1}`, parts: {}, baseId: null, notes: null, tags: [], favorite: false, archived: false, position: Date.now() }) })}>
          <span className="create-block-icon"><Shirt aria-hidden /></span>
          <b>Montar um look</b>
          <small>No Laboratório, com as suas cores.</small>
        </button>
      </li>
    </ul>
  )
}

function Discovery({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const map = useAnswerMap(v.answers)
  const next = nextStep(map)
  const hyps = useHypotheses(v)
  const act = useVisualActions()
  const profile = v.traits.filter((t) => t.side === 'perfil' && t.status === 'aceita')
  const byTopic = new Map<string, string[]>()
  for (const t of profile) byTopic.set(t.topic, [...(byTopic.get(t.topic) ?? []), t.text])
  const nextQ = next?.questionId ? questionById(next.questionId)?.q : null
  return (
    <div className="vi-grid-2">
      <section className="vi-card">
        <VHead icon={Compass} color="#6b4c9a" title="Continuar a jornada" text="Sem fim: sempre há o que explorar." level={3} />
        <ol className="vi-steps">
          {STAGES.map((s, i) => {
            const p = stageProgress(s, map)
            return (
              <li key={s.key}>
                <button type="button" className={cn('vi-step', p.complete && 'is-done', next?.stage.key === s.key && 'is-next')} style={{ '--c': s.color } as CSSProperties} onClick={() => nav.go('jornada', { aba: s.key })}>
                  <span className="vi-step-n">{p.complete ? '✓' : i + 1}</span>
                  <span className="flex-1 truncate">{s.name}</span>
                  <small>{p.complete ? 'feita' : p.started ? `${p.done} de ${p.total}` : ''}</small>
                </button>
              </li>
            )
          })}
        </ol>
        {next ? (
          <Button className="vi-continue self-start" onClick={() => nav.go('jornada', { aba: next.stage.key })}>
            Continuar: {next.stage.name}
            {nextQ ? ` › ${nextQ.prompt.length > 38 ? nextQ.prompt.slice(0, 36) + '…' : nextQ.prompt}` : ''} <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        ) : (
          <p className="m-0 text-sm">Você passou por todas as etapas. Volte quando quiser: as respostas podem ser editadas e a etapa de evolução fica sempre aberta.</p>
        )}
      </section>
      <div className="flex flex-col gap-4">
        <section className="vi-card">
          <VHead icon={Lightbulb} color="#3f6799" title="Hipóteses sobre você" text="Vêm das suas respostas. Nada aqui é definitivo." level={3} />
          {hyps.length ? (
            hyps.slice(0, 4).map((h) => <HypothesisCard key={h.key} text={h.text} why={`Apareceu em ${h.sources} respostas.`} onAccept={(t) => act.answerHypothesis(h, 'aceita', t)} onReject={() => act.answerHypothesis(h, 'recusada')} />)
          ) : (
            <Empty>As hipóteses aparecem quando um mesmo traço se repete em respostas diferentes da Jornada ou dos testes do Laboratório.</Empty>
          )}
          {hyps.length > 4 && (
            <Button size="sm" variant="ghost" className="self-start" onClick={() => nav.go('estilo', { aba: 'perfil' })}>
              Ver todas ({hyps.length})
            </Button>
          )}
        </section>
        <section className="vi-card">
          <VHead icon={UserRound} color="#a8335f" title="Perfil da minha identidade visual" level={3}>
            <Button size="sm" variant="ghost" onClick={() => nav.go('estilo', { aba: 'perfil' })}>
              Abrir
            </Button>
          </VHead>
          {byTopic.size ? (
            <dl className="vi-profile-mini">
              {[...byTopic.entries()].map(([topic, texts]) => (
                <div key={topic}>
                  <dt>{topicLabel(topic)}</dt>
                  <dd>{texts.slice(0, 3).join(' · ')}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <Empty>O perfil começa vazio. Ele se forma com as hipóteses que você aceitar e com o que você mesma escrever em Meu estilo.</Empty>
          )}
        </section>
      </div>
    </div>
  )
}

function Creation({ v }: { v: Visual }) {
  const openItem = useOpenItem()
  const nav = useVisualNav()
  const [diary, setDiary] = useState(false)
  const refMap = useMemo(() => new Map(v.refs.map((r) => [r.id, r])), [v.refs])
  const lookMap = useMemo(() => new Map(v.looks.map((l) => [l.id, l])), [v.looks])
  const panels = v.panels.filter((p) => !p.archived).slice(0, 3)
  const pals = [...v.palettes.filter((p) => !p.archived)].sort((a, b) => Number(b.favorite) - Number(a.favorite)).slice(0, 4)
  const refs = v.refs.filter((r) => !r.archived).slice(0, 8)
  return (
    <div className="flex flex-col gap-5">
      <ul className="create-blocks is-3" aria-label="Guardar e registrar">
        <li>
          <ImportBlock onDone={() => nav.go('arquivo')} />
        </li>
        <li>
          <button type="button" className="create-block" style={{ '--c': '#a8692a' } as CSSProperties} onClick={() => nav.go('evolucao', { aba: 'registrar' })}>
            <span className="create-block-icon"><Camera aria-hidden /></span>
            <b>Registrar este momento</b>
            <small>Guarda como está o seu estilo hoje.</small>
          </button>
        </li>
        <li>
          <button type="button" className="create-block" style={{ '--c': '#5b4a8a' } as CSSProperties} onClick={() => setDiary(true)}>
            <span className="create-block-icon"><NotebookPen aria-hidden /></span>
            <b>Escrever no Diário</b>
            <small>Uma reflexão sobre a sua imagem.</small>
          </button>
          <DiaryWriteDialog open={diary} onOpenChange={setDiary} label="a minha imagem" title="Minha imagem" prompt="Como você está se sentindo com a sua imagem?" tags={['imagem']} />
        </li>
      </ul>
      <div className="vi-grid-2">
        <section className="vi-card">
          <VHead icon={LayoutDashboard} color="#805a43" title="Painéis recentes" level={3}>
            <Button size="sm" variant="ghost" onClick={() => nav.go('paineis')}>
              Todos
            </Button>
          </VHead>
          {panels.length ? (
            <div className="vi-panel-row">
              {panels.map((p) => (
                <button key={p.id} type="button" className="vi-panel-mini" onClick={() => openItem('painel', p.id)}>
                  <PanelView panel={p} refs={refMap} looks={lookMap} />
                  <span className="truncate">{p.name}</span>
                </button>
              ))}
            </div>
          ) : (
            <Empty>Nenhum painel ainda. Comece por um modelo ou pelo editor livre.</Empty>
          )}
        </section>
        <section className="vi-card">
          <VHead icon={Palette} color="#2f7a55" title="Paletas" level={3}>
            <Button size="sm" variant="ghost" onClick={() => nav.go('biblioteca', { aba: 'paletas' })}>
              Todas
            </Button>
          </VHead>
          {pals.length ? (
            <div className="flex flex-col gap-2">
              {pals.map((p) => (
                <button key={p.id} type="button" className="vi-pal-row" onClick={() => openItem('paleta', p.id)}>
                  <PaletteStrip colors={p.colors.map((c) => c.hex)} />
                  <span className="truncate">
                    {p.favorite ? '♥ ' : ''}
                    {p.name}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <Empty>Nenhuma paleta ainda.</Empty>
          )}
        </section>
      </div>
      <section className="vi-card">
        <VHead icon={Images} color="#1f6d73" title="Referências recentes" level={3}>
          <Button size="sm" variant="ghost" onClick={() => nav.go('arquivo')}>
            Arquivo visual
          </Button>
        </VHead>
        {refs.length ? (
          <ul className="vi-ref-strip">
            {refs.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => openItem('referencia', r.id)} aria-label={r.title}>
                  <Photo src={r.image} alt="" className="vi-ref-strip-img" fallback={<span className="vi-ref-strip-img is-empty">{r.title}</span>} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Importe imagens do aparelho para começar o seu Arquivo visual.</Empty>
        )}
      </section>
    </div>
  )
}

/** Busca geral: referências, paletas, painéis, combinações, estilos, termos, perfil e respostas. */
function SearchResults({ v, q }: { v: Visual; q: string }) {
  const openItem = useOpenItem()
  const nav = useVisualNav()
  const groups: { title: string; items: { id: string; label: string; meta?: string; go: () => void }[] }[] = [
    { title: 'Referências', items: v.refs.filter((r) => matches(q, r.title, r.description, r.tags.join(' '), r.sourceUrl)).map((r) => ({ id: r.id, label: r.title, meta: r.archived ? 'arquivada' : undefined, go: () => openItem('referencia', r.id) })) },
    { title: 'Paletas', items: v.palettes.filter((p) => matches(q, p.name, p.notes, p.tags.join(' '), p.colors.map((c) => `${c.name ?? ''} ${c.hex}`).join(' '))).map((p) => ({ id: p.id, label: p.name, go: () => openItem('paleta', p.id) })) },
    { title: 'Painéis', items: v.panels.filter((p) => matches(q, p.name, p.description, p.tags.join(' '), p.elements.map((e) => e.text ?? '').join(' '))).map((p) => ({ id: p.id, label: p.name, go: () => openItem('painel', p.id) })) },
    { title: 'Combinações', items: v.looks.filter((l) => matches(q, l.name, l.notes, l.tags.join(' '))).map((l) => ({ id: l.id, label: l.name, go: () => nav.go('laboratorio', { id: l.id }) })) },
    { title: 'Estilos', items: styleItems(v.library).filter((s) => matches(q, s.name, s.entry?.description, s.entry?.notes)).map((s) => ({ id: s.key, label: s.name, go: () => nav.go('biblioteca', { aba: 'estilos', id: s.key }) })) },
    { title: 'Vocabulário', items: termItems(v.library).filter((t) => matches(q, t.name, t.entry?.description, t.entry?.notes)).map((t) => ({ id: t.key, label: t.name, go: () => nav.go('biblioteca', { aba: 'vocabulario', id: t.key }) })) },
    { title: 'Categorias', items: v.categories.filter((c) => matches(q, c.name, c.description)).map((c) => ({ id: c.id, label: c.name, go: () => nav.go('arquivo', { aba: c.id }) })) },
    { title: 'Meu estilo e perfil', items: v.traits.filter((t) => t.status === 'aceita' && matches(q, t.text)).map((t) => ({ id: t.id, label: t.text, meta: topicLabel(t.topic), go: () => nav.go('estilo', { aba: t.side }) })) },
    { title: 'Respostas da jornada', items: v.answers.filter((a) => matches(q, a.text)).map((a) => ({ id: a.id, label: a.text ?? '', meta: questionById(a.question)?.q.prompt, go: () => nav.go('jornada', { aba: questionById(a.question)?.stage ?? undefined }) })) },
    { title: 'Minha evolução', items: v.snapshots.filter((s) => matches(q, s.title, s.note)).map((s) => ({ id: s.id, label: s.title, go: () => nav.go('evolucao', { id: s.id }) })) },
  ].filter((g) => g.items.length)
  if (!groups.length) return <Empty>Nada encontrado para “{q}”.</Empty>
  return (
    <div className="vi-results" role="region" aria-label="Resultados da busca">
      {groups.map((g) => (
        <section key={g.title}>
          <h3 className="vi-h3">
            {g.title} <small className="text-muted">({g.items.length})</small>
          </h3>
          <ul>
            {g.items.slice(0, 12).map((i) => (
              <li key={i.id}>
                <button type="button" onClick={i.go}>
                  <span className="truncate">{i.label}</span>
                  {i.meta && <small className="truncate text-muted">{i.meta}</small>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** O que aparece no cartão Sobre mim (a estação e o formato que ela confirmou, se já tiver). */
function aboutInfo(map: Map<string, VisualAnswer>) {
  const season = seasonByKey(map.get('coloracao-resultado')?.choice === 'faz-sentido' ? (map.get('coloracao-resultado')?.data.season as string) : null)
  const shape = map.get('corpo-formato')
  const parts = [season?.name, shape?.choice && shape.choice !== 'nao' ? BODY_SHAPE_LABELS[shape.data.shape as BodyShape] : null].filter(Boolean)
  return parts.length ? parts.join(' · ') : ''
}

/** Bloco “Importar imagens”: o bloco inteiro abre a escolha de fotos (várias de uma vez). */
function ImportBlock({ onDone }: { onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const imp = useImportImages()
  return (
    <>
      <button type="button" className="create-block" style={{ '--c': '#3f8a64' } as CSSProperties} disabled={imp.busy} onClick={() => input.current?.click()}>
        <span className="create-block-icon"><ImagePlus aria-hidden /></span>
        <b>{imp.busy ? 'Enviando…' : 'Importar imagens'}</b>
        <small>Várias de uma vez, direto para o Arquivo.</small>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label="Importar imagens"
        onChange={async (e) => {
          const ids = e.target.files ? await imp.run(e.target.files) : []
          if (input.current) input.current.value = ''
          if (ids.length) onDone()
        }}
      />
      {imp.error && (
        <p role="alert" className="m-0 text-xs text-[color:var(--v-status-atrasado)]">
          {imp.error}
        </p>
      )}
    </>
  )
}
