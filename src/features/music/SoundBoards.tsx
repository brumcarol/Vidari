import { useState } from 'react'
import { Bell, Headphones, Heart, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { Icon } from '@/design-system/icons/Icon'
import { PillGroup } from '@/design-system/components'
import { newId } from '@/lib/id'
import { cn } from '@/lib/cn'
import { EditPencil } from '../common/EditPencil'
import { OwnGrid } from '../common/MyOrder'
import { ShelfHead } from '../watch/TitleShelves'
import { TapStars } from '../watch/parts'
import { SOUND_GROUP_COLORS, SOUND_GROUPS, type Level, type SoundGroup } from './ambient'
import { Bars, Scene, sceneOf, SOUND_ICONS, Wave } from './art'
import { FREQ_CATEGORIES, FREQ_COLORS, needsHeadphones, type FreqCategory, type Frequency } from './frequencies'
import { MIX_MOODS, mixMood, type Mix, type ShownMix } from './mixes'
import { useSoundInfos, type SoundInfo } from './MusicPanel'
import type { MixActions } from './SoundViews'
import { levelOf, useMusic, volOf } from './store'
import { useCustomSounds, useFreqPrefs, useFrequencies, useMixPrefs, withRating, type CustomSound } from './useMusicData'

/**
 * Ouvir › Sons por dentro (prévia aprovada em 23/12): a mesa escura com o que está tocando e os sons em cartões com
 * símbolo, intensidade e nota; os ambientes como cenas, por clima; as frequências com a onda desenhada, por intenção.
 */

function SoundIcon({ s }: { s: Pick<SoundInfo, 'key' | 'glyph'> }) {
  const name = SOUND_ICONS[s.key]
  if (!name) return <span className="so-glyph" aria-hidden>{s.glyph}</span>
  return name === 'bell' ? <Bell className="so-ic" strokeWidth={1.4} aria-hidden /> : <Icon name={name} className="so-ic" strokeWidth={1.4} />
}

/* ---------- Sons ---------- */

/** A mesa: tudo o que está tocando junto, cada um com o seu volume em pé. */
export function MixingDesk() {
  const infos = useSoundInfos()
  const freqs = useFrequencies()
  const { sounds, tones, levels, vols, toneVols, setVol, setToneVol, toggleSound, toggleTone, stopAll } = useMusic()
  const { value, save } = useMixPrefs()
  const [name, setName] = useState<string | null>(null)
  const chans = [
    ...sounds.map((k) => infos.find((i) => i.key === k)).filter((s): s is SoundInfo => !!s).map((s) => ({ id: s.key, label: s.label, sub: s.levels[levelOf(levels, s.key)] ?? '', color: SOUND_GROUP_COLORS[s.group], icon: <SoundIcon s={s} />, vol: volOf(vols, s.key), set: (v: number) => setVol(s.key, v), off: () => toggleSound(s.key) })),
    ...tones.map((id) => freqs.find((f) => f.id === id)).filter((f): f is Frequency => !!f).map((f) => ({ id: f.id, label: f.name, sub: 'Frequência', color: FREQ_COLORS[f.category], icon: <Icon name="audio-waveform" className="so-ic" strokeWidth={1.4} />, vol: volOf(toneVols, f.id, 0.7), set: (v: number) => setToneVol(f.id, v), off: () => toggleTone(f.id) })),
  ]
  const n = chans.length
  const keep = (e: React.FormEvent) => {
    e.preventDefault()
    const text = name?.trim()
    if (!text) return
    const mix: Mix = { id: newId(), name: text.slice(0, 60), sounds: Object.fromEntries(sounds.map((k) => [k, [levelOf(levels, k), volOf(vols, k)]])), tones: [...tones] }
    save({ mixes: [...value.mixes, mix] })
    setName(null)
  }
  return (
    <section className={cn('mesa', !n && 'is-empty')} aria-label="Mesa de som">
      <div className="mesa-tx">
        <small>Tocando agora</small>
        <h2>{n === 0 ? 'Nada tocando' : n === 1 ? chans[0]!.label : `${n} sons juntos`}</h2>
        {n === 0 ? (
          <p>Toque nos sons para ligar; dá para misturar vários.</p>
        ) : name === null ? (
          <div className="cine-acts">
            <button type="button" className="cine-btn" onClick={stopAll}>
              <Pause aria-hidden /> Parar tudo
            </button>
            <button type="button" className="cine-btn is-line" onClick={() => setName('')}>
              Guardar como ambiente
            </button>
          </div>
        ) : (
          <form onSubmit={keep} className="mesa-form">
            <input className="input input-sm" aria-label="Nome do ambiente" placeholder="ex.: Ler à noite" value={name} maxLength={60} autoFocus onChange={(e) => setName(e.target.value)} />
            <button type="submit" className="cine-btn" disabled={!name.trim()}>
              Guardar
            </button>
            <button type="button" className="cine-btn is-line" onClick={() => setName(null)}>
              Cancelar
            </button>
          </form>
        )}
      </div>
      {n > 0 && (
        <ul className="mesa-chs" aria-label="Volumes">
          {chans.map((c) => (
            <li key={c.id} style={{ '--sc': c.color, '--v': `${Math.round(c.vol * 100)}%` } as React.CSSProperties}>
              <span className="fader">
                <i />
                <input type="range" min={0} max={1} step={0.05} value={c.vol} onChange={(e) => c.set(Number(e.target.value))} aria-label={`Volume de ${c.label}`} aria-orientation="vertical" />
              </span>
              <button type="button" onClick={c.off} aria-label={`Desligar ${c.label}`} title="Desligar">
                {c.icon}
                <b>{c.label}</b>
                <small>{c.sub}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function SoundsBoard({ onEdit }: { onEdit: (s: CustomSound) => void }) {
  const infos = useSoundInfos()
  const [group, setGroup] = useState<SoundGroup | 'meus' | 'todos'>('todos')
  const { value, save } = useCustomSounds()
  const { sounds, loading, levels, failed, toggleSound, setLevel } = useMusic()
  const groups = [...(infos.some((s) => s.group === 'meus') ? [{ key: 'meus' as const, label: 'Meus sons' }] : []), ...SOUND_GROUPS]
  const failedLabel = infos.find((s) => s.key === failed)?.label.toLowerCase()
  return (
    <div className="shelves">
      <PillGroup active={group} className="chip-scroll" role="group" aria-label="Grupo de sons">
        {[{ key: 'todos' as const, label: 'Todos' }, ...groups].map((g) => (
          <button key={g.key} type="button" className="chip chip-sm" aria-pressed={group === g.key} onClick={() => setGroup(g.key)}>
            {g.label}
          </button>
        ))}
      </PillGroup>
      {failed && (
        <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
          Não consegui carregar {failedLabel ?? 'o som'}. Confira a internet e toque de novo.
        </p>
      )}
      {groups
        .filter((g) => group === 'todos' || g.key === group)
        .map((g) => (
          <section key={g.key} aria-label={g.label} style={{ '--sc': SOUND_GROUP_COLORS[g.key] } as React.CSSProperties}>
            <h2 className="so-h">{g.label}</h2>
            <ul className="so-grid" aria-label={`Sons: ${g.label}`}>
              {infos
                .filter((s) => s.group === g.key)
                .map((s) => {
                  const on = sounds.includes(s.key)
                  const lv = levelOf(levels, s.key)
                  const mine = s.group === 'meus' ? value.sounds.find((x) => `u:${x.id}` === s.key) : null
                  return (
                    <li key={s.key} className={cn('so', on && 'is-on')}>
                      <button type="button" className="so-main" aria-pressed={on} aria-busy={loading.includes(s.key)} onClick={() => toggleSound(s.key)}>
                        <SoundIcon s={s} />
                        {on && <Bars seed={s.key} />}
                        <b>{s.label}</b>
                      </button>
                      <span className="so-lv" role="group" aria-label={`Intensidade de ${s.label}`}>
                        {s.levels.map((l, i) => (
                          <button key={l} type="button" className={cn(on && i <= lv && 'on')} aria-label={`${l}: ${s.label}`} title={l} aria-pressed={lv === i} onClick={() => (setLevel(s.key, i as Level), !on && toggleSound(s.key))} />
                        ))}
                      </span>
                      <TapStars name={s.label} value={value.ratings?.[s.key]} onChange={(v) => save({ ratings: withRating(value.ratings, s.key, v) })} />
                      {mine && <EditPencil title={s.label} className="pencil-over" onClick={() => onEdit(mine)} />}
                    </li>
                  )
                })}
            </ul>
          </section>
        ))}
    </div>
  )
}

/* ---------- Ambientes ---------- */

/** Os ambientes por clima, cada um uma cena; o que toca ganha a borda. */
export function MixScenes({ list, actions, describe }: { list: ShownMix[]; actions: MixActions; describe: (m: Mix) => string }) {
  return (
    <div className="shelves">
      {MIX_MOODS.map((mood) => {
        const mine = list.filter((m) => mixMood(m) === mood.key)
        if (!mine.length) return null
        return (
          <section key={mood.key} aria-label={mood.label}>
            <ShelfHead title={mood.label} sub={`${mine.length} ${mine.length === 1 ? 'ambiente' : 'ambientes'}`} />
            <OwnGrid className="sc-grid" label={`Ambientes: ${mood.label}`} items={mine} name={(m) => m.name}>
              {(m) => <MixScene m={m} a={actions} text={describe(m)} />}
            </OwnGrid>
          </section>
        )
      })}
    </div>
  )
}

function MixScene({ m, a, text }: { m: ShownMix; a: MixActions; text: string }) {
  const { value, save } = useMixPrefs()
  const on = a.playingId === m.id
  return (
    <article className={cn('sc', on && 'is-on')} aria-label={m.name}>
      <Scene name={sceneOf(m)} />
      <div className="sc-tx">
        <b>{m.name}</b>
        <small title={text}>{text}</small>
        <span className="sc-kind">{m.own ? 'Seu' : m.changed ? 'Pronto, do seu jeito' : null}</span>
        <TapStars name={m.name} value={value.ratings?.[m.id]} onChange={(v) => save({ ratings: withRating(value.ratings, m.id, v) })} />
      </div>
      <button type="button" className="sc-play" aria-pressed={on} aria-label={on ? `Parar ${m.name}` : `Tocar ${m.name}`} onClick={() => a.onPlay(m)}>
        {on ? <Pause aria-hidden /> : <Play aria-hidden />}
      </button>
      <span className="sc-acts">
        <button type="button" aria-label={`Editar ${m.name}`} title="Editar" onClick={() => a.onEdit(m)}>
          <Pencil aria-hidden />
        </button>
        <button type="button" aria-label={`Excluir ${m.name}`} title="Excluir" onClick={() => a.onDelete(m)}>
          <Trash2 aria-hidden />
        </button>
        <button type="button" aria-pressed={m.favorite} aria-label={`Favoritar ${m.name}`} title="Favoritar" onClick={() => a.onFav(m.id)}>
          <Heart aria-hidden fill={m.favorite ? 'currentColor' : 'none'} />
        </button>
      </span>
    </article>
  )
}

/* ---------- Frequências ---------- */

/** As frequências por intenção: o número grande, a onda, para que serve e a nota. Em cada grupo dá para pôr mais. */
export function FreqBoard({ onEdit, onCreate }: { onEdit: (f: Frequency) => void; onCreate: (c: FreqCategory) => void }) {
  const all = useFrequencies()
  const { value, save } = useFreqPrefs()
  const { tones, toggleTone } = useMusic()
  const [cat, setCat] = useState<FreqCategory | 'todas' | 'minhas'>('todas')
  const shown = all.filter((f) => cat === 'todas' || (cat === 'minhas' ? f.own : f.category === cat))
  return (
    <div className="shelves">
      <PillGroup active={cat} className="chip-scroll" role="group" aria-label="Para quê">
        {[{ key: 'todas' as const, label: 'Todas' }, ...(all.some((f) => f.own) ? [{ key: 'minhas' as const, label: 'Minhas' }] : []), ...FREQ_CATEGORIES].map((c) => (
          <button key={c.key} type="button" className="chip chip-sm" aria-pressed={cat === c.key} onClick={() => setCat(c.key)}>
            {c.label}
          </button>
        ))}
      </PillGroup>
      {FREQ_CATEGORIES.map((c) => {
        const mine = shown.filter((f) => f.category === c.key)
        if (!mine.length) return null
        return (
          <section key={c.key} aria-label={c.label} style={{ '--sc': FREQ_COLORS[c.key] } as React.CSSProperties}>
            <ShelfHead
              title={c.label}
              action={
                <button type="button" className="sh-add" aria-label={`Pôr uma frequência em ${c.label}`} onClick={() => onCreate(c.key)}>
                  <Plus aria-hidden /> Pôr mais
                </button>
              }
            />
            <ul className="fq-grid" aria-label={`Frequências: ${c.label}`}>
              {mine.map((f) => {
                const on = tones.includes(f.id)
                return (
                  <li key={f.id} className={cn('fq', on && 'is-on')}>
                    <div className="fq-top">
                      <b className="fq-hz">
                        {(f.beat ?? f.hz).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}
                        <small> Hz</small>
                      </b>
                      <button type="button" className="fq-play" aria-pressed={on} aria-label={on ? `Parar ${f.name}` : `Tocar ${f.name}`} onClick={() => toggleTone(f.id)}>
                        {on ? <Pause aria-hidden /> : <Play aria-hidden />}
                      </button>
                    </div>
                    <Wave hz={f.hz} beat={f.beat} />
                    <span className="fq-name">
                      <b>{f.name}</b>
                      <EditPencil title={f.name} onClick={() => onEdit(f)} />
                    </span>
                    {f.purpose && <p title={f.purpose}>{f.purpose}</p>}
                    <span className="fq-foot">
                      <TapStars name={f.name} value={value.ratings?.[f.id]} onChange={(v) => save({ ratings: withRating(value.ratings, f.id, v) })} />
                      {needsHeadphones(f) && (
                        <span className="fq-fone" title="Precisa de fone">
                          <Headphones aria-hidden /> fone
                        </span>
                      )}
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
