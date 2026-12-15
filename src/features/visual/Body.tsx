import { useState } from 'react'
import { Check, Minus, X } from 'lucide-react'
import { Button, Segmented, TextArea, TextField } from '@/design-system/components'
import { BODY_SHAPE_LABELS, BODY_SHAPES, lengthOf, proportions, shapeFromMeasures, shapeFromMirror, type BodyShape, type Measures, type Mirror } from '@/domain/aboutMe'
import { cn } from '@/lib/cn'
import { AxisBar, Conclusions, ModuleHead, NextStep, stepOf, useAboutAnswer } from './AboutMe'
import { useVisualNav, VHead } from './parts'
import type { Visual } from './useVisual'

const COLOR = '#b5838d'
const SKIN = '#e9d3c3'

const SHAPES: Record<BodyShape, { d: string; text: string; tip: string }> = {
  ampulheta: { d: 'M14 22 L46 22 L38 60 L48 104 L12 104 L22 60 Z', text: 'Ombros e quadril parecidos, cintura bem marcada.', tip: 'O que costuma ajudar: peças que acompanham a cintura (cintos, transpasses, cintura alta).' },
  triangulo: { d: 'M20 22 L40 22 L40 60 L52 104 L8 104 L20 60 Z', text: 'Quadril mais largo que os ombros.', tip: 'O que costuma ajudar: luz, cor e detalhe em cima (decotes, ombros estruturados); embaixo, cores mais escuras e lisas.' },
  'triangulo-invertido': { d: 'M8 22 L52 22 L40 60 L40 104 L20 104 L20 60 Z', text: 'Ombros mais largos que o quadril.', tip: 'O que costuma ajudar: decotes em V e linhas simples em cima; volume, cor e estampa embaixo.' },
  retangulo: { d: 'M16 22 L44 22 L43 60 L44 104 L16 104 L17 60 Z', text: 'Ombros, cintura e quadril parecidos.', tip: 'O que costuma ajudar: criar curva (cintos, peplum, recortes) ou assumir as linhas retas, que ficam elegantes.' },
  oval: { d: 'M18 22 L42 22 L50 60 L42 104 L18 104 L10 60 Z', text: 'Mais volume no meio do corpo.', tip: 'O que costuma ajudar: linhas verticais, tecidos que fluem, cintura império e decote em V.' },
}

function Figure({ d, fill = COLOR, label }: { d: string; fill?: string; label: string }) {
  return (
    <svg viewBox="0 0 60 112" className="vi-body-svg" role="img" aria-label={label}>
      <circle cx="30" cy="11" r="7" fill={SKIN} />
      <path d={d} fill={fill} />
    </svg>
  )
}

/** Meu corpo: os formatos como jeito de falar de proporção (nada de corpo certo ou errado). */
export function BodyModule({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const step = stepOf(nav.id)
  const meas = useAboutAnswer(v, 'corpo-medidas')
  const shape = useAboutAnswer(v, 'corpo-formato')
  const prac = useAboutAnswer(v, 'corpo-pratica')
  const done = {
    aprender: !!meas.a,
    testar: !!shape.a?.choice,
    praticar: Object.keys((prac.a?.data.answers ?? {}) as object).length > 0,
    conclusoes: v.traits.some((t) => t.topic === 'corpo' && t.status === 'aceita'),
  }
  const myShape = (shape.a?.choice && shape.a.choice !== 'nao' ? (shape.a.data.shape as BodyShape | undefined) : undefined) ?? null
  return (
    <div className="flex flex-col gap-5">
      <ModuleHead title="Meu corpo" color={COLOR} step={step} done={done} text="Não existe corpo certo nem errado, e ninguém é um formato só. Os formatos são um jeito de falar de proporção: saber onde o seu corpo é mais largo, mais estreito, mais longo ou mais curto ajuda a entender por que uma peça cai bem e outra não." />
      {step === 'aprender' && <Learn />}
      {step === 'testar' && <Measure meas={meas} shape={shape} />}
      {step === 'praticar' && <Practice prac={prac} shape={myShape} />}
      {step === 'conclusoes' && <Conclusions v={v} topic="corpo" title="Minhas conclusões sobre o meu corpo" example="Ex.: “Gosto quando a peça marca a minha cintura.”" />}
    </div>
  )
}

function Learn() {
  return (
    <div className="flex flex-col gap-4">
      <section className="vi-card flex flex-col gap-3">
        <VHead level={3} title="1 · Os 5 formatos de que mais se fala" text="Eles comparam a largura dos ombros, da cintura e do quadril. Servem de mapa, não de regra." />
        <ul className="vi-shapes">
          {BODY_SHAPES.map((k) => (
            <li key={k}>
              <Figure d={SHAPES[k].d} label={BODY_SHAPE_LABELS[k]} />
              <b>{BODY_SHAPE_LABELS[k]}</b>
              <small>{SHAPES[k].text}</small>
            </li>
          ))}
        </ul>
      </section>
      <section className="vi-card flex flex-col gap-3">
        <VHead level={3} title="Também importa" />
        <div className="vi-learn-grid">
          <article className="vi-learn">
            <b>Tronco e pernas</b>
            <p className="m-0">Com pernas mais longas que o tronco, blusas por fora e cintura no lugar equilibram. Com tronco mais longo, cintura alta e blusa por dentro “sobem” a linha da cintura e alongam as pernas.</p>
          </article>
          <article className="vi-learn">
            <b>Onde fica a cintura</b>
            <p className="m-0">A cintura é a parte mais fina do tronco. Ela pode ser alta (perto do busto) ou baixa (perto do quadril), e isso muda onde vale marcar.</p>
          </article>
          <article className="vi-learn">
            <b>Equilíbrio visual</b>
            <p className="m-0">Cor clara, brilho, estampa e volume chamam o olhar e parecem maiores; escuro, liso e fosco acalmam. Linhas verticais alongam, linhas horizontais alargam.</p>
          </article>
          <article className="vi-learn">
            <b>Proporção de 1/3 e 2/3</b>
            <p className="m-0">Dividir o corpo em um terço e dois terços (blusa curta com calça longa, por exemplo) costuma ser mais agradável ao olhar do que metade e metade.</p>
          </article>
        </div>
      </section>
      <NextStep to="testar" label="Medir ou olhar no espelho" />
    </div>
  )
}

const MEASURES: { key: keyof Measures; label: string; hint: string }[] = [
  { key: 'ombros', label: 'Ombros (contorno)', hint: 'a fita passando em volta, na parte mais larga dos ombros' },
  { key: 'busto', label: 'Busto', hint: 'na parte mais cheia' },
  { key: 'cintura', label: 'Cintura', hint: 'na parte mais fina' },
  { key: 'quadril', label: 'Quadril', hint: 'na parte mais larga' },
  { key: 'altura', label: 'Altura', hint: 'em pé, descalça' },
  { key: 'entrepernas', label: 'Entrepernas', hint: 'do chão até o gancho' },
]
const MIRROR: { key: keyof Mirror; q: string; opts: { value: string; label: string }[] }[] = [
  { key: 'largura', q: 'Olhando de frente, o que é mais largo?', opts: [{ value: 'ombros', label: 'Os ombros' }, { value: 'iguais', label: 'Parecidos' }, { value: 'quadril', label: 'O quadril' }] },
  { key: 'cintura', q: 'A sua cintura…', opts: [{ value: 'marcada', label: 'é bem marcada' }, { value: 'pouco', label: 'é um pouco marcada' }, { value: 'nada', label: 'quase não aparece' }] },
  { key: 'meio', q: 'O volume fica mais no meio do corpo (barriga)?', opts: [{ value: 'sim', label: 'Sim' }, { value: 'nao', label: 'Não' }] },
  { key: 'comprimento', q: 'Comparando tronco e pernas…', opts: [{ value: 'pernas', label: 'pernas mais longas' }, { value: 'iguais', label: 'equilibrados' }, { value: 'tronco', label: 'tronco mais longo' }] },
]

function Measure({ meas, shape }: { meas: ReturnType<typeof useAboutAnswer>; shape: ReturnType<typeof useAboutAnswer> }) {
  const saved = (meas.a?.data ?? {}) as { mode?: 'fita' | 'espelho'; m?: Measures; mirror?: Mirror }
  const [mode, setMode] = useState<'fita' | 'espelho'>(saved.mode ?? 'fita')
  const [m, setM] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(saved.m ?? {}).map(([k, x]) => [k, String(x)])))
  const [mirror, setMirror] = useState<Mirror>(saved.mirror ?? {})
  const nums: Measures = Object.fromEntries(Object.entries(m).map(([k, x]) => [k, Number(x.replace(',', '.'))]).filter(([, x]) => Number.isFinite(x) && (x as number) > 0))
  const show = (meas.a?.data ?? null) as typeof saved | null
  const shownM = show?.mode === 'espelho' ? {} : (show?.m ?? {})
  const guess = show ? (show.mode === 'espelho' ? shapeFromMirror(show.mirror ?? {}) : shapeFromMeasures(shownM)) : null
  const p = proportions(shownM)
  const len = show?.mode === 'espelho' ? (show.mirror?.comprimento ?? null) : lengthOf(shownM)
  const mirrorPos = show?.mode === 'espelho' ? { larguras: { ombros: 0.85, iguais: 0.5, quadril: 0.15 }[show.mirror?.largura ?? 'iguais'] ?? null, cintura: { marcada: 0.85, pouco: 0.5, nada: 0.15 }[show.mirror?.cintura ?? 'pouco'] ?? null } : null
  const status = shape.a?.data.shape === guess ? (shape.a?.choice ?? null) : null
  const decide = (choice: 'faz-sentido' | 'mais-ou-menos' | 'nao') => guess && shape.save({ choice, data: { shape: guess } })
  return (
    <div className="flex flex-col gap-4">
      <section className="vi-card flex flex-col gap-3" aria-label="Medir">
        <VHead level={3} title="2 · Medir" text="Fica só na sua conta, ninguém mais vê. Prefere não medir? Dá para responder olhando no espelho." />
        <Segmented
          label="Como responder"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'fita', label: 'Com fita (cm)' },
            { value: 'espelho', label: 'Olhando no espelho' },
          ]}
        />
        {mode === 'fita' ? (
          <div className="vi-measures">
            {MEASURES.map((x) => (
              <TextField key={x.key} label={x.label} hint={x.hint} inputMode="decimal" value={m[x.key] ?? ''} onChange={(e) => setM({ ...m, [x.key]: e.target.value.replace(/[^\d,.]/g, '').slice(0, 6) })} />
            ))}
          </div>
        ) : (
          <ul className="vi-quiz">
            {MIRROR.map((q) => (
              <li key={q.key}>
                <b className="min-w-0 flex-1">{q.q}</b>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={q.q}>
                  {q.opts.map((o) => (
                    <button key={o.value} type="button" className="vi-chip-btn" aria-pressed={mirror[q.key] === o.value} onClick={() => setMirror({ ...mirror, [q.key]: o.value })}>
                      {o.label}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
        <div>
          <Button onClick={() => meas.save({ data: mode === 'fita' ? { mode, m: nums } : { mode, mirror } })} disabled={mode === 'fita' ? !Object.keys(nums).length : !mirror.largura || !mirror.cintura}>
            Ver minhas proporções
          </Button>
        </div>
      </section>
      {show && (
        <section className="vi-card flex flex-col gap-4" aria-label="O que as suas medidas mostram">
          <VHead level={3} title="O que as suas respostas mostram" />
          <div className="vi-axes">
            <AxisBar title="Ombros × quadril" left="quadril mais largo" right="ombros mais largos" pos={mirrorPos ? mirrorPos.larguras : p.larguras} />
            <AxisBar title="Cintura" left="pouco marcada" right="bem marcada" pos={mirrorPos ? mirrorPos.cintura : p.cintura} />
            <AxisBar title="Tronco × pernas" left="tronco mais longo" right="pernas mais longas" pos={show.mode === 'espelho' ? (len ? { tronco: 0.15, iguais: 0.5, pernas: 0.85 }[len] : null) : p.comprimento} />
          </div>
          {guess ? (
            <div className="vi-shape-guess">
              <Figure d={SHAPES[guess].d} label={BODY_SHAPE_LABELS[guess]} />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="m-0">
                  Suas proporções lembram o formato <b>{BODY_SHAPE_LABELS[guess]}</b>: {SHAPES[guess].text.toLowerCase()} Faz sentido quando você se olha no espelho?
                </p>
                <small className="text-muted">{SHAPES[guess].tip}</small>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Esta hipótese faz sentido?">
                  <button type="button" className={cn('vi-hyp-btn', status === 'faz-sentido' && 'is-yes')} aria-pressed={status === 'faz-sentido'} onClick={() => decide('faz-sentido')}>
                    <Check aria-hidden /> Faz sentido
                  </button>
                  <button type="button" className={cn('vi-hyp-btn', status === 'mais-ou-menos' && 'is-yes')} aria-pressed={status === 'mais-ou-menos'} onClick={() => decide('mais-ou-menos')}>
                    <Minus aria-hidden /> Mais ou menos
                  </button>
                  <button type="button" className={cn('vi-hyp-btn', status === 'nao' && 'is-yes')} aria-pressed={status === 'nao'} onClick={() => decide('nao')}>
                    <X aria-hidden /> Não
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p className="m-0">Para sugerir um formato, preciso da cintura, do quadril e dos ombros (ou do busto).</p>
          )}
          {status === 'nao' && <p className="vi-note">Tudo bem: o que vale é o que você vê. Os exercícios de Praticar ajudam a olhar o equilíbrio sem depender de um formato.</p>}
          <NextStep to="praticar" label="Praticar" />
        </section>
      )}
    </div>
  )
}

type Look = { label: string; text: string; parts: { d: string; fill: string }[] }
type Exercise = { id: string; q: string; a: Look; b: Look; principle: string; best?: Partial<Record<BodyShape, 'a' | 'b'>> }
const LEGS_SKIRT = { d: 'M22 100 L27 100 L27 112 L22 112 Z M33 100 L38 100 L38 112 L33 112 Z', fill: SKIN }
const LEGS_DRESS = { d: 'M22 104 L27 104 L27 112 L22 112 Z M33 104 L38 104 L38 112 L33 112 Z', fill: SKIN }
const EXERCISES: Exercise[] = [
  {
    id: 'claro-escuro',
    q: 'Para um quadril mais largo que os ombros, qual equilibra mais?',
    a: { label: 'A', text: 'blusa clara e ampla, saia escura e reta', parts: [LEGS_SKIRT, { d: 'M18 60 L42 60 L42 100 L18 100 Z', fill: '#4a3c32' }, { d: 'M12 22 L48 22 L48 60 L12 60 Z', fill: '#efe3d0' }] },
    b: { label: 'B', text: 'blusa escura e justa, saia clara e rodada', parts: [LEGS_SKIRT, { d: 'M20 60 L40 60 L54 100 L6 100 Z', fill: '#efe3d0' }, { d: 'M18 22 L42 22 L40 60 L20 60 Z', fill: '#4a3c32' }] },
    principle: 'Claro e volume chamam o olhar e parecem maiores; escuro e liso acalmam. A combinação A leva a atenção para cima e equilibra um quadril mais largo. Com ombros mais largos, é o contrário: a B equilibra.',
    best: { triangulo: 'a', 'triangulo-invertido': 'b' },
  },
  {
    id: 'cintura',
    q: 'Qual cria mais curva?',
    a: { label: 'A', text: 'vestido reto, sem marcar', parts: [LEGS_DRESS, { d: 'M17 22 L43 22 L45 104 L15 104 Z', fill: '#6a4c93' }] },
    b: { label: 'B', text: 'vestido com cinto na cintura', parts: [LEGS_DRESS, { d: 'M17 22 L43 22 L38 52 L48 104 L12 104 L22 52 Z', fill: '#6a4c93' }, { d: 'M21 50 L39 50 L39 55 L21 55 Z', fill: '#c9a227' }] },
    principle: 'Marcar a cintura cria a curva: valoriza a ampulheta e o triângulo e cria cintura num corpo retângulo. Quando o volume fica no meio (oval), costuma funcionar melhor marcar logo abaixo do busto ou deixar o tecido fluir, como no A.',
    best: { ampulheta: 'b', triangulo: 'b', 'triangulo-invertido': 'b', retangulo: 'b', oval: 'a' },
  },
  {
    id: 'vertical',
    q: 'Qual parece mais alongada?',
    a: { label: 'A', text: 'conjunto de uma cor só', parts: [{ d: 'M19 58 L41 58 L40 112 L32 112 L30 72 L28 112 L20 112 Z', fill: '#1f3a5f' }, { d: 'M17 22 L43 22 L41 58 L19 58 Z', fill: '#1f3a5f' }] },
    b: { label: 'B', text: 'blusa clara e calça de outra cor', parts: [{ d: 'M19 58 L41 58 L40 112 L32 112 L30 72 L28 112 L20 112 Z', fill: '#b5541c' }, { d: 'M17 22 L43 22 L41 58 L19 58 Z', fill: '#efe3d0' }] },
    principle: 'Uma cor só (ou tons parecidos) forma uma linha vertical contínua, que alonga. O contraste forte na cintura cria uma linha horizontal que divide o corpo em dois. Nenhum é errado: o contraste é ótimo quando você quer mostrar a cintura.',
  },
  {
    id: 'proporcao',
    q: 'Qual divisão fica mais agradável ao olhar?',
    a: { label: 'A', text: 'blusa comprida, metade e metade', parts: [{ d: 'M19 66 L41 66 L40 112 L32 112 L30 80 L28 112 L20 112 Z', fill: '#4a3c32' }, { d: 'M16 22 L44 22 L45 68 L15 68 Z', fill: '#b5838d' }] },
    b: { label: 'B', text: 'blusa por dentro, um terço e dois terços', parts: [{ d: 'M19 50 L41 50 L40 112 L32 112 L30 72 L28 112 L20 112 Z', fill: '#4a3c32' }, { d: 'M17 22 L43 22 L41 50 L19 50 Z', fill: '#b5838d' }] },
    principle: 'A divisão de um terço e dois terços (B) costuma ser mais harmoniosa que metade e metade, e a cintura no lugar alonga as pernas. Se o seu tronco é curto e as pernas longas, uma blusa um pouco mais comprida também pode equilibrar.',
  },
]

function Look({ look, label }: { look: Look; label: string }) {
  return (
    <svg viewBox="0 0 60 112" className="vi-body-svg is-look" role="img" aria-label={label}>
      <circle cx="30" cy="11" r="7" fill={SKIN} />
      {look.parts.map((p, i) => (
        <path key={i} d={p.d} fill={p.fill} />
      ))}
    </svg>
  )
}

function Practice({ prac, shape }: { prac: ReturnType<typeof useAboutAnswer>; shape: BodyShape | null }) {
  const answers = (prac.a?.data.answers ?? {}) as Record<string, { pick: 'a' | 'b'; why?: string }>
  const [why, setWhy] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(answers).map(([k, x]) => [k, x.why ?? ''])))
  const save = (id: string, patch: Partial<{ pick: 'a' | 'b'; why: string }>) => prac.save({ data: { answers: { ...answers, [id]: { ...answers[id], ...patch } } } })
  return (
    <div className="flex flex-col gap-4">
      <p className="vi-lead m-0">Escolha a combinação e escreva por quê, com as suas palavras. Depois o app mostra o princípio por trás (linhas, volume, cor, onde marca a cintura).</p>
      {EXERCISES.map((x, n) => {
        const ans = answers[x.id]
        const mine = shape ? x.best?.[shape] : undefined
        return (
          <section key={x.id} className="vi-card flex flex-col gap-3" aria-label={`Exercício ${n + 1}`}>
            <VHead level={3} title={`${n + 1} · ${x.q}`} />
            <div className="vi-looks">
              {(['a', 'b'] as const).map((k) => (
                <div key={k} className={cn('vi-look-opt', ans?.pick === k && 'is-on')}>
                  <Look look={x[k]} label={`Combinação ${x[k].label}: ${x[k].text}`} />
                  <b>Combinação {x[k].label}</b>
                  <small>{x[k].text}</small>
                  <Button size="sm" variant={ans?.pick === k ? 'primary' : 'secondary'} aria-pressed={ans?.pick === k} onClick={() => save(x.id, { pick: k })}>
                    Escolho esta
                  </Button>
                </div>
              ))}
            </div>
            {ans?.pick && (
              <>
                <TextArea label="Por quê?" value={why[x.id] ?? ''} onChange={(e) => setWhy({ ...why, [x.id]: e.target.value })} onBlur={() => (why[x.id] ?? '') !== (ans.why ?? '') && save(x.id, { why: (why[x.id] ?? '').slice(0, 1000) })} rows={2} maxLength={1000} />
                <div className="vi-principle">
                  <b>O princípio</b>
                  <p className="m-0">{x.principle}</p>
                  {mine && (
                    <small>
                      Para o formato que você confirmou ({BODY_SHAPE_LABELS[shape!]}), costuma equilibrar mais a combinação {mine.toUpperCase()}. {ans.pick === mine ? 'Você escolheu a mesma.' : 'Você escolheu a outra, e tudo bem: o que importa é o que você vê e sente.'}
                    </small>
                  )}
                </div>
              </>
            )}
          </section>
        )
      })}
      <NextStep to="conclusoes" label="Escrever as minhas conclusões" />
    </div>
  )
}
