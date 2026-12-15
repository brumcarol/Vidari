import { useMemo, useState, type CSSProperties } from 'react'
import { Check, RotateCcw, X } from 'lucide-react'
import { Button, SelectField } from '@/design-system/components'
import { useInsert } from '@/data/hooks'
import { COLOR_ITEMS, colorAxes, compareWithSeason, SEASON_KEYS, seasonOf, type Axes, type ColorPick } from '@/domain/aboutMe'
import { colorName, inkOn } from '@/domain/visual'
import { cn } from '@/lib/cn'
import { Photo } from '../explore/PhotoField'
import { AxisBar, Conclusions, ModuleHead, NextStep, OnePhoto, stepOf, useAboutAnswer } from './AboutMe'
import { Empty, useVisualNav, VHead } from './parts'
import { colorItem } from './palettes'
import { SEASONS, seasonByKey, type Season } from './content/seasons'
import type { Visual } from './useVisual'

const COLOR = '#e07a5f'
const DISCLAIMER = 'É uma hipótese, não um diagnóstico: luz, câmera, maquiagem e a cor da parede mudam o resultado. Você pode refazer quando quiser, e a análise com uma profissional continua sendo a mais confiável.'

/** Minha coloração: aprender, testar com a própria foto, praticar com a paleta e escrever as conclusões. */
export function ColoringModule({ v }: { v: Visual }) {
  const nav = useVisualNav()
  const step = stepOf(nav.id)
  const photo = useAboutAnswer(v, 'coloracao-foto')
  const test = useAboutAnswer(v, 'coloracao-teste')
  const result = useAboutAnswer(v, 'coloracao-resultado')
  const practice = useAboutAnswer(v, 'coloracao-pratica')
  const picks = (test.a?.data.picks ?? {}) as Record<string, ColorPick>
  const photoRef = (photo.a?.data.photo as string | null | undefined) ?? null
  const done = {
    aprender: !!test.a,
    testar: COLOR_ITEMS.every((it) => picks[it.id]),
    praticar: Object.keys((practice.a?.data.marks ?? {}) as object).length > 0,
    conclusoes: v.traits.some((t) => t.topic === 'coloracao' && t.status === 'aceita'),
  }
  return (
    <div className="flex flex-col gap-5">
      <ModuleHead title="Minha coloração" color={COLOR} step={step} done={done} text="Um teste guiado, feito por você, com a sua foto: o app mostra o seu rosto com cores em volta (como os tecidos de uma análise de verdade) e você escolhe o que fica melhor." />
      {step === 'aprender' && <Learn />}
      {step === 'testar' && <Test v={v} photoRef={photoRef} onPhoto={(p) => photo.save({ data: { photo: p } })} picks={picks} onPicks={(p) => test.save({ data: { picks: p } })} result={result} />}
      {step === 'praticar' && <Practice photoRef={photoRef} picks={picks} saved={result.a?.data.season as string | undefined} practice={practice} />}
      {step === 'conclusoes' && (
        <>
          <Conclusions v={v} topic="coloracao" title="Minhas conclusões sobre cores" example="Ex.: “Off-white e dourado perto do rosto me deixam com mais luz.”" />
          <p className="vi-note">{DISCLAIMER}</p>
        </>
      )}
    </div>
  )
}

function Learn() {
  const cards = [
    { t: 'Temperatura', d: 'Se a pele conversa melhor com cores de fundo amarelado (quentes: pêssego, dourado, caramelo) ou de fundo azulado (frias: rosa frio, prata, azul).', g: 'linear-gradient(90deg,#e8956b,#d9c2a5,#c0c4cc,#d1679a)' },
    { t: 'Intensidade', d: 'Se você fica melhor com cores puras e vivas ou com cores suaves, acinzentadas, “empoeiradas”.', g: 'linear-gradient(90deg,#9c8a9e,#b88aa0,#c2185b)' },
    { t: 'Profundidade', d: 'Se as cores claras ou as escuras deixam o rosto mais luminoso. Tem muito a ver com a cor dos olhos e do cabelo natural.', g: 'linear-gradient(90deg,#f5f0e6,#a88b6a,#3a2a22)' },
    { t: 'Contraste pessoal', d: 'A diferença entre pele, cabelo e olhos. Muito contraste pede combinações mais marcadas; pouco contraste pede combinações tom sobre tom.', g: 'linear-gradient(90deg,#d9c2a5,#c8a77e,#111111,#ffffff)' },
  ]
  return (
    <div className="flex flex-col gap-4">
      <section className="vi-card flex flex-col gap-3">
        <VHead level={3} title="1 · As 4 coisas que a coloração olha" text="A cor certa perto do rosto ilumina, suaviza olheiras e deixa a pele uniforme. A cor menos favorável marca sombras, deixa a pele acinzentada ou amarelada, ou “aparece” mais do que você." />
        <div className="vi-learn-grid">
          {cards.map((c) => (
            <article key={c.t} className="vi-learn">
              <span className="vi-learn-bar" style={{ background: c.g }} aria-hidden />
              <b>{c.t}</b>
              <p className="m-0">{c.d}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="vi-card flex flex-col gap-3">
        <VHead level={3} title="As 12 estações" text="Cada estação junta temperatura, intensidade e profundidade. A primavera é quente e clara, o verão é frio e suave, o outono é quente e profundo, o inverno é frio e intenso; cada uma tem 3 variações." />
        <div className="vi-seasons">
          {(['Primavera', 'Verão', 'Outono', 'Inverno'] as const).map((f) => (
            <div key={f} className="vi-season-col">
              <b>{f}</b>
              {SEASON_KEYS.map((k) => SEASONS[k])
                .filter((s) => s.family === f)
                .map((s) => (
                  <div key={s.key} className="vi-season-mini">
                    <span className="vi-mini-strip" aria-hidden>
                      {s.best.slice(0, 6).map((c, i) => (
                        <i key={i} style={{ background: c }} />
                      ))}
                    </span>
                    <small>{s.name}</small>
                  </div>
                ))}
            </div>
          ))}
        </div>
      </section>
      <section className="vi-card flex flex-col gap-2">
        <VHead level={3} title="Como o teste funciona" />
        <ol className="vi-howto">
          <li>Uma foto do rosto com luz do dia, perto da janela, sem maquiagem e com o cabelo preso.</li>
          <li>5 perguntas rápidas sobre a sua pele, os olhos e o contraste.</li>
          <li>6 comparações: a sua foto com uma cor em volta de cada lado. Você escolhe a que deixa o rosto com mais luz.</li>
          <li>No fim, uma estação provável, a paleta dela e uma comparação com as cores que você já usa.</li>
        </ol>
        <p className="vi-note">{DISCLAIMER}</p>
      </section>
      <NextStep to="testar" label="Ir para o teste" />
    </div>
  )
}

/** A foto dela no meio, com a cor em volta (como o tecido na análise). */
function Drape({ hex, photo, label, size = 'md' }: { hex: string; photo: string | null; label: string; size?: 'sm' | 'md' }) {
  return (
    <span className={cn('vi-drape', size === 'sm' && 'is-sm')} style={{ background: hex }} role="img" aria-label={`${label} em volta do rosto`}>
      <span className="vi-drape-face">{photo ? <Photo src={photo} alt="" className="vi-drape-img" fallback={<span className="vi-drape-empty">Sua foto</span>} /> : <span className="vi-drape-empty">Sua foto</span>}</span>
    </span>
  )
}

function Test({ v, photoRef, onPhoto, picks, onPicks, result }: { v: Visual; photoRef: string | null; onPhoto: (p: string | null) => void; picks: Record<string, ColorPick>; onPicks: (p: Record<string, ColorPick>) => void; result: ReturnType<typeof useAboutAnswer> }) {
  const questions = COLOR_ITEMS.filter((i) => i.kind === 'pergunta')
  const drapes = COLOR_ITEMS.filter((i) => i.kind === 'tecido')
  const firstOpen = drapes.findIndex((d) => !picks[d.id])
  const [at, setAt] = useState(firstOpen < 0 ? drapes.length : firstOpen)
  const pick = (id: string, p: ColorPick) => onPicks({ ...picks, [id]: p })
  const pickDrape = (p: ColorPick) => {
    const cur = drapes[at]
    if (!cur) return
    pick(cur.id, p)
    setAt(at + 1)
  }
  const axes = colorAxes(picks)
  const allDone = COLOR_ITEMS.every((it) => picks[it.id])
  const d = drapes[at]
  return (
    <div className="flex flex-col gap-4">
      <section className="vi-card flex flex-col gap-3" aria-label="Sua foto">
        <VHead level={3} title="1 · Sua foto" text="Luz do dia, perto da janela, sem maquiagem e com o cabelo preso. Fica só na sua conta. Sem foto, dá para fazer olhando no espelho com roupas dessas cores." />
        <div className="flex flex-wrap items-center gap-4">
          <Drape hex="#e9e4ef" photo={photoRef} label="Fundo neutro" size="sm" />
          <OnePhoto value={photoRef} onChange={onPhoto} label="Enviar uma foto do rosto" />
        </div>
      </section>
      <section className="vi-card flex flex-col gap-3" aria-label="Perguntas rápidas">
        <VHead level={3} title="2 · Perguntas rápidas" />
        <ul className="vi-quiz">
          {questions.map((q) => (
            <li key={q.id}>
              <div className="min-w-0 flex-1">
                <b>{q.q}</b>
                {q.hint && <small>{q.hint}</small>}
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={q.q}>
                {(['a', 'b', 'igual'] as const).map((k) => (
                  <button key={k} type="button" className="vi-chip-btn" aria-pressed={picks[q.id] === k} onClick={() => pick(q.id, k)}>
                    {k === 'igual' ? 'Não sei' : q[k].label}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="vi-card flex flex-col gap-3" aria-label="Teste dos tecidos">
        <VHead level={3} title="3 · Teste dos tecidos" text={at < drapes.length ? `${at + 1} de ${drapes.length} · Olhe para o rosto, não para a cor: qual deixa a pele mais uniforme e os olhos mais vivos?` : 'As 6 comparações estão respondidas. Dá para voltar e mudar qualquer uma.'} />
        {d ? (
          <>
            <p className="vi-drape-q">{d.q}</p>
            <div className="vi-drape-pair">
              {(['a', 'b'] as const).map((k) => (
                <div key={k} className="vi-drape-side">
                  <Drape hex={d[k].hex!} photo={photoRef} label={d[k].label} />
                  <b>{d[k].label}</b>
                  <Button size="sm" variant={picks[d.id] === k ? 'primary' : 'secondary'} onClick={() => pickDrape(k)}>
                    Esta fica melhor
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => pickDrape('igual')}>
                Não vejo diferença
              </Button>
              {at > 0 && (
                <Button size="sm" variant="ghost" onClick={() => setAt(at - 1)}>
                  Voltar
                </Button>
              )}
            </div>
          </>
        ) : (
          <ul className="vi-drape-done">
            {drapes.map((x, i) => (
              <li key={x.id}>
                <button type="button" className="vi-chip-btn" onClick={() => setAt(i)}>
                  {x.q.replace('?', '')}: <b>{picks[x.id] === 'igual' ? 'sem diferença' : picks[x.id] ? x[picks[x.id] as 'a' | 'b'].label : '—'}</b>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {allDone ? <Result v={v} axes={axes} result={result} onRedo={() => (onPicks({}), setAt(0))} /> : <p className="vi-note">O resultado aparece quando as 5 perguntas e as 6 comparações estiverem respondidas (pode ser “Não sei” ou “Não vejo diferença”).</p>}
    </div>
  )
}

/** A posição do eixo (−1 a 1) na barra (0 a 1). */
const toPos = (x: number) => (x + 1) / 2

function Result({ v, axes, result, onRedo }: { v: Visual; axes: Axes; result: ReturnType<typeof useAboutAnswer>; onRedo: () => void }) {
  const key = seasonOf(axes)
  const s = seasonByKey(key)
  const status = result.a?.data.season === key ? (result.a?.choice ?? null) : null
  const decide = (choice: 'faz-sentido' | 'nao-e') => result.save({ choice, data: { season: key, axes } })
  return (
    <section className="vi-card vi-result flex flex-col gap-4" aria-label="Resultado">
      <VHead level={3} title="4 · Resultado" />
      {!s ? (
        <p className="m-0">As respostas ficaram muito no meio: ainda não dá para dizer uma estação. Tente refazer com outra luz, ou com roupas de verdade na frente do espelho.</p>
      ) : (
        <>
          <p className="vi-result-name">
            Estação provável: <b>{s.name}</b>
          </p>
          <p className="m-0">{s.text}</p>
        </>
      )}
      <div className="vi-axes">
        <AxisBar title="Temperatura" left="quente" right="fria" pos={toPos(-axes.t)} gradient="linear-gradient(90deg,#e07a5f,#d9c2a5,#3a7bd5)" />
        <AxisBar title="Intensidade" left="suave" right="viva" pos={toPos(axes.c)} gradient="linear-gradient(90deg,#b8a99a,#c0392b)" />
        <AxisBar title="Profundidade" left="clara" right="escura" pos={toPos(axes.d)} gradient="linear-gradient(90deg,#f5f0e6,#3a2a22)" />
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Esta hipótese faz sentido?">
        {s && (
          <>
            <button type="button" className={cn('vi-hyp-btn', status === 'faz-sentido' && 'is-yes')} aria-pressed={status === 'faz-sentido'} onClick={() => decide('faz-sentido')}>
              <Check aria-hidden /> Faz sentido
            </button>
            <button type="button" className={cn('vi-hyp-btn', status === 'nao-e' && 'is-yes')} aria-pressed={status === 'nao-e'} onClick={() => decide('nao-e')}>
              <X aria-hidden /> Não é
            </button>
          </>
        )}
        <button type="button" className="vi-hyp-btn" onClick={() => window.confirm('Refazer o teste? As respostas das perguntas e dos tecidos voltam para o começo.') && onRedo()}>
          <RotateCcw aria-hidden /> Refazer o teste
        </button>
      </div>
      {status === 'nao-e' && <p className="vi-note">Tudo bem. Em Praticar você pode testar a paleta de outra estação com a sua foto e ver qual ilumina mais.</p>}
      {s && <SeasonPalette s={s} />}
      {s && <CompareMine v={v} s={s} />}
      <p className="vi-note">{DISCLAIMER}</p>
      <NextStep to="praticar" label="Praticar com a paleta" />
    </section>
  )
}

function Dots({ colors, label }: { colors: string[]; label: string }) {
  return (
    <ul className="vi-dots" aria-label={label}>
      {colors.map((c, i) => (
        <li key={i} style={{ background: c, color: inkOn(c) }} title={colorName(c)}>
          <span className="sr-only">{colorName(c)}</span>
        </li>
      ))}
    </ul>
  )
}

function SeasonPalette({ s }: { s: Season }) {
  return (
    <div className="vi-season-pal">
      <div>
        <span className="vi-label">Melhores cores</span>
        <Dots colors={s.best} label={`Melhores cores de ${s.name}`} />
      </div>
      <div className="vi-season-row">
        <div>
          <span className="vi-label">Neutros</span>
          <Dots colors={s.neutrals} label="Neutros" />
        </div>
        <div>
          <span className="vi-label">Maquiagem</span>
          <Dots colors={s.makeup} label="Maquiagem" />
        </div>
        <div>
          <span className="vi-label">Metais</span>
          <p className="m-0">{s.metals}</p>
        </div>
        <div>
          <span className="vi-label">Cabelo</span>
          <p className="m-0">{s.hair}</p>
        </div>
      </div>
    </div>
  )
}

function CompareMine({ v, s }: { v: Visual; s: Season }) {
  const mine = useMemo(() => v.palettes.filter((p) => !p.archived && !p.tags.includes('coloração')).flatMap((p) => p.colors.map((c) => c.hex)), [v.palettes])
  const cmp = useMemo(() => compareWithSeason(mine, s), [mine, s])
  return (
    <div className="flex flex-col gap-2">
      <VHead level={3} title="Comparando com o que você já tem" text="Lê as cores das suas paletas. Usar com cuidado nunca é proibido: dá para usar longe do rosto (calça, sapato, bolsa) ou com uma cor da paleta perto do rosto." />
      {mine.length === 0 ? (
        <Empty>Você ainda não tem paletas. Crie uma em Biblioteca › Paletas para comparar.</Empty>
      ) : (
        <div className="vi-cmp">
          <article className="vi-cmp-col is-keep">
            <b>Continuar usando</b>
            <small>Já está nas suas paletas e conversa com a estação.</small>
            {cmp.keep.length ? <Dots colors={cmp.keep.slice(0, 12)} label="Continuar usando" /> : <small>Nenhuma por enquanto.</small>}
          </article>
          <article className="vi-cmp-col is-start">
            <b>Começar a usar</b>
            <small>Da paleta da estação e ainda não aparece no que você tem.</small>
            {cmp.start.length ? <Dots colors={cmp.start.slice(0, 12)} label="Começar a usar" /> : <small>Você já usa todas.</small>}
          </article>
          <article className="vi-cmp-col is-careful">
            <b>Usar com cuidado</b>
            <small>Aparece no que você tem, mas fica longe da estação. {s.carefulText}</small>
            {cmp.careful.length ? <Dots colors={cmp.careful.slice(0, 12)} label="Usar com cuidado" /> : <small>Nenhuma.</small>}
          </article>
        </div>
      )}
    </div>
  )
}

type Mark = 'sim' | 'nao'
function Practice({ photoRef, picks, saved, practice }: { photoRef: string | null; picks: Record<string, ColorPick>; saved?: string; practice: ReturnType<typeof useAboutAnswer> }) {
  const guess = seasonOf(colorAxes(picks))
  const [seasonKey, setSeasonKey] = useState<string>((practice.a?.data.season as string | undefined) ?? saved ?? guess ?? 'outono-suave')
  const s = seasonByKey(seasonKey) ?? SEASONS['outono-suave']
  const marks = (practice.a?.data.marks ?? {}) as Record<string, Mark>
  const colors = [...s.best, ...s.neutrals]
  const [picked, setCur] = useState<string>(colors[0]!)
  const cur = colors.includes(picked) ? picked : colors[0]!
  const insert = useInsert('visual_palettes')
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const mark = (hex: string, m: Mark) => {
    practice.save({ data: { season: s.key, marks: { ...marks, [hex]: marks[hex] === m ? undefined : m } } })
    const next = colors.find((c) => !marks[c] && c !== hex)
    if (next) setCur(next)
  }
  const yes = colors.filter((c) => marks[c] === 'sim')
  const savePalette = () => {
    insert.mutate({ name: `Minha coloração · ${s.name}`.slice(0, 120), colors: yes.slice(0, 40).map((c, i) => colorItem(c, i === 0 ? 'principal' : 'apoio')), notes: 'As cores que me iluminaram no teste com a minha foto (Sobre mim › Minha coloração).', tags: ['coloração'], favorite: false, archived: false, position: Date.now() })
    setSavedMsg('Paleta guardada em Biblioteca › Paletas.')
  }
  return (
    <div className="flex flex-col gap-4">
      <section className="vi-card flex flex-col gap-3">
        <VHead level={3} title="Testar cada cor com a sua foto" text="Toque numa cor para ver ao lado do rosto e diga se ela ilumina. A sua paleta é feita só das cores que você marcar." />
        <div className="max-w-xs">
          <SelectField label="Paleta da estação" value={s.key} onChange={(e) => setSeasonKey(e.target.value)} options={SEASON_KEYS.map((k) => ({ value: k, label: `${SEASONS[k].name}${k === guess ? ' (resultado do teste)' : ''}` }))} />
        </div>
        <div className="vi-practice">
          <div className="vi-drape-side">
            <Drape hex={cur} photo={photoRef} label={colorName(cur)} />
            <b>{colorName(cur)}</b>
            <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={`${colorName(cur)} perto do rosto`}>
              <button type="button" className={cn('vi-hyp-btn', marks[cur] === 'sim' && 'is-yes')} aria-pressed={marks[cur] === 'sim'} onClick={() => mark(cur, 'sim')}>
                <Check aria-hidden /> Me ilumina
              </button>
              <button type="button" className={cn('vi-hyp-btn', marks[cur] === 'nao' && 'is-yes')} aria-pressed={marks[cur] === 'nao'} onClick={() => mark(cur, 'nao')}>
                <X aria-hidden /> Não perto do rosto
              </button>
            </div>
          </div>
          <ul className="vi-practice-grid" aria-label="Cores da paleta">
            {colors.map((c) => (
              <li key={c}>
                <button type="button" className={cn('vi-practice-dot', cur === c && 'is-cur', marks[c] && `is-${marks[c]}`)} style={{ background: c, color: inkOn(c) } as CSSProperties} aria-label={`${colorName(c)}${marks[c] === 'sim' ? ', me ilumina' : marks[c] === 'nao' ? ', não perto do rosto' : ''}`} aria-pressed={cur === c} onClick={() => setCur(c)}>
                  {marks[c] === 'sim' ? <Check aria-hidden /> : marks[c] === 'nao' ? <X aria-hidden /> : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={savePalette} disabled={!yes.length}>
            Salvar como paleta ({yes.length} {yes.length === 1 ? 'cor' : 'cores'})
          </Button>
          {savedMsg && (
            <p className="m-0 text-sm" role="status">
              {savedMsg}
            </p>
          )}
        </div>
      </section>
      <NextStep to="conclusoes" label="Escrever as minhas conclusões" />
    </div>
  )
}
