import { useMemo, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { Columns2, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import type { Poem } from '@/domain/entities'
import { analyzePoem, fold, poemName, rhymeScheme, sortPoems, topWords } from '@/domain/poems'
import { useInsert } from '@/data/hooks'
import { cn } from '@/lib/cn'
import { Button, EmptyState, Segmented } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { PageHeader } from '../common/PageHeader'
import { PillSelect, ToolbarRow } from '../common/Toolbar'
import { usePoemActions, usePoemsData } from './data'
import { poemHref } from './cards'

export const validateWorkshopSearch = (s: Record<string, unknown>) => (typeof s.poema === 'string' ? { poema: s.poema } : {})

type Mark = 'rep' | 'sil' | 'rima' | 'nada'
/** Uma cor por rima (A, B, C…), claras o bastante para o texto continuar legível por cima. */
const RHYME_COLORS = ['#f6c453', '#7cc4a0', '#8fb3f0', '#e99ab8', '#b9a3ee', '#f0a46c']
const fmt1 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const TOKEN = /([\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*)/u

/** Perguntas para reconstruir um verso (ela responde escrevendo; nada é trocado sozinho). */
const REBUILD = ['Dá para dizer o mesmo com menos palavras?', 'E se a ordem das palavras fosse invertida?', 'Que imagem concreta pode entrar no lugar de uma palavra abstrata?', 'O verbo pode ser mais preciso?', 'E se o verso quebrasse em dois?', 'Como ele soaria lido em voz alta, mais devagar?']

/** Poemas › Oficina: olhar o poema com calma. Contas feitas no próprio app, sem IA; o original nunca muda. */
export function PoemWorkshopPage() {
  const page = pageByKey('poemas-oficina')!
  const search = useSearch({ strict: false }) as { poema?: string }
  const navigate = useNavigate()
  const data = usePoemsData()
  const options = useMemo(() => sortPoems(data.poems.filter((p) => p.body.trim()), 'editado'), [data.poems])
  const poem = options.find((p) => p.id === search.poema) ?? (search.poema ? undefined : options[0])
  return (
    <>
      <PageHeader page={page} />
      <div className="mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36">
        <ToolbarRow>
          {options.length > 0 && (
            <PillSelect
              label="Poema"
              value={poem?.id ?? ''}
              onChange={(id) => void navigate({ to: '/palavras/poemas/oficina', search: { poema: id }, replace: true } as never)}
              options={[...(poem ? [] : [{ value: '', label: 'escolha um poema' }]), ...options.map((p) => ({ value: p.id, label: poemName(p) }))]}
            />
          )}
          <p className="m-0 ml-auto text-sm text-muted">Análise feita no próprio app, sem IA. Nada é mudado sozinho.</p>
        </ToolbarRow>
        {data.loading && !data.poems.length ? (
          <p className="text-sm text-muted">Carregando…</p>
        ) : poem ? (
          <Analysis key={poem.id} poem={poem} all={data.poems} />
        ) : (
          <div className="card">
            <EmptyState title={options.length ? 'Este poema não está aqui.' : 'Ainda não há poemas para revisar.'}>{options.length ? 'Escolha outro na lista acima.' : 'Escreva um poema e volte aqui para olhar para ele com calma.'}</EmptyState>
          </div>
        )}
      </div>
    </>
  )
}

function Analysis({ poem, all }: { poem: Poem; all: Poem[] }) {
  const a = useMemo(() => analyzePoem(poem.body), [poem.body])
  const mine = useMemo(() => topWords(all.map((p) => p.body), 6), [all])
  const [marks, setMarks] = useState<Mark>('rep')
  const [line, setLine] = useState<number | null>(null)
  const [draftOpen, setDraftOpen] = useState(false)
  const rep = new Set(a.repeated.map((r) => fold(r.word)))
  const rhymes = useMemo(() => rhymeScheme(a.lines.map((l) => l.text)), [a.lines])
  const rhymeCount = new Set(rhymes.filter(Boolean)).size
  const shortest = a.stanzas.length > 1 ? a.stanzas.indexOf(Math.min(...a.stanzas)) : -1
  const side = draftOpen || line !== null
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          label="Marcar no poema"
          value={marks}
          onChange={setMarks}
          options={[
            { value: 'rep', label: 'Repetições' },
            { value: 'sil', label: 'Sílabas' },
            { value: 'rima', label: 'Rimas no fim do verso' },
            { value: 'nada', label: 'Nada' },
          ]}
        />
        <Button size="sm" variant={draftOpen ? 'primary' : 'secondary'} className="ml-auto" onClick={() => setDraftOpen(!draftOpen)} aria-pressed={draftOpen}>
          <Columns2 /> {draftOpen ? 'Fechar o rascunho' : 'Abrir rascunho ao lado'}
        </Button>
      </div>
      <dl className="pm-shop-nums">
        <div>
          <dt>Versos</dt>
          <dd>{a.lines.length}</dd>
          <span>{a.stanzas.length} {a.stanzas.length === 1 ? 'estrofe' : 'estrofes'}</span>
        </div>
        <div>
          <dt>Sílabas</dt>
          <dd>{fmt1(a.avgSyllables)}</dd>
          <span>
            média · de {a.minSyllables} a {a.maxSyllables}
          </span>
        </div>
        <div>
          <dt>Repetidas</dt>
          <dd>{a.repeated.length}</dd>
          <span>{a.repeated.length === 1 ? 'palavra' : 'palavras'} com sentido</span>
        </div>
        <div>
          <dt>Variedade</dt>
          <dd>{a.words ? `${Math.round((a.distinct / a.words) * 100)}%` : '—'}</dd>
          <span>
            {a.distinct} de {a.words} palavras
          </span>
        </div>
      </dl>
      <div className={cn('pm-shop', !side && 'is-single')}>
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to={poemHref(poem.id) as never} className="pm-h2 no-underline">
            {poemName(poem)}
          </Link>
          {marks === 'rima' && <span className="text-xs text-muted">{rhymeCount ? `${rhymeCount} ${rhymeCount === 1 ? 'rima' : 'rimas'} no fim dos versos` : 'nenhum fim de verso rima com outro'}</span>}
        </div>
        <ol className="pm-shop-lines" aria-label="Versos do poema">
          {a.lines.map((l, i) => {
            const r = marks === 'rima' ? rhymes[i] : null
            const words = l.text.split(TOKEN)
            const lastWord = words.reduce((n, _t, k) => (k % 2 === 1 ? k : n), -1)
            return (
              <li key={i} className={cn(i > 0 && a.lines[i - 1]!.stanza !== l.stanza && 'is-new-stanza', line === i && 'is-on')} style={r ? ({ '--rh': RHYME_COLORS[(r.charCodeAt(0) - 65) % RHYME_COLORS.length] } as CSSProperties) : undefined}>
                <button type="button" className="pm-shop-line" onClick={() => setLine(line === i ? null : i)} aria-pressed={line === i} aria-label={`Reconstruir o verso: ${l.text.trim()}`}>
                  {words.map((t, k) =>
                    k % 2 === 1 && marks === 'rep' && rep.has(fold(t)) ? (
                      <mark key={k}>{t}</mark>
                    ) : k === lastWord && r ? (
                      <mark key={k} className="is-rhyme">
                        {t}
                      </mark>
                    ) : (
                      <span key={k}>{t}</span>
                    ),
                  )}
                </button>
                {marks === 'sil' && (
                  <span className="pm-shop-syl" title="contagem aproximada de sílabas poéticas">
                    {l.syllables} síl.
                  </span>
                )}
                {r && (
                  <span className="pm-shop-rh" aria-label={`rima ${r}`}>
                    {r}
                  </span>
                )}
              </li>
            )
          })}
        </ol>
        <p className="pm-hint">Toque num verso para reconstruir num rascunho ao lado. O poema original não muda.</p>
      </div>
      {side && (
        <div className="flex min-w-0 flex-col gap-3">
          {line !== null && a.lines[line] && <Rebuild key={line} text={a.lines[line].text} onClose={() => setLine(null)} />}
          {draftOpen && <PoemDraft poem={poem} onClose={() => setDraftOpen(false)} />}
        </div>
      )}
      </div>
      <div className="pm-shop-cards">
        <section className="card pm-side-card" aria-labelledby="pm-o-rep">
          <h2 id="pm-o-rep" className="pm-h2">
            Repetições
          </h2>
          {a.repeated.length ? (
            <ul className="pm-facts">
              {a.repeated.slice(0, 8).map((r) => (
                <li key={r.word}>
                  “{r.word}” aparece {r.count} vezes
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-sm">Nenhuma palavra com sentido se repete.</p>
          )}
          {a.pairs.length > 0 && (
            <p className="m-0 text-sm">
              Expressões que voltam: {a.pairs.slice(0, 4).map((p) => `“${p.words}” (${p.count}×)`).join(', ')}.
            </p>
          )}
          {a.sameStart.length > 0 && <p className="m-0 text-sm">Versos que começam igual: {a.sameStart.map((s) => `“${s.word}” (${s.count}×)`).join(', ')}.</p>}
          {(a.repeated.length > 0 || a.sameStart.length > 0) && <p className="pm-hint">A repetição pode ser força (ritmo, insistência) ou cansaço. É de propósito? Só você decide.</p>}
        </section>
        <section className="card pm-side-card" aria-labelledby="pm-o-rit">
          <h2 id="pm-o-rit" className="pm-h2">
            Ritmo
          </h2>
          <p className="m-0 text-sm">
            Versos de {a.minSyllables} a {a.maxSyllables} sílabas (média {fmt1(a.avgSyllables)}). Contagem aproximada, até a última sílaba forte.
          </p>
          {a.maxSyllables - a.minSyllables >= 6 && <p className="m-0 text-sm">Há versos bem curtos ao lado de versos longos: leia em voz alta e veja se a mudança de passo é a que você quer.</p>}
        </section>
        <section className="card pm-side-card" aria-labelledby="pm-o-est">
          <h2 id="pm-o-est" className="pm-h2">
            Estrofes
          </h2>
          <p className="m-0 text-sm">
            {a.stanzas.length} {a.stanzas.length === 1 ? 'estrofe' : 'estrofes'}: {a.stanzas.join(', ')} {a.stanzas.length === 1 && a.stanzas[0] === 1 ? 'verso' : 'versos'}.
          </p>
          {shortest >= 0 && new Set(a.stanzas).size > 1 && <p className="m-0 text-sm">A {shortest + 1}ª estrofe é a mais curta: ela pode ser um respiro ou um fecho.</p>}
        </section>
        <section className="card pm-side-card" aria-labelledby="pm-o-voc">
          <h2 id="pm-o-voc" className="pm-h2">
            Vocabulário e fluidez
          </h2>
          <p className="m-0 text-sm">
            {a.words} palavras, {a.distinct} diferentes{a.words ? ` (${Math.round((a.distinct / a.words) * 100)}% de variedade)` : ''}.
          </p>
          {a.lines.some((l) => l.words >= 14) && <p className="m-0 text-sm">Há versos com 14 palavras ou mais. Verso longo pode respirar bem, ou pedir uma quebra.</p>}
          {mine.length > 0 && <p className="m-0 text-sm">Palavras que você mais usa em todos os poemas: {mine.map((w) => `“${w.word}”`).join(', ')}.</p>}
        </section>
      </div>
    </div>
  )
}

/** O rascunho do poema inteiro ao lado do original. “Salvar como versão” guarda o rascunho nas versões do poema, sem mudar o poema. */
function PoemDraft({ poem, onClose }: { poem: Poem; onClose: () => void }) {
  const data = usePoemsData()
  const actions = usePoemActions()
  const [draft, setDraft] = useState(poem.body)
  const changed = draft.trim() !== poem.body.trim()
  return (
    <section className="card pm-side-card pm-rebuild" aria-label="Rascunho ao lado">
      <div className="flex items-center justify-between gap-2">
        <h2 className="pm-h2">Rascunho ao lado</h2>
        <button type="button" className="icon-btn icon-btn-sm" aria-label="Fechar o rascunho do poema" onClick={onClose}>
          <X aria-hidden />
        </button>
      </div>
      <textarea className="pm-quick-input pm-draft" aria-label="Rascunho do poema" rows={Math.min(24, Math.max(8, draft.split('\n').length + 1))} value={draft} maxLength={100000} onChange={(e) => setDraft(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={!draft.trim() || !changed}
          onClick={() => {
            actions.saveVersion({ ...poem, body: draft.replace(/\s+$/, '') }, data.versions, 'Rascunho da Oficina')
            toast({ message: 'Rascunho salvo nas versões do poema. O poema continua igual.' })
          }}
        >
          Salvar como versão
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setDraft(poem.body)} disabled={!changed}>
          Voltar ao original
        </Button>
      </div>
      <p className="pm-hint">A versão aparece na página do poema (Versões). Lá dá para comparar e, se quiser, trazer o texto de volta.</p>
    </section>
  )
}

/** Reconstruir um verso: um rascunho à parte com perguntas. Guarda como fragmento se ela quiser. */
function Rebuild({ text, onClose }: { text: string; onClose: () => void }) {
  const [draft, setDraft] = useState(text.trim())
  const insert = useInsert('poem_fragments')
  return (
    <section className="card pm-side-card pm-rebuild" aria-label="Reconstruir um verso">
      <div className="flex items-center justify-between gap-2">
        <h2 className="pm-h2">Reconstruir o verso</h2>
        <button type="button" className="icon-btn icon-btn-sm" aria-label="Fechar o rascunho" onClick={onClose}>
          <X aria-hidden />
        </button>
      </div>
      <p className="pm-lesson-quote m-0">{text.trim()}</p>
      <ul className="pm-facts">
        {REBUILD.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ul>
      <textarea className="pm-quick-input" aria-label="Rascunho do verso" rows={4} value={draft} maxLength={5000} onChange={(e) => setDraft(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          disabled={!draft.trim()}
          onClick={() => {
            insert.mutate({ text: draft.trim(), status: 'desenvolvimento', tags: [], favorite: false, poemId: null, position: Date.now() })
            toast({ message: 'Rascunho guardado em Fragmentos (em desenvolvimento).' })
          }}
        >
          Guardar em Fragmentos
        </Button>
        <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard?.writeText(draft).then(() => toast({ message: 'Copiado.' }))}>
          Copiar
        </Button>
      </div>
      <p className="pm-hint">Para usar no poema, abra o poema e troque você mesma. Antes, se quiser, salve uma versão.</p>
    </section>
  )
}
