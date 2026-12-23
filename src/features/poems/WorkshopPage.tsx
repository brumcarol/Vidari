import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { AlignLeft, AudioLines, Columns2, Link2, Quote, Repeat2, Sparkles, Type, X } from 'lucide-react'
import { pageByKey } from '@/config/navigation'
import type { Poem } from '@/domain/entities'
import { analyzePoem, fold, poemName, rhymeKey, rhymeScheme, sortPoems, topWords, verseSyllables } from '@/domain/poems'
import { useInsert } from '@/data/hooks'
import { cn } from '@/lib/cn'
import { Button, EmptyState, Segmented } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { PageHeader } from '../common/PageHeader'
import { useAutosave } from '@/data/useAutosave'
import { AutoText } from '../journal/Leaf'
import { CountChips, PillSelect, ToolbarRow } from '../common/Toolbar'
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
  const [part, setPart] = useState<'escrever' | 'revisar'>('revisar')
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
          <>
            <CountChips label="Parte da Oficina" value={part} onChange={setPart} options={[{ value: 'escrever', label: 'Escrever' }, { value: 'revisar', label: 'Revisar' }]} />
            {part === 'revisar' ? <Analysis key={poem.id} poem={poem} all={data.poems} /> : <Writing key={poem.id} poem={poem} data={data} />}
          </>
        ) : (
          <div className="card">
            <EmptyState title={options.length ? 'Este poema não está aqui.' : 'Ainda não há poemas para revisar.'}>{options.length ? 'Escolha outro na lista acima.' : 'Escreva um poema e volte aqui para olhar para ele com calma.'}</EmptyState>
          </div>
        )}
      </div>
    </>
  )
}

function Fact({ icon, color, big, title, children }: { icon: ReactNode; color: string; big: string; title: string; children: ReactNode }) {
  return (
    <div className="ws-fact">
      <i style={{ background: color }} aria-hidden>
        {icon}
      </i>
      <b>{big}</b>
      <span>
        <strong>{title}</strong>
        <small>{children}</small>
      </span>
    </div>
  )
}

const ASKS = ['Que cheiro tem este poema?', 'O que ficou por dizer no último verso?', 'Onde isto acontece? Ponha um objeto do lugar.', 'Que cor aparece quando você fecha os olhos?', 'E se quem fala fosse a coisa, e não a pessoa?', 'O que mudou do começo até aqui?', 'Qual palavra você está evitando?', 'Que som se ouve ao fundo?']
/** Palavras comuns, para sugerir rimas junto com as que ela já usou. */
const COMMON = 'mar luar lugar olhar voar cantar esperar amor flor dor calor cor sabor temor valor coração canção mão chão verão solidão paixão razão perdão vento lento momento tempo pensamento sentimento casa asa brasa rasa vida partida ferida saída querida dia poesia alegria melancolia fria vazia noite açoite lua rua tua nua céu véu mel papel fiel sal quintal final varal vendaval cristal sinal janela vela bela aquela estrela areia cheia teia sereia semente gente quente presente nascente ausente caminho ninho sozinho carinho vinho espinho água mágoa saudade cidade verdade metade liberdade idade sonho risonho medonho mundo fundo segundo profundo história memória glória manhã lã romã avelã jardim fim assim marfim alecrim pé café maré fé boca louca oca chuva luva curva pele ele aquele voz nós foz feroz luz cruz azuis raiz feliz giz país'.split(' ')

/** Escrever: a folha à esquerda (com as sílabas de cada verso) e, ao lado, ajudas para destravar. */
function Writing({ poem, data }: { poem: Poem; data: ReturnType<typeof usePoemsData> }) {
  const actions = usePoemActions()
  const [body, setBody, flush] = useAutosave(poem.body, (v) => v.trim() && actions.update.mutate({ id: poem.id, patch: { body: v } }))
  const [ask, setAsk] = useState(() => new Date().getDate() % ASKS.length)
  const [frag, setFrag] = useState(0)
  const lines = body.split('\n')
  const lastWord = [...lines].reverse().find((l) => l.trim())?.trim().match(/[\p{L}\p{M}]+(?=[^\p{L}]*$)/u)?.[0] ?? ''
  const rhymes = useMemo(() => {
    if (!lastWord) return []
    const k = rhymeKey(lastWord)
    const own = data.poems.flatMap((p) => p.body.match(/[\p{L}\p{M}]{3,}/gu) ?? []).map((w) => w.toLocaleLowerCase('pt-BR'))
    return [...new Set([...own, ...COMMON])].filter((w) => rhymeKey(w) === k && fold(w) !== fold(lastWord)).slice(0, 10)
  }, [lastWord, data.poems])
  const frags = data.fragments.filter((f) => f.text.trim())
  const f = frags.length ? frags[frag % frags.length] : undefined
  const add = (t: string) => setBody(`${body.replace(/\s+$/, '')}\n${t}`)
  return (
    <div className="pm-shop">
      <section className="ws-sheet" aria-label="Folha do poema">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2>{poemName(poem)}</h2>
          <Button size="sm" onClick={() => (flush(), actions.saveVersion({ ...poem, body }, data.versions, 'Oficina'), toast({ message: 'Versão guardada na página do poema.' }))}>
            Guardar versão
          </Button>
        </div>
        <div className="ws-write">
          <AutoText className="ws-text" value={body} aria-label="Texto do poema" onChange={(e) => setBody(e.target.value)} onBlur={flush} />
          <ol aria-hidden>
            {lines.map((l, i) => (
              <li key={i}>{l.trim() ? `${verseSyllables(l)} síl.` : ''}</li>
            ))}
          </ol>
        </div>
        <p className="pm-hint">Escreve no próprio poema e salva sozinho. Para não perder como estava, toque antes em Guardar versão.</p>
      </section>
      <section className="ws-side" aria-label="Ajudas para escrever">
        <h2>Para destravar</h2>
        <div className="ws-help">
          <i style={{ background: '#6b4c9a' }} aria-hidden><Sparkles /></i>
          <div>
            <strong>Travou? Uma pergunta</strong>
            <p>{ASKS[ask]}</p>
            <button type="button" onClick={() => setAsk((ask + 1) % ASKS.length)}>outra pergunta</button>
          </div>
        </div>
        <div className="ws-help">
          <i style={{ background: '#2f7a55' }} aria-hidden><Link2 /></i>
          <div>
            <strong>{lastWord ? `Rimam com “${lastWord}”` : 'Rimas'}</strong>
            <p>{rhymes.length ? rhymes.join(', ') : lastWord ? 'Nenhuma por aqui. Tente outro fim de verso.' : 'Escreva um verso e as rimas aparecem aqui.'}</p>
          </div>
        </div>
        <div className="ws-help">
          <i style={{ background: '#a8446c' }} aria-hidden><Quote /></i>
          <div>
            <strong>Dos seus fragmentos</strong>
            <p>{f ? `“${f.text}”` : 'Os fragmentos que você guardar aparecem aqui.'}</p>
            {f && <button type="button" onClick={() => add(f.text)}>pôr no poema</button>}
            {frags.length > 1 && <button type="button" onClick={() => setFrag(frag + 1)}>outro</button>}
          </div>
        </div>
      </section>
    </div>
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
      <div className="pm-shop">
      <div className="ws-sheet">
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
                <span className={cn('ws-bar', marks === 'sil' && 'is-strong')} title="contagem aproximada de sílabas poéticas">
                  <i style={{ width: `${Math.max(8, (l.syllables / Math.max(1, a.maxSyllables)) * 100)}%` }} aria-hidden />
                  <small>{l.syllables} síl.</small>
                </span>
                {r && (
                  <span className="pm-shop-rh" aria-label={`rima ${r}`}>
                    {r}
                  </span>
                )}
                {line === i && <Rebuild text={l.text} at={i} onClose={() => setLine(null)} />}
              </li>
            )
          })}
        </ol>
        <p className="pm-hint">Toque num verso para reescrever ali embaixo dele. O poema original não muda.</p>
      </div>
      <div className="pm-shop-cards">
          {draftOpen && <PoemDraft poem={poem} onClose={() => setDraftOpen(false)} />}
        <section className="ws-side" aria-labelledby="pm-o-rep">
          <h2 id="pm-o-rep">O que reparar</h2>
          <Fact icon={<Repeat2 />} color="#a8446c" big={a.repeated[0] ? `${a.repeated[0].count}×` : '0'} title="Repetições">
            {a.repeated.length ? a.repeated.slice(0, 6).map((r) => `“${r.word}” ${r.count} vezes`).join(', ') + '. É de propósito?' : 'Nenhuma palavra com sentido se repete.'}
            {a.pairs.length > 0 && ` Expressões que voltam: ${a.pairs.slice(0, 3).map((p) => `“${p.words}”`).join(', ')}.`}
            {a.sameStart.length > 0 && ` Versos que começam igual: ${a.sameStart.map((x) => `“${x.word}”`).join(', ')}.`}
          </Fact>
          <Fact icon={<AudioLines />} color="#3f6b9e" big={a.minSyllables === a.maxSyllables ? String(a.maxSyllables) : `${a.minSyllables} a ${a.maxSyllables}`} title="Ritmo: sílabas por verso">
            média {fmt1(a.avgSyllables)}, contagem aproximada{a.maxSyllables - a.minSyllables >= 6 ? '. Há versos bem curtos ao lado de longos: leia em voz alta.' : ''}
          </Fact>
          <Fact icon={<Link2 />} color="#2f7a55" big={String(rhymeCount)} title={rhymeCount === 1 ? 'Rima no fim dos versos' : 'Rimas no fim dos versos'}>
            {rhymeCount ? 'toque em Rimas, em cima, para ver quais combinam' : 'nenhum fim de verso rima com outro'}
          </Fact>
          <Fact icon={<AlignLeft />} color="#8a5140" big={String(a.stanzas.length)} title={a.stanzas.length === 1 ? 'Estrofe' : 'Estrofes'}>
            {a.stanzas.join(', ')} {a.stanzas.length === 1 && a.stanzas[0] === 1 ? 'verso' : 'versos'}
            {shortest >= 0 && new Set(a.stanzas).size > 1 ? `. A ${shortest + 1}ª é a mais curta: um respiro ou um fecho.` : ''}
          </Fact>
          <Fact icon={<Type />} color="#6b4c9a" big={a.words ? `${Math.round((a.distinct / a.words) * 100)}%` : '0'} title="Palavras diferentes">
            {a.distinct} de {a.words} palavras.{a.lines.some((l) => l.words >= 14) ? ' Há versos com 14 palavras ou mais.' : ''}
            {mine.length > 0 && ` As que você mais usa em tudo: ${mine.map((w) => `“${w.word}”`).join(', ')}.`}
          </Fact>
        </section>
      </div>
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

/** Reescrever um verso embaixo dele: uma pergunta por vez e um rascunho à parte, que vira fragmento se ela quiser. */
function Rebuild({ text, at, onClose }: { text: string; at: number; onClose: () => void }) {
  const [draft, setDraft] = useState(text.trim())
  const [q, setQ] = useState(at % REBUILD.length)
  const insert = useInsert('poem_fragments')
  return (
    <div className="ws-re" role="group" aria-label="Reconstruir o verso">
      <p>{REBUILD[q]}</p>
      <AutoText className="ws-re-t" aria-label="Rascunho do verso" value={draft} maxLength={5000} onChange={(e) => setDraft(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={!draft.trim()}
          onClick={() => {
            insert.mutate({ text: draft.trim(), status: 'desenvolvimento', tags: [], favorite: false, poemId: null, position: Date.now() })
            toast({ message: 'Rascunho guardado em Fragmentos (em desenvolvimento).' })
          }}
        >
          Guardar em Fragmentos
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setQ((q + 1) % REBUILD.length)}>
          Outra pergunta
        </Button>
        <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard?.writeText(draft).then(() => toast({ message: 'Copiado.' }))}>
          Copiar
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Fechar
        </Button>
      </div>
    </div>
  )
}
