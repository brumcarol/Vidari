import { lazy, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, Camera, Pencil, Trash2 } from 'lucide-react'
import { Button, TextArea } from '@/design-system/components'
import { MediaError, uploadPhoto } from '@/data/media'
import type { VisualAnswer } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { confirmDelete, Empty, useVisualNav, VHead } from './parts'
import { useAnswerMap, useVisualActions, type Visual } from './useVisual'
import { seasonByKey } from './content/seasons'
import { BODY_SHAPE_LABELS, FACE_SHAPE_LABELS, SCALE_LABELS, type BodyShape, type FaceShape, type Scale } from '@/domain/aboutMe'
import { CropButton } from '../common/CropButton'

const Coloring = lazy(() => import('./Coloring').then((m) => ({ default: m.ColoringModule })))
const Body = lazy(() => import('./Body').then((m) => ({ default: m.BodyModule })))
const Face = lazy(() => import('./Face').then((m) => ({ default: m.FaceModule })))
const ScaleMod = lazy(() => import('./Scale').then((m) => ({ default: m.ScaleModule })))
const Fitting = lazy(() => import('./Fitting').then((m) => ({ default: m.FittingModule })))
const MyGuide = lazy(() => import('./MyGuide').then((m) => ({ default: m.MyGuideModule })))

/** Onde ficam as respostas de Sobre mim (na mesma tabela das respostas da Jornada). */
export const ABOUT_STAGE = 'sobre-mim'
export const STEPS = [
  { key: 'aprender', label: 'Aprender' },
  { key: 'testar', label: 'Testar' },
  { key: 'praticar', label: 'Praticar' },
  { key: 'conclusoes', label: 'Minhas conclusões' },
] as const
export type StepKey = (typeof STEPS)[number]['key']
export const stepOf = (id: string | undefined): StepKey => (STEPS.some((s) => s.key === id) ? (id as StepKey) : 'aprender')

type Mod = { key: string; title: string; color: string; text: string; learn: string; test: string; ready: boolean; btn?: string }
export const MODULES: Mod[] = [
  { key: 'coloracao', title: 'Minha coloração', color: '#e07a5f', text: 'Que cores perto do rosto deixam você com mais luz.', learn: 'Temperatura, intensidade, profundidade e contraste pessoal.', test: 'Sua foto com 6 pares de cores em volta: você escolhe.', ready: true },
  { key: 'corpo', title: 'Meu corpo', color: '#b5838d', text: 'As suas proporções, para entender caimentos.', learn: 'Ombros, cintura, quadril, tronco e pernas; equilíbrio visual.', test: 'Medidas com fita (ou só olhando no espelho).', ready: true },
  { key: 'rosto', title: 'Meu rosto', color: '#6a4c93', text: 'O formato do rosto e o que ele conversa.', learn: 'Formatos de rosto, decotes, brincos, óculos e cabelo.', test: 'Contorno sobre a sua foto e perguntas.', ready: true },
  { key: 'escala', title: 'Escala e linhas', color: '#2a9d8f', text: 'O tamanho das coisas que combinam com você.', learn: 'Estrutura delicada ou marcante, linhas retas ou curvas, tamanho de estampas.', test: 'Perguntas e comparar desenhos de estampas e acessórios.', ready: true },
  { key: 'provador', title: 'Provador', color: '#c9a227', text: 'Um roteiro para decidir uma peça na hora.', learn: 'Como avaliar caimento, cor, proporção e se combina com o que você tem.', test: 'Responder o roteiro com a peça no corpo.', ready: true, btn: 'Abrir o provador' },
  { key: 'guia', title: 'Meu guia pessoal', color: '#1f3a5f', text: 'Tudo o que você concluiu, num lugar só.', learn: 'Suas regras, com as suas palavras.', test: 'Baixar em PDF para levar às compras.', ready: true, btn: 'Ver meu guia' },
]

/** Sobre mim: aprender a escolher. O app ensina e propõe testes; quem conclui é ela. */
export function AboutMePart({ v }: { v: Visual }) {
  const nav = useVisualNav()
  if (nav.aba === 'coloracao') return <Coloring v={v} />
  if (nav.aba === 'corpo') return <Body v={v} />
  if (nav.aba === 'rosto') return <Face v={v} />
  if (nav.aba === 'escala') return <ScaleMod v={v} />
  if (nav.aba === 'provador') return <Fitting v={v} />
  if (nav.aba === 'guia') return <MyGuide v={v} />
  return <AboutHub v={v} />
}

function AboutHub({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const map = useAnswerMap(v.answers)
  const season = seasonByKey(map.get('coloracao-resultado')?.data.season as string | undefined)
  const shape = map.get('corpo-formato')?.data.shape as BodyShape | undefined
  const face = map.get('rosto-formato')?.data.shape as FaceShape | undefined
  const scale = map.get('escala-resultado')?.data.scale as Scale | undefined
  const fits = v.answers.filter((a) => a.stage === ABOUT_STAGE && a.question.startsWith('provador:')).length
  const status: Record<string, string | null> = {
    coloracao: season ? `Hipótese: ${season.name}` : null,
    corpo: shape ? `Lembra: ${BODY_SHAPE_LABELS[shape]}` : null,
    rosto: face ? `Lembra: ${FACE_SHAPE_LABELS[face]}` : null,
    escala: scale ? `Escala: ${SCALE_LABELS[scale]}` : null,
    provador: fits ? `${fits} ${fits === 1 ? 'decisão guardada' : 'decisões guardadas'}` : null,
    guia: null,
  }
  return (
    <div className="flex flex-col gap-5">
      <section className="vi-hero">
        <div className="min-w-0 flex-1">
          <h2 className="vi-h1">Sobre mim</h2>
          <p className="vi-lead">Para conhecer o seu corpo, o seu rosto e as suas cores. O app não escolhe por você: ele ensina a olhar, propõe testes e guarda o que você concluiu. Cada tema tem 4 passos.</p>
        </div>
      </section>
      <ol className="vi-flow" aria-label="Os 4 passos de cada tema">
        {STEPS.map((s, i) => (
          <li key={s.key}>
            <b>
              {i + 1} {s.label}
            </b>
            <small>{['uma lição curta com desenhos', 'medidas, foto ou perguntas', 'comparar exemplos e dizer o porquê', 'escritas por você, editáveis'][i]}</small>
          </li>
        ))}
      </ol>
      <ul className="vi-mods">
        {MODULES.map((m) => (
          <li key={m.key} className={cn('vi-card vi-mod', !m.ready && 'is-soon')} style={{ '--c': m.color } as CSSProperties}>
            <h3 className="vi-h3">{m.title}</h3>
            <p className="m-0">{m.text}</p>
            <dl>
              <dt>Você aprende</dt>
              <dd>{m.learn}</dd>
              <dt>Você testa</dt>
              <dd>{m.test}</dd>
            </dl>
            {status[m.key] && <p className="vi-mod-status">{status[m.key]}</p>}
            {m.ready ? (
              <Button size="sm" className="vi-mod-btn" onClick={() => nav.setSub({ aba: m.key, id: undefined })}>
                {m.btn ?? (status[m.key] ? 'Continuar' : 'Começar')} <ArrowRight aria-hidden />
              </Button>
            ) : (
              <p className="vi-soon">Chega na próxima entrega.</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Cabeçalho de um tema: voltar para Sobre mim, título, explicação e os 4 passos. */
export function ModuleHead({ title, text, step, color, done }: { title: string; text: ReactNode; step: StepKey; color: string; done: Partial<Record<StepKey, boolean>> }) {
  const nav = useVisualNav()
  return (
    <div className="flex flex-col gap-3" style={{ '--c': color } as CSSProperties}>
      <button type="button" className="vi-back" onClick={() => nav.setSub({ aba: undefined, id: undefined })}>
        Sobre mim › <b>{title}</b>
      </button>
      <VHead title={title} text={text} />
      <nav className="vi-steps-bar" aria-label={`Passos de ${title}`}>
        {STEPS.map((s, i) => (
          <button key={s.key} type="button" aria-current={step === s.key ? 'step' : undefined} className={cn(done[s.key] && 'is-done')} onClick={() => nav.setSub({ id: s.key })}>
            <span>{done[s.key] ? '✓' : i + 1}</span> {s.label}
          </button>
        ))}
      </nav>
    </div>
  )
}

/** Botão “próximo passo” no fim de cada passo. */
export function NextStep({ to, label }: { to: StepKey; label: string }) {
  const nav = useVisualNav()
  return (
    <div className="flex justify-end">
      <Button onClick={() => nav.setSub({ id: to })}>
        {label} <ArrowRight aria-hidden />
      </Button>
    </div>
  )
}

/** Uma resposta guardada de Sobre mim e o jeito de salvar. */
export function useAboutAnswer(v: Visual, question: string) {
  const map = useAnswerMap(v.answers)
  const act = useVisualActions()
  const a: VisualAnswer | undefined = map.get(question)
  return { a, save: (patch: Partial<VisualAnswer>) => act.saveAnswer(a, { stage: ABOUT_STAGE, question, choice: a?.choice ?? null, choices: a?.choices ?? [], text: a?.text ?? null, ...patch, data: { ...(a?.data ?? {}), ...(patch.data ?? {}) } }) }
}

/** Enviar (ou trocar) uma foto só. */
export function OnePhoto({ value, onChange, label }: { value: string | null; onChange: (v: string | null) => void; label: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pick = async (f: File | undefined) => {
    if (!f) return
    setBusy(true)
    setError(null)
    try {
      onChange(await uploadPhoto(f, 'identidade-visual'))
    } catch (e) {
      setError(e instanceof MediaError ? e.message : 'Não deu para enviar a foto.')
    }
    setBusy(false)
    if (input.current) input.current.value = ''
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input ref={input} type="file" accept="image/*" className="sr-only" aria-label={label} onChange={(e) => void pick(e.target.files?.[0])} />
      <Button size="sm" disabled={busy} onClick={() => input.current?.click()}>
        <Camera aria-hidden /> {busy ? 'Enviando…' : value ? 'Trocar a foto' : label}
      </Button>
      <CropButton src={value} folder="identidade-visual" className="btn btn-ghost btn-sm" onDone={onChange} />
      {value && (
        <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
          Tirar a foto
        </Button>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  )
}

/** Minhas conclusões: frases dela, guardadas no perfil (Meu estilo), com tema próprio. */
export function Conclusions({ v, topic, example, title }: { v: Visual; topic: string; example: string; title: string }) {
  const act = useVisualActions()
  const list = v.traits.filter((t) => t.topic === topic && t.status === 'aceita').sort((a, b) => a.position - b.position)
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const add = () => {
    const text = draft.trim()
    if (!text) return
    act.addTrait({ side: 'perfil', topic, text: text.slice(0, 2000), source: 'sobre-mim' })
    setDraft('')
  }
  return (
    <section className="vi-card flex flex-col gap-3" aria-label={title}>
      <VHead level={3} title={title} text="Você escreve as suas regras, com as suas palavras. Elas também aparecem em Meu estilo." />
      {list.length === 0 ? (
        <Empty>Nenhuma conclusão ainda.</Empty>
      ) : (
        <ul className="vi-conclusions">
          {list.map((t) => (
            <li key={t.id}>
              {editing === t.id ? (
                <div className="flex w-full flex-col gap-2">
                  <TextArea label="Editar conclusão" value={editText} onChange={(e) => setEditText(e.target.value)} rows={2} maxLength={2000} />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        if (editText.trim()) act.updateTrait(t.id, { text: editText.trim() })
                        setEditing(null)
                      }}
                    >
                      Guardar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="m-0 min-w-0 flex-1">{t.text}</p>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Editar: ${t.text}`}
                    onClick={() => {
                      setEditing(t.id)
                      setEditText(t.text)
                    }}
                  >
                    <Pencil aria-hidden />
                  </button>
                  <button type="button" className="icon-btn" aria-label={`Excluir: ${t.text}`} onClick={() => confirmDelete('esta conclusão') && act.removeTrait(t)}>
                    <Trash2 aria-hidden />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <TextArea label="Nova conclusão" placeholder={example} value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} maxLength={2000} />
      <div>
        <Button size="sm" onClick={add} disabled={!draft.trim()}>
          Guardar conclusão
        </Button>
      </div>
    </section>
  )
}

/** Barra de um eixo (−1 a 1 ou 0 a 1), com as duas pontas escritas. */
export function AxisBar({ title, left, right, pos, gradient }: { title: string; left: string; right: string; pos: number | null; gradient?: string }) {
  return (
    <div className="vi-axis">
      <b>{title}</b>
      <div className="vi-axis-track" style={{ background: gradient }}>
        {pos !== null && <span className="vi-axis-dot" style={{ left: `${Math.round(pos * 100)}%` }} aria-hidden />}
      </div>
      <div className="vi-axis-ends">
        <small>{left}</small>
        <small>{pos === null ? 'falta resposta' : ''}</small>
        <small>{right}</small>
      </div>
      <span className="sr-only">{pos === null ? 'Sem dados' : `Posição ${Math.round(pos * 100)} de 100, entre ${left} e ${right}`}</span>
    </div>
  )
}
