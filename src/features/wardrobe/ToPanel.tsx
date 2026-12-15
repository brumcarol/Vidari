import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { LayoutDashboard, Plus } from 'lucide-react'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { Button, Dialog } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import type { PanelElement, VisualPanel, WardrobeLook } from '@/domain/entities'

const EMPTY: never[] = []
let seq = 0
const sid = () => `g${Date.now().toString(36)}${(seq++).toString(36)}`

/**
 * Guarda-roupa → Identidade Visual: manda as fotos do look para um painel (novo ou um que já existe), na mesma arrumação.
 * Cada foto vira uma referência do Arquivo visual que aponta para o MESMO arquivo (nada é copiado);
 * a peça não apaga essa foto enquanto ela estiver no Arquivo.
 */
export function ToPanelButton({ look }: { look: WardrobeLook }) {
  const [open, setOpen] = useState(false)
  const photos = look.elements.filter((e) => e.photo)
  return (
    <>
      <Button size="sm" variant="ghost" disabled={!photos.length} title={photos.length ? undefined : 'O look não tem fotos'} onClick={() => setOpen(true)}>
        <LayoutDashboard aria-hidden /> Mandar para um painel
      </Button>
      <Dialog open={open} onOpenChange={setOpen} title="Mandar para um painel" eyebrow={look.name} description="As fotos do look entram no painel na mesma arrumação e ficam também no Arquivo visual (sem copiar o arquivo).">
        {open && <PanelPick look={look} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  )
}

function PanelPick({ look, onDone }: { look: WardrobeLook; onDone: () => void }) {
  const navigate = useNavigate()
  const panels = (useCollection('visual_panels').data ?? EMPTY).filter((p) => !p.deletedAt && !p.archived)
  const refs = (useCollection('visual_refs').data ?? EMPTY).filter((r) => !r.deletedAt)
  const insRef = useInsert('visual_refs')
  const insPanel = useInsert('visual_panels')
  const updPanel = useUpdate('visual_panels')
  const link = useInsert('entity_links')
  const build = (W: number, H: number): PanelElement[] => {
    // o look é desenhado numa área 3:4; no painel ela ocupa 80% da altura, à esquerda
    const bh = H * 0.8
    const bw = Math.min(bh * 0.75, W * 0.9)
    const bx = W * 0.06
    const by = H * 0.1
    return look.elements
      .filter((e) => e.photo)
      .map((e) => {
        const ref = refs.find((r) => r.image === e.photo)
        const refId = ref?.id ?? insRef.mutate({ image: e.photo!, title: e.label || look.name, description: null, sourceUrl: null, categoryIds: [], styleKeys: [], tags: ['guarda-roupa'], colors: [], date: null, favorite: false, archived: false, position: Date.now() })
        return { id: sid(), type: 'image' as const, refId, x: Math.round(bx + (e.x / 100) * bw), y: Math.round(by + (e.y / 100) * bh), w: Math.round((e.w / 100) * bw), h: Math.round((e.h / 100) * bh), rot: e.rot || 0, radius: 8 }
      })
  }
  const go = (panelId: string) => {
    link.mutate({ fromType: 'look', fromId: look.id, toType: 'painel', toId: panelId, relation: 'veio de', note: null })
    toast({ message: 'Fotos do look no painel.' })
    onDone()
    void navigate({ to: '/pilares/beleza/identidade-visual', search: { parte: 'paineis', id: panelId } } as never)
  }
  const toNew = () => {
    const id = insPanel.mutate({ name: look.name, description: null, template: null, status: 'rascunho', background: '#ffffff', width: 1200, height: 900, elements: build(1200, 900), tags: ['guarda-roupa'], favorite: false, archived: false, position: Date.now() } as Omit<VisualPanel, 'id' | 'createdAt' | 'updatedAt'>)
    go(id)
  }
  const toOld = (p: VisualPanel) => {
    updPanel.mutate({ id: p.id, patch: { elements: [...p.elements, ...build(p.width, p.height)] } })
    go(p.id)
  }
  return (
    <div className="flex flex-col gap-3">
      <Button className="self-start" onClick={toNew}>
        <Plus aria-hidden /> Painel novo com este look
      </Button>
      {panels.length > 0 && (
        <>
          <span className="field-label">Ou junte a um painel que você já tem</span>
          <ul className="vi-list">
            {panels.map((p) => (
              <li key={p.id}>
                <button type="button" className="chip" onClick={() => toOld(p)}>
                  {p.name}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
