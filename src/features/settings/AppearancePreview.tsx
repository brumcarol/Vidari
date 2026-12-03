import { useLayoutEffect, useRef } from 'react'
import { Button, Card, Checkbox, ItemRow, PillarTag, StatusBadge } from '@/design-system/components'
import { DuoIcon } from '@/design-system/icons/Icon'
import { Pentagram, StarGlyph } from '@/design-system/icons/ornaments'
import { applyTokens } from '@/design-system/theme/engine'
import { ensureFontLoaded } from '@/design-system/tokens/fonts'
import type { TokenValues } from '@/design-system/tokens/definitions'
import { pillarList, pillarVar } from '@/domain/pillars'

/** Miniatura do app com os tokens do rascunho, para ver antes de aplicar. */
export function AppearancePreview({ tokens }: { tokens: TokenValues }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!ref.current) return
    void ensureFontLoaded(tokens['font.display']!)
    void ensureFontLoaded(tokens['font.body']!)
    applyTokens(ref.current, tokens)
  }, [tokens])

  return (
    <div
      ref={ref}
      className="overflow-hidden rounded-[var(--v-radius)] border border-line bg-bg text-ink"
      style={{ fontFamily: 'var(--font-body)', fontSize: `calc(1rem * var(--v-text-scale))` }}
      aria-label="Prévia da aparência"
    >
      <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] max-[420px]:grid-cols-1">
        <div className="menu-a flex flex-col gap-0.5 p-2.5 text-[0.75rem] text-menu-ink max-[420px]:hidden">
          <div className="mb-2 flex items-center gap-1.5 text-ink">
            <Pentagram className="h-4 w-4" />
            <span className="font-display text-base font-bold tracking-[0.12em]">VIDARI</span>
          </div>
          <span className="nav-item active !min-h-0 !gap-1.5 !py-0.5 !pl-0.5 !text-[0.75rem]">
            <DuoIcon name="layout-grid" size="sm" />
            Dashboard
          </span>
          <span className="nav-item !min-h-0 !gap-1.5 !py-0.5 !pl-0.5 !text-[0.75rem]">
            <DuoIcon name="calendar" size="sm" />
            Calendário
          </span>
          <div className="flex items-center gap-1 px-1 pt-2 text-[0.6875rem]">
            <StarGlyph className="h-1.5 w-1.5" />
            Pilares
          </div>
          {pillarList().map((p) => (
            <span key={p.key} className="nav-item !min-h-0 !gap-1.5 !py-0.5 !pl-0.5 !text-[0.75rem]">
              <DuoIcon name={p.icon} color={pillarVar(p.key)} size="sm" />
              <span className="truncate">{p.name}</span>
            </span>
          ))}
        </div>
        <div className="flex flex-col gap-3 p-3.5">
          <div>
            <div className="text-[0.75rem] font-semibold text-ornament">Prévia</div>
            <div className="font-display text-[1.75rem] font-semibold leading-none">Bom dia</div>
          </div>
          <Card title="Pendências" action={{ label: 'Abrir', to: '/configuracoes' }}>
            <ItemRow pillar="saude">
              <Checkbox checked={false} onChange={() => undefined} label="Exemplo" />
              <span className="item-title">Marcar exame</span>
              <StatusBadge status="pendente" />
            </ItemRow>
            <ItemRow pillar="financas">
              <Checkbox checked={false} onChange={() => undefined} label="Exemplo" />
              <span className="item-title">Revisar orçamento</span>
              <StatusBadge status="atrasado" />
            </ItemRow>
            <ItemRow pillar="beleza" done>
              <Checkbox checked onChange={() => undefined} label="Exemplo" />
              <span className="item-title">Hidratação capilar</span>
            </ItemRow>
          </Card>
          <div className="flex flex-wrap gap-1.5">
            {pillarList().map((p) => (
              <PillarTag key={p.key} pillar={p.key} />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm">Principal</Button>
            <Button size="sm" variant="strong">
              Forte
            </Button>
            <Button size="sm" variant="secondary">
              Secundário
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
