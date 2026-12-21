import { useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import { NAV_GROUPS, pageByKey } from '@/config/navigation'
import { Card } from '@/design-system/components'
import { Icon } from '@/design-system/icons/Icon'
import { usePageIcon } from '@/design-system/theme/decor'
import { cn } from '@/lib/cn'
import { FAQ, GENERAL_TOPICS, GUIDE_EXAMPLES, type GuideTopic } from './content'

/** As partes do Guia: Começo, as áreas do menu (na mesma ordem), Sistema e Perguntas frequentes. */
export type GuideArea = 'comeco' | 'organizacao' | 'interesses' | 'palavras' | 'financas' | 'saude' | 'estudos' | 'espiritualidade' | 'beleza' | 'sistema' | 'perguntas'
const AREA_TOPICS: Record<Exclude<GuideArea, 'perguntas'>, string[]> = {
  comeco: ['navegacao', 'instalar', 'salvamento', 'busca-geral', 'barra-padrao', 'paginas-itens', 'minha-ordem', 'paineis', 'ligacoes', 'cores'],
  organizacao: ['dashboard', 'caixa-de-entrada', 'calendario', 'compromissos-cor', 'rotina', 'pendencias', 'habitos', 'casa', 'metas'],
  interesses: ['explorar', 'inspiracoes', 'generos', 'assistir', 'biblioteca', 'leitura-2', 'hobbies', 'musica'],
  palavras: ['avaliacoes', 'caderno-de-poemas', 'diario-terapeutico'],
  financas: ['financas', 'wishlist', 'ligacoes-financas-2'],
  saude: ['saude', 'ocorrencias'],
  estudos: ['estudos'],
  espiritualidade: ['espiritualidade'],
  beleza: ['beleza', 'identidade-visual', 'guarda-roupa'],
  sistema: ['sistema', 'aparencia', 'paleta-mao', 'configuracoes', 'lixeira', 'cofre'],
}
export const GUIDE_AREAS: { key: GuideArea; label: string }[] = [
  { key: 'comeco', label: 'Começo' },
  ...NAV_GROUPS.map((g) => ({ key: g.key as GuideArea, label: g.label })),
  { key: 'perguntas', label: 'Perguntas frequentes' },
]
/** Tópico → página que ele explica (para o “Abrir …”). */
const TOPIC_PAGE: Record<string, string> = {
  'caixa-de-entrada': 'inbox',
  'caderno-de-poemas': 'poemas',
  'diario-terapeutico': 'diario',
  musica: 'ouvir',
  'paleta-mao': 'aparencia',
  'compromissos-cor': 'calendario',
}

const norm = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
const byId = new Map(GENERAL_TOPICS.map((t) => [t.id, t]))
const mapped = new Set(Object.values(AREA_TOPICS).flat())
/** Os tópicos de uma parte (o que não foi posto em nenhuma parte fica em Começo, para nunca sumir). */
const topicsOf = (a: Exclude<GuideArea, 'perguntas'>): GuideTopic[] => [
  ...AREA_TOPICS[a].map((id) => byId.get(id)).filter((t): t is GuideTopic => !!t),
  ...(a === 'comeco' ? GENERAL_TOPICS.filter((t) => !mapped.has(t.id)) : []),
]
const areaOf = (id: string) => (Object.keys(AREA_TOPICS) as (keyof typeof AREA_TOPICS)[]).find((a) => AREA_TOPICS[a].includes(id)) ?? 'comeco'

/**
 * O Guia (Sistema › Guia, 21/12): a busca acha em todos os tópicos e nas perguntas; o índice à esquerda
 * separa por área, na ordem do menu. Cada tópico explica a página, com um exemplo e o link para abrir.
 */
export function GuideContent({ area, q, onChange }: { area: GuideArea; q: string; onChange: (next: { area?: GuideArea; q?: string }) => void }) {
  const search = norm(q.trim())
  const results = useMemo(() => {
    if (!search) return null
    const topics = GENERAL_TOPICS.filter((t) => norm([t.title, ...t.body, GUIDE_EXAMPLES[t.id] ?? ''].join(' ')).includes(search))
    const faq = FAQ.filter((f) => norm(`${f.q} ${f.a}`).includes(search))
    return { topics, faq }
  }, [search])
  const label = GUIDE_AREAS.find((a) => a.key === area)?.label ?? ''

  return (
    <div className="guide">
      <nav className="guide-nav" aria-label="Partes do Guia">
        <label className="inbox-search guide-search">
          <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          <span className="sr-only">Buscar no Guia</span>
          <input type="search" value={q} placeholder="Buscar no Guia" onChange={(e) => onChange({ q: e.target.value })} />
        </label>
        <ul className="guide-areas">
          {GUIDE_AREAS.map((a) => {
            const n = a.key === 'perguntas' ? FAQ.length : topicsOf(a.key).length
            if (!n) return null
            return (
              <li key={a.key}>
                <button type="button" className={cn('guide-area', !search && area === a.key && 'is-on')} aria-current={!search && area === a.key ? 'true' : undefined} onClick={() => onChange({ area: a.key, q: '' })}>
                  {a.label}
                  <small>{n}</small>
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
      <div className="guide-main">
        {results ? (
          <>
            <h2 className="guide-h">
              {results.topics.length + results.faq.length ? `${results.topics.length + results.faq.length} resultado(s) para “${q.trim()}”` : `Nada encontrado para “${q.trim()}”`}
            </h2>
            {results.topics.map((t) => (
              <TopicCard key={t.id} topic={t} area={GUIDE_AREAS.find((a) => a.key === areaOf(t.id))?.label} />
            ))}
            {results.faq.length > 0 && <FaqCard items={results.faq} />}
          </>
        ) : area === 'perguntas' ? (
          <>
            <h2 className="guide-h">{label}</h2>
            <FaqCard items={FAQ} />
          </>
        ) : (
          <>
            <h2 className="guide-h">{label}</h2>
            {topicsOf(area).map((t) => (
              <TopicCard key={t.id} topic={t} />
            ))}
          </>
        )}
      </div>
    </div>
  )
}

function TopicCard({ topic, area }: { topic: GuideTopic; area?: string }) {
  const iconOf = usePageIcon()
  const page = pageByKey(TOPIC_PAGE[topic.id] ?? topic.id)
  const example = GUIDE_EXAMPLES[topic.id]
  return (
    <Card>
      {area && <small className="guide-eyebrow">{area}</small>}
      <h3 id={topic.id} className="mb-2 mt-0 flex items-center gap-2 text-xl font-semibold">
        {page && <Icon name={iconOf(page)} className="h-5 w-5 text-muted" />}
        {topic.title}
      </h3>
      {topic.body.map((p, i) => (
        <p key={i} className="mb-2 max-w-[68ch] text-[0.9375rem]">
          {p}
        </p>
      ))}
      {example && (
        <p className="guide-example">
          <b>Exemplo:</b> {example}
        </p>
      )}
      {page && page.key !== 'sistema' && (
        <Link to={page.path} className="text-sm font-semibold text-brand">
          Abrir {page.label} ›
        </Link>
      )}
    </Card>
  )
}

function FaqCard({ items }: { items: { q: string; a: string }[] }) {
  return (
    <Card title="Perguntas frequentes">
      {items.map((f) => (
        <details key={f.q} className="border-t border-line py-3 first:border-0">
          <summary className="cursor-pointer font-semibold">{f.q}</summary>
          <p className="mb-0 mt-2 text-sm text-muted">{f.a}</p>
        </details>
      ))}
    </Card>
  )
}
