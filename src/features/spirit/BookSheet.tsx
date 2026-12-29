import { useState, type CSSProperties, type ReactNode } from 'react'
import * as Popover from '@radix-ui/react-popover'
import { useNavigate } from '@tanstack/react-router'
import { BookOpen, ChevronDown, Compass, Heart, ImagePlus, LayoutGrid, List, MoreHorizontal, Palette, Plus } from 'lucide-react'
import { Button, ColorField, Dialog, Segmented } from '@/design-system/components'
import { MediaError, uploadPhoto } from '@/data/media'
import type { SpiritNode } from '@/domain/entities'
import { bookInfo, DECK_BOOKS } from '@/domain/spirit-catalog'
import { celebrationDate, leafOf, nodeRoute, nodeText, SPIRIT_COLOR, STUDY_STATE, subtree } from '@/domain/spirit'
import { cardArt } from '@/domain/cards'
import { CardImg } from './CardImg'
import { symbolFor } from '@/domain/topic-symbols'
import { cn } from '@/lib/cn'
import { dateWithWeekday, todayISO } from '@/lib/format'
import { CropButton } from '../common/CropButton'
import { GalleryPicker } from '../common/IconGallery'
import { ViewTabs } from '../common/PageViews'
import { PillMenu } from '../common/PillMenu'
import { Photo } from '../explore/PhotoField'
import { usePreference } from '../prefs/usePreference'
import { Pastas } from '../studies/Pastas'
import type { SpiritActions, SpiritData } from './data'
import { Scene, sceneOf } from './scenes'
import { AutoText, FavHeart, Glyph, PHOTOS } from './ui'

/**
 * As folhas dos livros (prévia aprovada em 29/12), como as páginas do Notion dela: capa larga, ícone, título, texto livre,
 * as divisórias em pastas coloridas e as folhas em galeria ou lista. Capa, ícone, capa da galeria e cor são de cada folha.
 */
export type SheetLook = { cover?: string | null; y?: number; card?: string | null; cardY?: number }
export const TREE = new Set(['capitulo', 'pagina', 'ficha', 'pratica', 'carta', 'metodo'])
const lookOf = (n: SpiritNode) => n.look as SheetLook
export const colorOf = (n: SpiritNode) => n.color ?? (bookInfo(n.book) ?? DECK_BOOKS[n.book as 'taro'])?.c1 ?? SPIRIT_COLOR
const SABA_ICON: Record<string, string> = { Samhain: '🎃', Yule: '🌲', Imbolc: '🕯️', Ostara: '🌷', Beltane: '🔥', Litha: '☀️', Lughnasadh: '🌾', Mabon: '🍂' }
export const iconOf = (n: SpiritNode) => n.icon || SABA_ICON[(n.builtinKey ?? '').replace(/^.*saba:/, '')] || ((n.kind === 'celebracao' || /:esba:/.test(n.builtinKey ?? '')) && '🌕') || symbolFor(n.title).replace('🔖', n.kind === 'carta' ? '🃏' : '🪶')
/** A capa da folha: a que ela pôs, a foto que já tinha ou nenhuma (`null`). `undefined` = o desenho na cor da folha. */
const coverOf = (n: SpiritNode) => (n.kind === 'carta' && lookOf(n).cover === undefined ? undefined : lookOf(n).cover !== undefined ? lookOf(n).cover : (n.image ?? undefined))
const cardOf = (n: SpiritNode) => lookOf(n).card ?? coverOf(n) ?? undefined

const GRADS = ['linear-gradient(115deg,#51356f,#a35d86 55%,#e6b7a5)', 'linear-gradient(120deg,#1f4a55,#5c9a92)', 'linear-gradient(120deg,#2d3f73,#8fa6d6)', 'linear-gradient(120deg,#6d3a4c,#d9a0a9)', 'linear-gradient(120deg,#3a4a2f,#a9bf8c)', 'linear-gradient(120deg,#2b1c46,#7c5cb0)']
const SCENES = ['samhain', 'yule', 'imbolc', 'ostara', 'beltane', 'litha', 'lughnasadh', 'mabon', 'lua-do-lobo', 'lua-escura', 'lua-da-tempestade', 'lua-do-feno', 'lua-do-milho', 'lua-da-colheita', 'lua-do-sangue', 'lua-do-carvalho', 'lua-dos-prados', 'lua-da-lebre']
const EMOJIS = ['🌙', '☀️', '✨', '🔮', '🕯️', '🔥', '💧', '🍃', '⛰️', '🌿', '🌹', '🌲', '🍂', '🌷', '🎃', '🌾', '🗝️', '📿', '🪄', '🧿', '🐈‍⬛', '🦉', '🐍', '🦋', '⚗️', '🏺', '🛁', '🫙', '💎', '🪨', '🔢', '🎨', '🃏', '📖', '📜', '🙏', '🪷', '🤍', '💋', '🥂', '🍷', '🗡️']
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0)

function CoverArt({ v, n, y = 50, card }: { v: string | undefined; n: SpiritNode; y?: number; /** na galeria, a carta mostra o desenho dela */ card?: boolean }) {
  const deck = n.kind === 'carta' ? (n.book === 'taro' ? 'taro' : 'cigano') : n.kind === 'metodo' ? (n.book === 'taro' ? 'tiragens' : 'tiragens-verde') : null
  const auto = deck ? <img src={`/cenas/blocos/${deck}.svg`} alt="" loading="lazy" decoding="async" /> : n.kind === 'celebracao' || sceneOf(n) ? <Scene n={n} /> : <i className={`cov-auto is-${hash(n.id) % 4}`} />
  if (card && !v && n.kind === 'carta' && (n.image || cardArt(n))) return <span className="cov is-card" style={{ '--c': colorOf(n) } as CSSProperties} aria-hidden><CardImg n={n} /></span>
  const g = v?.match(/^g(\d)$/)
  const s = v?.match(/^s:([a-z-]+)$/)
  return (
    <span className="cov" style={{ '--c': colorOf(n), '--y': `${y}%` } as CSSProperties} aria-hidden>
      {!v ? auto : g ? <i style={{ background: GRADS[Number(g[1])] ?? GRADS[0] }} /> : s ? <img src={`/cenas/${s[1]}.svg`} alt="" loading="lazy" decoding="async" /> : <Photo src={v} alt="" fallback={auto} />}
    </span>
  )
}
export const CardArt = ({ n }: { n: SpiritNode }) => <CoverArt card v={cardOf(n)} n={n} y={lookOf(n).card ? lookOf(n).cardY : lookOf(n).y} />

/* ---------- Aparência ---------- */

type Tab = 'capa' | 'icone' | 'galeria' | 'cor'

function Appearance({ n, tab, onTab, actions }: { n: SpiritNode; tab: Tab | null; onTab: (t: Tab | null) => void; actions: SpiritActions }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [link, setLink] = useState('')
  const [own, setOwn] = useState('')
  const look = (p: SheetLook) => actions.patch(n, { look: { ...n.look, ...p } })
  const isCard = tab === 'galeria'
  const cur = isCard ? lookOf(n).card : coverOf(n)
  const put = (v: string) => (setErr(''), look(isCard ? { card: v, cardY: 50 } : { cover: v, y: 50 }))
  const send = async (f: File | undefined) => {
    if (!f) return
    setBusy(true)
    setErr('')
    try {
      put(await uploadPhoto(f, PHOTOS))
    } catch (x) {
      setErr(x instanceof MediaError ? x.message : 'Não deu para enviar a imagem.')
    } finally {
      setBusy(false)
    }
  }
  const shown = isCard ? cardOf(n) : (coverOf(n) ?? undefined)
  return (
    <Dialog open={!!tab} onOpenChange={(o) => !o && onTab(null)} title="Aparência" description={n.title} accent={colorOf(n)} side>
      {tab && (
        <div className="lk-ed">
          <Segmented label="O que mudar" value={tab} onChange={onTab} options={[{ value: 'capa', label: 'Capa' }, { value: 'icone', label: 'Ícone' }, { value: 'galeria', label: 'Na galeria' }, { value: 'cor', label: 'Cor' }]} />
          {tab === 'cor' && <ColorField label="Cor da folha" value={colorOf(n)} onChange={(color) => actions.patch(n, { color })} />}
          {tab === 'icone' && (
            <>
              <div className="lk-emo" role="group" aria-label="Símbolos">
                {EMOJIS.map((e) => (
                  <button key={e} type="button" aria-label={`Usar ${e}`} aria-pressed={n.icon === e} onClick={() => actions.patch(n, { icon: e })}>
                    {e}
                  </button>
                ))}
              </div>
              <form
                className="lk-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  const v = [...own.trim()].slice(0, 6).join('')
                  if (!v) return
                  actions.patch(n, { icon: v })
                  setOwn('')
                }}
              >
                <input className="input input-sm" value={own} maxLength={16} placeholder="Ou cole um emoji" aria-label="Outro emoji" onChange={(e) => setOwn(e.target.value)} />
                <Button type="submit" size="sm" variant="secondary">
                  Usar
                </Button>
              </form>
              <GalleryPicker label="Minhas imagens e GIFs" selected={n.icon} onPick={(icon) => actions.patch(n, { icon })} />
            </>
          )}
          {(tab === 'capa' || isCard) && (
            <>
              {(shown || isCard) && (
                <span className={cn('lk-prev', isCard && 'is-card')}>
                  <CoverArt v={shown} n={n} y={(isCard && lookOf(n).card ? lookOf(n).cardY : lookOf(n).y) ?? 50} />
                </span>
              )}
              <div className="lk-row">
                <label className="btn btn-secondary btn-sm">
                  <ImagePlus aria-hidden /> {busy ? 'Enviando…' : 'Foto ou GIF'}
                  <input type="file" accept="image/*" className="sr-only" disabled={busy} aria-label={isCard ? 'Foto ou GIF da galeria' : 'Foto ou GIF da capa'} onChange={(e) => (void send(e.target.files?.[0]), (e.target.value = ''))} />
                </label>
                {cur && !/^(g\d|s:)/.test(cur) && <CropButton className="btn btn-secondary btn-sm" src={cur} folder={PHOTOS} onDone={(v) => look(isCard ? { card: v } : { cover: v })} />}
                {isCard ? (
                  lookOf(n).card && (
                    <Button size="sm" variant="secondary" onClick={() => look({ card: null })}>
                      Usar a capa da folha
                    </Button>
                  )
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => look({ cover: null })}>
                    Sem capa
                  </Button>
                )}
              </div>
              {cur && !/^g\d$/.test(cur) && (
                <label className="lk-y">
                  Altura da imagem
                  <input type="range" min={0} max={100} value={(isCard ? lookOf(n).cardY : lookOf(n).y) ?? 50} onChange={(e) => look(isCard ? { cardY: Number(e.target.value) } : { y: Number(e.target.value) })} />
                </label>
              )}
              <form
                className="lk-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!/^https:\/\/\S+$/.test(link.trim())) return setErr('Cole o endereço da imagem ou do GIF, começando com https://')
                  put(link.trim().slice(0, 2000))
                  setLink('')
                }}
              >
                <input className="input input-sm" type="url" value={link} placeholder="Ou cole o link de uma imagem ou GIF" aria-label="Link da imagem ou do GIF" onChange={(e) => setLink(e.target.value)} />
                <Button type="submit" size="sm" variant="secondary">
                  Usar
                </Button>
              </form>
              {err && (
                <p className="pg-pick-err" role="alert">
                  {err}
                </p>
              )}
              <div className="lk-grid" role="group" aria-label="Capas prontas">
                {[...SCENES.map((s) => `s:${s}`), ...GRADS.map((_, i) => `g${i}`)].map((v, i) => (
                  <button key={v} type="button" aria-label={`Capa pronta ${i + 1}`} aria-pressed={cur === v} onClick={() => put(v)}>
                    <CoverArt v={v} n={n} />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </Dialog>
  )
}

/* ---------- O alto da folha ---------- */

export function SheetHead({ n, actions, onEdit, onGone, onOpen, onVersions, onLinks, onFields, alone, children }: { /** sem folhas dentro: as tiragens */ alone?: boolean; onLinks?: () => void; onFields?: () => void; n: SpiritNode; actions: SpiritActions; onEdit: () => void; onGone: () => void; onOpen: (n: SpiritNode) => void; onVersions?: () => void; children?: ReactNode }) {
  const [tab, setTab] = useState<Tab | null>(null)
  const cover = coverOf(n)
  const add = (kind: 'pagina' | 'capitulo') => onOpen({ ...n, id: actions.addInside(n, n.book, kind, kind === 'pagina' ? 'Nova folha' : 'Nova divisória', { templateId: null }), kind })
  return (
    <>
      {cover !== null && (
        <div className="sh-cover">
          <CoverArt v={cover} n={n} y={lookOf(n).y} />
          <button type="button" onClick={() => setTab('capa')}>
            Trocar a capa
          </button>
        </div>
      )}
      <header className={cn('sh-head', cover === null && 'is-bare')}>
        <button type="button" className="sh-icon" aria-label="Trocar o ícone" title="Trocar o ícone" onClick={() => setTab('icone')}>
          <Glyph name={iconOf(n)} />
        </button>
        <span className="sh-acts">
          <FavHeart on={n.favorite} label={n.title} onChange={(favorite) => actions.patch(n, { favorite })} />
          <button type="button" className="icon-btn icon-btn-sm" aria-label="Aparência: capa, ícone e cor" title="Capa, ícone e cor" onClick={() => setTab('capa')}>
            <Palette aria-hidden />
          </button>
          <Menu label={`Mais opções de ${n.title}`} trigger={<button type="button" className="icon-btn icon-btn-sm" aria-label={`Mais opções de ${n.title}`} title="Mais opções"><MoreHorizontal aria-hidden /></button>}>
            {(close) => (
              <>
                {!alone && (
                  <>
                    <button type="button" onClick={() => (close(), onEdit())}>
                      Editar e mudar de lugar
                    </button>
                    <button type="button" onClick={() => (close(), add('pagina'))}>
                      Nova folha aqui dentro
                    </button>
                    <button type="button" onClick={() => (close(), add('capitulo'))}>
                      Nova divisória aqui dentro
                    </button>
                    {n.kind !== 'capitulo' && (
                      <button type="button" onClick={() => (close(), onOpen({ ...n, id: actions.duplicate(n) }))}>
                        Duplicar
                      </button>
                    )}
                  </>
                )}
                {onLinks && (
                  <button type="button" onClick={() => (close(), onLinks())}>
                    Ligar a outra coisa
                  </button>
                )}
                {onFields && (
                  <button type="button" onClick={() => (close(), onFields())}>
                    Mudar os campos
                  </button>
                )}
                {onVersions && (
                  <button type="button" onClick={() => (close(), onVersions())}>
                    Versões anteriores
                  </button>
                )}
                {!alone && <hr />}
                <button type="button" className="is-danger" onClick={() => (close(), actions.removeTree(n), onGone())}>
                  Excluir
                </button>
              </>
            )}
          </Menu>
        </span>
        <h1 aria-label={n.title}>
          <AutoText key={n.id} single max={300} label="Título" value={n.title} onSave={(v) => v.trim() && actions.patch(n, { title: v.trim() })} />
        </h1>
        {n.subtitle && <p className="sp-sub">{n.subtitle}</p>}
        {children}
      </header>
      <Appearance n={n} tab={tab} onTab={setTab} actions={actions} />
    </>
  )
}

function Menu({ trigger, label, children }: { trigger: ReactNode; label: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="sp-menu" align="end" sideOffset={4} collisionPadding={10} aria-label={label}>
          {children(() => setOpen(false))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/* ---------- Galeria e lista ---------- */

type Item = { n: SpiritNode; sub?: string }
export function LeafCards({ items, onOpen, label }: { items: Item[]; onOpen: (n: SpiritNode) => void; label: string }) {
  return (
    <ul className="lf-grid" aria-label={label}>
      {items.map(({ n, sub }) => (
        <li key={n.id}>
          <button type="button" className="lf-card" onClick={() => onOpen(n)}>
            <CardArt n={n} />
            <span className="lf-name">
              <Glyph name={iconOf(n)} />
              <span>
                <b>{n.title}</b>
                {sub && <small>{sub}</small>}
              </span>
              {n.favorite && <Heart className="lf-fav" aria-label="Favorito" />}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

const plain = (n: SpiritNode) => nodeText({ ...n, title: '', subtitle: n.subtitle, fields: n.fields.filter((f) => f.value.trim()) } as SpiritNode).replace(/\s+/g, ' ').trim().slice(0, 150)
/** A lista: uma faixa para cada folha, com a miniatura da capa, o começo do texto e o estudo. */
export function LeafList({ items, onOpen, label, end }: { items: Item[]; onOpen: (n: SpiritNode) => void; label: string; end?: (n: SpiritNode) => ReactNode }) {
  return (
    <ul className="lf-list" aria-label={label}>
      {items.map(({ n, sub }) => (
        <li key={n.id} style={{ '--c': colorOf(n) } as CSSProperties}>
          <button type="button" onClick={() => onOpen(n)}>
            <CardArt n={n} />
            <span className="lf-tx">
              <b>
                <Glyph name={iconOf(n)} /> {n.title}
              </b>
              <small>{sub ?? (plain(n) || 'Em branco')}</small>
            </span>
            {n.study !== 'nao_estudado' && <span className="lf-st" style={{ '--s': STUDY_STATE[n.study].color } as CSSProperties}>{STUDY_STATE[n.study].label}</span>}
          </button>
          {end ? end(n) : n.favorite && <Heart className="lf-fav" aria-label="Favorito" />}
        </li>
      ))}
    </ul>
  )
}

/* ---------- O que está dentro ---------- */

const FOLDERS: Record<string, string[]> = {
  'bruxaria-grimorio': ['#b05a3c', '#5b6fb8', '#4b4a7c', '#3f8a86', '#8a6a4f', '#b8486a', '#4c8a5f', '#7d5bb5'],
  'bruxaria-sombras': ['#4a2f7d', '#7a4a94', '#3d3f80', '#8a4a78', '#6350a0', '#2f4f78'],
  'pombagira-grimorio': ['#b23a56', '#8f2a48', '#c2586a', '#7c1d36', '#a0506a', '#9a3b2f'],
  taro: ['#3f5296', '#5b4a9c', '#2f6a8c', '#7a4a94'],
  cigano: ['#2f7a60', '#3f6a94', '#7a5a34', '#8a4a68'],
  'pombagira-sombras': ['#74142e', '#94304a', '#5a1a3a', '#8a2f2a', '#7a3a52', '#4a1426'],
}
const inBlocks = (n: SpiritNode) => {
  const text = JSON.stringify(n.blocks)
  return (id: string) => text.includes(id)
}

/** Na folha de um Sabá, Esbá ou propriedade: ir para a página de planejar (Roda do Ano ou Propriedades) e para a folha no outro livro. */
export function OriginLinks({ n, data }: { n: SpiritNode; data: SpiritData }) {
  const navigate = useNavigate()
  const origin = typeof n.meta.of === 'string' ? data.byId.get(n.meta.of) : undefined
  if (!origin) return null
  const other = n.book.endsWith('-grimorio') ? 'bruxaria-sombras' : 'bruxaria-grimorio'
  const twin = leafOf(data.nodes, origin, other)
  return (
    <nav className="sh-links" aria-label="Outras páginas dele">
      <button type="button" className="chip" onClick={() => void navigate(nodeRoute(origin) as never)}>
        <Compass aria-hidden /> {origin.kind === 'celebracao' ? 'Roda do Ano' : 'Propriedades'}
      </button>
      {twin && (
        <button type="button" className="chip" onClick={() => void navigate(nodeRoute(twin) as never)}>
          <BookOpen aria-hidden /> {other === 'bruxaria-sombras' ? 'Livro das Sombras' : 'Grimório'}
        </button>
      )}
    </nav>
  )
}

/** As divisórias (pastas) e as folhas de uma página do livro. */
export function Inside({ n, data, actions, onOpen, always, children }: { /** o texto da folha: as divisórias vêm antes dele e as folhas depois (29/12) */ children?: ReactNode; n: SpiritNode; data: SpiritData; actions: SpiritActions; onOpen: (n: SpiritNode) => void; /** num capítulo, os botões aparecem mesmo vazio */ always?: boolean }) {
  const pref = usePreference<{ view: string }>('livros-visao', { view: 'galeria' })
  const [show, setShow] = useState('')
  const shadows = n.book.endsWith('-sombras')
  const kids = (data.kids.get(n.id) ?? []).filter((x) => TREE.has(x.kind))
  const linked = inBlocks(n)
  const folders = kids.filter((x) => x.kind === 'capitulo')
  const all = subtree(n.id, data.kids).filter((x) => TREE.has(x.kind) && x.kind !== 'capitulo')
  const props = data.of('propriedade').filter((p) => all.some((x) => x.propertyIds.includes(p.id)))
  // com filtro, procura também nas folhas das divisórias de dentro
  const leaves = show ? all.filter((x) => (show === 'favorito' ? x.favorite : x.study === show || x.propertyIds.includes(show))) : kids.filter((x) => x.kind !== 'capitulo' && !linked(x.id))
  if (!kids.length && !always) return children
  const add = (kind: 'capitulo' | 'pagina' | 'ficha' | 'pratica') => onOpen({ ...n, id: actions.addInside(n, n.book, kind, { capitulo: 'Nova divisória', pagina: 'Nova folha', ficha: 'Nova ficha', pratica: 'Nova prática' }[kind]), kind })
  const colors = FOLDERS[n.book] ?? [colorOf(n)]
  // no capítulo por propriedade, as folhas já estão nos grupos de cima
  const grouped = n.meta.byProperty === true && !show
  const today = todayISO()
  const items = (grouped ? [] : leaves).map((x) => {
    const origin = typeof x.meta.of === 'string' ? data.byId.get(x.meta.of) : undefined
    const [year, next] = origin?.kind === 'celebracao' ? [0, 1].map((i) => celebrationDate(origin, Number(today.slice(0, 4)) + i)) : []
    const date = year && year >= today ? year : next
    return { n: x, sub: date ? dateWithWeekday(date) : undefined }
  })
  return (
    <>
      {folders.length > 0 && !show && (
        <section aria-label="Divisórias" className="sh-folders">
          <h2>Divisórias</h2>
          <Pastas
            label="Divisórias"
            items={folders.map((f, i) => {
              const inside = (data.kids.get(f.id) ?? []).filter((x) => TREE.has(x.kind))
              const count = subtree(f.id, data.kids).filter((x) => TREE.has(x.kind)).length
              return { key: f.id, label: f.title, color: f.color ?? colors[i % colors.length]!, mark: <Glyph name={iconOf(f)} />, info: count ? `${count} ${count === 1 ? 'folha' : 'folhas'}` : typeof f.meta.shows === 'string' ? 'ver tudo' : 'em branco', papers: inside.slice(0, 2).map((x) => x.title), onOpen: () => onOpen(f) }
            })}
          />
        </section>
      )}
      {children}
      <section aria-label="Folhas">
        <div className="sh-bar">
          <ViewTabs label="Jeito de ver" options={[{ id: 'galeria', label: 'Galeria', icon: LayoutGrid }, { id: 'lista', label: 'Lista', icon: List }] as never} enabled={['galeria', 'lista']} value={pref.value.view} onChange={(view) => pref.save({ view })} />
          {all.length > 3 && <PillMenu label="Filtrar" value={show} neutral="" onChange={setShow} options={[{ value: '', label: 'Tudo' }, { value: 'favorito', label: 'Favoritos' }, ...Object.entries(STUDY_STATE).map(([value, s]) => ({ value, label: s.label, color: s.color })), ...props.map((p) => ({ value: p.id, label: p.title }))]} />}
          <span className="sh-bar-end">
            <Button size="sm" variant="secondary" onClick={() => add('capitulo')}>
              <Plus aria-hidden /> Divisória
            </Button>
            <Button size="sm" onClick={() => add('pagina')}>
              <Plus aria-hidden /> Folha
            </Button>
            <Menu label="Outros tipos de folha" trigger={<button type="button" className="icon-btn icon-btn-sm" aria-label="Outros tipos de folha" title="Outros tipos de folha"><ChevronDown aria-hidden /></button>}>
              {(close) => (
                <>
                  <button type="button" onClick={() => (close(), add('ficha'))}>
                    Ficha com campos prontos
                  </button>
                  {shadows && (
                    <button type="button" onClick={() => (close(), add('pratica'))}>
                      Prática com materiais e registro
                    </button>
                  )}
                </>
              )}
            </Menu>
          </span>
        </div>
        {pref.value.view === 'lista' ? <LeafList label="Folhas" items={items} onOpen={onOpen} /> : <LeafCards label="Folhas" items={items} onOpen={onOpen} />}
        {!grouped && !leaves.length && (show || !folders.length) && <p className="text-muted">{show ? 'Nada com esse filtro.' : 'Nenhuma folha aqui ainda.'}</p>}
      </section>
    </>
  )
}
