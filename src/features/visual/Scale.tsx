import { useState, type ReactNode } from 'react'
import { heightBand, LINES_LABELS, linesFrom, SCALE_LABELS, scaleFrom, type Lines, type Scale, type ScaleAnswers } from '@/domain/aboutMe'
import { Button } from '@/design-system/components'
import { Conclusions, ModuleHead, NextStep, stepOf, useAboutAnswer } from './AboutMe'
import { ChipQuiz, ChoicePractice, HypothesisButtons, type PracticeItem } from './practice'
import { useVisualNav, VHead } from './parts'
import type { Visual } from './useVisual'

const COLOR = '#2a9d8f'
const SKIN = '#e9d3c3'

export const SCALE_TIPS: Record<Scale, { text: string; estampas: string; acessorios: string }> = {
  delicada: { text: 'Estrutura pequena e traços finos.', estampas: 'Estampas pequenas e médias, espaçadas; texturas leves.', acessorios: 'Correntes finas, brincos pequenos, bolsas pequenas e médias.' },
  media: { text: 'Estrutura e traços equilibrados.', estampas: 'Estampas médias; pequenas e grandes também, se forem suaves.', acessorios: 'Peças médias; uma peça maior por vez fica bem.' },
  marcante: { text: 'Estrutura grande ou traços fortes.', estampas: 'Estampas médias e grandes; as muito pequenas podem sumir.', acessorios: 'Correntes grossas, brincos grandes, bolsas e relógios maiores.' },
}
export const LINES_TIPS: Record<Lines, { text: string; dica: string }> = {
  retas: { text: 'Ângulos marcados no rosto e no corpo.', dica: 'Listras, xadrez e formas geométricas; tecidos estruturados, golas e recortes retos.' },
  curvas: { text: 'Rosto e corpo arredondados.', dica: 'Florais, poás e formas orgânicas; tecidos que fluem, golas e babados arredondados.' },
  mistas: { text: 'Um pouco das duas.', dica: 'Misturar: um corte reto com uma estampa curva (ou o contrário) costuma equilibrar.' },
}

/** Escala e linhas: o tamanho e o tipo de linha das coisas que combinam com você. */
export function ScaleModule({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const step = stepOf(nav.id)
  const test = useAboutAnswer(v, 'escala-teste')
  const result = useAboutAnswer(v, 'escala-resultado')
  const prac = useAboutAnswer(v, 'escala-pratica')
  const done = {
    aprender: !!test.a,
    testar: !!result.a?.choice,
    praticar: Object.keys((prac.a?.data.answers ?? {}) as object).length > 0,
    conclusoes: v.traits.some((t) => t.topic === 'escala' && t.status === 'aceita'),
  }
  const ok = result.a?.choice && result.a.choice !== 'nao'
  const scale = ok ? ((result.a!.data.scale as Scale | undefined) ?? null) : null
  const lines = ok ? ((result.a!.data.lines as Lines | undefined) ?? null) : null
  return (
    <div className="flex flex-col gap-5">
      <ModuleHead title="Escala e linhas" color={COLOR} step={step} done={done} text="A escala é o tamanho da sua estrutura (ossos, altura, traços): ela diz o tamanho de estampa e de acessório que fica proporcional a você. As linhas dizem se o seu rosto e o seu corpo têm mais ângulos ou mais curvas." />
      {step === 'aprender' && <Learn />}
      {step === 'testar' && <Test v={v} test={test} result={result} />}
      {step === 'praticar' && (
        <>
          <p className="vi-lead m-0">Escolha o que parece mais você e escreva por quê. Depois o app mostra o princípio.</p>
          <ChoicePractice prac={prac} items={PRACTICE.filter((p) => p.id !== 'linhas')} mine={scale} mineLabel={scale ? `a escala ${SCALE_LABELS[scale].toLowerCase()}` : null} />
          <ChoicePractice prac={prac} items={PRACTICE.filter((p) => p.id === 'linhas')} start={3} mine={lines} mineLabel={lines ? `as linhas ${LINES_LABELS[lines].toLowerCase()}` : null} />
          <NextStep to="conclusoes" label="Escrever as minhas conclusões" />
        </>
      )}
      {step === 'conclusoes' && <Conclusions v={v} topic="escala" title="Minhas conclusões sobre escala e linhas" example="Ex.: “Estampas médias e correntes finas são a minha cara.”" />}
    </div>
  )
}

/** Um retalho de tecido com bolinhas (estampa) ou com linhas retas/curvas. */
function Swatch({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 100 100" className="vi-swatch-svg" role="img" aria-label={label}>
      <rect x="4" y="4" width="92" height="92" rx="8" fill="#e8f3f1" />
      <g fill="#2a9d8f" stroke="#2a9d8f">{children}</g>
    </svg>
  )
}
const dots = (r: number, gap: number) => {
  const out: ReactNode[] = []
  for (let y = 4 + gap / 2; y < 96; y += gap) for (let x = 4 + gap / 2; x < 96; x += gap) out.push(<circle key={`${x}-${y}`} cx={x} cy={y} r={r} stroke="none" />)
  return out
}
function Necklace({ w, label }: { w: number; label: string }) {
  return (
    <svg viewBox="0 0 100 100" className="vi-swatch-svg" role="img" aria-label={label}>
      <path d="M30 0 L70 0 L70 30 Q50 40 30 30 Z" fill={SKIN} />
      <path d="M4 100 Q6 46 30 36 L70 36 Q94 46 96 100 Z" fill="#cfe7e3" />
      <path d="M30 36 Q50 70 70 36" fill="none" stroke="#c9a227" strokeWidth={w} strokeLinecap="round" />
      <circle cx="50" cy={57 + w} r={w * 1.6 + 1} fill="#c9a227" />
    </svg>
  )
}

function Learn() {
  return (
    <div className="flex flex-col gap-4">
      <section className="vi-card flex flex-col gap-3">
        <VHead level={3} title="1 · Escala: o tamanho das coisas" text="Não é sobre peso, é sobre estrutura. Uma estampa ou um acessório proporcional à sua escala parece natural; muito menor some, muito maior domina." />
        <ul className="vi-shapes">
          {(['delicada', 'media', 'marcante'] as Scale[]).map((k, i) => (
            <li key={k}>
              <Swatch label={`Estampa ${['pequena', 'média', 'grande'][i]}`}>{dots([3, 6, 12][i]!, [14, 22, 40][i]!)}</Swatch>
              <b>{SCALE_LABELS[k]}</b>
              <small>{SCALE_TIPS[k].text}</small>
            </li>
          ))}
        </ul>
      </section>
      <section className="vi-card flex flex-col gap-3">
        <VHead level={3} title="2 · Linhas: retas ou curvas" text="Olhe o contorno do rosto, do maxilar, dos ombros e da cintura. Repetir as suas linhas nas roupas costuma parecer harmônico." />
        <ul className="vi-shapes">
          <li>
            <Swatch label="Linhas retas">
              <path d="M14 20 L86 20 M14 40 L86 40 M14 60 L86 60 M14 80 L86 80" strokeWidth="5" />
            </Swatch>
            <b>Retas</b>
            <small>{LINES_TIPS.retas.text}</small>
          </li>
          <li>
            <Swatch label="Linhas curvas">
              <path d="M10 26 Q30 10 50 26 T90 26 M10 50 Q30 34 50 50 T90 50 M10 74 Q30 58 50 74 T90 74" strokeWidth="5" fill="none" />
            </Swatch>
            <b>Curvas</b>
            <small>{LINES_TIPS.curvas.text}</small>
          </li>
          <li>
            <Swatch label="Linhas mistas">
              <path d="M14 26 L86 26 M10 50 Q30 34 50 50 T90 50 M14 76 L86 76" strokeWidth="5" fill="none" />
            </Swatch>
            <b>Mistas</b>
            <small>{LINES_TIPS.mistas.text}</small>
          </li>
        </ul>
      </section>
      <NextStep to="testar" label="Descobrir a minha escala" />
    </div>
  )
}

const QUESTIONS: { key: keyof ScaleAnswers & string; q: string; hint?: string; opts: { value: string; label: string }[] }[] = [
  { key: 'altura', q: 'Sua altura é…', hint: 'Até 1,58 m é baixa; de 1,70 m para cima, alta.', opts: [{ value: 'baixa', label: 'baixa' }, { value: 'media', label: 'média' }, { value: 'alta', label: 'alta' }] },
  { key: 'pulso', q: 'Envolvendo o pulso com o polegar e o dedo médio da outra mão…', hint: 'É um jeito simples de ver a estrutura dos ossos.', opts: [{ value: 'fino', label: 'os dedos passam um do outro' }, { value: 'medio', label: 'os dedos se encostam' }, { value: 'largo', label: 'os dedos não se encostam' }] },
  { key: 'tracos', q: 'Os traços do rosto (olhos, nariz, boca) são…', opts: [{ value: 'delicados', label: 'pequenos, delicados' }, { value: 'medios', label: 'médios' }, { value: 'marcantes', label: 'grandes, marcantes' }] },
  { key: 'rosto', q: 'O contorno do rosto tem…', opts: [{ value: 'retas', label: 'mais ângulos' }, { value: 'curvas', label: 'mais curvas' }, { value: 'mistas', label: 'um pouco de cada' }] },
  { key: 'ombros', q: 'Os ombros são…', opts: [{ value: 'retos', label: 'retos, marcados' }, { value: 'arredondados', label: 'arredondados, caídos' }] },
]

function Test({ v, test, result }: { v: Visual; test: ReturnType<typeof useAboutAnswer>; result: ReturnType<typeof useAboutAnswer> }) {
  const height = (v.answers.find((a) => a.question === 'corpo-medidas')?.data.m as { altura?: number } | undefined)?.altura
  const saved = (test.a?.data.answers ?? null) as ScaleAnswers | null
  const [ans, setAns] = useState<ScaleAnswers>(saved ?? { altura: heightBand(height) })
  const scale = saved ? scaleFrom(saved) : null
  const lines = saved ? linesFrom(saved) : null
  const status = result.a && result.a.data.scale === scale && result.a.data.lines === lines ? (result.a.choice ?? null) : null
  return (
    <div className="flex flex-col gap-4">
      <section className="vi-card flex flex-col gap-3" aria-label="Perguntas de escala e linhas">
        <VHead level={3} title="2 · Cinco perguntas" text={height ? `A altura veio do Meu corpo (${height} cm); dá para mudar.` : 'Responda olhando no espelho.'} />
        <ChipQuiz questions={QUESTIONS} value={ans} onChange={setAns} />
        <div>
          <Button onClick={() => test.save({ data: { answers: ans } })} disabled={!ans.pulso || !ans.tracos}>
            Ver a minha escala
          </Button>
        </div>
      </section>
      {saved && (
        <section className="vi-card flex flex-col gap-3" aria-label="O que as respostas mostram">
          {scale ? (
            <div className="vi-shape-guess">
              <Swatch label={`Escala ${SCALE_LABELS[scale]}`}>{dots({ delicada: 3, media: 6, marcante: 12 }[scale], { delicada: 14, media: 22, marcante: 40 }[scale])}</Swatch>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="m-0">
                  Suas respostas lembram a escala <b>{SCALE_LABELS[scale]}</b> ({SCALE_TIPS[scale].text.toLowerCase()})
                  {lines && (
                    <>
                      {' '}
                      e linhas <b>{LINES_LABELS[lines].toLowerCase()}</b> ({LINES_TIPS[lines].text.toLowerCase()})
                    </>
                  )}
                  . Faz sentido para você?
                </p>
                <ul className="vi-face-tips">
                  <li>
                    <b>Estampas:</b> {SCALE_TIPS[scale].estampas}
                  </li>
                  <li>
                    <b>Acessórios:</b> {SCALE_TIPS[scale].acessorios}
                  </li>
                  {lines && (
                    <li>
                      <b>Linhas:</b> {LINES_TIPS[lines].dica}
                    </li>
                  )}
                </ul>
                <HypothesisButtons value={status} onPick={(c) => result.save({ choice: c, data: { scale, lines } })} label="Esta hipótese faz sentido?" />
              </div>
            </div>
          ) : (
            <p className="m-0">Para dizer a escala, preciso do pulso e dos traços do rosto.</p>
          )}
          {status === 'nao' && <p className="vi-note">Tudo bem: o que vale é o que você vê. Os exercícios de Praticar ajudam a sentir o tamanho certo.</p>}
          <NextStep to="praticar" label="Praticar" />
        </section>
      )}
    </div>
  )
}

const PRACTICE: PracticeItem[] = [
  {
    id: 'estampa',
    q: 'Qual tamanho de estampa parece mais você?',
    options: [
      { key: 'delicada', label: 'Pequena', text: 'bolinhas miúdas', pic: <Swatch label="Estampa pequena">{dots(3, 14)}</Swatch> },
      { key: 'media', label: 'Média', text: 'bolinhas médias', pic: <Swatch label="Estampa média">{dots(6, 22)}</Swatch> },
      { key: 'marcante', label: 'Grande', text: 'bolas grandes', pic: <Swatch label="Estampa grande">{dots(12, 40)}</Swatch> },
    ],
    principle: 'A estampa conversa com a sua escala: proporcional a você, ela parece natural. Muito pequena numa estrutura marcante, ela vira uma textura e some; muito grande numa estrutura delicada, ela chama mais atenção que você.',
    best: { delicada: 'delicada', media: 'media', marcante: 'marcante' },
  },
  {
    id: 'colar',
    q: 'Qual colar fica mais proporcional a você?',
    options: [
      { key: 'delicada', label: 'Fino', text: 'corrente fina, pingente pequeno', pic: <Necklace w={1.2} label="Colar fino" /> },
      { key: 'media', label: 'Médio', text: 'corrente média', pic: <Necklace w={3} label="Colar médio" /> },
      { key: 'marcante', label: 'Grosso', text: 'corrente grossa, pingente grande', pic: <Necklace w={6} label="Colar grosso" /> },
    ],
    principle: 'Acessórios seguem a mesma regra da estampa. Uma dica: compare com o seu pulso e os seus traços. Quanto mais delicados, mais fina a corrente que fica “certa”.',
    best: { delicada: 'delicada', media: 'media', marcante: 'marcante' },
  },
  {
    id: 'linhas',
    q: 'Qual estampa conversa mais com as suas linhas?',
    options: [
      {
        key: 'retas',
        label: 'Geométrica',
        text: 'listras e ângulos',
        pic: (
          <Swatch label="Estampa geométrica">
            <path d="M14 20 L86 20 M14 40 L86 40 M14 60 L86 60 M14 80 L86 80" strokeWidth="5" />
          </Swatch>
        ),
      },
      {
        key: 'curvas',
        label: 'Orgânica',
        text: 'ondas e flores',
        pic: (
          <Swatch label="Estampa orgânica">
            <path d="M10 26 Q30 10 50 26 T90 26 M10 50 Q30 34 50 50 T90 50 M10 74 Q30 58 50 74 T90 74" strokeWidth="5" fill="none" />
          </Swatch>
        ),
      },
      {
        key: 'mistas',
        label: 'Mista',
        text: 'retas e curvas juntas',
        pic: (
          <Swatch label="Estampa mista">
            <path d="M14 26 L86 26 M10 50 Q30 34 50 50 T90 50 M14 76 L86 76" strokeWidth="5" fill="none" />
          </Swatch>
        ),
      },
    ],
    principle: 'Repetir as suas linhas nas roupas parece harmônico: ângulos com ângulos, curvas com curvas. Usar o contrário também vale, quando você quer suavizar (curvas num rosto anguloso) ou firmar (retas num rosto redondo).',
    best: { retas: 'retas', curvas: 'curvas', mistas: 'mistas' },
  },
]
