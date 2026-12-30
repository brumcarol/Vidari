import { foodPath } from '@/domain/food'
import { useMemo, useRef, useState } from 'react'
import * as RD from '@radix-ui/react-dialog'
import { useNavigate } from '@tanstack/react-router'
import { Search, X } from 'lucide-react'
import { PAGES } from '@/config/navigation'
import { useCollection } from '@/data/hooks'
import { Toggle } from '@/design-system/components'
import { deepText } from '@/lib/search'
import { groupHits, markParts, searchAll, type SearchDoc, type SearchHit } from '@/domain/search-all'
import { usePeek, type PeekKind } from '../item/peek'
import { useLinkables, useOpenRef } from '../links/useLinkables'
import { useSearchBox } from './searchStore'
import { LINK_TYPE_LABELS, type LinkType, type Ref } from '@/domain/links'

const EMPTY: never[] = []
const alive = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)
const br = (d?: string | null) => (d ? d.split('-').reverse().join('/') : null)

/** O que fazer ao escolher um resultado. */
type Go = { page: string } | { ref: Ref } | { peek: PeekKind; id: string } | { to: string; search?: Record<string, string> }
/** `intimate`: Diário, Diário terapêutico e Livros das Sombras. Só aparecem com a chave ligada (28/12). */
type Doc = SearchDoc & { go: Go; kind?: string; intimate?: boolean }

/** A busca geral (lupa no topo ou Ctrl+K): páginas, tudo que dá para ligar e o texto do Diário e dos Poemas. */
export default function SearchPalette() {
  const open = useSearchBox((s) => s.open)
  const setOpen = useSearchBox((s) => s.setOpen)
  return (
    <RD.Root open={open} onOpenChange={setOpen}>
      <RD.Portal>
        <RD.Overlay className="dialog-overlay" />
        <RD.Content className="search-box" aria-describedby={undefined}>
          <RD.Title className="sr-only">Buscar em tudo</RD.Title>
          {open && <SearchBody onClose={() => setOpen(false)} />}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  )
}

function useDocs(): Doc[] {
  const { all } = useLinkables()
  const diary = useCollection('therapy_entries').data ?? EMPTY
  const poems = useCollection('poems').data ?? EMPTY
  const fragments = useCollection('poem_fragments').data ?? EMPTY
  const tasks = useCollection('tasks').data ?? EMPTY
  const events = useCollection('events').data ?? EMPTY
  const habits = useCollection('habits').data ?? EMPTY
  const house = useCollection('house_tasks').data ?? EMPTY
  const beauty = useCollection('beauty_tasks').data ?? EMPTY
  const bills = useCollection('fin_bills').data ?? EMPTY
  const incomes = useCollection('fin_incomes').data ?? EMPTY
  const studyNotes = useCollection('study_notes').data ?? EMPTY
  const foods = useCollection('food_items').data ?? EMPTY
  const shop = useCollection('shop_items').data ?? EMPTY
  const people = useCollection('people').data ?? EMPTY
  const trips = useCollection('trips').data ?? EMPTY
  const papers = useCollection('documents').data ?? EMPTY
  const marks = useCollection('life_marks').data ?? EMPTY
  const books = useCollection('books').data ?? EMPTY
  const reviews = useCollection('reviews').data ?? EMPTY
  const places = useCollection('places').data ?? EMPTY
  const nodes = useCollection('spirit_nodes').data ?? EMPTY
  const records = useCollection('spirit_records').data ?? EMPTY
  const days = useCollection('journal_days').data ?? EMPTY
  const pages = useCollection('journal_pages').data ?? EMPTY
  return useMemo(() => {
    // o texto inteiro do Diário, dos Poemas e dos Fragmentos entra na busca (o título vem do índice das ligações)
    const textOf = new Map<string, string>()
    for (const e of alive(diary)) textOf.set(`diario:${e.id}`, e.body)
    for (const p of alive(poems)) textOf.set(`poema:${p.id}`, `${p.body}\n${p.tags.join(' ')}`)
    for (const f of alive(fragments)) textOf.set(`fragmento:${f.id}`, `${f.text}\n${f.tags.join(' ')}`)
    // Estudos: o caderno de cada tópico (o texto das anotações) entra na busca do tópico
    for (const n of alive(studyNotes)) if (n.plain) textOf.set(`estudo:${n.topicId}`, n.plain)
    // os textos de dentro das outras páginas (28/12)
    const more = (key: string, ...parts: (string | null | undefined)[]) => {
      const t = [textOf.get(key), ...parts].filter(Boolean).join('\n')
      if (t) textOf.set(key, t)
    }
    for (const p of alive(people)) more(`pessoa:${p.id}`, ...[...p.likes, ...p.gifts, ...p.told, ...p.asks].map((x) => x.t), p.notes)
    for (const t of alive(trips)) more(`viagem:${t.id}`, t.place, ...t.days.flatMap((d) => [d.title, ...d.items.map((i) => i.t)]), ...t.bag.map((b) => b.t), t.notes)
    for (const d of alive(papers)) more(`documento:${d.id}`, d.place, d.notes)
    for (const m of alive(marks)) more(`marco:${m.id}`, m.body, String(m.year))
    for (const b of alive(books)) more(`livro:${b.id}`, ...(b.quotes ?? []).flatMap((q) => [q.text, q.note]))
    for (const p of alive(places)) more(`lugar:${p.id}`, p.notes, p.description, ...(p.visits ?? []).map((v) => v.note))
    for (const r of alive(reviews)) more(`${REVIEW_OF[r.targetType] ?? r.targetType}:${r.targetId}`, ...Object.values(r.answers))
    for (const n of alive(nodes)) more(`espirito:${n.id}`, n.summary, n.plain)
    for (const r of alive(records)) more(`espirito_registro:${r.id}`, deepText(r.data))
    const shadow = new Set(alive(nodes).filter((n) => n.book.endsWith('sombras')).map((n) => n.id))
    const secret = (x: { type: string; id: string }) => x.type === 'diario' || x.type === 'espirito_registro' || (x.type === 'espirito' && shadow.has(x.id))
    const docs: Doc[] = [
      ...PAGES.filter((p) => !p.construction && p.key !== 'cofre').map((p) => ({ key: `page:${p.key}`, group: 'Páginas', title: p.label, sub: p.summary, go: { page: p.path }, kind: 'Página' })),
      ...all.map((x) => ({ key: `${x.type}:${x.id}`, group: groupOf(x.type), title: x.title, sub: x.sub, text: textOf.get(`${x.type}:${x.id}`) ?? null, go: { ref: { type: x.type, id: x.id } }, kind: LINK_TYPE_LABELS[x.type as LinkType], intimate: secret(x) })),
      ...alive(days).map((d) => ({ key: `dia:${d.id}`, group: 'Diário', title: d.title || `Diário de ${br(d.day)}`, sub: `Diário · ${br(d.day)}`, text: [d.freeText, ...Object.values(d.answers).map((a) => a.a)].filter(Boolean).join('\n'), go: { to: '/palavras/meu-diario/dia', search: { d: d.day } }, intimate: true })),
      ...alive(pages).map((p) => ({ key: `pagina-dia:${p.id}`, group: 'Diário', title: p.title || `Página de ${br(p.day)}`, sub: `Página do Diário · ${br(p.day)}`, text: p.plain ?? null, go: { to: '/palavras/meu-diario/dia', search: { d: p.day, aba: 'paginas' } }, intimate: true })),
      ...alive(tasks).map((t) => ({ key: `tarefa:${t.id}`, group: 'Agenda', title: t.title, sub: ['Tarefa', br(t.dueDate)].filter(Boolean).join(' · '), text: t.notes ?? null, go: { peek: 'tarefa' as const, id: t.id } })),
      ...alive(events).map((e) => ({ key: `compromisso:${e.id}`, group: 'Agenda', title: e.title, sub: ['Compromisso', br(e.date)].filter(Boolean).join(' · '), text: e.notes ?? null, go: { peek: 'compromisso' as const, id: e.id } })),
      ...alive(habits).map((h) => ({ key: `habito:${h.id}`, group: 'Agenda', title: h.name, sub: 'Hábito', go: { peek: 'habito' as const, id: h.id } })),
      ...alive(house).map((h) => ({ key: `casa:${h.id}`, group: 'Casa e Beleza', title: h.title, sub: 'Tarefa da casa', text: h.description ?? null, go: { peek: 'casa' as const, id: h.id } })),
      ...alive(beauty).map((b) => ({ key: `beleza:${b.id}`, group: 'Casa e Beleza', title: b.title, sub: 'Cuidado de beleza', go: { peek: 'beleza' as const, id: b.id } })),
      ...alive(bills).map((b) => ({ key: `conta:${b.id}`, group: 'Finanças', title: b.name, sub: 'Despesa fixa', go: { to: '/pilares/financas/despesas-fixas' } })),
      ...alive(incomes).map((i) => ({ key: `entrada:${i.id}`, group: 'Finanças', title: i.description, sub: 'Entrada', go: { to: '/pilares/financas/entradas' } })),
      // Alimentação e Compras (23/12): cada coisa da Biblioteca abre a página dela; as compras abrem Compras gerais
      ...alive(foods).map((f) => ({ key: `comida:${f.id}`, group: 'Alimentação', title: f.name, sub: FOOD_KIND[f.kind] ?? 'Alimentação', text: f.description ?? null, go: { to: foodPath(f), search: { item: f.id } } })),
      ...alive(shop).filter((x) => x.kind === 'geral' && x.status !== 'cancelado').map((x) => ({ key: `compra:${x.id}`, group: 'Compras', title: x.name, sub: ['Compra', x.category].filter(Boolean).join(' · '), text: x.description ?? null, go: { to: '/pilares/financas/compras/gerais' } })),
    ]
    return docs
  }, [all, diary, poems, fragments, tasks, events, habits, house, beauty, bills, incomes, studyNotes, foods, shop, people, trips, papers, marks, books, reviews, places, nodes, records, days, pages])
}

const FOOD_KIND: Record<string, string> = { ingrediente: 'Ingrediente', preparo: 'Receita', montagem: 'Prato montado', produto: 'Produto' }

/** O módulo de cada tipo (o título do grupo nos resultados). */
const MODULE_OF: Record<string, string> = {
  diario: 'Diário', poema: 'Poemas', fragmento: 'Poemas', gasto: 'Finanças', desejo: 'Finanças',
  profissional: 'Saúde', consulta: 'Saúde', treino: 'Saúde', exercicio: 'Saúde', estudo: 'Estudos', estudo_grupo: 'Estudos',
  peca: 'Beleza', look: 'Beleza', referencia: 'Beleza', painel: 'Beleza', paleta: 'Beleza', combinacao: 'Beleza', produto: 'Beleza',
  meta: 'Metas e projetos', projeto: 'Metas e projetos', titulo: 'Assistir', livro: 'Biblioteca', autor: 'Biblioteca', musica: 'Ouvir', album: 'Ouvir', artista: 'Ouvir', playlist: 'Ouvir',
  pessoa: 'Pessoas', viagem: 'Viagens', documento: 'Documentos', marco: 'Linha da vida', espirito: 'Espiritualidade', espirito_registro: 'Espiritualidade',
  lugar: 'Explorar', hobby: 'Hobbies', inspiracao: 'Inspirações', genero: 'Gêneros',
}
/** a avaliação aparece na coisa avaliada */
const REVIEW_OF: Record<string, string> = { filme: 'titulo', serie: 'titulo', temporada: 'titulo', episodio: 'titulo' }
const groupOf = (type: string) => MODULE_OF[type] ?? 'Interesses'

function Marked({ text, q }: { text: string; q: string }) {
  return <>{markParts(text, q).map((p, i) => (p.hit ? <mark key={i}>{p.t}</mark> : p.t))}</>
}

function SearchBody({ onClose }: { onClose: () => void }) {
  const docs = useDocs()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  // desligada sempre que a busca abre: fechar já esconde de novo
  const [intimate, setIntimate] = useState(false)
  const found = useMemo(() => searchAll(docs, q), [docs, q])
  const hits = useMemo(() => (intimate ? found : found.filter((h) => !h.intimate)), [found, intimate])
  const hidden = found.length - hits.length
  const allGroups = useMemo(() => groupHits(hits), [hits])
  // filtro por módulo (Tudo, Páginas, Ouvir, Saúde…): só os módulos que têm resultado
  const [mod, setMod] = useState<string | null>(null)
  const groups = useMemo(() => (mod ? allGroups.filter((g) => g.group === mod) : allGroups), [allGroups, mod])
  const flat = useMemo(() => groups.flatMap((g) => g.hits), [groups])
  const navigate = useNavigate()
  const openRef = useOpenRef()
  const peek = usePeek((s) => s.open)

  const go = (h: SearchHit<Doc>) => {
    onClose()
    const g = h.go
    if ('page' in g) void navigate({ to: g.page } as never)
    else if ('ref' in g) openRef(g.ref)
    else if ('peek' in g) peek({ tipo: g.peek, id: g.id })
    else void navigate({ to: g.to, search: g.search } as never)
  }
  const move = (delta: number) => {
    if (!flat.length) return
    const next = (sel + delta + flat.length) % flat.length
    setSel(next)
    listRef.current?.querySelector(`[data-i="${next}"]`)?.scrollIntoView({ block: 'nearest' })
  }

  let i = -1
  return (
    <>
      <div className="search-head">
        <Search className="h-5 w-5 shrink-0 text-muted" aria-hidden />
        <input
          autoFocus
          className="search-input"
          placeholder="Buscar em tudo: páginas, filmes, poemas, Diário, consultas…"
          aria-label="Buscar em tudo"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setSel(0)
            setMod(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              move(1)
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              move(-1)
            } else if (e.key === 'Enter' && flat[sel]) {
              e.preventDefault()
              go(flat[sel])
            }
          }}
        />
        <RD.Close className="dialog-close" aria-label="Fechar">
          <X className="h-4 w-4" />
        </RD.Close>
      </div>
      {q.trim() && (
        <div className="search-count">
          <span role="status">
            {hits.length} {hits.length === 1 ? 'resultado' : 'resultados'}
            {hidden > 0 && `, mais ${hidden} em textos íntimos`}
          </span>
          <Toggle checked={intimate} onChange={(v) => (setIntimate(v), setSel(0), setMod(null))} label="Mostrar textos íntimos" />
        </div>
      )}
      {allGroups.length > 0 && (
        <div className="search-mods" role="group" aria-label="Filtrar por módulo">
          <button type="button" className="search-mod" aria-pressed={mod === null} onClick={() => { setMod(null); setSel(0) }}>
            Tudo <b>{hits.length}</b>
          </button>
          {allGroups.map((g) => (
            <button key={g.group} type="button" className="search-mod" aria-pressed={mod === g.group} onClick={() => { setMod(g.group); setSel(0) }}>
              {g.group} <b>{g.hits.length}</b>
            </button>
          ))}
        </div>
      )}
      <div className="search-list" ref={listRef} role="listbox" aria-label="Resultados">
        {!q.trim() ? (
          <p className="search-hint">Digite para procurar no app inteiro, inclusive dentro dos textos. Diário e Livros das Sombras só aparecem com a chave ligada. Acentos não importam. Use ↑ ↓ e Enter, ou toque no resultado.</p>
        ) : !flat.length ? (
          <p className="search-hint">{hidden ? `Fora dos textos íntimos, nada para “${q.trim()}”.` : `Nada encontrado para “${q.trim()}”.`}</p>
        ) : (
          groups.map((g) => (
            <section key={g.group} className="search-group">
              <h3 className="search-group-title">
                {g.group} <span>{g.hits.length}</span>
              </h3>
              {g.hits.map((h) => {
                i += 1
                const n = i
                return (
                  <button key={h.key} type="button" role="option" aria-selected={n === sel} data-i={n} className="search-hit" onMouseMove={() => n !== sel && setSel(n)} onClick={() => go(h)}>
                    <span className="search-hit-top">
                      <span className="search-hit-title"><Marked text={h.title} q={q} /></span>
                      {h.kind && <span className="search-hit-kind">{h.kind}</span>}
                    </span>
                    {h.sub && <span className="search-hit-sub"><Marked text={h.sub} q={q} /></span>}
                    {h.snippet && <span className="search-hit-snip"><Marked text={h.snippet} q={q} /></span>}
                  </button>
                )
              })}
            </section>
          ))
        )}
      </div>
    </>
  )
}
