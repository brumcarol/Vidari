import { Fragment, useState, type CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, CircleDot, Hash, LayoutDashboard, LayoutGrid, Palette, Plus, Search, Trash2, X } from 'lucide-react'
import { Button, Dialog, PillGroup } from '@/design-system/components'
import { Segmented, TextField, Toggle } from '@/design-system/components/Field'
import { Icon } from '@/design-system/icons/Icon'
import { iconOf, pageIconColor, useGlobalTokens, useSaveDecor } from '@/design-system/theme/decor'
import { cn } from '@/lib/cn'
import { COUNTER_STYLES, useCounterStyle } from '@/features/common/counterStyles'
import { StatStrip } from '@/features/common/StatStrip'
import { BLOCKS, blockById, extrasOfPage, pageOfBlock, type BlockDef } from './registry'
import { heightLabel, widthLabel } from './DashGrid'
import { DEFAULT_BLOCKS, describeWhen, MAX_FABS, newArrangement, sizeFor, WHEN_PRESETS, type Arrangement, type ArrangementWhen, type SkyImage } from './prefs'
import { PhotoField } from '../explore/PhotoField'
import type { Counter } from './counters'
import type { DashState } from './useDashboard'

type Tab = 'blocos' | 'numeros' | 'botoes' | 'layouts' | 'aparencia'
const TABS: { key: Tab; label: string; icon: typeof Hash }[] = [
  { key: 'blocos', label: 'Blocos', icon: LayoutGrid },
  { key: 'numeros', label: 'Números', icon: Hash },
  { key: 'botoes', label: 'Botões', icon: CircleDot },
  { key: 'layouts', label: 'Layouts', icon: LayoutDashboard },
  { key: 'aparencia', label: 'Aparência', icon: Palette },
]

/** Personalizar da página principal (engrenagem): Blocos, Números, Botões, Layouts e Aparência. */
export function Customize({ open, onOpenChange, dash, counters, counterIds }: { open: boolean; onOpenChange: (o: boolean) => void; dash: DashState; counters: Map<string, Counter>; counterIds: string[] }) {
  const [tab, setTab] = useState<Tab>('blocos')
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Personalizar" side>
      <PillGroup active={tab} className="cz-tabs" role="tablist" aria-label="Partes do Personalizar">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className="cz-tab" onClick={() => setTab(t.key)}>
            <t.icon aria-hidden />
            {t.label}
          </button>
        ))}
      </PillGroup>
      <div className="cz-body" role="tabpanel" aria-label={TABS.find((t) => t.key === tab)!.label}>
        {tab === 'blocos' && <BlocksTab dash={dash} counters={counters} counterIds={counterIds} />}
        {tab === 'numeros' && <NumbersTab dash={dash} counters={counters} counterIds={counterIds} />}
        {tab === 'botoes' && <FabsTab dash={dash} />}
        {tab === 'layouts' && <LayoutsTab dash={dash} />}
        {tab === 'aparencia' && <LookTab dash={dash} onClose={() => onOpenChange(false)} />}
      </div>
      <div className="cz-foot">
        <Button variant="secondary" onClick={dash.undo} disabled={!dash.canUndo}>
          Desfazer
        </Button>
        <Button onClick={() => onOpenChange(false)}>Pronto</Button>
      </div>
    </Dialog>
  )
}

function useLook() {
  const tokens = useGlobalTokens()
  return (b: BlockDef) => {
    const p = pageOfBlock(b)
    return { icon: p ? iconOf(p, tokens) : 'compass', color: p ? pageIconColor(p, tokens) : 'var(--v-brand)' }
  }
}

function BlocksTab({ dash, counters, counterIds }: { dash: DashState; counters: Map<string, Counter>; counterIds: string[] }) {
  const [q, setQ] = useState('')
  const look = useLook()
  const { blocks, prefs } = dash
  const query = q.trim().toLowerCase()
  const setCounter = (id: string, on: boolean) => dash.change({ counters: on ? [...counterIds.filter((c) => c !== id), id] : counterIds.filter((c) => c !== id) })
  const setFab = (page: string, on: boolean) => dash.change({ fabs: on ? [...prefs.fabs, page].slice(0, MAX_FABS) : prefs.fabs.filter((f) => f !== page) })
  return (
    <>
      <label className="cz-search">
        <Search aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar página" aria-label="Buscar página" />
      </label>
      <p className="cz-legend">
        <span>
          <LayoutGrid aria-hidden /> Bloco
        </span>
        <span>
          <Hash aria-hidden /> Número no topo
        </span>
        <span>
          <CircleDot aria-hidden /> Botão redondo
        </span>
      </p>
      {(['Dia a dia', 'Pilares e casa', 'Interesses'] as const).map((g) => {
        const hit = (b: BlockDef) => b.label.toLowerCase().includes(query)
        const list = BLOCKS.filter((b) => b.group === g && !b.extra && (hit(b) || (!!b.page && extrasOfPage(b.page).some(hit))))
        if (!list.length) return null
        return (
          <section key={g} className="cz-sec" aria-label={g}>
            <h3>{g}</h3>
            {list.map((b) => {
              const { icon, color } = look(b)
              const extras = b.page ? extrasOfPage(b.page).filter((x) => hit(b) || hit(x)) : []
              const place = blocks.find((x) => x.id === b.id)
              const hasCounter = counters.has(b.id)
              const counted = counterIds.includes(b.id)
              const fab = !!b.page && prefs.fabs.includes(b.page)
              const fabFull = !fab && prefs.fabs.length >= MAX_FABS
              const info = [place ? `Bloco ${widthLabel(place.w)} × ${heightLabel(place.h)}` : 'Sem bloco', counted && 'número', fab && 'botão'].filter(Boolean).join(' · ')
              return (
                <Fragment key={b.id}>
                <div className="cz-row" style={{ '--c': color } as CSSProperties}>
                  <span className="cz-pic" aria-hidden>
                    <Icon name={icon} />
                  </span>
                  <span className="cz-name">
                    {b.label}
                    <small>{info}</small>
                  </span>
                  <span className="cz-toggles">
                    <button type="button" aria-pressed={!!place} aria-label={`${b.label}: bloco`} title="Bloco" onClick={() => dash.toggleBlock(b.id, !place)}>
                      <LayoutGrid />
                    </button>
                    <button type="button" aria-pressed={counted} aria-label={`${b.label}: número no topo`} title={hasCounter ? 'Número no topo' : 'Esta página não tem número'} disabled={!hasCounter} onClick={() => setCounter(b.id, !counted)}>
                      <Hash />
                    </button>
                    <button type="button" aria-pressed={fab} aria-label={`${b.label}: botão redondo`} title={!b.page ? 'Sem página para abrir' : fabFull ? 'Já tem 4 botões' : 'Botão redondo'} disabled={!b.page || fabFull} onClick={() => setFab(b.page!, !fab)}>
                      <CircleDot />
                    </button>
                  </span>
                </div>
                {extras.map((x) => {
                  const xp = blocks.find((y) => y.id === x.id)
                  return (
                    <div key={x.id} className="cz-row is-extra" style={{ '--c': color } as CSSProperties}>
                      <span className="cz-pic" aria-hidden>
                        <LayoutGrid />
                      </span>
                      <span className="cz-name">
                        {x.label}
                        <small>{xp ? `Bloco ${widthLabel(xp.w)} × ${heightLabel(xp.h)}` : `Bloco a mais de ${pageOfBlock(b)?.label ?? b.label}`}</small>
                      </span>
                      <span className="cz-toggles">
                        <button type="button" aria-pressed={!!xp} aria-label={`${x.label}: bloco`} title="Bloco" onClick={() => dash.toggleBlock(x.id, !xp)}>
                          <LayoutGrid />
                        </button>
                      </span>
                    </div>
                  )
                })}
                </Fragment>
              )
            })}
          </section>
        )
      })}
      <p className="m-0 mt-3 text-xs text-muted">Toda página nova entra nesta lista sozinha, com os blocos dela. Embaixo de cada página ficam os blocos a mais dela (ligue os que quiser). O que você marca como feito some da página principal. O ⋯ de cada bloco (com o lápis ligado) muda o jeito, a cor do fundo e recolhe.</p>
    </>
  )
}

function NumbersTab({ dash, counters, counterIds }: { dash: DashState; counters: Map<string, Counter>; counterIds: string[] }) {
  const { style, setStyle } = useCounterStyle()
  const sample = counterIds
    .map((id) => counters.get(id))
    .filter((c) => !!c)
    .slice(0, 3)
  const shown = counterIds.filter((id) => counters.has(id))
  const free = [...counters.values()].filter((c) => !shown.includes(c.id))
  const move = (i: number, d: -1 | 1) => {
    const next = [...shown]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    dash.change({ counters: next })
  }
  return (
    <>
      <section className="cz-sec" aria-label="Jeito dos números">
        <h3>Jeito dos números (vale para o app todo)</h3>
        <div className="cz-thumbs" role="radiogroup" aria-label="Jeito dos números">
          {COUNTER_STYLES.map((c, i) => (
            <button key={c.id} type="button" role="radio" aria-checked={style === c.id} className="cz-thumb" onClick={() => setStyle(c.id)} title={c.desc}>
              <span className="cz-thumb-view" aria-hidden inert>
                <StatStrip label={c.label} look={c.id} items={sample.map((s) => ({ ...s, to: undefined }))} />
              </span>
              <b>
                {i + 1}. {c.label}
              </b>
            </button>
          ))}
        </div>
      </section>
      <section className="cz-sec" aria-label="Quais aparecem e a ordem">
        <h3>Quais aparecem e a ordem</h3>
        <ul className="cz-list">
          {shown.map((id, i) => {
            const c = counters.get(id)!
            return (
              <li key={id} className="cz-item" style={{ '--c': c.color } as CSSProperties}>
                <span className="cz-dot" aria-hidden>
                  {c.icon && <Icon name={c.icon} />}
                </span>
                <span className="flex-1 truncate">{c.label}</span>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir ${c.label}`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer ${c.label}`} disabled={i === shown.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown />
                </button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar ${c.label}`} onClick={() => dash.change({ counters: shown.filter((x) => x !== id) })}>
                  <X />
                </button>
              </li>
            )
          })}
        </ul>
        {free.length > 0 && (
          <select className="input input-sm cz-add" aria-label="Pôr um número" value="" onChange={(e) => e.target.value && dash.change({ counters: [...shown, e.target.value] })}>
            <option value="">+ Pôr um número…</option>
            {free.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        )}
      </section>
    </>
  )
}

function FabsTab({ dash }: { dash: DashState }) {
  const look = useLook()
  const { prefs } = dash
  const fabs = prefs.fabs.map((p) => BLOCKS.find((b) => b.page === p && !b.extra && !b.id.startsWith('page:')) ?? BLOCKS.find((b) => b.page === p && !b.extra)).filter((b): b is BlockDef => !!b)
  const free = BLOCKS.filter((b) => b.page && !b.extra && !prefs.fabs.includes(b.page) && (b.id.startsWith('page:') ? !BLOCKS.some((o) => o.page === b.page && !o.extra && !o.id.startsWith('page:')) : true))
  const move = (i: number, d: -1 | 1) => {
    const next = [...prefs.fabs]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    dash.change({ fabs: next })
  }
  return (
    <>
      <section className="cz-sec" aria-label="Botões redondos">
        <h3>Botões redondos no canto (até {MAX_FABS})</h3>
        <div className="cz-fabs">
          <div className="min-w-0">
            {fabs.length === 0 && <p className="m-0 text-sm text-muted">Nenhum botão ainda.</p>}
            <ul className="cz-list">
              {fabs.map((b, i) => {
                const { icon, color } = look(b)
                return (
                  <li key={b.page} className="cz-item" style={{ '--c': color } as CSSProperties}>
                    <span className="cz-dot is-solid" aria-hidden>
                      <Icon name={icon} />
                    </span>
                    <span className="flex-1 truncate">{pageOfBlock(b)?.label ?? b.label}</span>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Subir ${b.label}`} disabled={i === 0} onClick={() => move(i, -1)}>
                      <ArrowUp />
                    </button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Descer ${b.label}`} disabled={i === fabs.length - 1} onClick={() => move(i, 1)}>
                      <ArrowDown />
                    </button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Tirar o botão de ${b.label}`} onClick={() => dash.change({ fabs: prefs.fabs.filter((f) => f !== b.page) })}>
                      <X />
                    </button>
                  </li>
                )
              })}
            </ul>
            {fabs.length < MAX_FABS && (
              <select className="input input-sm cz-add" aria-label="Pôr um botão" value="" onChange={(e) => e.target.value && dash.change({ fabs: [...prefs.fabs, e.target.value] })}>
                <option value="">+ Pôr um botão…</option>
                {free.map((b) => (
                  <option key={b.id} value={b.page!}>
                    {b.label}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className={cn('cz-phone', prefs.fabSide === 'esquerda' && 'is-left')} aria-hidden>
            <i />
            <i />
            <i />
            <span>
              {fabs.map((b) => {
                const { icon, color } = look(b)
                return (
                  <b key={b.id} style={{ background: color }} className={cn(prefs.fabSize === 'p' && 'is-small')}>
                    <Icon name={icon} />
                  </b>
                )
              })}
            </span>
          </div>
        </div>
      </section>
      <section className="cz-sec" aria-label="Lado da tela">
        <h3>Lado da tela</h3>
        <div className="filter-seg">
          <Segmented<'esquerda' | 'direita'> label="Lado dos botões" value={prefs.fabSide} onChange={(fabSide) => dash.change({ fabSide })} options={[{ value: 'esquerda', label: 'Esquerda' }, { value: 'direita', label: 'Direita' }]} />
        </div>
      </section>
      <section className="cz-sec" aria-label="Tamanho">
        <h3>Tamanho</h3>
        <div className="filter-seg">
          <Segmented<'p' | 'm'> label="Tamanho dos botões" value={prefs.fabSize} onChange={(fabSize) => dash.change({ fabSize })} options={[{ value: 'p', label: 'Pequeno' }, { value: 'm', label: 'Médio' }]} />
        </div>
      </section>
      <p className="m-0 mt-3 text-xs text-muted">Cada botão abre a mini página da página escolhida, em qualquer página do app.</p>
    </>
  )
}

/** Desenho pequeno da arrumação (cada bloco um retângulo). */
function Wire({ a }: { a: Arrangement }) {
  return (
    <span className="cz-wire" aria-hidden>
      {a.blocks.slice(0, 14).map((b) => (
        <i key={b.id} style={{ gridColumn: `span ${Math.max(2, Math.min(12, Math.round(b.w * 4)))}`, gridRow: `span ${b.collapsed ? 1 : Math.max(1, Math.round(b.h * 2))}` }} />
      ))}
    </span>
  )
}

const DAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function LayoutsTab({ dash }: { dash: DashState }) {
  const { arrangements, current, prefs } = dash
  const [form, setForm] = useState<{ id: string | null; name: string; kind: 'mao' | 'horario' | 'dias'; from: number; to: number; days: number[] } | null>(null)
  const use = (a: Arrangement) => dash.change({ arrangements, active: a.id, ...(prefs.auto && a.id !== current.id ? { auto: false } : {}) })
  const startNew = () => setForm({ id: null, name: '', kind: 'mao', from: 5, to: 12, days: [] })
  const startEdit = (a: Arrangement) => setForm({ id: a.id, name: a.name, kind: a.when?.days?.length && a.when.from == null ? 'dias' : a.when?.from != null ? 'horario' : 'mao', from: a.when?.from ?? 5, to: a.when?.to ?? 12, days: a.when?.days ?? [] })
  const saveForm = () => {
    if (!form || !form.name.trim()) return
    const when: ArrangementWhen | null = form.kind === 'horario' ? { from: form.from, to: form.to } : form.kind === 'dias' && form.days.length ? { days: form.days } : null
    if (form.id) dash.change({ arrangements: arrangements.map((a) => (a.id === form.id ? { ...a, name: form.name.trim().slice(0, 40), when } : a)) })
    else {
      const a = newArrangement(form.name.trim().slice(0, 40), current.blocks, when)
      dash.change({ arrangements: [...arrangements, a], active: a.id })
    }
    setForm(null)
  }
  const remove = (a: Arrangement) => {
    const rest = arrangements.filter((x) => x.id !== a.id)
    dash.change({ arrangements: rest, active: prefs.active === a.id ? rest[0]!.id : prefs.active })
    setForm(null)
  }
  const hours = Array.from({ length: 24 }, (_, h) => h)
  return (
    <>
      <section className="cz-sec" aria-label="Arrumações salvas">
        <h3>Arrumações salvas</h3>
        <div className="cz-lays">
          {arrangements.map((a) => (
            <div key={a.id} className={cn('cz-lay', a.id === current.id && 'is-on')}>
              <button type="button" className="cz-lay-main" aria-pressed={a.id === current.id} aria-label={`Usar a arrumação ${a.name}`} onClick={() => use(a)}>
                <Wire a={a} />
                <b>{a.name}</b>
                <small>{describeWhen(a.when)}</small>
              </button>
              <button type="button" className="cz-lay-edit" aria-label={`Editar a arrumação ${a.name}`} onClick={() => startEdit(a)}>
                ⋯
              </button>
            </div>
          ))}
          <button type="button" className="cz-lay is-add" onClick={startNew}>
            <Plus aria-hidden />
            Salvar a arrumação de agora
          </button>
        </div>
      </section>
      {form && (
        <section className="cz-sec cz-form" aria-label={form.id ? 'Editar arrumação' : 'Nova arrumação'}>
          <h3>{form.id ? 'Editar arrumação' : 'Nova arrumação (com os blocos de agora)'}</h3>
          <div className="flex flex-wrap gap-1.5">
            {WHEN_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                className="chip chip-sm"
                onClick={() => setForm({ ...form, name: p.name, kind: p.when.days ? 'dias' : 'horario', from: p.when.from ?? form.from, to: p.when.to ?? form.to, days: p.when.days ?? [] })}
              >
                {p.name}
              </button>
            ))}
          </div>
          <TextField label="Nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={40} placeholder="ex.: Manhã" />
          <div className="filter-seg">
            <Segmented<'mao' | 'horario' | 'dias'> label="Quando aparece" value={form.kind} onChange={(kind) => setForm({ ...form, kind })} options={[{ value: 'mao', label: 'Quando eu escolher' }, { value: 'horario', label: 'Num horário' }, { value: 'dias', label: 'Em certos dias' }]} />
          </div>
          {form.kind === 'horario' && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              das
              <select className="input input-sm w-auto" aria-label="Começa às" value={form.from} onChange={(e) => setForm({ ...form, from: Number(e.target.value) })}>
                {hours.map((h) => (
                  <option key={h} value={h}>
                    {h}h
                  </option>
                ))}
              </select>
              às
              <select className="input input-sm w-auto" aria-label="Termina às" value={form.to} onChange={(e) => setForm({ ...form, to: Number(e.target.value) })}>
                {hours.map((h) => (
                  <option key={h} value={h}>
                    {h}h
                  </option>
                ))}
              </select>
            </div>
          )}
          {form.kind === 'dias' && (
            <div className="flex flex-wrap gap-1" role="group" aria-label="Dias da semana">
              {DAY_SHORT.map((d, i) => (
                <button key={d} type="button" className="chip chip-sm" aria-pressed={form.days.includes(i)} onClick={() => setForm({ ...form, days: form.days.includes(i) ? form.days.filter((x) => x !== i) : [...form.days, i].sort() })}>
                  {d}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {form.id && arrangements.length > 1 && (
              <Button variant="ghost" className="mr-auto" onClick={() => remove(arrangements.find((a) => a.id === form.id)!)}>
                <Trash2 /> Excluir
              </Button>
            )}
            <Button variant="secondary" onClick={() => setForm(null)}>
              Cancelar
            </Button>
            <Button onClick={saveForm} disabled={!form.name.trim()}>
              Salvar
            </Button>
          </div>
        </section>
      )}
      <section className="cz-sec" aria-label="Opções das arrumações">
        <div className="cz-switch">
          <span>
            Trocar sozinho pelo horário
            <small>A arrumação com horário ou dia aparece sozinha.</small>
          </span>
          <Toggle checked={prefs.auto} onChange={(auto) => dash.change({ auto })} label="" />
        </div>
        <div className="cz-switch">
          <span>
            Arrumação própria no celular
            <small>No celular são 2 colunas, arrumadas à parte.</small>
          </span>
          <Toggle checked={prefs.phoneOwn} onChange={(phoneOwn) => dash.change({ phoneOwn })} label="" />
        </div>
        <div className="cz-switch">
          <span>
            Voltar à arrumação inicial
            <small>Os blocos de sempre, nos tamanhos de sempre (nesta arrumação).</small>
          </span>
          <Button size="sm" variant="secondary" onClick={() => dash.setBlocks(DEFAULT_BLOCKS.filter((id) => blockById(id)).map((id) => ({ id, w: sizeFor(id)[0], h: sizeFor(id)[1] })))}>
            Voltar
          </Button>
        </div>
      </section>
    </>
  )
}

function LookTab({ dash, onClose }: { dash: DashState; onClose: () => void }) {
  const tokens = useGlobalTokens()
  const saveDecor = useSaveDecor()
  const clock = (tokens['dashboard.clock'] ?? 'on') !== 'off'
  const { prefs } = dash
  return (
    <>
      <section className="cz-sec" aria-label="No topo">
        <h3>No topo</h3>
        <div className="cz-switch">
          <span>Saudação e data</span>
          <Toggle checked={prefs.showGreeting} onChange={(showGreeting) => dash.change({ showGreeting })} label="" />
        </div>
        <div className="cz-switch">
          <span>Relógio</span>
          <Toggle checked={clock} onChange={(v) => saveDecor({ 'dashboard.clock': v ? 'on' : 'off' })} label="" />
        </div>
        <div className="cz-switch">
          <span>Lua de hoje e a vela</span>
          <Toggle checked={prefs.showMoon} onChange={(showMoon) => dash.change({ showMoon })} label="" />
        </div>
      </section>
      <section className="cz-sec" aria-label="Imagem do topo">
        <h3>Imagem do topo</h3>
        <Segmented<SkyImage> label="Imagem do topo" value={prefs.sky ?? 'lua'} onChange={(sky) => dash.change({ sky })} options={[{ value: 'lua', label: 'Lua de hoje' }, { value: 'tempo', label: 'Tempo lá fora' }, { value: 'foto', label: 'Minha foto' }]} />
        {prefs.sky === 'foto' && <PhotoField label="Foto do topo" value={prefs.skyPhoto ? [prefs.skyPhoto] : []} onChange={(v) => dash.change({ skyPhoto: v[0] ?? null })} folder="topo" max={1} />}
      </section>
      <section className="cz-sec" aria-label="Cores">
        <h3>Cores, fundo, letras e cantos</h3>
        <p className="m-0 mb-2 text-sm text-muted">Ficam na Aparência, só para a página principal (o resto do app não muda).</p>
        <Link to="/sistema/aparencia" search={{ pagina: 'dashboard' } as never} className="btn btn-primary btn-sm no-underline" onClick={onClose}>
          Abrir a Aparência da página principal
        </Link>
      </section>
    </>
  )
}
