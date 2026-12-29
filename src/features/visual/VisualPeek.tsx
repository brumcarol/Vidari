import { useNavigate } from '@tanstack/react-router'
import { Button } from '@/design-system/components'
import { useCollection } from '@/data/hooks'
import { journeyTotals, nextStep } from './journeyState'
import { useAnswerMap } from './useVisual'

const NONE: never[] = []
const PATH = '/pilares/beleza/identidade-visual'

/** A Identidade Visual dentro da Beleza: as cores da paleta dela, onde parou na Jornada e o que já aceitou no perfil. */
export function VisualPeek() {
  const navigate = useNavigate()
  const map = useAnswerMap(useCollection('visual_answers').data ?? NONE)
  const palettes = useCollection('visual_palettes').data ?? NONE
  const traits = useCollection('visual_traits').data ?? NONE
  const pal = palettes.filter((p) => !p.archived && p.colors.length).sort((a, b) => Number(b.favorite) - Number(a.favorite))[0]
  const words = traits.filter((t) => t.side === 'perfil' && t.status === 'aceita').slice(0, 3).map((t) => t.text)
  const totals = journeyTotals(map)
  const next = nextStep(map)
  const go = (search: Record<string, string>) => void navigate({ to: PATH, search } as never)
  const shades = [90, 45, 28, 18, 60].map((n) => `color-mix(in srgb, var(--v-brand) ${n}%, var(--v-surface))`)
  return (
    <div className="vp">
      <button type="button" className="vp-colors" aria-label={pal ? `Ver a paleta ${pal.name}` : 'Criar a primeira paleta'} onClick={() => go({ parte: 'biblioteca', aba: 'paletas', ...(pal ? { id: pal.id } : {}) })}>
        {shades.map((c, i) => (
          <i key={i} style={{ background: pal ? pal.colors[i % pal.colors.length]!.hex : c }} />
        ))}
      </button>
      <div>
        <h3>{words.length ? words.join(', ') : (next?.stage.name ?? 'Jornada completa')}</h3>
        <p>
          {totals.stagesDone} de {totals.stages} etapas da jornada{words.length && next ? `, agora em ${next.stage.name}` : ''}
        </p>
        <span className="vp-bar" role="img" aria-label={`${totals.stagesDone} de ${totals.stages} etapas`}>
          <u style={{ width: `${totals.stages ? (totals.stagesDone / totals.stages) * 100 : 0}%` }} />
        </span>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => go({ parte: 'jornada', ...(next ? { aba: next.stage.key } : {}) })}>
            {map.size ? 'Continuar a jornada' : 'Começar a jornada'}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => go({ parte: 'paineis' })}>
            Painéis
          </Button>
        </div>
      </div>
    </div>
  )
}
