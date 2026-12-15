import { useState, type CSSProperties } from 'react'
import { Button } from '@/design-system/components'
import { useInsert } from '@/data/hooks'
import { colorName, contrastRatio, harmony, HARMONY_LABELS, hexToHsl, hslToHex, inkOn, lightnessScale, saturationScale, temperature, TEMPERATURE_LABELS, type Harmony } from '@/domain/visual'
import { cn } from '@/lib/cn'
import { Art } from './Art'
import { ATLAS, ATLAS_DISCLAIMER, type AtlasDemo } from './content/atlas'
import { ColorPick, PaletteStrip, useVisualNav } from './parts'
import { newPalette } from './palettes'
import type { Visual } from './useVisual'

/** Atlas de cores: cada ideia com um exemplo que dá para mexer; o resultado vira paleta. */
export function AtlasPart({ v }: { v: Visual }) {
  const [lesson, setLesson] = useState<AtlasDemo>('roda')
  const [base, setBase] = useState('#b5838d')
  const [second, setSecond] = useState('#1f3a5f')
  const [kind, setKind] = useState<Harmony>('triade')
  const nav = useVisualNav()
  const ins = useInsert('visual_palettes')
  const l = ATLAS.find((x) => x.key === lesson)!
  const demoColors = colorsOf(lesson, base, second, kind)
  const savePalette = () => nav.go('biblioteca', { aba: 'paletas', id: ins.mutate({ ...newPalette(v.palettes.length, demoColors), name: `${l.title} · ${colorName(base)}` }) })
  return (
    <div className="vi-atlas">
      <p className="vi-note" role="note">
        {ATLAS_DISCLAIMER}
      </p>
      <div className="vi-atlas-grid">
        <nav className="vi-atlas-side" aria-label="Lições do Atlas">
          {ATLAS.map((x, i) => (
            <button key={x.key} type="button" aria-current={x.key === lesson ? 'true' : undefined} onClick={() => setLesson(x.key)}>
              <span className="vi-atlas-n">{i + 1}</span>
              {x.title}
            </button>
          ))}
        </nav>
        <section className="vi-card">
          <h3 className="vi-h2">{l.title}</h3>
          <p className="vi-lead">{l.text}</p>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold">Cor base</span>
            <ColorPick value={base} onChange={setBase} label="Cor base" />
            <small className="text-muted">
              {colorName(base)} · {TEMPERATURE_LABELS[temperature(base)].toLowerCase()}
            </small>
          </div>
          <div className="vi-demo">
            {lesson === 'roda' && <Wheel value={base} onPick={setBase} marks={[base]} />}
            {lesson === 'temperatura' && (
              <div className="vi-demo-row">
                <figure>
                  <Art art={{ k: 'light', s: 'quente' }} label="Luz quente" />
                  <figcaption>Quente: aproxima e aquece</figcaption>
                </figure>
                <figure>
                  <Art art={{ k: 'light', s: 'fria' }} label="Luz fria" />
                  <figcaption>Fria: afasta e acalma</figcaption>
                </figure>
                <figure>
                  <PaletteStrip colors={['#e07a5f', '#c9a227', '#f28c5b', '#c0392b']} className="vi-demo-strip" />
                  <figcaption>Quentes</figcaption>
                </figure>
                <figure>
                  <PaletteStrip colors={['#1f3a5f', '#2a9d8f', '#6a4c93', '#a8c8ec']} className="vi-demo-strip" />
                  <figcaption>Frias</figcaption>
                </figure>
              </div>
            )}
            {(lesson === 'complementar' || lesson === 'analogas' || lesson === 'monocromatica' || lesson === 'harmonia') && (
              <div className="vi-demo-row">
                <Wheel value={base} onPick={setBase} marks={demoColors} />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  {lesson === 'harmonia' && (
                    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Harmonia">
                      {(['complementar', 'analogas', 'triade', 'complementar-dividida', 'tetrade', 'monocromatica'] as Harmony[]).map((h) => (
                        <button key={h} type="button" role="radio" aria-checked={kind === h} className="chip" onClick={() => setKind(h)}>
                          {HARMONY_LABELS[h]}
                        </button>
                      ))}
                    </div>
                  )}
                  <PaletteStrip colors={demoColors} labels className="vi-demo-strip is-tall" />
                  <p className="m-0 text-sm text-muted">{demoColors.map(colorName).join(' · ')}</p>
                </div>
              </div>
            )}
            {lesson === 'contraste' && (
              <div className="vi-demo-row">
                <div className="flex flex-col gap-2">
                  <span className="text-sm font-semibold">Segunda cor</span>
                  <ColorPick value={second} onChange={setSecond} label="Segunda cor" />
                </div>
                <div className="vi-contrast" style={{ background: base, color: second } as CSSProperties}>
                  <b>Aa</b>
                  <span>
                    Contraste {contrastRatio(base, second)} : 1 — {contrastRatio(base, second) >= 7 ? 'alto' : contrastRatio(base, second) >= 3 ? 'médio' : 'baixo'}
                  </span>
                </div>
              </div>
            )}
            {lesson === 'saturacao' && <Scale colors={saturationScale(base)} left="apagada" right="viva" onPick={setBase} />}
            {lesson === 'luminosidade' && <Scale colors={lightnessScale(base)} left="escura" right="clara" onPick={setBase} />}
            {lesson === 'intensidade' && (
              <div className="vi-demo-row">
                {[10, 50, 100].map((pct) => (
                  <figure key={pct}>
                    <div className="vi-intensity" style={{ background: `linear-gradient(90deg, ${base} 0 ${pct}%, #efe8dc ${pct}% 100%)` }} />
                    <figcaption>{pct === 10 ? 'Detalhe' : pct === 50 ? 'Metade' : 'Tudo'}</figcaption>
                  </figure>
                ))}
              </div>
            )}
          </div>
          <p className="vi-tip">💡 {l.tip}</p>
          <Button size="sm" variant="secondary" className="self-start" onClick={savePalette}>
            Salvar estas cores como paleta
          </Button>
        </section>
      </div>
    </div>
  )
}

function colorsOf(l: AtlasDemo, base: string, second: string, kind: Harmony): string[] {
  switch (l) {
    case 'complementar':
      return harmony(base, 'complementar')
    case 'analogas':
      return harmony(base, 'analogas')
    case 'monocromatica':
      return harmony(base, 'monocromatica')
    case 'harmonia':
      return harmony(base, kind)
    case 'contraste':
      return [base, second]
    case 'saturacao':
      return saturationScale(base, 5)
    case 'luminosidade':
      return lightnessScale(base, 5)
    default:
      return harmony(base, 'analogas')
  }
}

/** A roda de cores (12 fatias), com as cores marcadas. */
function Wheel({ value, onPick, marks }: { value: string; onPick: (hex: string) => void; marks: string[] }) {
  const cur = hexToHsl(value)
  const slices = Array.from({ length: 24 }, (_, i) => i * 15)
  return (
    <svg viewBox="-110 -110 220 220" className="vi-wheel" role="group" aria-label="Roda de cores">
      {slices.map((h) => {
        const a0 = ((h - 7.5 - 90) * Math.PI) / 180
        const a1 = ((h + 7.5 - 90) * Math.PI) / 180
        const hex = hslToHex({ h, s: Math.max(45, cur.s), l: Math.min(70, Math.max(35, cur.l)) })
        const p = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`
        return (
          <path key={h} d={`M ${p(48, a0)} L ${p(100, a0)} A 100 100 0 0 1 ${p(100, a1)} L ${p(48, a1)} A 48 48 0 0 0 ${p(48, a0)} Z`} fill={hex} stroke="#fff" strokeWidth="1" role="button" tabIndex={0} aria-label={`Escolher ${colorName(hex)}`} className="vi-wheel-slice" onClick={() => onPick(hex)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onPick(hex)} />
        )
      })}
      {marks.map((m, i) => {
        const a = ((hexToHsl(m).h - 90) * Math.PI) / 180
        return <circle key={m + i} cx={74 * Math.cos(a)} cy={74 * Math.sin(a)} r={i === 0 || m === value ? 9 : 7} fill={m} stroke={inkOn(m) === '#ffffff' ? '#fff' : '#2a2238'} strokeWidth="2.5" />
      })}
      <circle r="40" fill={value} />
    </svg>
  )
}

function Scale({ colors, left, right, onPick }: { colors: string[]; left: string; right: string; onPick: (hex: string) => void }) {
  return (
    <div className="flex w-full flex-col gap-1">
      <div className="vi-scale-strip">
        {colors.map((c) => (
          <button key={c} type="button" className={cn('vi-scale-cell')} style={{ background: c }} aria-label={`Usar ${colorName(c)} (${c})`} title={c.toUpperCase()} onClick={() => onPick(c)} />
        ))}
      </div>
      <div className="flex justify-between text-xs text-muted">
        <span>{left}</span>
        <span>{right}</span>
      </div>
    </div>
  )
}
