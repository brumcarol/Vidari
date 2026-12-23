import { useMemo, useState, type CSSProperties } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, BriefcaseMedical, ChevronLeft, ChevronRight, CloudRain, Flag, Footprints, HandHeart, Heart, ListChecks, type LucideIcon, MessageCircle, Pencil, Plus, Repeat, Sparkles, Sprout, Trash2, X, Zap } from 'lucide-react'
import type { TherapyEntry } from '@/domain/entities'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { fold } from '@/domain/poems'
import { SearchBox } from '../common/SearchBox'
import { INVENTORY_CATEGORIES, PATTERN_FIELDS, TOOLBOX_SITUATIONS, TRIGGER_FIELDS, type FieldDef } from './content/tools'
import { dataText, useDiaryData, useDiaryPrefs, useEntrySaver, whenShort } from './data'
import { TOOL_TABS, type ToolsSearch, type ToolTab } from './search'
import { cn } from '@/lib/cn'
import { toneAt } from '../common/tones'
import { DiaryPage, DiscoveryDialog, IntensityPicker, useDeleteEntry, type DiscoverySource } from './ui'
import { typeLabel, useOpenRef } from '../links/useLinkables'
import { FavFilter } from '../common/FavFilter'

const TABS = TOOL_TABS
const TOOL_ICONS: Record<ToolTab, LucideIcon> = { gatilhos: Zap, padroes: Repeat, caixa: BriefcaseMedical, inventario: ListChecks, descobertas: Sparkles }
const TOOL_KIND: Record<ToolTab, string> = { gatilhos: 'gatilho', padroes: 'padrao', caixa: 'estrategia', inventario: 'inventario', descobertas: 'descoberta' }
const TOOL_UNIT: Record<ToolTab, [string, string]> = { gatilhos: ['registro', 'registros'], padroes: ['registro', 'registros'], caixa: ['estratégia', 'estratégias'], inventario: ['item', 'itens'], descobertas: ['descoberta', 'descobertas'] }
const toolCount = (entries: TherapyEntry[], t: ToolTab) => entries.filter((e) => e.kind === TOOL_KIND[t]).length

/** Diário › Ferramentas: cinco ferramentas de autoconhecimento, uma por aba. */
export function ToolsPage() {
  const search = useSearch({ strict: false }) as ToolsSearch
  const navigate = useNavigate()
  const tab: ToolTab = search.aba ?? 'gatilhos'
  const data = useDiaryData()
  return (
    <DiaryPage pageKey="diario-ferramentas" wide>
      <div className="dt-toolcards" role="tablist" aria-label="Ferramentas">
        {TABS.map((t, i) => {
          const I = TOOL_ICONS[t.key]
          const n = toolCount(data.entries, t.key)
          return (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className="dt-toolcard" style={{ '--c': toneAt(i) } as CSSProperties} onClick={() => void navigate({ to: '/palavras/diario/ferramentas' as never, search: { aba: t.key } as never, replace: true })}>
              <span className="dt-toolcard-ico" aria-hidden>
                <I />
              </span>
              <b>{t.label}</b>
              <small>{n ? `${n} ${n === 1 ? TOOL_UNIT[t.key][0] : TOOL_UNIT[t.key][1]}` : '—'}</small>
            </button>
          )
        })}
      </div>
      <div role="tabpanel" aria-label={TABS.find((t) => t.key === tab)!.label}>
        {tab === 'gatilhos' && <FieldTool kind="gatilho" fields={TRIGGER_FIELDS} title="Mapa dos meus gatilhos" intro="Um registro para cada situação que mexeu com você: o que aconteceu, o que pensou, sentiu e fez. Só você liga os pontos." save="Salvar no mapa" />}
        {tab === 'padroes' && <FieldTool kind="padrao" fields={PATTERN_FIELDS} title="Identificando meus padrões" intro="Situações que se repetem, o pensamento que costuma vir junto e o que você faz. Olhar com calma, sem se julgar, e imaginar outra resposta possível." save="Salvar padrão" />}
        {tab === 'caixa' && <Toolbox />}
        {tab === 'inventario' && <Inventory />}
        {tab === 'descobertas' && <Discoveries />}
      </div>
    </DiaryPage>
  )
}

/** O desenho de cada passo na trilha. */
const STEP_ICONS: Record<string, LucideIcon> = { situation: CloudRain, thought: MessageCircle, emotion: Heart, reaction: Zap, need: HandHeart, future: Sprout, behavior: Footprints, result: Flag, repeat: Repeat, other: Sprout }

/** O nome curto de um passo: "Situação", "Pensamento", "O que eu precisava"… */
const stepName = (st: FieldDef[]) => {
  const l = st[0]!.label
  return l.startsWith('O que eu precisava') ? 'O que eu precisava' : l.startsWith('Reação que gostaria') ? 'No futuro' : l.startsWith('Onde mais') ? 'Onde mais' : l.startsWith('Outra resposta') ? 'Outra resposta' : l.split(' ').slice(0, 2).join(' ')
}

/** Gatilhos e padrões: um formulário com os campos e a lista do que já foi salvo. */
function FieldTool({ kind, fields, title, intro, save }: { kind: 'gatilho' | 'padrao'; fields: FieldDef[]; title: string; intro: string; save: string }) {
  const data = useDiaryData()
  const saver = useEntrySaver()
  const del = useDeleteEntry()
  const [editing, setEditing] = useState<TherapyEntry | null>(null)
  const empty = () => Object.fromEntries(fields.map((f) => [f.id, ''])) as Record<string, string>
  const [values, setValues] = useState<Record<string, string>>(empty)
  const list = data.entries.filter((e) => e.kind === kind).sort((a, b) => b.at.localeCompare(a.at))
  const has = Object.values(values).some((v) => v.trim())
  // um campo por passo (a intensidade vai junto com a emoção)
  const steps = fields.reduce<FieldDef[][]>((acc, f) => (f.kind === 'intensity' && acc.length ? (acc[acc.length - 1]!.push(f), acc) : [...acc, [f]]), [])
  const [step, setStep] = useState(0)
  const current = steps[Math.min(step, steps.length - 1)]!
  const submit = () => {
    if (!has) return
    const payload = { title: values[fields[0]!.id]!.trim().slice(0, 300) || null, data: values }
    if (editing) saver.update(editing.id, payload)
    else saver.create(kind, payload)
    toast({ message: editing ? 'Registro atualizado.' : 'Registro guardado.' })
    setEditing(null)
    setValues(empty())
    setStep(0)
  }
  const edit = (e: TherapyEntry) => {
    setEditing(e)
    setStep(0)
    setValues(Object.fromEntries(fields.map((f) => [f.id, dataText(e, f.id)])))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  return (
    <div className="flex flex-col gap-5">
      <section className="dt-toolform" aria-label={editing ? `Editar: ${title}` : title}>
        <h2 className="dt-h2">{title}</h2>
        <p className="dt-hint m-0">{intro}</p>
        <ol className="dt-steps" aria-label="Passos">
          {steps.map((st, i) => (
            <li key={i}>
              <button type="button" aria-current={i === step ? 'step' : undefined} className={cn(i < step && 'is-past', st.some((f) => values[f.id]?.trim()) && 'is-filled')} onClick={() => setStep(i)}>
                <span aria-hidden>{i + 1}</span>
                {stepName(st)}
              </button>
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-3">
          {current.map((f) =>
            f.kind === 'intensity' ? (
              <IntensityPicker key={f.id} label={f.label} value={Number(values[f.id]) || null} onChange={(v) => setValues({ ...values, [f.id]: v ? String(v) : '' })} />
            ) : (
              <label key={f.id} className="dt-field">
                <span className="dt-label">{f.label}</span>
                {f.kind === 'text' ? <input className="input" value={values[f.id]} onChange={(e) => setValues({ ...values, [f.id]: e.target.value })} /> : <textarea className="input dt-area" rows={4} value={values[f.id]} onChange={(e) => setValues({ ...values, [f.id]: e.target.value })} />}
              </label>
            ),
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
            <ChevronLeft aria-hidden /> Voltar
          </Button>
          {step < steps.length - 1 ? (
            <Button variant="primary" onClick={() => setStep(step + 1)}>
              Próximo <ChevronRight aria-hidden />
            </Button>
          ) : (
            <Button variant="primary" onClick={submit} disabled={!has}>
              {editing ? 'Salvar alterações' : save}
            </Button>
          )}
          {step < steps.length - 1 && has && (
            <button type="button" className="pm-linkbtn" onClick={submit}>
              {editing ? 'Salvar alterações' : 'Salvar assim'}
            </button>
          )}
          {editing && (
            <Button
              variant="ghost"
              onClick={() => {
                setEditing(null)
                setValues(empty())
                setStep(0)
              }}
            >
              Cancelar
            </Button>
          )}
          <span className="dt-hint ml-auto">
            passo {step + 1} de {steps.length}
          </span>
        </div>
      </section>
      <section className="flex min-w-0 flex-col gap-3" aria-label="Registros salvos">
        {list.length ? (
          list.map((e) => (
            <article key={e.id} className="dt-path">
              <header>
                <h3>{kind === 'gatilho' ? 'Mapa' : 'Padrão'} de {whenShort(e.at)}</h3>
                <button type="button" className="dt-icon" aria-label="Editar" onClick={() => edit(e)}>
                  <Pencil aria-hidden />
                </button>
                <button type="button" className="dt-icon" aria-label="Excluir" onClick={() => del(e)}>
                  <Trash2 aria-hidden />
                </button>
              </header>
              <dl>
                {steps
                  .filter((st) => st.some((f) => dataText(e, f.id)))
                  .map((st) => {
                    const i = steps.indexOf(st)
                    const I = STEP_ICONS[st[0]!.id] ?? Sparkles
                    return (
                      <div key={st[0]!.id} style={{ '--c': toneAt(i) } as CSSProperties}>
                        <i aria-hidden>
                          <I />
                        </i>
                        <dt>{stepName(st)}</dt>
                        <dd>
                          {st
                            .map((f) => (f.kind === 'intensity' ? (dataText(e, f.id) ? `${dataText(e, f.id)} de 10` : '') : dataText(e, f.id)))
                            .filter(Boolean)
                            .join(', ')}
                        </dd>
                      </div>
                    )
                  })}
              </dl>
            </article>
          ))
        ) : (
          <p className="dt-path m-0 text-sm text-muted">Nada salvo ainda. O que você registrar aparece aqui em forma de trilha, do mais novo para o mais antigo.</p>
        )}
      </section>
    </div>
  )
}

/** Caixa de ferramentas emocionais: estratégias pessoais para cada situação. */
function Toolbox() {
  const data = useDiaryData()
  const prefs = useDiaryPrefs()
  const saver = useEntrySaver()
  const del = useDeleteEntry()
  const [adding, setAdding] = useState('')
  const [text, setText] = useState('')
  const [newSit, setNewSit] = useState('')
  const situations = [...TOOLBOX_SITUATIONS, ...prefs.value.situations.filter((s) => !(TOOLBOX_SITUATIONS as readonly string[]).includes(s))]
  const strategies = data.entries.filter((e) => e.kind === 'estrategia')
  const add = (sit: string) => {
    if (!text.trim()) return
    saver.create('estrategia', { title: text.trim().slice(0, 300), data: { situation: sit }, position: strategies.filter((s) => dataText(s, 'situation') === sit).length })
    setText('')
    setAdding('')
  }
  const addSituation = () => {
    const n = newSit.trim().slice(0, 60)
    if (!n || situations.some((s) => s.toLowerCase() === n.toLowerCase())) return
    prefs.save({ situations: [...prefs.value.situations, n] })
    setNewSit('')
  }
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="dt-h2">Minha caixa de ferramentas emocionais</h2>
        <p className="dt-hint m-0">O que costuma ajudar você em cada situação. Só estratégias suas: o app não sugere nem avalia nada.</p>
      </div>
      <div className="dt-toolbox">
        {situations.map((sit, si) => {
          const mine = strategies.filter((s) => dataText(s, 'situation') === sit).sort((a, b) => a.position - b.position)
          const custom = !(TOOLBOX_SITUATIONS as readonly string[]).includes(sit)
          return (
            <section key={sit} className="dt-box" style={{ '--c': toneAt(si) } as CSSProperties} aria-label={sit}>
              <div className="flex items-center gap-2">
                <b className="flex-1">{sit}</b>
                {custom && !mine.length && (
                  <button type="button" className="dt-icon" aria-label={`Tirar a situação ${sit}`} onClick={() => prefs.save({ situations: prefs.value.situations.filter((s) => s !== sit) })}>
                    <X aria-hidden />
                  </button>
                )}
              </div>
              <ul>
                {mine.map((s) => (
                  <li key={s.id}>
                    <span className="flex-1">{s.title}</span>
                    <button type="button" className="dt-icon" aria-label={`Excluir a estratégia ${s.title ?? ''}`} onClick={() => del(s, 'esta estratégia')}>
                      <Trash2 aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
              {adding === sit ? (
                <div className="flex gap-1">
                  <input className="input input-sm flex-1" aria-label={`Nova estratégia para ${sit}`} autoFocus value={text} maxLength={300} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => (e.key === 'Enter' ? add(sit) : e.key === 'Escape' ? setAdding('') : undefined)} />
                  <Button size="sm" onClick={() => add(sit)}>
                    Pôr
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  className="pm-linkbtn self-start"
                  onClick={() => {
                    setAdding(sit)
                    setText('')
                  }}
                >
                  + Estratégia
                </button>
              )}
            </section>
          )
        })}
        <section className="dt-box is-new" aria-label="Nova situação">
          <b>Outra situação</b>
          <div className="flex gap-1">
            <input className="input input-sm flex-1" aria-label="Nome da situação" value={newSit} maxLength={60} onChange={(e) => setNewSit(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addSituation()} />
            <Button size="sm" onClick={addSituation}>
              <Plus aria-hidden /> Criar
            </Button>
          </div>
        </section>
      </div>
    </div>
  )
}

/** Meu inventário pessoal: nove categorias, itens que dá para pôr, editar, reordenar e tirar. */
function Inventory() {
  const data = useDiaryData()
  const saver = useEntrySaver()
  const del = useDeleteEntry()
  const [cat, setCat] = useState<string>(INVENTORY_CATEGORIES[0].key)
  const [text, setText] = useState('')
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null)
  const items = data.entries.filter((e) => e.kind === 'inventario')
  const mine = items.filter((e) => dataText(e, 'category') === cat).sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
  const info = INVENTORY_CATEGORIES.find((c) => c.key === cat)!
  const add = () => {
    if (!text.trim()) return
    saver.create('inventario', { title: text.trim().slice(0, 300), data: { category: cat }, position: (mine[mine.length - 1]?.position ?? 0) + 1 })
    setText('')
  }
  const move = (i: number, d: -1 | 1) => {
    const a = mine[i]
    const b = mine[i + d]
    if (!a || !b) return
    const order = mine.map((x) => x.id)
    order.splice(i, 1)
    order.splice(i + d, 0, a.id)
    order.forEach((id, k) => saver.update(id, { position: k + 1 }))
  }
  return (
    <div className="dt-inventory">
      <nav className="card dt-cats" aria-label="Categorias do inventário">
        {INVENTORY_CATEGORIES.map((c) => (
          <button key={c.key} type="button" aria-pressed={cat === c.key} onClick={() => setCat(c.key)}>
            <span>{c.label}</span>
            <b>{items.filter((e) => dataText(e, 'category') === c.key).length}</b>
          </button>
        ))}
      </nav>
      <section className="card dt-form" aria-label={info.label}>
        <h2 className="dt-h2">{info.label}</h2>
        <p className="dt-hint m-0">{info.hint}</p>
        <ul className="dt-inv-list">
          {mine.map((e, i) => (
            <li key={e.id}>
              {editing?.id === e.id ? (
                <input
                  className="input input-sm flex-1"
                  aria-label="Editar item"
                  autoFocus
                  value={editing.text}
                  maxLength={300}
                  onChange={(ev) => setEditing({ id: e.id, text: ev.target.value })}
                  onBlur={() => {
                    if (editing.text.trim()) saver.update(e.id, { title: editing.text.trim() })
                    setEditing(null)
                  }}
                  onKeyDown={(ev) => ev.key === 'Enter' && (ev.target as HTMLInputElement).blur()}
                />
              ) : (
                <span className="flex-1">{e.title}</span>
              )}
              <button type="button" className="dt-icon" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp aria-hidden />
              </button>
              <button type="button" className="dt-icon" aria-label="Descer" disabled={i === mine.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown aria-hidden />
              </button>
              <button type="button" className="dt-icon" aria-label="Editar item" onClick={() => setEditing({ id: e.id, text: e.title ?? '' })}>
                <Pencil aria-hidden />
              </button>
              <button type="button" className="dt-icon" aria-label="Tirar item" onClick={() => del(e, 'este item do inventário')}>
                <Trash2 aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        {!mine.length && <p className="m-0 text-sm text-muted">Nenhum item ainda nesta categoria.</p>}
        <div className="flex gap-2">
          <input className="input flex-1" aria-label={`Novo item em ${info.label}`} placeholder="Escreva e toque em Pôr" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <Button variant="primary" onClick={add} disabled={!text.trim()}>
            Pôr
          </Button>
        </div>
      </section>
    </div>
  )
}

/** Arquivo de descobertas: criadas à mão ou a partir de um trecho de resposta. */
function Discoveries() {
  const data = useDiaryData()
  const saver = useEntrySaver()
  const del = useDeleteEntry()
  const [open, setOpen] = useState<TherapyEntry | 'nova' | null>(null)
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('')
  const [fav, setFav] = useState(false)
  const all = data.entries.filter((e) => e.kind === 'descoberta')
  const tags = useMemo(() => [...new Set(all.flatMap((e) => e.tags))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [all])
  const k = fold(q.trim())
  const list = all.filter((e) => (!fav || e.favorite) && (!tag || e.tags.includes(tag)) && (!k || fold(`${e.title ?? ''} ${e.body} ${e.tags.join(' ')}`).includes(k))).sort((a, b) => b.at.localeCompare(a.at))
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="dt-h2 flex-1">Arquivo de descobertas</h2>
        <Button variant="primary" onClick={() => setOpen('nova')}>
          <Plus aria-hidden /> Nova descoberta
        </Button>
      </div>
      <p className="dt-hint m-0">Crie uma descoberta à mão ou, numa sessão, selecione um trecho de qualquer resposta e toque em “Guardar um trecho como descoberta”. Nada é copiado sozinho.</p>
      <div className="filter-bar" role="group" aria-label="Filtrar as descobertas">
        {tags.length > 0 && (
          <select className="input input-sm" aria-label="Etiqueta" value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">Toda etiqueta</option>
            {tags.map((t) => (
              <option key={t} value={t}>
                #{t}
              </option>
            ))}
          </select>
        )}
        <FavFilter on={fav} onChange={setFav} />
        <SearchBox value={q} onChange={setQ} label="Buscar nas descobertas" className="ml-auto" />
      </div>
      {list.length ? (
        <ul className="dt-discoveries">
          {list.map((e, ei) => {
            const src = e.data?.source as DiscoverySource | undefined
            return (
              <li key={e.id} style={{ '--c': toneAt(ei) } as CSSProperties}>
                <div className="flex items-start gap-2">
                  <b className="flex-1">{e.title || 'Descoberta'}</b>
                  <button type="button" className="dt-icon" aria-pressed={e.favorite} aria-label={e.favorite ? 'Tirar dos favoritos' : 'Favoritar'} onClick={() => saver.update(e.id, { favorite: !e.favorite })}>
                    <Heart aria-hidden fill={e.favorite ? 'currentColor' : 'none'} />
                  </button>
                  <button type="button" className="dt-icon" aria-label="Editar" onClick={() => setOpen(e)}>
                    <Pencil aria-hidden />
                  </button>
                  <button type="button" className="dt-icon" aria-label="Excluir" onClick={() => del(e, 'esta descoberta')}>
                    <Trash2 aria-hidden />
                  </button>
                </div>
                {e.body && <p className="dt-book m-0 whitespace-pre-wrap">{e.body}</p>}
                <AboutChip about={e.data?.about} />
                <span className="text-xs text-muted">
                  {src?.label ? `de ${src.label} · ` : ''}
                  {whenShort(e.at)}
                  {e.tags.length ? ` · ${e.tags.map((t) => `#${t}`).join(' ')}` : ''}
                </span>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="card m-0 p-4 text-sm text-muted">{all.length ? 'Nenhuma descoberta com estes filtros.' : 'Nenhuma descoberta ainda.'}</p>
      )}
      <DiscoveryDialog open={!!open} onOpenChange={(o) => !o && setOpen(null)} entry={open && open !== 'nova' ? open : undefined} />
    </div>
  )
}

/** “Sobre: painel Primavera” — o que fez escrever esta descoberta (toque abre a coisa). */
function AboutChip({ about }: { about: unknown }) {
  const openRef = useOpenRef()
  const a = about as { type?: string; id?: string; label?: string } | undefined
  if (!a?.type || !a.id) return null
  return (
    <button type="button" className="chip self-start" onClick={() => openRef({ type: a.type!, id: a.id! })}>
      Sobre: {a.label ?? typeLabel(a.type)}
    </button>
  )
}

