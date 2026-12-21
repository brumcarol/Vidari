import { useMemo, useState, type CSSProperties } from 'react'
import { Trash2 } from 'lucide-react'
import { Button, Segmented, TextArea, TextField } from '@/design-system/components'
import { BODY_SHAPE_LABELS, FACE_SHAPE_LABELS, FIT_DECISION_LABELS, fitScore, type BodyShape, type FaceShape, type FitAnswer, type FitDecision } from '@/domain/aboutMe'
import type { VisualAnswer } from '@/domain/entities'
import { cn } from '@/lib/cn'
import { ABOUT_STAGE, OnePhoto } from './AboutMe'
import { confirmDelete, Empty, useVisualNav, VHead } from './parts'
import { useAnswerMap, useVisualActions, type Visual } from './useVisual'
import { seasonByKey } from './content/seasons'

const COLOR = '#c9a227'
const PREFIX = 'provador:'

type FitData = { name?: string; photo?: string | null; answers?: Record<string, FitAnswer>; decision?: FitDecision; at?: string }

/** As perguntas do roteiro; a dica vem das conclusões dela quando existem. */
function useQuestions(v: Visual) {
  const map = useAnswerMap(v.answers)
  const season = seasonByKey(map.get('coloracao-resultado')?.data.season as string | undefined)
  const bodyOk = map.get('corpo-formato')?.choice && map.get('corpo-formato')?.choice !== 'nao'
  const body = bodyOk ? (map.get('corpo-formato')?.data.shape as BodyShape | undefined) : undefined
  const faceOk = map.get('rosto-formato')?.choice && map.get('rosto-formato')?.choice !== 'nao'
  const face = faceOk ? (map.get('rosto-formato')?.data.shape as FaceShape | undefined) : undefined
  const words = v.traits.filter((t) => t.topic === 'palavras' && t.status === 'aceita').slice(0, 3)
  return [
    { key: 'cor', q: 'A cor perto do rosto me ilumina?', h: season ? `Sua hipótese: ${season.name}. Olhe no espelho com luz do dia.` : 'Olhe no espelho com luz do dia.' },
    { key: 'caimento', q: 'O caimento respeita meus ombros e a minha cintura?', h: body ? `Seu formato: ${BODY_SHAPE_LABELS[body]}.` : 'Sente, ande e levante os braços.' },
    { key: 'rosto', q: 'O decote (ou a gola) conversa com o meu rosto?', h: face ? `Seu rosto: ${FACE_SHAPE_LABELS[face]}.` : 'Em V alonga; canoa e redondo alargam.' },
    { key: 'combina', q: 'Combina com 3 peças que eu já tenho?', h: 'Pense em looks de verdade, para o seu dia.' },
    { key: 'eu', q: 'Me sinto eu mesma vestindo?', h: words.length ? `Suas palavras: ${words.map((w) => w.text).join(', ')}.` : 'Do seu perfil e das suas palavras.' },
    { key: 'conforto', q: 'É confortável para o meu dia?', h: 'Sentar, andar, levantar os braços.' },
    { key: 'motivo', q: 'Estou comprando por mim, não pela promoção?', h: 'Vale a pena pensar 24 horas?' },
  ]
}

const ANS: { v: FitAnswer; t: string }[] = [
  { v: 'sim', t: 'Sim' },
  { v: 'mais-ou-menos', t: 'Mais ou menos' },
  { v: 'nao', t: 'Não' },
]

/** Provador: um roteiro para decidir uma peça na hora (na loja ou em casa). A decisão é dela e fica guardada. */
export function FittingModule({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const tab = nav.id === 'decisoes' ? 'decisoes' : 'roteiro'
  const list = useMemo(() => v.answers.filter((a) => a.stage === ABOUT_STAGE && a.question.startsWith(PREFIX)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [v.answers])
  const [editing, setEditing] = useState<string | null>(null)
  const current = editing ? (list.find((a) => a.id === editing) ?? null) : null
  return (
    <div className="flex flex-col gap-5" style={{ '--c': COLOR } as CSSProperties}>
      <button type="button" className="vi-back" onClick={() => nav.setSub({ aba: undefined, id: undefined })}>
        Sobre mim › <b>Provador</b>
      </button>
      <VHead title="Provador" text="Use na loja ou em casa, com a peça no corpo, antes de comprar ou de vestir. As dicas vêm das suas conclusões; no fim, a decisão é sua e fica guardada (com foto, se quiser)." />
      <Segmented
        label="Provador"
        value={tab}
        onChange={(t) => (setEditing(null), nav.setSub({ id: t === 'decisoes' ? 'decisoes' : undefined }))}
        options={[
          { value: 'roteiro', label: 'Roteiro' },
          { value: 'decisoes', label: `Minhas decisões (${list.length})` },
        ]}
      />
      {tab === 'roteiro' ? (
        <Checklist key={current?.id ?? 'novo'} v={v} existing={current} onDone={() => (setEditing(null), nav.setSub({ id: 'decisoes' }))} />
      ) : (
        <Decisions list={list} onOpen={(id) => (setEditing(id), nav.setSub({ id: undefined }))} />
      )}
    </div>
  )
}

function Checklist({ v, existing, onDone }: { v: Visual; existing: VisualAnswer | null; onDone: () => void }) {
  const act = useVisualActions()
  const qs = useQuestions(v)
  const d = (existing?.data ?? {}) as FitData
  const [name, setName] = useState(d.name ?? '')
  const [photo, setPhoto] = useState<string | null>(d.photo ?? null)
  const [answers, setAnswers] = useState<Record<string, FitAnswer>>(d.answers ?? {})
  const [note, setNote] = useState(existing?.text ?? '')
  const score = fitScore(answers)
  const decide = (decision: FitDecision) => {
    const data: FitData = { name: name.trim().slice(0, 120), photo, answers, decision, at: d.at ?? new Date().toISOString() }
    act.saveAnswer(existing ?? undefined, { stage: ABOUT_STAGE, question: existing?.question ?? `${PREFIX}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, choice: decision, text: note.trim().slice(0, 4000) || null, data })
    onDone()
  }
  return (
    <div className="flex flex-col gap-4">
      <section className="vi-card flex flex-col gap-3" aria-label="A peça">
        <VHead level={3} title={existing ? 'Rever a decisão' : 'A peça'} text="Nome e foto são opcionais." />
        <TextField label="Que peça é?" placeholder="Ex.: vestido verde da loja X" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        <OnePhoto value={photo} onChange={setPhoto} label="Foto da peça" />
        {photo && <img src={photo} alt="Foto da peça" className="vi-fit-photo" />}
      </section>
      <section className="vi-card flex flex-col gap-3" aria-label="Roteiro">
        <VHead level={3} title="Vale a pena? Pergunte antes de comprar ou vestir" />
        <ul className="vi-fit-list">
          {qs.map((q) => (
            <li key={q.key}>
              <div className="min-w-0 flex-1">
                <b>{q.q}</b>
                <small>{q.h}</small>
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={q.q}>
                {ANS.map((o) => (
                  <button key={o.v} type="button" className={cn('vi-chip-btn', `is-${o.v}`)} aria-pressed={answers[q.key] === o.v} onClick={() => setAnswers({ ...answers, [q.key]: o.v })}>
                    {o.t}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
        {score.of > 0 && (
          <p className="vi-fit-score" aria-live="polite">
            {score.yes.toLocaleString('pt-BR')} de {score.of} a favor{score.no > 0 ? ` · ${score.no} “não”` : ''}. {score.no >= 2 ? 'Vários “não”: talvez valha pensar mais.' : score.of >= 5 && score.no === 0 ? 'Parece uma boa escolha.' : ''}
          </p>
        )}
        <TextArea label="Anotação (opcional)" placeholder="Ex.: o tamanho P ficou melhor" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={4000} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="A decisão">
          {(['usar', 'pensar', 'deixar'] as FitDecision[]).map((k) => (
            <Button key={k} variant={k === 'usar' ? 'primary' : 'secondary'} onClick={() => decide(k)}>
              {FIT_DECISION_LABELS[k]}
            </Button>
          ))}
        </div>
      </section>
    </div>
  )
}

function Decisions({ list, onOpen }: { list: VisualAnswer[]; onOpen: (id: string) => void }) {
  const act = useVisualActions()
  const [filter, setFilter] = useState<'todas' | FitDecision>('todas')
  const shown = list.filter((a) => filter === 'todas' || a.choice === filter)
  return (
    <section className="vi-card flex flex-col gap-3" aria-label="Minhas decisões">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mostrar">
        {(['todas', 'usar', 'pensar', 'deixar'] as const).map((k) => (
          <button key={k} type="button" className="vi-chip-btn" aria-pressed={filter === k} onClick={() => setFilter(k)}>
            {k === 'todas' ? 'Todas' : FIT_DECISION_LABELS[k]} ({k === 'todas' ? list.length : list.filter((a) => a.choice === k).length})
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <Empty>{list.length ? 'Nenhuma decisão aqui.' : 'Nenhuma decisão ainda. Use o roteiro com a peça no corpo.'}</Empty>
      ) : (
        <ul className="vi-fit-decisions">
          {shown.map((a) => {
            const d = a.data as FitData
            const s = fitScore(d.answers ?? {})
            const label = d.name || 'Peça sem nome'
            return (
              <li key={a.id}>
                {d.photo ? <img src={d.photo} alt="" /> : <span className="vi-fit-ph" aria-hidden />}
                <div className="min-w-0 flex-1">
                  <b>{label}</b>
                  <small>
                    {new Date(d.at ?? a.createdAt).toLocaleDateString('pt-BR')} · {s.yes.toLocaleString('pt-BR')} de {s.of} a favor
                    {a.text ? ` · ${a.text}` : ''}
                  </small>
                </div>
                <span className={cn('vi-fit-tag', `is-${a.choice}`)}>{FIT_DECISION_LABELS[(a.choice as FitDecision) ?? 'pensar'] ?? a.choice}</span>
                <Button size="sm" variant="secondary" aria-label={`Rever ${label}`} onClick={() => onOpen(a.id)}>
                  Rever
                </Button>
                <button type="button" className="icon-btn" aria-label={`Excluir ${label}`} onClick={() => confirmDelete('esta decisão') && act.removeAnswer(a)}>
                  <Trash2 aria-hidden />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
