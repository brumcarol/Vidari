import { usePreference } from '../prefs/usePreference'
import { AndOpenButton, FlowAnother, type CreateFlow } from '../common/createFlow'
import { CropButton } from '../common/CropButton'
import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, FileText, Film, ImagePlus, Upload, X } from 'lucide-react'
import { Button } from '@/design-system/components'
import { useCollection, useInsert, useUpdate } from '@/data/hooks'
import { fileKindOf, MediaError, mediaUrl, uploadFile, useFileUrl, type FileKind } from '@/data/media'
import type { FitLog, FitMedia, FitSession, HealthPro, HealthStatus } from '@/domain/entities'
import { allSpecialties, habitOnFinish, habitOnLogRemoved, HEALTH_STATUS_COLORS, HEALTH_STATUS_LABELS } from '@/domain/health'
import { cn } from '@/lib/cn'

/** A cor da Saúde (amarelo). Texto em cima dela usa a cor escura do site. */
export const HEALTH_COLOR = 'var(--v-pillar-saude, #d9a21b)'

const EMPTY: never[] = []
const alive = <T extends { deletedAt?: string | null }>(xs: T[]) => xs.filter((x) => !x.deletedAt)

/** Tudo da Saúde, num lugar só (cada informação existe uma vez; as páginas só consultam). */
export function useHealthData() {
  const specRows = useCollection('health_specialties')
  const pros = useCollection('health_pros').data ?? EMPTY
  const items = useCollection('health_items').data ?? EMPTY
  const exQuery = useCollection('fit_exercises')
  const exercises = exQuery.data ?? EMPTY
  const sessions = useCollection('fit_sessions').data ?? EMPTY
  const logs = useCollection('fit_logs').data ?? EMPTY
  const checkins = useCollection('body_checkins').data ?? EMPTY
  const habits = useCollection('habits').data ?? EMPTY
  const specData = specRows.data ?? EMPTY
  // as outras especialidades de cada profissional (a principal fica no cadastro dele)
  const more = usePreference<Record<string, string[]>>('medicos-outras-especialidades', {})
  const others = more.value
  return useMemo(
    () => ({
      loading: specRows.isLoading,
      /** todas as especialidades de um profissional, a principal primeiro */
      specsOf: (p: Pick<HealthPro, 'id' | 'specialty'>) => [...new Set([p.specialty, ...(others[p.id] ?? [])].filter((x): x is string => !!x))],
      /** a biblioteca de exercícios ainda carregando (o treino guiado espera por ela) */
      exLoading: exQuery.isLoading,
      specialties: allSpecialties(specData),
      specRows: alive(specData),
      pros: alive(pros).sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)),
      items: alive(items),
      exercises: alive(exercises).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
      sessions: alive(sessions).sort((a, b) => a.position - b.position),
      logs: alive(logs).sort((a, b) => b.date.localeCompare(a.date) || (b.finishedAt ?? b.createdAt).localeCompare(a.finishedAt ?? a.createdAt)),
      checkins: alive(checkins).sort((a, b) => b.date.localeCompare(a.date)),
      habits: alive(habits).filter((h) => !h.archived),
    }),
    [others, specRows.isLoading, exQuery.isLoading, specData, pros, items, exercises, sessions, logs, checkins, habits],
  )
}
export type HealthData = ReturnType<typeof useHealthData>

export function Err({ msg }: { msg: string | null }) {
  return msg ? (
    <p role="alert" className="m-0 text-sm text-[color:var(--v-status-atrasado)]">
      {msg}
    </p>
  ) : null
}

export function Actions({ onCancel, submit, onDelete, deleteLabel = 'Excluir', flow }: { onCancel: () => void; submit: string; onDelete?: () => void; deleteLabel?: string; /** só ao criar: “criar outro depois” e “Criar e abrir” */ flow?: CreateFlow | false }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {onDelete && (
        <Button variant="ghost" className="mr-auto" onClick={onDelete}>
          {deleteLabel}
        </Button>
      )}
      {flow && <FlowAnother flow={flow} />}
      <Button variant="secondary" onClick={onCancel}>
        Cancelar
      </Button>
      {flow && <AndOpenButton flow={flow} />}
      <Button type="submit">{submit}</Button>
    </div>
  )
}

/** A situação de uma consulta, exame ou procedimento. */
export function StatusPill({ status, className }: { status: HealthStatus; className?: string }) {
  return (
    <span className={cn('health-status', className)} style={{ '--s': HEALTH_STATUS_COLORS[status] } as CSSProperties}>
      {HEALTH_STATUS_LABELS[status]}
    </span>
  )
}

/* ---------- Demonstrações (GIF, vídeo e foto) e documentos ---------- */

/** Mostra uma demonstração: GIF e foto como imagem; vídeo em repetição, sem som, como um GIF. */
export function MediaView({ media, className, controls }: { media: { ref: string; type: FileKind | FitMedia['type'] }; className?: string; controls?: boolean }) {
  const url = useFileUrl(media.ref)
  if (!url) return <div className={cn('fit-media-ph', className)} aria-label="Carregando a demonstração" />
  if (media.type === 'video') return <video className={cn('fit-media', className)} src={url} autoPlay loop muted playsInline controls={controls} aria-label="Vídeo da demonstração" />
  if (media.type === 'pdf') return <FileText className={cn('fit-media-ph', className)} aria-label="PDF" />
  return <img className={cn('fit-media', className)} src={url} alt="Demonstração" loading="lazy" />
}

/** Quando o exercício não tem demonstração: o app avisa e não inventa uma. */
export function NoDemo({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <div className={cn('fit-nodemo', className)} role="note">
      <Film aria-hidden />
      <b>Sem demonstração</b>
      {!compact && <span>Envie um GIF, vídeo curto ou foto seu ao editar o exercício.</span>}
    </div>
  )
}

/** Várias demonstrações: a primeira grande e as outras em miniatura para trocar. */
export function MediaGallery({ media, className }: { media: FitMedia[]; className?: string }) {
  const [i, setI] = useState(0)
  if (!media.length) return <NoDemo className={className} />
  const cur = media[Math.min(i, media.length - 1)]!
  return (
    <div className={cn('fit-gallery', className)}>
      <MediaView media={cur} className="fit-gallery-main" controls={cur.type === 'video'} />
      {cur.caption && <p className="m-0 text-xs text-muted">{cur.caption}</p>}
      {media.length > 1 && (
        <div className="fit-gallery-thumbs" role="group" aria-label="Outras demonstrações">
          {media.map((m, j) => (
            <button key={m.ref.slice(-40) + j} type="button" className={cn('fit-thumb', j === i && 'is-on')} aria-label={`Demonstração ${j + 1}`} aria-pressed={j === i} onClick={() => setI(j)}>
              <MediaView media={m} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const MEDIA_ACCEPT = 'image/*,video/mp4,video/webm,video/quicktime,.gif,.mp4,.webm,.mov'
const KIND_LABEL: Record<string, string> = { gif: 'GIF', video: 'Vídeo', imagem: 'Foto' }

/** Enviar GIFs, vídeos curtos e fotos (na ordem; dá para escrever uma legenda em cada). */
export function MediaField({ value, onChange, folder, max = 12 }: { value: FitMedia[]; onChange: (v: FitMedia[]) => void; folder: string; max?: number }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    setError(null)
    const out = [...value]
    for (const f of [...files].slice(0, max - value.length)) {
      try {
        const kind = fileKindOf(f)
        if (kind === 'pdf') throw new MediaError('Para a demonstração, use GIF, vídeo ou foto.')
        const r = await uploadFile(f, folder)
        out.push({ ref: r.ref, type: r.kind === 'pdf' ? 'imagem' : r.kind, caption: null })
      } catch (e) {
        setError(e instanceof MediaError ? e.message : 'Não deu para enviar.')
      }
    }
    onChange(out)
    setBusy(false)
    if (input.current) input.current.value = ''
  }
  const move = (i: number, d: -1 | 1) => {
    const next = [...value]
    const [m] = next.splice(i, 1)
    next.splice(i + d, 0, m!)
    onChange(next)
  }
  return (
    <div className="field">
      <span className="field-label">Demonstração (GIF, vídeo curto ou foto)</span>
      {value.length ? (
        <ul className="fit-media-edit" aria-label="Demonstrações">
          {value.map((m, i) => (
            <li key={m.ref.slice(-40) + i}>
              <MediaView media={m} className="fit-media-edit-thumb" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <small className="font-semibold text-muted">
                  {KIND_LABEL[m.type]} {i === 0 ? '· principal' : ''}
                </small>
                <input className="fit-caption" value={m.caption ?? ''} maxLength={200} placeholder="Legenda (ex.: vista de lado)" aria-label={`Legenda da demonstração ${i + 1}`} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, caption: e.target.value || null } : x)))} />
              </div>
              <div className="flex flex-col">
                <button type="button" className="icon-btn" aria-label={`Subir a demonstração ${i + 1}`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" className="icon-btn" aria-label={`Descer a demonstração ${i + 1}`} disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
              {m.type === 'imagem' && <CropButton icon src={m.ref} folder={folder} label={`Enquadrar a demonstração ${i + 1}`} className="icon-btn" onDone={(ref) => onChange(value.map((x, j) => (j === i ? { ...x, ref } : x)))} />}
              <button type="button" className="icon-btn" aria-label={`Tirar a demonstração ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <NoDemo compact className="fit-nodemo-sm" />
      )}
      {value.length < max && (
        <button type="button" className="photo-add self-start" onClick={() => input.current?.click()} disabled={busy}>
          <Upload className="h-4 w-4" aria-hidden />
          {busy ? 'Enviando…' : '+ GIF, vídeo ou foto'}
        </button>
      )}
      <input ref={input} type="file" accept={MEDIA_ACCEPT} multiple hidden aria-label="Enviar demonstração" onChange={(e) => void pick(e.target.files)} />
      <p className="m-0 text-xs text-muted">Use um arquivo seu (até 20 MB). Ele aparece no lugar da animação do app.</p>
      {error && (
        <p role="alert" className="m-0 text-xs text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
    </div>
  )
}

/** Fotos e documentos (pedidos, laudos, receitas): foto ou PDF, guardados como são. */
export function FilesField({ label, value, onChange, folder, max = 30 }: { label: string; value: string[]; onChange: (v: string[]) => void; folder: string; max?: number }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    setError(null)
    const out = [...value]
    for (const f of [...files].slice(0, max - value.length)) {
      try {
        out.push((await uploadFile(f, folder)).ref)
      } catch (e) {
        setError(e instanceof MediaError ? e.message : 'Não deu para enviar.')
      }
    }
    onChange(out)
    setBusy(false)
    if (input.current) input.current.value = ''
  }
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="photo-grid">
        {value.map((ref, i) => (
          <figure key={ref.slice(-40) + i} className="photo-thumb">
            <FileThumb ref_={ref} />
            <button type="button" className="photo-act" aria-label={`Tirar o arquivo ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>
              <X className="h-3.5 w-3.5" />
            </button>
          </figure>
        ))}
        {value.length < max && (
          <button type="button" className="photo-add" onClick={() => input.current?.click()} disabled={busy}>
            <ImagePlus className="h-5 w-5" aria-hidden />
            {busy ? 'Enviando…' : '+ foto ou PDF'}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*,application/pdf,.pdf" multiple hidden aria-label={`Enviar ${label.toLowerCase()}`} onChange={(e) => void pick(e.target.files)} />
      {error && (
        <p role="alert" className="m-0 text-xs text-[color:var(--v-status-atrasado)]">
          {error}
        </p>
      )}
    </div>
  )
}

const isPdfRef = (ref: string) => /\.pdf$/i.test(ref) || ref.startsWith('data:application/pdf')

/** A miniatura de um arquivo (PDF vira um ícone). */
function FileThumb({ ref_ }: { ref_: string }) {
  if (isPdfRef(ref_)) return <FileText className="file-pdf-icon" aria-label="PDF" />
  return <MediaView media={{ ref: ref_, type: 'imagem' }} />
}

/** Os arquivos para ver: tocar abre o arquivo inteiro numa aba nova. */
export function FilesView({ files, empty }: { files: string[]; empty?: ReactNode }) {
  if (!files.length) return <>{empty ?? null}</>
  const open = async (ref: string) => {
    const w = window.open('', '_blank')
    try {
      const url = await mediaUrl(ref)
      if (w) w.location.href = url
    } catch {
      w?.close()
    }
  }
  return (
    <div className="photo-grid">
      {files.map((ref, i) => (
        <button key={ref.slice(-40) + i} type="button" className="photo-thumb" aria-label={`Abrir o arquivo ${i + 1}`} onClick={() => void open(ref)}>
          <FileThumb ref_={ref} />
        </button>
      ))}
    </div>
  )
}

/* ---------- Hábito ligado ao treino ---------- */

/**
 * Terminar um treino marca o hábito ligado no dia (uma vez só, guardando que veio do treino);
 * apagar o treino feito desmarca só o que ele marcou.
 */
export function useHabitFromWorkout() {
  const habitLogs = useCollection('habit_logs').data ?? EMPTY
  const insert = useInsert('habit_logs')
  const update = useUpdate('habit_logs')
  const findLog = (habitId: string, date: string) => habitLogs.find((l) => l.habitId === habitId && l.date === date && !l.deletedAt)
  return {
    onFinish(session: FitSession | undefined, logId: string, date: string): boolean {
      if (!session?.habitId) return false
      const existing = findLog(session.habitId, date)
      const what = habitOnFinish(existing)
      if (what === 'criar') insert.mutate({ habitId: session.habitId, date, done: true, source: 'treino', sourceId: logId })
      else if (what === 'marcar') update.mutate({ id: existing!.id, patch: { done: true, source: 'treino', sourceId: logId } })
      return what !== 'nada'
    },
    onRemoved(log: FitLog, sessions: FitSession[], logs: FitLog[]) {
      const session = sessions.find((s) => s.id === log.sessionId)
      if (!session?.habitId) return
      const hl = findLog(session.habitId, log.date)
      // outros treinos do mesmo dia com o mesmo hábito
      const others = logs.filter((l) => l.id !== log.id && l.date === log.date && !l.deletedAt && sessions.find((s) => s.id === l.sessionId)?.habitId === session.habitId).map((l) => l.id)
      const r = habitOnLogRemoved(hl, log.id, others)
      if (r.action === 'desmarcar') update.mutate({ id: hl!.id, patch: { done: false, source: null, sourceId: null } })
      else if (r.action === 'passar') update.mutate({ id: hl!.id, patch: { sourceId: r.to } })
    },
  }
}
