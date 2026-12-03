import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { PAGES, pageByKey } from '@/config/navigation'
import { Button, Card } from '@/design-system/components'
import { Segmented, SelectField, Toggle } from '@/design-system/components/Field'
import { contrastRatio, resolveTokens } from '@/design-system/theme/engine'
import { useAppearanceLayers, useResetAppearance, useSaveAppearance } from '@/design-system/theme/hooks'
import { useAppearanceDraft } from '@/design-system/theme/store'
import { TOKEN_GROUPS, tokensInGroup, type TokenDef, type TokenGroup } from '@/design-system/tokens/definitions'
import { FONT_OPTIONS } from '@/design-system/tokens/fonts'
import { PRESETS } from '@/design-system/tokens/presets'
import { AppearancePreview } from './AppearancePreview'
import { SaveAppearanceDialog } from './SaveAppearanceDialog'

type Tab = 'paletas' | TokenGroup

/**
 * Editor de aparência: edita um rascunho, mostra a prévia e só grava
 * quando a usuária escolhe onde aplicar (todas, atual, uma ou várias páginas).
 */
export function AppearanceEditor({ initialPage }: { initialPage: string | null }) {
  const { layers } = useAppearanceLayers()
  const { draft, setToken, setMany, reset, livePreview, setLivePreview } = useAppearanceDraft()
  const save = useSaveAppearance()
  const resetLayer = useResetAppearance()
  const [tab, setTab] = useState<Tab>('paletas')
  const [basePage, setBasePage] = useState<string | null>(initialPage)
  const [saveOpen, setSaveOpen] = useState(false)

  const base = useMemo(() => resolveTokens(layers, basePage), [layers, basePage])
  const preview = useMemo(() => ({ ...base, ...draft }), [base, draft])
  const changes = useMemo(() => Object.fromEntries(Object.entries(draft).filter(([k, v]) => base[k] !== v)), [draft, base])
  const changed = Object.keys(changes).length
  const exceptions = layers.filter((l) => l.scope === 'page' && Object.keys(l.tokens).length > 0)
  const hasGlobal = Object.keys(layers.find((l) => l.scope === 'global')?.tokens ?? {}).length > 0

  const warnings = [
    contrastRatio(preview['color.ink']!, preview['color.bg']!) < 4.5 && 'O texto está com pouco contraste sobre o fundo.',
    contrastRatio(preview['color.brandInk']!, preview['color.brand']!) < 3 && 'O texto dos botões principais está com pouco contraste.',
    contrastRatio(preview['menu.ink']!, preview['menu.bg']!) < 3 && 'O texto do menu está com pouco contraste.',
  ].filter(Boolean) as string[]

  const tabs: { value: Tab; label: string }[] = [{ value: 'paletas', label: 'Paletas' }, ...TOKEN_GROUPS.map((g) => ({ value: g.key as Tab, label: g.label }))]

  return (
    <div className="grid gap-6 desktop:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <div className="flex flex-col gap-4">
        <Card>
          <div className="flex flex-wrap items-end gap-3">
            <SelectField
              label="Ver e editar com base em"
              className="min-w-56 flex-1"
              value={basePage ?? ''}
              onChange={(e) => setBasePage(e.target.value || null)}
              options={[{ value: '', label: 'Aparência geral (todas as páginas)' }, ...PAGES.map((p) => ({ value: p.key, label: `Página: ${p.label}` }))]}
            />
            <Toggle checked={livePreview} onChange={setLivePreview} label="Ver no app inteiro" />
          </div>
        </Card>

        <div className="flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Grupos de personalização">
          {tabs.map((t) => (
            <button
              key={t.value}
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => setTab(t.value)}
              className="shrink-0 cursor-pointer rounded-md border border-transparent bg-transparent px-3 py-1.5 text-sm text-muted aria-selected:border-line aria-selected:bg-surface aria-selected:font-semibold aria-selected:text-ink"
            >
              {t.label}
            </button>
          ))}
        </div>

        <Card>
          {tab === 'paletas' ? (
            <div>
              <p className="mt-0 text-sm text-muted">Paletas prontas mudam fundo, textos, menu e cards. As cores dos pilares e dos status não mudam.</p>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3">
                {PRESETS.map((p) => (
                  <button key={p.id} type="button" onClick={() => setMany(p.tokens)} className="cursor-pointer rounded-[var(--v-radius)] border border-line bg-surface p-3 text-left text-ink hover:border-ornament">
                    <span className="mb-2 flex h-8 overflow-hidden rounded">
                      {['color.bg', 'menu.bg', 'color.brand', 'color.strong', 'color.ornament'].map((k) => (
                        <span key={k} className="flex-1" style={{ background: p.tokens[k] }} />
                      ))}
                    </span>
                    <span className="block text-sm font-semibold">{p.name}</span>
                    <span className="block text-xs text-muted">{p.description}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <TokenGroupEditor group={tab} values={preview} onChange={setToken} />
          )}
        </Card>

        {(exceptions.length > 0 || hasGlobal) && (
          <Card title="Personalizações salvas">
            <ul className="m-0 list-none p-0 text-sm">
              {hasGlobal && (
                <li className="flex items-center gap-2 border-t border-line py-2 first:border-0">
                  <span className="flex-1">Aparência geral</span>
                  <Button size="sm" variant="ghost" onClick={() => void resetLayer({ scope: 'global' })}>
                    <RotateCcw /> Restaurar padrão
                  </Button>
                </li>
              )}
              {exceptions.map((l) => (
                <li key={l.id} className="flex items-center gap-2 border-t border-line py-2 first:border-0">
                  <span className="flex-1">
                    {pageByKey(l.pageKey!)?.label ?? l.pageKey} <span className="text-muted">· {Object.keys(l.tokens).length} itens próprios</span>
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => void resetLayer({ scope: 'page', pageKey: l.pageKey! })}>
                    <RotateCcw /> Remover exceção
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      <div className="desktop:sticky desktop:top-4 desktop:self-start">
        <AppearancePreview tokens={preview} />
        {warnings.map((w) => (
          <p key={w} className="mb-0 mt-2 text-xs text-[color:var(--v-status-atrasado)]">
            {w}
          </p>
        ))}
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <span className="mr-auto text-sm text-muted">{changed ? `${changed} ${changed === 1 ? 'alteração' : 'alterações'} não salvas` : 'Nenhuma alteração'}</span>
          <Button variant="secondary" disabled={!changed} onClick={reset}>
            Descartar
          </Button>
          <Button disabled={!changed} onClick={() => setSaveOpen(true)}>
            Aplicar…
          </Button>
        </div>
      </div>

      <SaveAppearanceDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        changes={changes}
        layers={layers}
        currentPage={initialPage}
        onConfirm={async (scope, onConflict) => {
          await save(changes, scope, onConflict)
          reset()
        }}
      />
    </div>
  )
}

function TokenGroupEditor({ group, values, onChange }: { group: TokenGroup; values: Record<string, string>; onChange: (k: string, v: string) => void }) {
  const meta = TOKEN_GROUPS.find((g) => g.key === group)!
  return (
    <div>
      <p className="mt-0 text-sm text-muted">{meta.description}</p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-4">
        {tokensInGroup(group).map((t) => (
          <TokenControl key={t.key} def={t} value={values[t.key]!} onChange={(v) => onChange(t.key, v)} />
        ))}
      </div>
    </div>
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
        options={FONT_OPTIONS.map((f) => ({ value: f.id, label: f.label }))}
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
