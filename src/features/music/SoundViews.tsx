import { useState } from 'react'
import { Headphones, Heart, Pause, Pencil, Play, Trash2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { SOUND_GROUP_COLORS, SOUND_GROUPS } from './ambient'
import { FREQ_CATEGORIES, FREQ_COLORS, needsHeadphones, type Frequency } from './frequencies'
import { MIX_MOODS, mixMood, type ShownMix } from './mixes'
import { useSoundInfos, type SoundInfo } from './MusicPanel'
import { useMusic, volOf } from './store'
import { useFrequencies } from './useMusicData'

/**
 * Visualizações próprias de Ouvir › Sons (item 13, prévia aprovada em 08/12):
 * Sons em Mesa de som e Prateleiras; Ambientes em Capas e Por clima; Frequências em Régua e Por intenção.
 */

type Group = { key: string; label: string; color: string }
function useSoundGroups(infos: SoundInfo[]): Group[] {
  const all: { key: string; label: string }[] = [...SOUND_GROUPS, { key: 'meus', label: 'Meus sons' }]
  return all.filter((g) => infos.some((s) => s.group === g.key)).map((g) => ({ ...g, color: SOUND_GROUP_COLORS[g.key as keyof typeof SOUND_GROUP_COLORS] }))
}

/* ---------- Sons ---------- */

/** Mesa de som: botões redondos; tocou, ganha um anel e o volume aparece embaixo. */
export function MixerView() {
  const infos = useSoundInfos()
  const groups = useSoundGroups(infos)
  const { sounds, loading, vols, toggleSound, setVol } = useMusic()
  return (
    <div className="flex flex-col gap-4">
      {groups.map((g) => (
        <section key={g.key} className="flex flex-col gap-2" aria-label={g.label}>
          <h3 className="amb-now-title">{g.label}</h3>
          <ul className="mixer" aria-label={`Mesa de som: ${g.label}`}>
            {infos
              .filter((s) => s.group === g.key)
              .map((s) => {
                const on = sounds.includes(s.key)
                return (
                  <li key={s.key} className={cn('mixer-ch', on && 'is-on')} style={{ '--sc': g.color } as React.CSSProperties}>
                    <button type="button" className="mixer-knob" aria-pressed={on} aria-busy={loading.includes(s.key)} aria-label={s.label} onClick={() => toggleSound(s.key)}>
                      <span aria-hidden>{s.glyph}</span>
                    </button>
                    <span className="mixer-name">{s.label}</span>
                    {on && <input type="range" className="amb-volume mixer-vol" min={0} max={1} step={0.05} value={volOf(vols, s.key)} onChange={(e) => setVol(s.key, Number(e.target.value))} aria-label={`Volume de ${s.label}`} />}
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** Prateleiras: um grupo por linha, deslizando para o lado. */
export function SoundShelvesView() {
  const infos = useSoundInfos()
  const groups = useSoundGroups(infos)
  const { sounds, toggleSound } = useMusic()
  return (
    <div className="flex flex-col gap-3">
      {groups.map((g) => (
        <Shelf key={g.key} label={g.label} count={infos.filter((s) => s.group === g.key).length}>
          {infos
            .filter((s) => s.group === g.key)
            .map((s) => {
              const on = sounds.includes(s.key)
              return (
                <button key={s.key} type="button" className={cn('snd-shelf-chip', on && 'is-on')} style={{ '--sc': g.color } as React.CSSProperties} aria-pressed={on} onClick={() => toggleSound(s.key)}>
                  <span aria-hidden>{s.glyph}</span> {s.label}
                  {on && <small>tocando</small>}
                </button>
              )
            })}
        </Shelf>
      ))}
    </div>
  )
}

function Shelf({ label, count, children }: { label: string; count: number; children: React.ReactNode }) {
  return (
    <section className="snd-shelf" aria-label={label}>
      <h3 className="snd-shelf-title">
        {label} <span className="text-muted">· {count}</span>
      </h3>
      <div className="snd-shelf-row" role="group" aria-label={label}>
        {children}
      </div>
    </section>
  )
}

/* ---------- Ambientes ---------- */

export type MixActions = { onPlay: (m: ShownMix) => void; onEdit: (m: ShownMix) => void; onDelete: (m: ShownMix) => void; onFav: (id: string) => void; playingId: string | null }

/** O cartão de capa de um ambiente: os sons dele em bolinhas e um ▶ redondo. Editar e Excluir ficam no lápis. */
function MixCover({ m, a }: { m: ShownMix; a: MixActions }) {
  const infos = useSoundInfos()
  const freqs = useFrequencies()
  const [menu, setMenu] = useState(false)
  const on = a.playingId === m.id
  const dots = Object.keys(m.sounds)
    .map((k) => infos.find((i) => i.key === k))
    .filter((s): s is SoundInfo => !!s)
  const tones = m.tones.map((t) => freqs.find((f) => f.id === t)).filter((f): f is Frequency => !!f)
  const color = SOUND_GROUP_COLORS[(dots[0]?.group ?? 'meus') as keyof typeof SOUND_GROUP_COLORS]
  return (
    <article className={cn('mixcover', on && 'is-on')} style={{ '--sc': color } as React.CSSProperties} aria-label={m.name}>
      <div className="mixcover-top">
        <span className="mixcover-glyph" aria-hidden>
          {m.glyph ?? '★'}
        </span>
        <button type="button" className="mixcover-play" aria-pressed={on} aria-label={on ? `Parar ${m.name}` : `Tocar ${m.name}`} onClick={() => a.onPlay(m)}>
          {on ? <Pause aria-hidden /> : <Play aria-hidden />}
        </button>
      </div>
      <b className="mixcover-name">{m.name}</b>
      <span className="mixcover-sub">
        {m.own ? 'Meu' : m.changed ? 'Pronto, do meu jeito' : 'Pronto'}
        {tones.length ? ` · ${tones.map((t) => t.name).join(', ')}` : ''}
      </span>
      <ul className="mixcover-dots" aria-label={`Sons de ${m.name}`}>
        {dots.map((s) => (
          <li key={s.key} title={s.label} style={{ '--d': SOUND_GROUP_COLORS[s.group] } as React.CSSProperties}>
            <span aria-hidden>{s.glyph}</span>
            <span className="sr-only">{s.label}</span>
          </li>
        ))}
      </ul>
      <div className="mixcover-foot">
        <button type="button" className="icon-btn icon-btn-sm" aria-pressed={m.favorite} aria-label={`Favoritar ${m.name}`} onClick={() => a.onFav(m.id)}>
          <Heart className={cn('h-4 w-4', m.favorite && 'fill-current text-brand')} />
        </button>
        <span className="relative">
          <button type="button" className="icon-btn icon-btn-sm" aria-expanded={menu} aria-haspopup="menu" aria-label={`Opções de ${m.name}`} onClick={() => setMenu((x) => !x)}>
            <Pencil className="h-4 w-4" />
          </button>
          {menu && (
            <span className="mixcover-menu" role="menu">
              <button type="button" role="menuitem" onClick={() => (setMenu(false), a.onEdit(m))}>
                <Pencil aria-hidden /> Editar
              </button>
              <button type="button" role="menuitem" className="is-danger" onClick={() => (setMenu(false), a.onDelete(m))}>
                <Trash2 aria-hidden /> Excluir
              </button>
            </span>
          )}
        </span>
      </div>
    </article>
  )
}

/** Capas: todos os ambientes em cartões de capa. */
export function MixCoversView({ list, actions }: { list: ShownMix[]; actions: MixActions }) {
  return (
    <div className="mixcovers" role="list" aria-label="Ambientes em capas">
      {list.map((m) => (
        <div key={m.id} role="listitem">
          <MixCover m={m} a={actions} />
        </div>
      ))}
    </div>
  )
}

/** Por clima: uma prateleira para cada clima (Dormir, Estudar e ler, Ritual…). */
export function MixMoodsView({ list, actions }: { list: ShownMix[]; actions: MixActions }) {
  return (
    <div className="flex flex-col gap-3">
      {MIX_MOODS.map((mood) => {
        const mine = list.filter((m) => mixMood(m) === mood.key)
        if (!mine.length) return null
        return (
          <Shelf key={mood.key} label={mood.label} count={mine.length}>
            {mine.map((m) => (
              <MixCover key={m.id} m={m} a={actions} />
            ))}
          </Shelf>
        )
      })}
    </div>
  )
}

/* ---------- Frequências ---------- */

/** Régua: as frequências do grave ao agudo. As ondas (fone) ficam num trecho à parte, pela diferença entre os ouvidos. */
export function RulerView({ onEdit }: { onEdit?: (f: Frequency) => void }) {
  const all = useFrequencies()
  const { tones, toggleTone } = useMusic()
  const [picked, setPicked] = useState<string | null>(null)
  const waves = all.filter(needsHeadphones).sort((a, b) => (a.beat ?? 0) - (b.beat ?? 0))
  const plain = all.filter((f) => !needsHeadphones(f)).sort((a, b) => a.hz - b.hz)
  const sel = all.find((f) => f.id === picked) ?? null
  const press = (f: Frequency) => {
    setPicked(f.id)
    toggleTone(f.id)
  }
  return (
    <div className="flex flex-col gap-3">
      <RulerRow title="Ondas (com fone)" hint="pela diferença entre os ouvidos" items={waves} pos={(f) => Math.log(f.beat ?? 1) / Math.log(45)} label={(f) => `${String(f.beat).replace('.', ',')} Hz`} tones={tones} onPress={press} />
      <RulerRow title="Tons" hint="do grave ao agudo" items={plain} pos={(f) => (Math.log(f.hz) - Math.log(30)) / (Math.log(1000) - Math.log(30))} label={(f) => `${String(f.hz).replace('.', ',')}`} tones={tones} onPress={press} />
      {sel && (
        <div className="ruler-info" style={{ '--sc': FREQ_COLORS[sel.category] } as React.CSSProperties} aria-live="polite">
          <b>
            {sel.name}
            {needsHeadphones(sel) && (
              <span className="freq-fone">
                <Headphones className="h-3 w-3" aria-hidden /> fone
              </span>
            )}
          </b>
          <span>{sel.purpose}</span>
          <span className="flex gap-1.5">
            <button type="button" className="chip chip-sm" aria-pressed={tones.includes(sel.id)} onClick={() => toggleTone(sel.id)}>
              {tones.includes(sel.id) ? 'Parar' : 'Tocar'}
            </button>
            {onEdit && (
              <button type="button" className="chip chip-sm" onClick={() => onEdit(sel)}>
                Editar
              </button>
            )}
          </span>
        </div>
      )}
    </div>
  )
}

function RulerRow({ title, hint, items, pos, label, tones, onPress }: { title: string; hint: string; items: Frequency[]; pos: (f: Frequency) => number; label: (f: Frequency) => string; tones: string[]; onPress: (f: Frequency) => void }) {
  if (!items.length) return null
  // pontos muito perto um do outro se afastam um pouquinho, para não cobrir o nome
  let last = -1
  const placed = items.map((f, i) => {
    let x = Math.min(0.98, Math.max(0.02, pos(f)))
    if (x - last < 0.035) x = last + 0.035
    last = x
    return { f, x, up: i % 2 === 1 }
  })
  const width = Math.max(100, Math.round(last * 100 + 4))
  return (
    <section className="ruler-sec" aria-label={title}>
      <span className="snd-shelf-title">
        {title} <span className="text-muted">· {hint}</span>
      </span>
      <div className="ruler-scroll">
        <div className="ruler" style={{ width: `${width}%` }}>
          <span className="ruler-axis" aria-hidden />
          {placed.map(({ f, x, up }) => {
            const on = tones.includes(f.id)
            return (
              <button key={f.id} type="button" className={cn('ruler-pt', up && 'is-up', on && 'is-on')} style={{ left: `${(x * 100 * 100) / width}%`, '--sc': FREQ_COLORS[f.category] } as React.CSSProperties} aria-pressed={on} aria-label={`${f.name}: ${f.purpose}`} title={f.name} onClick={() => onPress(f)}>
                <i aria-hidden />
                <span>{label(f)}</span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/** Por intenção: uma prateleira por intenção (Dormir, Foco, Calma, Amor, Corpo, Espiritual, Planetas). */
export function IntentView({ onEdit }: { onEdit?: (f: Frequency) => void }) {
  const all = useFrequencies()
  const { tones, toggleTone } = useMusic()
  const cats = [...FREQ_CATEGORIES.map((c) => ({ key: c.key as string, label: c.label })), { key: 'minhas', label: 'Minhas' }]
  return (
    <div className="flex flex-col gap-3">
      {cats.map((c) => {
        const mine = all.filter((f) => (c.key === 'minhas' ? f.own : !f.own && f.category === c.key))
        if (!mine.length) return null
        return (
          <Shelf key={c.key} label={c.label} count={mine.length}>
            {mine.map((f) => {
              const on = tones.includes(f.id)
              return (
                <div key={f.id} className={cn('intent-card', on && 'is-on')} style={{ '--sc': FREQ_COLORS[f.category] } as React.CSSProperties}>
                  <button type="button" className="intent-main" aria-pressed={on} onClick={() => toggleTone(f.id)}>
                    <b>
                      {on ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />} {f.name}
                    </b>
                    <span>{f.purpose}</span>
                  </button>
                  {onEdit && (
                    <button type="button" className="intent-edit" aria-label={`Editar ${f.name}`} onClick={() => onEdit(f)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  )}
                </div>
              )
            })}
          </Shelf>
        )
      })}
    </div>
  )
}
