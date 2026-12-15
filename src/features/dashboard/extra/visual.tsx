import type { CSSProperties } from 'react'
import { Link } from '@tanstack/react-router'
import { todayISO } from '@/lib/format'
import { STAGES } from '@/features/visual/content/journey'
import { nextStep, stageProgress } from '@/features/visual/journeyState'
import { PaletteStrip } from '@/features/visual/parts'
import { PanelView } from '@/features/visual/PanelView'
import { useAnswerMap, useHypotheses, useVisual, useVisualActions } from '@/features/visual/useVisual'
import { topicLabel } from '@/features/visual/content/traits'
import { Photo } from '@/features/explore/PhotoField'
import { dayIndex, XBar, XCard, XEmpty } from './shared'

/**
 * Blocos da Identidade Visual na página inicial (15/12, regra D122: toda página nova ganha os blocos dela).
 * Só mostram o que ela mesma guardou ou respondeu; nada é inventado.
 */
const PAGE = 'identidade-visual'
const PATH = '/pilares/beleza/identidade-visual'

/** I1 · Minha paleta favorita (a favorita; sem favorita, a mais recente). */
export function PaletaFavorita() {
  const v = useVisual()
  const live = v.palettes.filter((p) => !p.archived)
  const p = live.find((x) => x.favorite) ?? live[live.length - 1]
  return (
    <XCard page={PAGE} title="Minha paleta" to={PATH} search={p ? { parte: 'biblioteca', aba: 'paletas', id: p.id } : { parte: 'biblioteca', aba: 'paletas' }}>
      {p ? (
        <>
          <b>{p.name}</b>
          <PaletteStrip colors={p.colors.map((c) => c.hex)} labels className="vi-demo-strip" />
          {p.colors.some((c) => c.name) && <small className="text-muted">{p.colors.map((c) => c.name).filter(Boolean).join(' · ')}</small>}
        </>
      ) : (
        <XEmpty>Nenhuma paleta ainda. Crie uma na Biblioteca estética.</XEmpty>
      )}
    </XCard>
  )
}

/** I2 · Referência do dia (sorteada entre as favoritas; sem favoritas, entre todas). */
export function ReferenciaDoDia() {
  const v = useVisual()
  const live = v.refs.filter((r) => !r.archived && r.image)
  const pool = live.some((r) => r.favorite) ? live.filter((r) => r.favorite) : live
  const r = pool[dayIndex(todayISO(), pool.length)]
  return (
    <XCard page={PAGE} title="Referência do dia" to={PATH} search={r ? { parte: 'arquivo', id: r.id } : { parte: 'arquivo' }}>
      {r ? (
        <>
          <Photo src={r.image} alt={r.title} className="xb-vref" />
          <small className="truncate">{r.title}</small>
        </>
      ) : (
        <XEmpty>Nenhuma imagem no Arquivo visual ainda.</XEmpty>
      )}
    </XCard>
  )
}

/** I3 · Continuar a jornada visual. */
export function JornadaVisual() {
  const v = useVisual()
  const map = useAnswerMap(v.answers)
  const next = nextStep(map)
  const done = STAGES.filter((s) => stageProgress(s, map).complete).length
  return (
    <XCard page={PAGE} title="Jornada visual" to={PATH} search={{ parte: 'jornada' }}>
      <XBar pct={Math.round((done / STAGES.length) * 100)} label={`${done} de ${STAGES.length} etapas`} />
      {next ? (
        <>
          <span className="text-sm" style={{ '--c': next.stage.color } as CSSProperties}>
            Próxima: <b>{next.stage.name}</b>
          </span>
          <Link to={PATH as never} search={{ parte: 'jornada', aba: next.stage.key } as never} className="btn btn-primary btn-sm mt-auto self-start">
            Continuar
          </Link>
        </>
      ) : (
        <XEmpty>Você passou por todas as etapas. A de evolução fica sempre aberta.</XEmpty>
      )}
    </XCard>
  )
}

/** I4 · Hipóteses para responder (Faz sentido / Não é, direto do bloco). */
export function HipotesesVisuais() {
  const v = useVisual()
  const hyps = useHypotheses(v)
  const act = useVisualActions()
  const h = hyps[0]
  return (
    <XCard page={PAGE} title="Uma hipótese sobre você" to={PATH} search={{ parte: 'estilo' }}>
      {h ? (
        <>
          <small className="text-muted">{topicLabel(h.topic)}</small>
          <p className="xb-quote m-0">{h.text}</p>
          <div className="mt-auto flex flex-wrap gap-1.5">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => act.answerHypothesis(h, 'aceita')}>
              Faz sentido
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => act.answerHypothesis(h, 'recusada')}>
              Não é
            </button>
          </div>
          {hyps.length > 1 && <small className="text-muted">mais {hyps.length - 1} para olhar</small>}
        </>
      ) : (
        <XEmpty>Nenhuma hipótese agora. Elas aparecem conforme você responde a Jornada.</XEmpty>
      )}
    </XCard>
  )
}

/** I5 · Painel favorito (o favorito editado por último; sem favorito, o último editado). */
export function PainelFavorito() {
  const v = useVisual()
  const live = v.panels.filter((p) => !p.archived)
  const p = live.find((x) => x.favorite) ?? live[0]
  const refs = new Map(v.refs.map((r) => [r.id, r]))
  const looks = new Map(v.looks.map((l) => [l.id, l]))
  return (
    <XCard page={PAGE} title="Meu painel" to={PATH} search={p ? { parte: 'paineis', id: p.id } : { parte: 'paineis' }}>
      {p ? (
        <>
          <PanelView panel={p} refs={refs} looks={looks} />
          <small className="truncate">{p.name}</small>
        </>
      ) : (
        <XEmpty>Nenhum painel ainda. Comece por um modelo em Painéis.</XEmpty>
      )}
    </XCard>
  )
}
