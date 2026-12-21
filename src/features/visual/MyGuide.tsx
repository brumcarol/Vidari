import { useState, type CSSProperties, type ReactNode } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { BODY_SHAPE_LABELS, FACE_SHAPE_LABELS, FIT_DECISION_LABELS, LINES_LABELS, SCALE_LABELS, type BodyShape, type FaceShape, type FitDecision, type Lines, type Scale } from '@/domain/aboutMe'
import type { NoteBlock, VisualAnswer } from '@/domain/entities'
import { ABOUT_STAGE, MODULES } from './AboutMe'
import { FACE_TIPS } from './Face'
import { LINES_TIPS, SCALE_TIPS } from './Scale'
import { seasonByKey } from './content/seasons'
import { Empty, useVisualNav, VHead } from './parts'
import { useAnswerMap, type Visual } from './useVisual'
import type { ExportSection } from '../studies/exportNotes'

const COLOR = '#1f3a5f'
const BODY_TIPS: Record<BodyShape, string> = {
  ampulheta: 'Peças que acompanham a cintura (cintos, transpasses, cintura alta).',
  triangulo: 'Luz, cor e detalhe em cima; embaixo, cores mais escuras e lisas.',
  'triangulo-invertido': 'Decotes em V e linhas simples em cima; volume, cor e estampa embaixo.',
  retangulo: 'Criar curva (cintos, peplum, recortes) ou assumir as linhas retas.',
  oval: 'Linhas verticais, tecidos que fluem, cintura império e decote em V.',
}
const TOPICS = [
  { key: 'coloracao', title: 'Minha coloração' },
  { key: 'corpo', title: 'Meu corpo' },
  { key: 'rosto', title: 'Meu rosto' },
  { key: 'escala', title: 'Escala e linhas' },
] as const

const confirmed = (a: VisualAnswer | undefined) => !!a?.choice && a.choice !== 'nao'

/** O que ela concluiu em cada tema: o resultado confirmado (se houver) e as regras dela. */
function useGuide(v: Visual) {
  const map = useAnswerMap(v.answers)
  const season = seasonByKey(map.get('coloracao-resultado')?.data.season as string | undefined)
  const body = confirmed(map.get('corpo-formato')) ? (map.get('corpo-formato')!.data.shape as BodyShape | undefined) : undefined
  const face = confirmed(map.get('rosto-formato')) ? (map.get('rosto-formato')!.data.shape as FaceShape | undefined) : undefined
  const sc = map.get('escala-resultado')
  const scale = confirmed(sc) ? (sc!.data.scale as Scale | undefined) : undefined
  const lines = confirmed(sc) ? (sc!.data.lines as Lines | undefined) : undefined
  const myPalette = v.palettes.find((p) => !p.archived && p.tags.includes('coloração'))
  const rules = (topic: string) => v.traits.filter((t) => t.topic === topic && t.status === 'aceita').sort((a, b) => a.position - b.position)
  const fits = v.answers.filter((a) => a.stage === ABOUT_STAGE && a.question.startsWith('provador:'))
  const counts = (['usar', 'pensar', 'deixar'] as FitDecision[]).map((k) => ({ k, n: fits.filter((a) => a.choice === k).length }))
  return { season, body, face, scale, lines, myPalette, rules, fits, counts }
}
type Guide = ReturnType<typeof useGuide>

/** Os blocos do arquivo (PDF ou Word), feitos com o mesmo gerador dos cadernos de Estudos. */
function guideDoc(g: Guide) {
  let n = 0
  const b = (type: NoteBlock['type'], text: string): NoteBlock => ({ id: `g${n++}`, type, text })
  const facts = (topic: string): NoteBlock[] => {
    if (topic === 'coloracao' && g.season)
      return [b('p', `Hipótese: ${g.season.name}. ${g.season.text}`), b('ul', `Metais: ${g.season.metals}`), b('ul', `Cabelo: ${g.season.hair}`), b('ul', `Com cuidado: ${g.season.carefulText}`), ...(g.myPalette ? [b('ul', `Minha paleta “${g.myPalette.name}” tem ${g.myPalette.colors.length} cores (veja no app).`)] : [])]
    if (topic === 'corpo' && g.body) return [b('p', `Formato que lembra: ${BODY_SHAPE_LABELS[g.body]}.`), b('ul', BODY_TIPS[g.body])]
    if (topic === 'rosto' && g.face) {
      const t = FACE_TIPS[g.face]
      return [b('p', `Rosto: ${FACE_SHAPE_LABELS[g.face]}.`), b('ul', `Decote: ${t.decote}`), b('ul', `Brincos: ${t.brincos}`), b('ul', `Óculos: ${t.oculos}`), b('ul', `Cabelo: ${t.cabelo}`)]
    }
    if (topic === 'escala' && g.scale)
      return [b('p', `Escala: ${SCALE_LABELS[g.scale]}${g.lines ? ` · linhas ${LINES_LABELS[g.lines].toLowerCase()}` : ''}.`), b('ul', `Estampas: ${SCALE_TIPS[g.scale].estampas}`), b('ul', `Acessórios: ${SCALE_TIPS[g.scale].acessorios}`), ...(g.lines ? [b('ul', `Linhas: ${LINES_TIPS[g.lines].dica}`)] : [])]
    return []
  }
  const sections: ExportSection[] = TOPICS.map((t) => {
    const rules = g.rules(t.key)
    const blocks = [...facts(t.key), ...(rules.length ? [b('h3', 'Minhas regras'), ...rules.map((r) => b('ul', r.text))] : [])]
    return { title: t.title, pages: [{ title: null, blocks: blocks.length ? blocks : [b('p', 'Ainda sem conclusões.')] }] }
  })
  const avoid = g.rules('evitar')
  if (avoid.length) sections.push({ title: 'O que não tem a ver comigo', pages: [{ title: null, blocks: avoid.map((r) => b('ul', r.text)) }] })
  sections.push({ title: 'Na hora de comprar', pages: [{ title: null, blocks: [b('p', 'Antes de comprar, pergunte: a cor me ilumina? O caimento respeita meu corpo? Combina com 3 peças que eu já tenho? Me sinto eu mesma? É confortável? Estou comprando por mim?')] }] })
  return { title: 'Meu guia pessoal', sub: `Identidade Visual · ${new Date().toLocaleDateString('pt-BR')}`, sections }
}

/** Meu guia pessoal: tudo o que ela concluiu, num lugar só, para levar às compras. */
export function MyGuideModule({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const g = useGuide(v)
  const [busy, setBusy] = useState(false)
  const download = async (fmt: 'pdf' | 'docx') => {
    setBusy(true)
    try {
      const { downloadNotes } = await import('../studies/exportNotes')
      await downloadNotes(guideDoc(g), fmt)
    } catch {
      toast({ message: 'Não deu para gerar o arquivo. Tente de novo.' })
    }
    setBusy(false)
  }
  const empty = !g.season && !g.body && !g.face && !g.scale && TOPICS.every((t) => g.rules(t.key).length === 0)
  const open = (key: string) => nav.setSub({ aba: key, id: undefined })
  return (
    <div className="flex flex-col gap-5" style={{ '--c': COLOR } as CSSProperties}>
      <button type="button" className="vi-back" onClick={() => nav.setSub({ aba: undefined, id: undefined })}>
        Sobre mim › <b>Meu guia pessoal</b>
      </button>
      <VHead title="Meu guia pessoal" text="Tudo o que você concluiu nos temas, num lugar só. Só entra o que você confirmou ou escreveu. Baixe para levar às compras.">
        <Button size="sm" disabled={busy || empty} onClick={() => void download('pdf')}>
          <Download aria-hidden /> Baixar PDF
        </Button>
        <Button size="sm" variant="secondary" disabled={busy || empty} onClick={() => void download('docx')}>
          <Download aria-hidden /> Baixar Word
        </Button>
      </VHead>
      {empty && <Empty>Ainda não tem nada aqui. Faça um dos temas de Sobre mim (o teste e as suas conclusões) e ele aparece neste guia.</Empty>}
      <div className="vi-guide">
        {TOPICS.map((t) => {
          const mod = MODULES.find((m) => m.key === t.key)!
          const rules = g.rules(t.key)
          let fact: ReactNode = null
          if (t.key === 'coloracao' && g.season)
            fact = (
              <>
                <p className="m-0">
                  Hipótese: <b>{g.season.name}</b>. {g.season.text}
                </p>
                <div className="vi-guide-swatches" aria-label={`Cores de ${g.myPalette ? g.myPalette.name : g.season.name}`}>
                  {(g.myPalette ? g.myPalette.colors.map((c) => c.hex) : g.season.best.slice(0, 10)).map((h, i) => (
                    <span key={`${h}-${i}`} style={{ background: h }} />
                  ))}
                </div>
                <small>Metais: {g.season.metals}</small>
              </>
            )
          if (t.key === 'corpo' && g.body)
            fact = (
              <p className="m-0">
                Lembra: <b>{BODY_SHAPE_LABELS[g.body]}</b>. {BODY_TIPS[g.body]}
              </p>
            )
          if (t.key === 'rosto' && g.face)
            fact = (
              <>
                <p className="m-0">
                  Rosto <b>{FACE_SHAPE_LABELS[g.face]}</b>.
                </p>
                <small>
                  Decote: {FACE_TIPS[g.face].decote} Brincos: {FACE_TIPS[g.face].brincos}
                </small>
              </>
            )
          if (t.key === 'escala' && g.scale)
            fact = (
              <>
                <p className="m-0">
                  Escala <b>{SCALE_LABELS[g.scale]}</b>
                  {g.lines && (
                    <>
                      {' '}
                      · linhas <b>{LINES_LABELS[g.lines].toLowerCase()}</b>
                    </>
                  )}
                  .
                </p>
                <small>{SCALE_TIPS[g.scale].estampas}</small>
              </>
            )
          return (
            <section key={t.key} className="vi-card vi-guide-card" style={{ '--c': mod.color } as CSSProperties} aria-label={t.title}>
              <h3 className="vi-h3">{t.title}</h3>
              {fact}
              {rules.length > 0 && (
                <>
                  <span className="vi-guide-k">Minhas regras</span>
                  <ul className="vi-guide-rules">
                    {rules.map((r) => (
                      <li key={r.id}>{r.text}</li>
                    ))}
                  </ul>
                </>
              )}
              {!fact && rules.length === 0 && <p className="vi-soon">Ainda sem conclusões.</p>}
              <button type="button" className="vi-link-btn" onClick={() => open(t.key)}>
                {fact || rules.length ? 'Rever o tema' : 'Fazer o tema'}
              </button>
            </section>
          )
        })}
        <section className="vi-card vi-guide-card" style={{ '--c': '#c9a227' } as CSSProperties} aria-label="Provador">
          <h3 className="vi-h3">Provador</h3>
          {g.fits.length ? <p className="m-0">{g.counts.map((c) => `${FIT_DECISION_LABELS[c.k]}: ${c.n}`).join(' · ')}</p> : <p className="vi-soon">Nenhuma decisão ainda.</p>}
          <button type="button" className="vi-link-btn" onClick={() => open('provador')}>
            Abrir o provador
          </button>
        </section>
      </div>
    </div>
  )
}
