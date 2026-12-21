import { useState, type ReactNode } from 'react'
import { FACE_SHAPE_LABELS, FACE_SHAPES, faceShapeFrom, type FaceAnswers, type FaceShape } from '@/domain/aboutMe'
import { Button } from '@/design-system/components'
import { Conclusions, ModuleHead, NextStep, OnePhoto, stepOf, useAboutAnswer } from './AboutMe'
import { ChipQuiz, ChoicePractice, HypothesisButtons, type PracticeItem } from './practice'
import { useVisualNav, VHead } from './parts'
import type { Visual } from './useVisual'

const COLOR = '#6a4c93'
const SKIN = '#e9d3c3'
const HAIR = '#4a3c32'

/** Os contornos dos 6 formatos, num quadro de 100 × 120 (o mesmo usado por cima da foto). */
export const FACE_PATHS: Record<FaceShape, string> = {
  oval: 'M50 14 C73 14 84 36 84 60 C84 88 68 108 50 108 C32 108 16 88 16 60 C16 36 27 14 50 14 Z',
  redondo: 'M50 18 C75 18 90 38 90 62 C90 88 72 104 50 104 C28 104 10 88 10 62 C10 38 25 18 50 18 Z',
  quadrado: 'M17 26 Q17 16 28 16 L72 16 Q83 16 83 26 L83 82 Q83 100 66 104 L34 104 Q17 100 17 82 Z',
  coracao: 'M13 32 Q13 14 32 14 L68 14 Q87 14 87 32 Q87 62 70 86 Q58 105 50 108 Q42 105 30 86 Q13 62 13 32 Z',
  longo: 'M23 16 Q23 6 33 6 L67 6 Q77 6 77 16 L77 90 Q77 114 50 116 Q23 114 23 90 Z',
  diamante: 'M50 10 Q63 12 73 38 Q87 58 73 80 Q61 106 50 110 Q39 106 27 80 Q13 58 27 38 Q37 12 50 10 Z',
}

type Tips = { text: string; decote: string; brincos: string; oculos: string; cabelo: string }
export const FACE_TIPS: Record<FaceShape, Tips> = {
  oval: { text: 'Um pouco mais comprido que largo, com a testa e o maxilar parecidos e curvas suaves.', decote: 'Quase todos funcionam; escolha pelo que quer mostrar.', brincos: 'Quase todos; vale brincar com tamanho e forma.', oculos: 'A maioria das armações; mantenha a largura do rosto.', cabelo: 'Quase todos os cortes; o que muda é o estilo.' },
  redondo: { text: 'Largura e comprimento parecidos, maçãs cheias e maxilar suave.', decote: 'Decote em V e golas abertas alongam.', brincos: 'Longos, verticais e com ângulos.', oculos: 'Armações retas ou quadradas, um pouco mais largas que o rosto.', cabelo: 'Volume no alto, repartido de lado e comprimentos abaixo do queixo.' },
  quadrado: { text: 'Testa e maxilar largos e parecidos, maxilar bem marcado.', decote: 'Decotes redondos, em V suave e golas macias.', brincos: 'Argolas, gotas e formas arredondadas.', oculos: 'Armações redondas ou ovais suavizam os ângulos.', cabelo: 'Ondas, camadas ao redor do rosto e franja leve.' },
  coracao: { text: 'Testa mais larga, queixo fino e às vezes pontudo.', decote: 'Decote canoa, redondo ou quadrado equilibram a testa.', brincos: 'Gotas e argolas mais largas embaixo.', oculos: 'Armações leves, com a parte de baixo mais marcada ou sem aro.', cabelo: 'Volume na altura do queixo; franja lateral.' },
  longo: { text: 'Bem mais comprido que largo, com a testa, as maçãs e o maxilar parecidos.', decote: 'Decote canoa, redondo e golas altas encurtam.', brincos: 'Botões, argolas e formas largas.', oculos: 'Armações altas e largas, com hastes marcadas.', cabelo: 'Franja e volume dos lados; evite muito volume no alto.' },
  diamante: { text: 'Maçãs do rosto mais largas, testa e queixo mais estreitos.', decote: 'Decotes redondos e canoa suavizam.', brincos: 'Gotas e formas mais largas embaixo.', oculos: 'Armações ovais ou gatinho, que alargam a testa.', cabelo: 'Franja e volume na testa e no queixo.' },
}

export function FaceSvg({ shape, label, children, className = 'vi-face-svg' }: { shape: FaceShape; label: string; children?: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 100 150" className={className} role="img" aria-label={label}>
      <path d="M40 104 L60 104 L60 124 L40 124 Z" fill={SKIN} />
      <path d="M8 150 Q10 124 40 120 L60 120 Q90 124 92 150 Z" fill="#b8a7d6" />
      <path d={FACE_PATHS[shape]} fill={SKIN} />
      {children}
    </svg>
  )
}

/** Meu rosto: o formato do rosto e o que ele conversa (decote, brinco, óculos, cabelo). */
export function FaceModule({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const step = stepOf(nav.id)
  const test = useAboutAnswer(v, 'rosto-teste')
  const shape = useAboutAnswer(v, 'rosto-formato')
  const prac = useAboutAnswer(v, 'rosto-pratica')
  const done = {
    aprender: !!test.a,
    testar: !!shape.a?.choice,
    praticar: Object.keys((prac.a?.data.answers ?? {}) as object).length > 0,
    conclusoes: v.traits.some((t) => t.topic === 'rosto' && t.status === 'aceita'),
  }
  const mine = shape.a?.choice && shape.a.choice !== 'nao' ? ((shape.a.data.shape as FaceShape | undefined) ?? null) : null
  return (
    <div className="flex flex-col gap-5">
      <ModuleHead title="Meu rosto" color={COLOR} step={step} done={done} text="O formato do rosto ajuda a entender por que um decote, um brinco, uns óculos ou um corte de cabelo conversam com você. Ninguém tem um formato puro: é um jeito de olhar." />
      {step === 'aprender' && <Learn />}
      {step === 'testar' && <Test v={v} test={test} shape={shape} />}
      {step === 'praticar' && (
        <>
          <p className="vi-lead m-0">Escolha e escreva por quê. Depois o app mostra o princípio: repetir a forma do rosto reforça; a forma contrária equilibra.</p>
          <ChoicePractice prac={prac} items={PRACTICE} mine={mine} mineLabel={mine ? `o rosto ${FACE_SHAPE_LABELS[mine].toLowerCase()}` : null} />
          <NextStep to="conclusoes" label="Escrever as minhas conclusões" />
        </>
      )}
      {step === 'conclusoes' && <Conclusions v={v} topic="rosto" title="Minhas conclusões sobre o meu rosto" example="Ex.: “Brincos compridos me deixam mais leve.”" />}
    </div>
  )
}

function Learn() {
  return (
    <div className="flex flex-col gap-4">
      <section className="vi-card flex flex-col gap-3">
        <VHead level={3} title="1 · Os 6 formatos" text="Compare o comprimento com a largura e veja onde o rosto é mais largo: testa, maçãs ou maxilar." />
        <ul className="vi-shapes">
          {FACE_SHAPES.map((k) => (
            <li key={k}>
              <FaceSvg shape={k} label={FACE_SHAPE_LABELS[k]} />
              <b>{FACE_SHAPE_LABELS[k]}</b>
              <small>{FACE_TIPS[k].text}</small>
            </li>
          ))}
        </ul>
      </section>
      <section className="vi-card flex flex-col gap-3">
        <VHead level={3} title="O que o formato conversa" />
        <div className="vi-learn-grid">
          <article className="vi-learn">
            <b>Repetir ou contrastar</b>
            <p className="m-0">Uma forma igual à do rosto (argola redonda num rosto redondo) reforça o formato. A forma contrária (brinco comprido num rosto redondo) equilibra. Nenhuma é proibida: depende do que você quer.</p>
          </article>
          <article className="vi-learn">
            <b>Decote</b>
            <p className="m-0">O decote é uma moldura logo abaixo do rosto. Em V, ele alonga; redondo, canoa e golas altas alargam e encurtam.</p>
          </article>
          <article className="vi-learn">
            <b>Brincos e óculos</b>
            <p className="m-0">Estão colados no rosto, então o efeito é forte. Linhas verticais alongam, formas largas alargam, ângulos marcam e curvas suavizam.</p>
          </article>
          <article className="vi-learn">
            <b>Cabelo</b>
            <p className="m-0">Volume onde o rosto é mais estreito equilibra; volume onde ele já é largo reforça. A franja encurta um rosto longo.</p>
          </article>
        </div>
      </section>
      <NextStep to="testar" label="Testar com a minha foto" />
    </div>
  )
}

const QUESTIONS: { key: keyof FaceAnswers & string; q: string; hint?: string; opts: { value: string; label: string }[] }[] = [
  { key: 'comprimento', q: 'Comparando o comprimento com a largura, o rosto é…', hint: 'Prenda o cabelo e olhe de frente.', opts: [{ value: 'longo', label: 'bem mais comprido' }, { value: 'um-pouco', label: 'um pouco mais comprido' }, { value: 'parecido', label: 'quase igual' }] },
  { key: 'maxilar', q: 'O maxilar e o queixo são…', opts: [{ value: 'angular', label: 'marcados, retos' }, { value: 'suave', label: 'arredondados' }, { value: 'fino', label: 'estreitos, queixo fino' }] },
  { key: 'largo', q: 'Onde o rosto é mais largo?', opts: [{ value: 'testa', label: 'na testa' }, { value: 'macas', label: 'nas maçãs' }, { value: 'maxilar', label: 'no maxilar' }, { value: 'igual', label: 'tudo parecido' }] },
]

function Test({ v, test, shape }: { v: Visual; test: ReturnType<typeof useAboutAnswer>; shape: ReturnType<typeof useAboutAnswer> }) {
  const colorPhoto = (v.answers.find((a) => a.question === 'coloracao-foto')?.data.photo as string | null | undefined) ?? null
  const saved = (test.a?.data ?? {}) as { photo?: string | null; answers?: FaceAnswers }
  const photo = saved.photo ?? null
  const [outline, setOutline] = useState<FaceShape>('oval')
  const [size, setSize] = useState(70)
  const [top, setTop] = useState(12)
  const [ans, setAns] = useState<FaceAnswers>(saved.answers ?? {})
  const guess = faceShapeFrom(saved.answers ?? {})
  const status = shape.a?.data.shape === guess ? (shape.a?.choice ?? null) : null
  return (
    <div className="flex flex-col gap-4">
      <section className="vi-card flex flex-col gap-3" aria-label="Contorno sobre a foto">
        <VHead level={3} title="2 · Contorno sobre a sua foto" text="Uma foto de frente, com o cabelo preso e o rosto reto. Depois, ponha cada contorno por cima e veja qual acompanha mais. A foto fica só na sua conta." />
        <div className="flex flex-wrap items-center gap-2">
          <OnePhoto value={photo} onChange={(p) => test.save({ data: { photo: p } })} label="Enviar foto do rosto" />
          {!photo && colorPhoto && (
            <Button size="sm" variant="secondary" onClick={() => test.save({ data: { photo: colorPhoto } })}>
              Usar a foto da Coloração
            </Button>
          )}
        </div>
        {photo && (
          <div className="vi-face-test">
            <div className="vi-face-photo">
              <img src={photo} alt="Sua foto" />
              <svg viewBox="0 0 100 120" aria-hidden style={{ width: `${size}%`, top: `${top}%` }}>
                <path d={FACE_PATHS[outline]} />
              </svg>
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Contorno">
                {FACE_SHAPES.map((k) => (
                  <button key={k} type="button" className="vi-chip-btn" aria-pressed={outline === k} onClick={() => setOutline(k)}>
                    {FACE_SHAPE_LABELS[k]}
                  </button>
                ))}
              </div>
              <label className="vi-range">
                Tamanho do contorno
                <input type="range" min={30} max={100} value={size} onChange={(e) => setSize(Number(e.target.value))} />
              </label>
              <label className="vi-range">
                Altura do contorno
                <input type="range" min={0} max={40} value={top} onChange={(e) => setTop(Number(e.target.value))} />
              </label>
              <small className="text-muted">Dica: ajuste o tamanho até o contorno encostar na testa e no queixo, e veja se as laterais acompanham.</small>
            </div>
          </div>
        )}
      </section>
      <section className="vi-card flex flex-col gap-3" aria-label="Perguntas do rosto">
        <VHead level={3} title="Três perguntas" text="Com ou sem foto, olhando no espelho." />
        <ChipQuiz questions={QUESTIONS} value={ans} onChange={setAns} />
        <div>
          <Button onClick={() => test.save({ data: { answers: ans } })} disabled={!ans.comprimento || !ans.maxilar}>
            Ver o formato que lembra
          </Button>
        </div>
      </section>
      {test.a?.data.answers !== undefined && (
        <section className="vi-card flex flex-col gap-3" aria-label="O formato que as respostas lembram">
          {guess ? (
            <div className="vi-shape-guess">
              <FaceSvg shape={guess} label={FACE_SHAPE_LABELS[guess]} />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="m-0">
                  Suas respostas lembram o rosto <b>{FACE_SHAPE_LABELS[guess]}</b>: {FACE_TIPS[guess].text.toLowerCase()} Faz sentido quando você olha a foto e o espelho?
                </p>
                <ul className="vi-face-tips">
                  <li>
                    <b>Decote:</b> {FACE_TIPS[guess].decote}
                  </li>
                  <li>
                    <b>Brincos:</b> {FACE_TIPS[guess].brincos}
                  </li>
                  <li>
                    <b>Óculos:</b> {FACE_TIPS[guess].oculos}
                  </li>
                  <li>
                    <b>Cabelo:</b> {FACE_TIPS[guess].cabelo}
                  </li>
                </ul>
                <HypothesisButtons value={status} onPick={(c) => shape.save({ choice: c, data: { shape: guess } })} label="Esta hipótese faz sentido?" />
              </div>
            </div>
          ) : (
            <p className="m-0">Para sugerir um formato, preciso do comprimento e do maxilar.</p>
          )}
          {status === 'nao' && <p className="vi-note">Tudo bem: o que vale é o que você vê. Os exercícios de Praticar ajudam a olhar sem depender de um formato.</p>}
          <NextStep to="praticar" label="Praticar" />
        </section>
      )}
    </div>
  )
}

const Earrings = ({ kind }: { kind: 'argola' | 'longo' | 'gota' }) =>
  kind === 'argola' ? (
    <g fill="none" stroke="#c9a227" strokeWidth="2.5">
      <circle cx="12" cy="76" r="8" />
      <circle cx="88" cy="76" r="8" />
    </g>
  ) : kind === 'longo' ? (
    <g stroke="#c9a227" strokeWidth="2.5">
      <line x1="12" y1="68" x2="12" y2="96" />
      <line x1="88" y1="68" x2="88" y2="96" />
    </g>
  ) : (
    <g fill="#c9a227">
      <path d="M12 70 Q20 84 12 90 Q4 84 12 70 Z" />
      <path d="M88 70 Q96 84 88 90 Q80 84 88 70 Z" />
    </g>
  )
const Glasses = ({ kind }: { kind: 'quadrada' | 'redonda' }) => (
  <g fill="none" stroke="#2a2540" strokeWidth="2.5">
    {kind === 'quadrada' ? (
      <>
        <rect x="22" y="48" width="22" height="16" rx="2" />
        <rect x="56" y="48" width="22" height="16" rx="2" />
      </>
    ) : (
      <>
        <circle cx="33" cy="56" r="10" />
        <circle cx="67" cy="56" r="10" />
      </>
    )}
    <line x1="44" y1="55" x2="56" y2="55" />
  </g>
)
const Neck = ({ kind }: { kind: 'v' | 'canoa' }) => (kind === 'v' ? <path d="M38 120 L62 120 L50 144 Z" fill={SKIN} /> : <path d="M24 122 Q50 132 76 122 L76 120 L24 120 Z" fill={SKIN} />)
const Hair = () => <path d="M14 40 Q14 6 50 6 Q86 6 86 40 Q80 22 50 20 Q20 22 14 40 Z" fill={HAIR} />

const PRACTICE: PracticeItem[] = [
  {
    id: 'brincos',
    q: 'Num rosto redondo, qual brinco alonga mais?',
    options: [
      { key: 'a', label: 'Argola redonda', text: 'repete as curvas do rosto', pic: <FaceSvg shape="redondo" label="Rosto redondo com argolas"><Hair /><Earrings kind="argola" /></FaceSvg> },
      { key: 'b', label: 'Brinco comprido', text: 'uma linha vertical', pic: <FaceSvg shape="redondo" label="Rosto redondo com brincos compridos"><Hair /><Earrings kind="longo" /></FaceSvg> },
    ],
    principle: 'A linha vertical do brinco comprido leva o olhar para baixo e alonga um rosto redondo; a argola redonda repete a curva e reforça a largura. Num rosto longo, é o contrário: a argola equilibra.',
    best: { redondo: 'b', longo: 'a', quadrado: 'a', coracao: 'a', diamante: 'a' },
  },
  {
    id: 'oculos',
    q: 'Num rosto quadrado, qual armação suaviza mais?',
    options: [
      { key: 'a', label: 'Armação quadrada', text: 'repete os ângulos', pic: <FaceSvg shape="quadrado" label="Rosto quadrado com óculos quadrados"><Hair /><Glasses kind="quadrada" /></FaceSvg> },
      { key: 'b', label: 'Armação redonda', text: 'curvas contra os ângulos', pic: <FaceSvg shape="quadrado" label="Rosto quadrado com óculos redondos"><Hair /><Glasses kind="redonda" /></FaceSvg> },
    ],
    principle: 'A armação redonda contrasta com o maxilar marcado e suaviza; a quadrada repete os ângulos e deixa o rosto mais forte (o que também pode ser o que você quer). Num rosto redondo, a armação reta é a que equilibra.',
    best: { quadrado: 'b', redondo: 'a', longo: 'a', coracao: 'b', diamante: 'b' },
  },
  {
    id: 'decote',
    q: 'Num rosto longo, qual decote equilibra mais?',
    options: [
      { key: 'a', label: 'Decote em V', text: 'outra linha vertical', pic: <FaceSvg shape="longo" label="Rosto longo com decote em V"><Hair /><Neck kind="v" /></FaceSvg> },
      { key: 'b', label: 'Decote canoa', text: 'uma linha horizontal', pic: <FaceSvg shape="longo" label="Rosto longo com decote canoa"><Hair /><Neck kind="canoa" /></FaceSvg> },
    ],
    principle: 'O decote é a moldura do rosto. O V cria mais uma linha vertical e alonga ainda mais; o canoa abre na horizontal e equilibra um rosto longo. Em rostos redondos e quadrados, o V é o que costuma alongar.',
    best: { longo: 'b', redondo: 'a', quadrado: 'a', diamante: 'b', coracao: 'b' },
  },
]
