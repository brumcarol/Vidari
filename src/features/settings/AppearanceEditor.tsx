import { useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ChevronRight, Plus, RotateCcw } from 'lucide-react'
import { NAV_GROUPS, PAGES, pageByKey, type PageDef } from '@/config/navigation'
import { Button } from '@/design-system/components'
import { Icon } from '@/design-system/icons/Icon'
import { Segmented, SelectField } from '@/design-system/components/Field'
import { toast } from '@/design-system/components/Toaster'
import { contrastRatio, isDarkColor, menuColor } from '@/design-system/theme/engine'
import { useAppearanceDraftState, useResetAppearance } from '@/design-system/theme/hooks'
import { useAppearanceDraft } from '@/design-system/theme/store'
import { TOKEN_GROUPS, TOKEN_MAP, tokensInGroup, type TokenDef, type TokenGroup } from '@/design-system/tokens/definitions'
import { fontChoices } from '@/design-system/tokens/fonts'
import { ChoicePic } from './ChoicePics'
import { AutoScheme, EditingPaletteBar, PalettesPanel, QuickPalettes } from './PalettesPanel'
import { PagePreview } from './PagePreview'
import { autoSettings } from '@/design-system/theme/auto-scheme'
import { PRESETS } from '@/design-system/tokens/presets'
import { IconsPanel, OrnamentsPanel } from './DecorPanels'

type Part = 'menu' | 'blocos' | 'letras' | 'coisas' | 'simbolos' | 'auto'
/** Cada linha: as perguntas (escolhas com desenho) e as cores que ficam guardadas em “Cor livre”. */
const PARTS: { value: Part; label: string; icon: string; ask?: string[]; dots?: TokenGroup[]; free?: string[] }[] = [
  { value: 'menu', label: 'Menu', icon: 'list-checks', ask: ['menu.style', 'menu.tone'], free: ['menu.bg', 'menu.ink', 'menu.active'] },
  { value: 'blocos', label: 'Blocos, cartões e botões', icon: 'layout-grid', ask: ['header.style', 'card.style', 'shape.radius', 'button.style', 'hub.style', 'density', 'ornaments', 'dashboard.clock'], free: ['card.bg', 'card.border'] },
  { value: 'letras', label: 'Letras', icon: 'pen-tool', ask: ['font.display', 'font.body', 'font.scale'] },
  { value: 'coisas', label: 'Cores dos pilares e status', icon: 'droplet', ask: ['items.style', 'items.text'], dots: ['pilares', 'status'] },
  { value: 'simbolos', label: 'Símbolos e enfeites', icon: 'shapes' },
  { value: 'auto', label: 'Claro e escuro automático', icon: 'moon' },
]

const optionLabel = (k: string, v: string) => TOKEN_MAP.get(k)?.options?.find((o) => o.value === v)?.label.toLowerCase()
const fontName = (kind: 'title' | 'text', v: string) => fontChoices(kind, v).find((f) => f.value === v)?.label
/** O que está escolhido agora, escrito embaixo do nome da linha. */
function partNow(part: Part, t: Record<string, string>, auto: boolean) {
  if (part === 'menu') return [optionLabel('menu.style', t['menu.style']!), `cor ${optionLabel('menu.tone', t['menu.tone']!)}`].join(', ')
  if (part === 'blocos') return [`cantos: ${optionLabel('shape.radius', t['shape.radius']!)}`, `botões: ${optionLabel('button.style', t['button.style']!)}`].join(', ')
  if (part === 'letras') return [fontName('title', t['font.display']!), fontName('text', t['font.body']!)].filter(Boolean).join(' e ')
  if (part === 'coisas') return `${tokensInGroup('pilares').length} pilares, ${tokensInGroup('status').length} status`
  if (part === 'simbolos') return 'símbolo e cor de cada página'
  return auto ? 'ligado' : 'desligado'
}

/**
 * Aparência (27/12): sem abas. À esquerda, as cores e uma lista curta em que cada linha abre as opções ali mesmo; à direita, uma página que muda na hora.
 * O próprio app também é a prévia: o rascunho aparece na tela toda e só fica gravado no Salvar
 * (em “O app todo” vale para tudo; em “Escolher páginas”, só naquelas). Sair sem salvar volta tudo como era.
 */
export function AppearanceEditor({ initialPage, onManual }: { initialPage: string | null; onManual: (id: string) => void }) {
  const navigate = useNavigate()
  const { setToken, setDraftPage, setDraftPages, setTouring } = useAppearanceDraft()
  const { layers, preview, count, draftPage: basePage, draftPages, commit, reset } = useAppearanceDraftState()
  const resetLayer = useResetAppearance()
  const [part, setPart] = useState<Part | null>(null)
  const [all, setAll] = useState(false)
  const [picking, setPicking] = useState(false)
  const autoOn = autoSettings(layers.find((l) => l.scope === 'global')?.tokens ?? {}).on

  useEffect(() => {
    setTouring(false)
    if (initialPage) setDraftPage(initialPage)
    return () => {
      // saiu da Aparência sem ser por “Ver nas páginas”: desfaz o que não foi salvo
      const st = useAppearanceDraft.getState()
      if (!st.touring) {
        st.reset()
        st.setDraftPage(null)
      }
    }
  }, [initialPage, setDraftPage, setTouring])

  const setBasePage = (p: string | null) => {
    reset()
    setDraftPage(p)
  }
  const [pickMode, setPickMode] = useState<'uma' | 'varias'>(draftPages.length > 1 ? 'varias' : 'uma')
  const [picked, setPicked] = useState<string[]>(draftPages.length > 1 ? draftPages : [])
  const pageName = (k: string) => pageByKey(k)?.label ?? k
  const names = draftPages.map(pageName).join(', ')
  const exceptions = layers.filter((l) => l.scope === 'page' && Object.keys(l.tokens).length > 0)
  const hasGlobal = Object.keys(layers.find((l) => l.scope === 'global')?.tokens ?? {}).length > 0
  const menuBg = menuColor(preview['card.bg']!, preview['color.ink']!, isDarkColor(preview['color.bg']!), preview['menu.tone'], preview['menu.bg'], preview['color.brand'])

  const warnings = [
    contrastRatio(preview['color.ink']!, preview['color.bg']!) < 4.5 && 'O texto está com pouco contraste sobre o fundo.',
    contrastRatio(preview['color.brandInk']!, preview['color.brand']!) < 3 && 'O texto dos botões principais está com pouco contraste.',
    preview['menu.tone'] !== 'escuro' &&
    contrastRatio(preview['menu.ink']!, menuBg) < 3 && 'O texto do menu está com pouco contraste.',
  ].filter(Boolean) as string[]

  return (
    <div className="appearance">
      <div className="ap-top" role="region" aria-label="Salvar aparência">
        <span className="ap-where" role="group" aria-label="Onde vale">
          <button type="button" className="chip" aria-pressed={!basePage && !picking} onClick={() => (setPicking(false), setPicked([]), basePage && setBasePage(null))}>
            O app todo
          </button>
          <button type="button" className="chip" aria-pressed={!!basePage || picking} onClick={() => setPicking((x) => !x || !basePage)}>
            Escolher páginas
          </button>
        </span>
        <span className="appearance-count text-sm">
          {count ? (
            <>
              <b>{count} {count === 1 ? 'mudança' : 'mudanças'}</b> sem salvar
            </>
          ) : (
            'Nenhuma mudança'
          )}
        </span>
        <span className="appearance-actions ml-auto flex flex-wrap gap-2">
          <Button
            variant="ghost"
            disabled={!count}
            onClick={() => {
              setTouring(true)
              void navigate({ to: basePage ? (pageByKey(basePage)?.path ?? '/') : '/' })
            }}
          >
            Ver nas páginas
          </Button>
          <Button variant="secondary" disabled={!count} onClick={reset} aria-label="Desfazer as mudanças">
            Desfazer
          </Button>
          <Button
            disabled={!count}
            onClick={() => {
              commit()
              toast({ message: draftPages.length > 1 ? `Aparência salva em ${draftPages.length} páginas: ${names}.` : basePage ? `Aparência de ${pageName(basePage)} salva.` : 'Aparência salva para o app todo.' })
            }}
          >
            Salvar
          </Button>
        </span>
      </div>
      <div className="ap-grid">
        <div className="vi-card ap-left">
          <EditingPaletteBar current={preview} />
          {basePage && (
            <p className="appearance-base" role="status">
              {draftPages.length > 1 ? (
                <>
                  Editando {draftPages.length} páginas: <b>{names}</b>.{' '}
                </>
              ) : (
                <>
                  Editando só a página <b>{pageName(basePage)}</b>.{' '}
                </>
              )}
              <button type="button" className="link-btn" onClick={() => setPicking(true)}>
                Trocar
              </button>
            </p>
          )}
          {warnings.map((w) => (
            <p key={w} className="m-0 text-sm text-[color:var(--v-status-atrasado)]" role="alert">
              {w}
            </p>
          ))}
          {picking && (
            <div className="flex flex-col gap-4">
            <Segmented
              label="Quantas páginas"
              value={pickMode}
              options={[
                { value: 'uma', label: 'Uma página' },
                { value: 'varias', label: 'Várias páginas' },
              ]}
              onChange={(v) => setPickMode(v as 'uma' | 'varias')}
            />
            {pickMode === 'uma' ? (
              <>
                <p className="m-0 text-sm text-muted">Toque numa página para deixar só ela diferente das outras. As mudanças aparecem na hora; o Salvar vale só para ela.</p>
                <ul className="page-pick" aria-label="Páginas">
                  {PAGES.map((p) => {
                    const own = exceptions.find((l) => l.pageKey === p.key)
                    return (
                      <li key={p.key}>
                        <button type="button" className="page-pick-btn" aria-pressed={draftPages.length === 1 && basePage === p.key} onClick={() => (setBasePage(p.key), setPicking(false))}>
                          <Icon name={p.icon} className="h-4 w-4" /> {pickLabel(p)}
                          {own && <span className="page-pick-own">própria</span>}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </>
            ) : (
              <>
                <p className="m-0 text-sm text-muted">Marque as páginas que vão ficar com a mesma aparência. As mudanças valem só para elas; o resto do app não muda.</p>
                <div className="page-multi">
                  {NAV_GROUPS.map((g) => {
                    const list = PAGES.filter((p) => (p.group ?? null) === g.key)
                    if (!list.length) return null
                    return (
                      <fieldset key={g.key} className="page-multi-group">
                        <legend>{g.label}</legend>
                        {list.map((p) => (
                          <label key={p.key} className="page-multi-item">
                            <input type="checkbox" checked={picked.includes(p.key)} onChange={() => setPicked((x) => (x.includes(p.key) ? x.filter((k) => k !== p.key) : [...x, p.key]))} />
                            <Icon name={p.icon} className="h-4 w-4" /> {pickLabel(p)}
                            {exceptions.some((l) => l.pageKey === p.key) && <span className="page-pick-own">própria</span>}
                          </label>
                        ))}
                      </fieldset>
                    )
                  })}
                </div>
                <div className="page-multi-bar" role="status">
                  <span className="flex-1 text-sm">
                    <b>{picked.length === 1 ? '1 selecionada' : `${picked.length} selecionadas`}</b>
                    {picked.length > 0 && `: ${picked.map(pageName).join(', ')}`}
                  </span>
                  <Button size="sm" variant="secondary" disabled={!picked.length} onClick={() => (setPicked([]), draftPages.length > 1 && setBasePage(null))}>
                    Cancelar a seleção
                  </Button>
                  <Button
                    size="sm"
                    disabled={!picked.length}
                    onClick={() => {
                      reset()
                      setDraftPages(picked)
                      setPicking(false)
                    }}
                  >
                    Editar a aparência {picked.length === 1 ? 'dela' : 'delas'}
                  </Button>
                </div>
              </>
            )}
            {(exceptions.length > 0 || hasGlobal) && (
              <section aria-label="Personalizações salvas">
                <h3 className="mb-1 mt-0 text-sm font-semibold">Personalizações salvas</h3>
                <ul className="m-0 list-none p-0 text-sm">
                  {hasGlobal && (
                    <li className="flex items-center gap-2 border-t border-line py-2 first:border-0">
                      <span className="flex-1">Aparência geral</span>
                      <Button size="sm" variant="ghost" onClick={() => resetLayer({ scope: 'global' })}>
                        <RotateCcw /> Restaurar padrão
                      </Button>
                    </li>
                  )}
                  {exceptions.map((l) => (
                    <li key={l.id} className="flex items-center gap-2 border-t border-line py-2 first:border-0">
                      <span className="flex-1">
                        {pageByKey(l.pageKey!)?.label ?? l.pageKey} <span className="text-muted">· {Object.keys(l.tokens).length} itens próprios</span>
                      </span>
                      <Button size="sm" variant="ghost" onClick={() => resetLayer({ scope: 'page', pageKey: l.pageKey! })}>
                        <RotateCcw /> Remover exceção
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            </div>
          )}
          <section className="ap-colors">
            <h3>Cores</h3>
            <QuickPalettes current={preview} />
            <span className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" aria-expanded={all} onClick={() => setAll((x) => !x)}>
                {all ? 'Fechar as paletas' : `Ver as ${PRESETS.length}`}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => onManual('nova')}>
                <Plus aria-hidden /> Criar a minha
              </Button>
            </span>
            {all && (
              <>
                <PalettesPanel current={preview} onManual={onManual} />
                <FreeColors keys={tokensInGroup('cores').map((t) => t.key)} values={preview} onChange={setToken} />
              </>
            )}
          </section>
          <ul className="ap-rows" aria-label="Partes da aparência">
            {PARTS.map((p) => (
              <li key={p.value}>
                <button type="button" aria-label={p.label} aria-expanded={part === p.value} onClick={() => setPart(part === p.value ? null : p.value)}>
                  <i aria-hidden>
                    <Icon name={p.icon} />
                  </i>
                  <span>
                    <b>{p.label}</b>
                    <small>{partNow(p.value, preview, autoOn)}</small>
                  </span>
                  <ChevronRight aria-hidden />
                </button>
                {part === p.value && (
                  <div className="ap-open">
                    {p.ask?.map((k) => <TokenAsk key={k} def={TOKEN_MAP.get(k)!} value={preview[k]!} onChange={(v) => setToken(k, v)} />)}
                    {p.dots?.map((g) => <ColorDots key={g} group={g} values={preview} onChange={setToken} />)}
                    {p.free && <FreeColors keys={p.free} values={preview} onChange={(k, v) => (setToken(k, v), k === 'menu.bg' && setToken('menu.tone', 'livre'))} />}
                    {p.value === 'auto' && <AutoScheme />}
                    {p.value === 'simbolos' && (
          <div className="flex flex-col gap-6">
            <section>
              <h3 className="appearance-q">
                Símbolo e cor de cada página<small>No menu e no cabeçalho.</small>
              </h3>
              <IconsPanel />
            </section>
            <section>
              <h3 className="appearance-q">Enfeites</h3>
              <OrnamentsPanel />
            </section>
          </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div className="ap-side">
          <PagePreview t={{ ...preview, 'menu.bg': menuBg, 'menu.active': `color-mix(in srgb, ${preview['color.brand']} 18%, ${menuBg})` }} label="Como fica" />
        </div>
      </div>
    </div>
  )
}

const pickLabel = (p: PageDef) => (p.parent ? `${pageByKey(p.parent)?.label} › ${p.label}` : p.label)

/** Uma pergunta: as escolhas com desenho (ou a lista de fontes, com o exemplo da letra). */
function TokenAsk({ def, value, onChange }: { def: TokenDef; value: string; onChange: (v: string) => void }) {
  if (def.type === 'font') {
    return (
      <section>
        <SelectField label={def.label} value={value} onChange={(e) => onChange(e.target.value)} options={fontChoices(def.key === 'font.display' ? 'title' : 'text', value)} />
        <p className="mb-0 mt-1.5 text-lg" style={{ fontFamily: def.key === 'font.display' ? 'var(--font-display)' : 'var(--font-body)' }} aria-hidden>
          Aa · Um dia de cada vez
        </p>
      </section>
    )
  }
  return (
    <section>
      <h3 className="appearance-q">
        {def.label}
        {def.hint && <small>{def.hint}</small>}
      </h3>
      <div className="appearance-vis" role="radiogroup" aria-label={def.label}>
        {(def.options ?? []).map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className="appearance-vo" onClick={() => onChange(o.value)}>
            <span className="appearance-pic" aria-hidden>
              <ChoicePic def={def} value={o.value} />
            </span>
            {o.label}
          </button>
        ))}
      </div>
    </section>
  )
}

/** Cores dos pilares e dos status: bolinhas para tocar e escolher (os códigos ficam em “Cor livre”). */
function ColorDots({ group, values, onChange }: { group: TokenGroup; values: Record<string, string>; onChange: (k: string, v: string) => void }) {
  const meta = TOKEN_GROUPS.find((g) => g.key === group)!
  return (
    <section className="mt-6">
      <h3 className="appearance-q">
        {meta.label}
        <small>{meta.description}</small>
      </h3>
      <ul className="appearance-dots">
        {tokensInGroup(group).map((t) => (
          <li key={t.key}>
            <label>
              <input type="color" value={values[t.key]} onChange={(e) => onChange(t.key, e.target.value)} aria-label={t.label} />
              {t.label}
            </label>
          </li>
        ))}
      </ul>
      <FreeColors keys={tokensInGroup(group).map((t) => t.key)} values={values} onChange={onChange} />
    </section>
  )
}

/** “Cor livre”: as cores com o código (#…), guardadas para quem quiser. */
function FreeColors({ keys, values, onChange }: { keys: string[]; values: Record<string, string>; onChange: (k: string, v: string) => void }) {
  return (
    <details className="appearance-free">
      <summary>Cor livre</summary>
      <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-4">
        {keys.map((k) => (
          <TokenControl key={k} def={TOKEN_MAP.get(k)!} value={values[k]!} onChange={(v) => onChange(k, v)} />
        ))}
      </div>
    </details>
  )
}

function TokenControl({ def, value, onChange }: { def: TokenDef; value: string; onChange: (v: string) => void }) {
  if (def.type === 'color') {
    return (
      <div className="field">
        <span className="field-label">{def.label}</span>
        <div className="flex items-center gap-2">
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={def.label} className="h-10 w-12 cursor-pointer rounded border border-line bg-surface p-0.5" />
          <input
            className="input font-mono text-sm"
            key={value}
            defaultValue={value}
            aria-label={`${def.label} (código)`}
            onChange={(e) => /^#[0-9a-fA-F]{6}$/.test(e.target.value) && onChange(e.target.value.toLowerCase())}
            maxLength={7}
          />
        </div>
        {def.hint && <span className="text-xs text-muted">{def.hint}</span>}
      </div>
    )
  }
  if (def.type === 'font') {
    return (
      <SelectField
        label={def.label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        options={fontChoices(def.key === 'font.display' ? 'title' : 'text', value)}
      />
    )
  }
  return (
    <div className="field">
      <span className="field-label">{def.label}</span>
      <Segmented label={def.label} value={value} options={def.options ?? []} onChange={onChange} />
    </div>
  )
}
