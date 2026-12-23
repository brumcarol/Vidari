import { foodPath } from '@/domain/food'
import { useMemo, useRef, useState } from 'react'
import * as RD from '@radix-ui/react-dialog'
import { useNavigate } from '@tanstack/react-router'
import { Search, X } from 'lucide-react'
import { PAGES } from '@/config/navigation'
import { useCollection } from '@/data/hooks'
import { groupHits, searchAll, type SearchDoc, type SearchHit } from '@/domain/search-all'
import { usePeek, type PeekKind } from '../item/peek'
import { useLinkables, useOpenRef } from '../links/useLinkables'
import { useSearchBox } from './searchStore'
import { LINK_TYPE_LABELS, type LinkType, type Ref } from '@/domain/links'

const EMPTY: never[] = []
const alive = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)
const br = (d?: string | null) => (d ? d.split('-').reverse().join('/') : null)

/** O que fazer ao escolher um resultado. */
type Go = { page: string } | { ref: Ref } | { peek: PeekKind; id: string } | { to: string; search?: Record<string, string> }
type Doc = SearchDoc & { go: Go; kind?: string }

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
  return useMemo(() => {
    // o texto inteiro do Diário, dos Poemas e dos Fragmentos entra na busca (o título vem do índice das ligações)
    const textOf = new Map<string, string>()
    for (const e of alive(diary)) textOf.set(`diario:${e.id}`, e.body)
    for (const p of alive(poems)) textOf.set(`poema:${p.id}`, `${p.body}\n${p.tags.join(' ')}`)
    for (const f of alive(fragments)) textOf.set(`fragmento:${f.id}`, `${f.text}\n${f.tags.join(' ')}`)
    // Estudos: o caderno de cada tópico (o texto das anotações) entra na busca do tópico
    for (const n of alive(studyNotes)) if (n.plain) textOf.set(`estudo:${n.topicId}`, n.plain)
    const docs: Doc[] = [
      ...PAGES.filter((p) => !p.construction && p.key !== 'cofre').map((p) => ({ key: `page:${p.key}`, group: 'Páginas', title: p.label, sub: p.summary, go: { page: p.path }, kind: 'Página' })),
      ...all.map((x) => ({ key: `${x.type}:${x.id}`, group: groupOf(x.type), title: x.title, sub: x.sub, text: textOf.get(`${x.type}:${x.id}`) ?? null, go: { ref: { type: x.type, id: x.id } }, kind: LINK_TYPE_LABELS[x.type as LinkType] })),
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
  }, [all, diary, poems, fragments, tasks, events, habits, house, beauty, bills, incomes, studyNotes, foods, shop])
}

const FOOD_KIND: Record<string, string> = { ingrediente: 'Ingrediente', preparo: 'Receita', montagem: 'Montagem', produto: 'Produto' }

/** O módulo de cada tipo (o título do grupo nos resultados). */
const MODULE_OF: Record<string, string> = {
  diario: 'Diário', poema: 'Poemas', fragmento: 'Poemas', gasto: 'Finanças', desejo: 'Finanças',
  profissional: 'Saúde', consulta: 'Saúde', treino: 'Saúde', exercicio: 'Saúde', estudo: 'Estudos', estudo_grupo: 'Estudos',
  peca: 'Beleza', look: 'Beleza', referencia: 'Beleza', painel: 'Beleza', paleta: 'Beleza', combinacao: 'Beleza', produto: 'Beleza',
  meta: 'Metas e projetos', projeto: 'Metas e projetos', titulo: 'Assistir', livro: 'Biblioteca', musica: 'Ouvir', album: 'Ouvir', playlist: 'Ouvir',
  lugar: 'Explorar', hobby: 'Hobbies', inspiracao: 'Inspirações', genero: 'Gêneros',
}
const groupOf = (type: string) => MODULE_OF[type] ?? 'Interesses'

function SearchBody({ onClose }: { onClose: () => void }) {
  const docs = useDocs()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const hits = useMemo(() => searchAll(docs, q), [docs, q])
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
          <p className="search-hint">Digite para procurar no app inteiro, inclusive dentro do texto do Diário e dos Poemas. Acentos não importam. Use ↑ ↓ e Enter, ou toque no resultado.</p>
        ) : !flat.length ? (
          <p className="search-hint">Nada encontrado para “{q.trim()}”.</p>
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
                      <span className="search-hit-title">{h.title}</span>
                      {h.kind && <span className="search-hit-kind">{h.kind}</span>}
                    </span>
                    {h.sub && <span className="search-hit-sub">{h.sub}</span>}
                    {h.snippet && <span className="search-hit-snip">{h.snippet}</span>}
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
