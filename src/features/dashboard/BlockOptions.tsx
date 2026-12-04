import { Button, ColorField, Dialog } from '@/design-system/components'
import { Segmented, Toggle } from '@/design-system/components/Field'
import { blockById } from './registry'
import { MAX_FABS, type BlockMode } from './prefs'
import type { Counter } from './counters'
import type { DashState } from './useDashboard'

/** O ⋯ de um bloco (com "Editar página" ligado): jeito, cor de fundo, recolher, botão redondo e tirar. */
export function BlockOptions({ dash, id, counters, onClose }: { dash: DashState; id: string | null; counters: Map<string, Counter>; onClose: () => void }) {
  const b = id ? dash.blocks.find((x) => x.id === id) : undefined
  const def = id ? blockById(id) : undefined
  const open = !!b && !!def
  const canNumber = !!id && (id.startsWith('page:') || counters.has(id))
  const tintKind = !b?.tint ? 'nada' : b.tint === 'pagina' ? 'pagina' : 'minha'
  const fabs = dash.prefs.fabs
  const isFab = !!def?.page && fabs.includes(def.page)
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={def?.label ?? ''} eyebrow="Bloco">
      {b && def && (
        <div className="flex flex-col gap-4">
          {canNumber && (
            <div className="flex flex-col gap-1.5">
              <span className="field-label">Jeito</span>
              <div className="filter-seg self-start">
                <Segmented<BlockMode> label="Jeito do bloco" value={b.mode ?? 'lista'} onChange={(mode) => dash.patchBlock(b.id, { mode })} options={[{ value: 'lista', label: 'Lista' }, { value: 'numero', label: 'Só o número' }]} />
              </div>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <span className="field-label">Fundo do bloco</span>
            <div className="filter-seg self-start">
              <Segmented<'nada' | 'pagina' | 'minha'>
                label="Fundo do bloco"
                value={tintKind}
                onChange={(k) => dash.patchBlock(b.id, { tint: k === 'nada' ? null : k === 'pagina' ? 'pagina' : (b.tint && b.tint !== 'pagina' ? b.tint : '#c45a9a') })}
                options={[
                  { value: 'nada', label: 'Normal' },
                  { value: 'pagina', label: 'Cor da página' },
                  { value: 'minha', label: 'Outra cor' },
                ]}
              />
            </div>
            {tintKind === 'minha' && <ColorField label="Cor do fundo do bloco" value={b.tint} onChange={(hex) => dash.patchBlock(b.id, { tint: hex })} />}
          </div>
          <Toggle checked={!!b.collapsed} onChange={(v) => dash.patchBlock(b.id, { collapsed: v })} label="Recolhido (só a barra do título)" />
          {def.page && (
            <Toggle
              checked={isFab}
              onChange={(v) => (v ? fabs.length < MAX_FABS && dash.change({ fabs: [...fabs, def.page!] }) : dash.change({ fabs: fabs.filter((f) => f !== def.page) }))}
              label={isFab ? 'Botão redondo no canto' : fabs.length >= MAX_FABS ? 'Botão redondo no canto (já tem 4)' : 'Botão redondo no canto'}
            />
          )}
          <div className="flex flex-wrap justify-between gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                dash.toggleBlock(b.id, false)
                onClose()
              }}
            >
              Tirar da página
            </Button>
            <Button onClick={onClose}>Pronto</Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
