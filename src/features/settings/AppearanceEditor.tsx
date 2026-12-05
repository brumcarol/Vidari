import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { PAGES, pageByKey } from '@/config/navigation'
import { Button, Card } from '@/design-system/components'
import { Icon } from '@/design-system/icons/Icon'
import { cn } from '@/lib/cn'
import { Segmented, SelectField, Toggle } from '@/design-system/components/Field'
import { contrastRatio, isDarkColor, menuColor, resolveTokens } from '@/design-system/theme/engine'
import { useAppearanceLayers, useAutoPalette, useResetAppearance, useSaveAppearance } from '@/design-system/theme/hooks'
import { AUTO_KEYS } from '@/design-system/theme/auto-scheme'
import { PALETTE_KEYS, pickPalette } from '@/design-system/tokens/presets'
import { useAppearanceDraft } from '@/design-system/theme/store'
import { TOKEN_GROUPS, tokensInGroup, type TokenDef, type TokenGroup } from '@/design-system/tokens/definitions'
import { fontChoices } from '@/design-system/tokens/fonts'
import { AppearancePreview } from './AppearancePreview'
import { SaveAppearanceDialog } from './SaveAppearanceDialog'
import { EditingPaletteBar, PalettesPanel } from './PalettesPanel'
import { IconsPanel, OrnamentsPanel } from './DecorPanels'

type Part = 'tema' | 'cores' | 'letras' | 'menu' | 'simbolos' | 'pagina'
const PARTS: { value: Part; label: string; icon: string; groups?: TokenGroup[] }[] = [
  { value: 'tema', label: 'Tema e paletas', icon: 'palette' },
  { value: 'cores', label: 'Cores', icon: 'droplet', groups: ['cores', 'pilares', 'status'] },
  { value: 'letras', label: 'Letras', icon: 'pen-tool', groups: ['tipografia'] },
  { value: 'menu', label: 'Menu e blocos', icon: 'layout-grid', groups: ['menu', 'cards', 'componentes'] },
  { value: 'simbolos', label: 'Símbolos e enfeites', icon: 'shapes' },
  { value: 'pagina', label: 'Página por página', icon: 'folder' },
]

/**
 * Editor de aparência: uma lista curta de partes, uma coisa por vez no meio e a prévia sempre à vista.
 * Edita um rascunho e só grava quando ela escolhe onde aplicar (todas, atual, uma ou várias páginas).
 */
export function AppearanceEditor({ initialPage }: { initialPage: string | null }) {
  const { layers } = useAppearanceLayers()
  const { draft, setToken, reset, livePreview, setLivePreview } = useAppearanceDraft()
  const save = useSaveAppearance()
  const resetLayer = useResetAppearance()
  const [part, setPart] = useState<Part>('tema')
  const [basePage, setBasePage] = useState<string | null>(initialPage)
  const [saveOpen, setSaveOpen] = useState(false)

  const auto = useAutoPalette(layers)
  const base = useMemo(() => resolveTokens(layers, basePage, undefined, auto), [layers, basePage, auto])
  const preview = useMemo(() => ({ ...base, ...draft }), [base, draft])
  const changes = useMemo(() => Object.fromEntries(Object.entries(draft).filter(([k, v]) => base[k] !== v)), [draft, base])
  const changed = Object.keys(changes).length
  const exceptions = layers.filter((l) => l.scope === 'page' && Object.keys(l.tokens).length > 0)
  const hasGlobal = Object.keys(layers.find((l) => l.scope === 'global')?.tokens ?? {}).length > 0
  const current = PARTS.find((p) => p.value === part)!

  const warnings = [
    contrastRatio(preview['color.ink']!, preview['color.bg']!) < 4.5 && 'O texto está com pouco contraste sobre o fundo.',
    contrastRatio(preview['color.brandInk']!, preview['color.brand']!) < 3 && 'O texto dos botões principais está com pouco contraste.',
    contrastRatio(preview['menu.ink']!, menuColor(preview['card.bg']!, preview['color.ink']!, isDarkColor(preview['color.bg']!))) < 3 && 'O texto do menu está com pouco contraste.',
  ].filter(Boolean) as string[]

  return (
    <div className="appearance">
      <nav className="appearance-nav" role="tablist" aria-label="Partes da aparência">
        {PARTS.map((p) => (
          <button key={p.value} type="button" role="tab" aria-selected={part === p.value} className="appearance-tab" onClick={() => setPart(p.value)}>
            <Icon name={p.icon} className="h-4 w-4" /> {p.label}
          </button>
        ))}
      </nav>

      <div className="flex min-w-0 flex-col gap-4">
        <EditingPaletteBar current={preview} />
        {basePage && (
          <p className="appearance-base" role="status">
            Editando com base em <b>{pageByKey(basePage)?.label ?? basePage}</b>.{' '}
            <button type="button" className="link-btn" onClick={() => setBasePage(null)}>
              Voltar para a aparência geral
            </button>
          </p>
        )}
        <Card>
          <h2 className="mb-3 mt-0 text-xl">{current.label}</h2>
          {part === 'tema' && <PalettesPanel current={preview} />}
          {current.groups && (
            <div className="flex flex-col gap-6">
              {current.groups.map((g) => (
                <TokenGroupEditor key={g} group={g} values={preview} onChange={setToken} titled={current.groups!.length > 1} />
              ))}
            </div>
          )}
          {part === 'simbolos' && (
            <div className="flex flex-col gap-6">
              <section>
                <h3 className="mb-2 mt-0 text-sm font-semibold">Símbolo e cor de cada página</h3>
                <IconsPanel />
              </section>
              <section>
                <h3 className="mb-2 mt-0 text-sm font-semibold">Enfeites</h3>
                <OrnamentsPanel />
              </section>
            </div>
          )}
          {part === 'pagina' && (
            <div className="flex flex-col gap-4">
              <p className="m-0 text-sm text-muted">Toque numa página para ver e editar a aparência dela. Na hora de salvar, você escolhe se a mudança vale só para ela ou para o app todo.</p>
              <ul className="page-pick" aria-label="Páginas">
                <li>
                  <button type="button" className="page-pick-btn" aria-pressed={!basePage} onClick={() => setBasePage(null)}>
                    <Icon name="layout-grid" className="h-4 w-4" /> Aparência geral
                  </button>
                </li>
                {PAGES.map((p) => {
                  const own = exceptions.find((l) => l.pageKey === p.key)
                  return (
                    <li key={p.key}>
                      <button type="button" className="page-pick-btn" aria-pressed={basePage === p.key} onClick={() => setBasePage(p.key)}>
                        <Icon name={p.icon} className="h-4 w-4" /> {p.parent ? `${pageByKey(p.parent)?.label} › ${p.label}` : p.label}
                        {own && <span className="page-pick-own">própria</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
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
        </Card>
      </div>

      <div className="appearance-preview" id="previa-aparencia">
        <AppearancePreview tokens={preview} />
        {warnings.map((w) => (
          <p key={w} className="mb-0 mt-2 text-xs text-[color:var(--v-status-atrasado)]">
            {w}
          </p>
        ))}
        <div className="mt-2">
          <Toggle checked={livePreview} onChange={setLivePreview} label="Ver no app inteiro" />
        </div>
      </div>

      <div className={cn('appearance-bar', !changed && 'is-empty')} role="region" aria-label="Salvar aparência">
        <span className="appearance-count text-sm text-muted">{changed ? `${changed} ${changed === 1 ? 'mudança' : 'mudanças'} ainda não ${changed === 1 ? 'salva' : 'salvas'}` : 'Nenhuma mudança'}</span>
        <a href="#previa-aparencia" className="appearance-see btn btn-secondary btn-sm">
          Ver prévia
        </a>
        <span className="appearance-actions ml-auto flex gap-2">
          <Button variant="secondary" disabled={!changed} onClick={reset} aria-label="Desfazer as mudanças">
            Desfazer
          </Button>
          <Button disabled={!changed} onClick={() => setSaveOpen(true)}>
            Salvar…
          </Button>
        </span>
      </div>

      <SaveAppearanceDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        changes={changes}
        layers={layers}
        currentPage={basePage ?? initialPage}
        onConfirm={async (scope, onConflict) => {
          // escolher cores fixas para todas as páginas desliga o modo Automático
          const fixed = auto && scope.mode === 'global' && Object.keys(changes).some((k) => (PALETTE_KEYS as readonly string[]).includes(k))
          save(fixed ? { ...pickPalette(preview), ...changes, [AUTO_KEYS.on]: 'off' } : changes, scope, onConflict)
          reset()
        }}
      />
    </div>
  )
}

function TokenGroupEditor({ group, values, onChange, titled }: { group: TokenGroup; values: Record<string, string>; onChange: (k: string, v: string) => void; titled?: boolean }) {
  const meta = TOKEN_GROUPS.find((g) => g.key === group)!
  return (
    <section aria-label={meta.label}>
      {titled && <h3 className="mb-1 mt-0 text-sm font-semibold">{meta.label}</h3>}
      <p className="mt-0 text-sm text-muted">{meta.description}</p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-4">
        {tokensInGroup(group).filter((t) => t.key !== 'menu.bg').map((t) => (
          <TokenControl key={t.key} def={t} value={values[t.key]!} onChange={(v) => onChange(t.key, v)} />
        ))}
      </div>
    </section>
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
