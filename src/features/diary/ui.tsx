import { useState, type CSSProperties, type ReactNode } from 'react'
import { pageByKey } from '@/config/navigation'
import type { TherapyEntry } from '@/domain/entities'
import { useAutosave } from '@/data/useAutosave'
import { useRemove } from '@/data/hooks'
import { Button, Dialog, TagInput } from '@/design-system/components'
import { toast } from '@/design-system/components/Toaster'
import { PageHeader } from '../common/PageHeader'
import { BASE_EMOTIONS } from './content/tools'
import { useDiaryPrefs, useEntrySaver, type JourneyStatus, JOURNEY_STATUS_LABEL } from './data'

/** Moldura das páginas do Diário: cabeçalho do menu + área de leitura confortável. */
export function DiaryPage({ pageKey, children }: { pageKey: string; children: ReactNode; /** antes havia uma largura menor; agora todas usam a largura do site */ wide?: boolean }) {
  const page = pageByKey(pageKey)!
  return (
    <>
      <PageHeader page={page} />
      <div className={`dt mx-auto flex max-w-[1240px] flex-col gap-5 px-4 pb-48 pt-6 tablet:px-8 tablet:pb-36`}>{children}</div>
    </>
  )
}

export function DiaryLoading({ error }: { error?: unknown }) {
  return error ? (
    <p role="alert" className="card m-0 p-4 text-sm">
      Não deu para carregar o Diário agora. Confira a internet: o que você escrever continua guardado no aparelho e sobe quando a conexão voltar.
    </p>
  ) : (
    <p className="text-sm text-muted">Carregando o Diário…</p>
  )
}

export function StatusPill({ status }: { status: JourneyStatus }) {
  return <span className={`dt-pill is-${status}`}>{JOURNEY_STATUS_LABEL[status]}</span>
}

export function ProgressBar({ pct, label }: { pct: number; label: string }) {
  return (
    <span className="dt-bar" role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${pct}%` }} />
    </span>
  )
}

/** Caixa de texto que se salva sozinha (~1s depois de parar de digitar e ao sair do campo). */
export function AutoArea({ label, value, onSave, rows = 4, hint, hideLabel, placeholder, id, onSelectText }: { label: string; value: string; onSave: (v: string) => void; rows?: number; hint?: ReactNode; hideLabel?: boolean; placeholder?: string; id?: string; /** ao selecionar (ou só tocar) no texto: o trecho selecionado, ou o texto todo */ onSelectText?: (text: string) => void }) {
  const [v, setV, flush] = useAutosave(value, onSave)
  return (
    <label className="dt-field">
      <span className={hideLabel ? 'sr-only' : 'dt-label'}>{label}</span>
      {hint && <span className="dt-hint">{hint}</span>}
      <textarea id={id} className="input dt-area" rows={rows} value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)}
        onBlur={flush}
        onFocus={onSelectText ? (e) => onSelectText(e.currentTarget.value) : undefined}
        onSelect={onSelectText ? (e) => onSelectText(e.currentTarget.value.slice(e.currentTarget.selectionStart, e.currentTarget.selectionEnd) || e.currentTarget.value) : undefined}
      />
    </label>
  )
}

/** Escolher uma ou mais emoções (as 18 de base + as que ela criou). */
export function EmotionPicker({ value, onChange, base = BASE_EMOTIONS, allowNew = true, label = 'Emoções (uma ou mais)' }: { value: string[]; onChange: (v: string[]) => void; base?: readonly string[]; allowNew?: boolean; label?: string }) {
  const prefs = useDiaryPrefs()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const all = [...base, ...prefs.value.emotions.filter((e) => !base.includes(e)), ...value.filter((e) => !base.includes(e) && !prefs.value.emotions.includes(e))]
  const toggle = (e: string) => onChange(value.includes(e) ? value.filter((x) => x !== e) : [...value, e])
  const add = () => {
    const n = name.trim().slice(0, 40)
    if (!n) return
    if (!all.some((e) => e.toLowerCase() === n.toLowerCase())) prefs.save({ emotions: [...prefs.value.emotions, n] })
    if (!value.includes(n)) onChange([...value, n])
    setName('')
    setAdding(false)
  }
  return (
    <div className="dt-field" role="group" aria-label={label}>
      <span className="dt-label">{label}</span>
      <div className="dt-chips">
        {all.map((e) => (
          <button key={e} type="button" className="dt-chip is-emo" style={{ '--ec': emotionColor(e) } as CSSProperties} aria-pressed={value.includes(e)} onClick={() => toggle(e)}>
            {e}
          </button>
        ))}
        {allowNew &&
          (adding ? (
            <span className="flex items-center gap-1">
              <input className="input input-sm" aria-label="Nome da emoção" autoFocus value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => (e.key === 'Enter' ? (e.preventDefault(), add()) : e.key === 'Escape' ? setAdding(false) : undefined)} />
              <Button size="sm" onClick={add}>
                Pôr
              </Button>
            </span>
          ) : (
            <button type="button" className="dt-chip is-add" onClick={() => setAdding(true)}>
              + Outra emoção
            </button>
          ))}
      </div>
    </div>
  )
}

/** A cor de cada emoção (as de base têm cor própria; as que ela criou ganham uma cor fixa pelo nome). */
const EMOTION_COLORS: Record<string, string> = {
  Alegria: '#d9a21f',
  Tristeza: '#4a7fb8',
  Ansiedade: '#d0874a',
  Medo: '#7a6bb8',
  Raiva: '#c74848',
  Frustração: '#c4664a',
  Calma: '#4f9e86',
  Tranquilidade: '#5aa9a0',
  Solidão: '#6b7a99',
  Entusiasmo: '#e07a3a',
  Insegurança: '#9a7ab8',
  Gratidão: '#c2547f',
  Culpa: '#8a6b55',
  Vergonha: '#b0607a',
  Confusão: '#8a8aa0',
  Cansaço: '#8a8f6e',
  Esperança: '#7fa14a',
  Alívio: '#4f9ec4',
}
const EXTRA_COLORS = ['#a26fc4', '#4a8fb8', '#7fa14a', '#d0668f', '#c9a43a', '#4f9e86', '#6f7fd0', '#c45656']
export function emotionColor(name: string): string {
  if (EMOTION_COLORS[name]) return EMOTION_COLORS[name]
  let h = 0
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return EXTRA_COLORS[h % EXTRA_COLORS.length]!
}

/** A escala de intensidade: do lilás clarinho (1) ao roxo forte (10). */
export const INTENSITY_COLORS = ['#e6def3', '#d8cbee', '#c8b5e6', '#b89ddc', '#a886d1', '#9a70c4', '#8c5cb4', '#7d49a1', '#6c388a', '#5a2a72']

/** Intensidade de 1 a 10 (tocar de novo no mesmo número tira). */
export function IntensityPicker({ value, onChange, label = 'Intensidade' }: { value: number | null; onChange: (v: number | null) => void; label?: string }) {
  return (
    <div className="dt-field" role="group" aria-label={label}>
      <span className="dt-label">{label}</span>
      <div className="dt-scale is-color">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" style={{ '--ic': INTENSITY_COLORS[n - 1] } as CSSProperties} className={value !== null && n <= value ? 'is-in' : undefined} aria-pressed={value === n} aria-label={`Intensidade ${n}`} onClick={() => onChange(value === n ? null : n)}>
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}

/** De onde veio uma descoberta guardada a partir de uma resposta. */
export interface DiscoverySource {
  journey?: string
  chapter?: number
  round?: number
  q?: string
  label?: string
}

/** Guardar (ou editar) uma descoberta: título, texto, etiquetas e favorito. */
export function DiscoveryDialog({ open, onOpenChange, entry, initial }: { open: boolean; onOpenChange: (o: boolean) => void; entry?: TherapyEntry; initial?: { body?: string; source?: DiscoverySource } }) {
  return open ? <DiscoveryForm key={entry?.id ?? 'nova'} onOpenChange={onOpenChange} entry={entry} initial={initial} /> : null
}

function DiscoveryForm({ onOpenChange, entry, initial }: { onOpenChange: (o: boolean) => void; entry?: TherapyEntry; initial?: { body?: string; source?: DiscoverySource } }) {
  const saver = useEntrySaver()
  const [title, setTitle] = useState(entry?.title ?? '')
  const [body, setBody] = useState(entry?.body ?? initial?.body ?? '')
  const [tags, setTags] = useState<string[]>(entry?.tags ?? [])
  const [fav, setFav] = useState(entry?.favorite ?? false)
  const source = (entry?.data?.source as DiscoverySource | undefined) ?? initial?.source
  const save = () => {
    if (!title.trim() && !body.trim()) return
    const fields = { title: title.trim() || null, body, tags, favorite: fav }
    if (entry) saver.update(entry.id, fields)
    else saver.create('descoberta', { ...fields, data: source ? { source } : {} })
    toast({ message: entry ? 'Descoberta atualizada.' : 'Descoberta guardada no Arquivo de descobertas.' })
    onOpenChange(false)
  }
  return (
    <Dialog open onOpenChange={onOpenChange} title={entry ? 'Editar descoberta' : 'Guardar como descoberta'} description="Uma ideia, uma frase ou um trecho que você quer reencontrar. Nada é copiado sozinho: só o que você escolher.">
      <div className="flex flex-col gap-3">
        <label className="dt-field">
          <span className="dt-label">Título (opcional)</span>
          <input className="input" value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="dt-field">
          <span className="dt-label">A descoberta</span>
          <textarea className="input dt-area" rows={6} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        {source?.label && <p className="dt-hint m-0">de {source.label}</p>}
        <TagInput label="Etiquetas" values={tags} onChange={setTags} max={30} maxLength={60} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={fav} onChange={(e) => setFav(e.target.checked)} /> Favorita
        </label>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={save} disabled={!title.trim() && !body.trim()}>
            Guardar
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

/** Excluir um registro do Diário, sempre com confirmação (vai para a Lixeira por 30 dias). */
export function useDeleteEntry() {
  const remove = useRemove('therapy_entries')
  return (e: TherapyEntry, what = 'este registro') => {
    if (!window.confirm(`Excluir ${what}? Ele fica na Lixeira por 30 dias, com o nome “Registro do Diário”.`)) return false
    remove.mutate(e, 'Registro do Diário excluído')
    return true
  }
}
