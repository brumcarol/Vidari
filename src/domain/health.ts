import type { BodyCheckin, CalendarEvent, FitExercise, FitLog, FitSession, FitSessionItem, HabitLog, HealthItem, HealthItemKind, HealthSpecialty, HealthStatus } from './entities'
import { addDaysISO, startOfWeekISO, weekdayOfISO } from '@/lib/format'
import { fold } from '@/lib/search'
import { nextEventDate } from './catalog'

/**
 * Pilar Saúde: regras de Médicos, Treinos e Progresso.
 * Tudo aqui é calculado do que ela registrou: nada é inventado, nada vira meta sozinho.
 */

/* ================= Médicos ================= */

export type Specialty = { key: string; name: string; color: string; icon: string; hidden: boolean; builtin: boolean; rowId: string | null; position: number }

/** As especialidades que vêm no app (ela pode renomear, mudar a cor, esconder e criar outras). */
export const BUILTIN_SPECIALTIES: Omit<Specialty, 'hidden' | 'rowId'>[] = [
  { key: 'ginecologista', name: 'Ginecologista', color: '#c2577f', icon: '🌸', builtin: true, position: 0 },
  { key: 'dentista', name: 'Dentista', color: '#4f82c6', icon: '🦷', builtin: true, position: 1 },
  { key: 'oftalmologista', name: 'Oftalmologista', color: '#3f8f6a', icon: '👁️', builtin: true, position: 2 },
  { key: 'ortopedista', name: 'Ortopedista e coluna', color: '#b0703a', icon: '🦴', builtin: true, position: 3 },
]

/** As sugeridas (com as mudanças dela) + as criadas por ela, na ordem. */
export function allSpecialties(rows: HealthSpecialty[]): Specialty[] {
  const alive = rows.filter((r) => !r.deletedAt)
  const out: Specialty[] = BUILTIN_SPECIALTIES.map((b) => {
    const r = alive.find((x) => x.builtinKey === b.key)
    return { ...b, name: r?.name ?? b.name, color: r?.color ?? b.color, icon: r?.icon ?? b.icon, hidden: r?.hidden ?? false, rowId: r?.id ?? null, position: r?.position ?? b.position }
  })
  for (const r of alive) if (!r.builtinKey) out.push({ key: r.id, name: r.name, color: r.color ?? '#8a7a3a', icon: r.icon ?? '🩺', hidden: r.hidden, builtin: false, rowId: r.id, position: r.position })
  return out.sort((a, b) => a.position - b.position)
}

export const HEALTH_STATUS_LABELS: Record<HealthStatus, string> = {
  preciso_pesquisar: 'Preciso pesquisar',
  pesquisando: 'Pesquisando',
  preciso_agendar: 'Preciso agendar',
  agendado: 'Agendado',
  realizado: 'Realizado',
  aguardando_retorno: 'Aguardando retorno',
  cancelado: 'Cancelado',
}
export const HEALTH_STATUS_COLORS: Record<HealthStatus, string> = {
  preciso_pesquisar: '#8a6a3a',
  pesquisando: '#b07a1a',
  preciso_agendar: '#c0642c',
  agendado: '#3f6fb0',
  realizado: '#3f8f5a',
  aguardando_retorno: '#7a4fa0',
  cancelado: '#8a8698',
}
export const HEALTH_KIND_LABELS: Record<HealthItemKind, string> = { consulta: 'Consulta', exame: 'Exame', procedimento: 'Procedimento', retorno: 'Retorno' }

/** As três visões: o que falta fazer, o que está marcado (ou esperando resultado) e o que já passou. */
export type HealthGroup = 'afazer' | 'agendados' | 'historico'
export const HEALTH_GROUP_LABELS: Record<HealthGroup, string> = { afazer: 'A fazer', agendados: 'Agendados', historico: 'Realizados' }
export function healthGroup(s: HealthStatus): HealthGroup {
  if (s === 'agendado' || s === 'aguardando_retorno') return 'agendados'
  if (s === 'realizado' || s === 'cancelado') return 'historico'
  return 'afazer'
}

/** Ordem de cada grupo: a fazer pelo prazo; agendados pela data; histórico do mais recente. */
export function sortHealthItems(items: HealthItem[], group: HealthGroup): HealthItem[] {
  const far = '9999-12-31'
  if (group === 'afazer') return [...items].sort((a, b) => (a.deadline ?? far).localeCompare(b.deadline ?? far) || a.position - b.position || a.createdAt.localeCompare(b.createdAt))
  if (group === 'agendados') return [...items].sort((a, b) => `${a.date ?? far}${a.time ?? ''}`.localeCompare(`${b.date ?? far}${b.time ?? ''}`))
  return [...items].sort((a, b) => (b.date ?? b.updatedAt).localeCompare(a.date ?? a.updatedAt))
}

/** Total pago (só o que ela anotou como pago). */
export const totalPaid = (items: HealthItem[]) => items.reduce((s, i) => s + (i.status === 'realizado' && i.paid ? i.paid : 0), 0)

/** A fazer com o prazo vencido. */
export const isOverdue = (i: HealthItem, today: string) => healthGroup(i.status) === 'afazer' && !!i.deadline && i.deadline < today

/** O próximo agendado (de hoje em diante). */
export function nextAppointments(items: HealthItem[], today: string): HealthItem[] {
  return items.filter((i) => i.status === 'agendado' && i.date && i.date >= today).sort((a, b) => `${a.date}${a.time ?? ''}`.localeCompare(`${b.date}${b.time ?? ''}`))
}

export interface CalendarAppt { event: CalendarEvent; date: string }
/** Compromissos do tipo Consulta que ela marcou direto no Calendário (30/12): a próxima vez de cada um, em ordem. */
export function calendarAppointments(events: CalendarEvent[], today: string): CalendarAppt[] {
  return events
    .filter((e) => e.kind === 'consulta' && !e.deletedAt)
    .flatMap((e) => {
      const date = nextEventDate(e, today)
      return date ? [{ event: e, date }] : []
    })
    .sort((a, b) => `${a.date}${a.event.startTime ?? ''}`.localeCompare(`${b.date}${b.event.startTime ?? ''}`))
}

/* ================= Treinos ================= */

export const MODALITY_SUGGESTIONS = ['Musculação', 'Yoga', 'Alongamento', 'Mobilidade', 'Postura', 'Pilates', 'Caminhada', 'Corrida', 'Dança', 'Respiração']
const MODALITY_COLORS: Record<string, string> = { musculacao: '#c0642c', yoga: '#8a5fb0', alongamento: '#3f8f8f', mobilidade: '#3f8f5a', postura: '#b0703a', pilates: '#c2577f', caminhada: '#4f82c6', corrida: '#3f6fb0', danca: '#c24d6a', respiracao: '#6f8aa8' }
/** A cor da modalidade (as sugeridas têm cor fixa; as outras ficam na cor da Saúde). */
export const modalityColor = (m: string | null | undefined) => MODALITY_COLORS[fold(m ?? '').replace(/[^a-z]/g, '')] ?? '#b08415'

/** As modalidades que aparecem sempre na semana (uma linha cada); as outras aparecem quando ela usa. */
export const MAIN_MODALITIES = ['Musculação', 'Yoga', 'Alongamento', 'Postura']
/** As linhas da semana: as principais + as que os treinos dela usam (sem repetir, sem ligar para acento). */
export function weekModalities(sessions: FitSession[]): string[] {
  const out = [...MAIN_MODALITIES]
  for (const s of sessions) if (!s.archived && !s.deletedAt && s.modality?.trim() && !out.some((m) => fold(m) === fold(s.modality!.trim()))) out.push(s.modality.trim())
  return out
}
export const sameModality = (a: string | null | undefined, b: string | null | undefined) => fold((a ?? '').trim()) === fold((b ?? '').trim())

/** Focos do dia (grupo muscular ou parte do corpo); ela escreve o que quiser. */
export const FOCUS_SUGGESTIONS = ['Abdômen', 'Quadríceps', 'Posteriores de coxa', 'Glúteos', 'Panturrilhas', 'Costas', 'Peito', 'Ombros', 'Bíceps', 'Tríceps', 'Corpo todo', 'Coluna', 'Quadril', 'Pescoço']
export const REGION_SUGGESTIONS = FOCUS_SUGGESTIONS
export const PERIODS = ['Manhã', 'Tarde', 'Noite']

/** Os dias da semana, começando no domingo. */
export const WEEKDAY_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export const WEEKDAY_ABBR = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

/** O domingo da semana de `iso` (a semana vai de domingo a sábado). */
export const weekStart = (iso: string) => startOfWeekISO(iso)
/** O sábado da semana de `iso` (o dia do registro do Progresso). */
export const saturdayOf = (iso: string) => addDaysISO(weekStart(iso), 6)

/** Os treinos de um dia da semana, na ordem que ela deixou (e depois pelo horário). */
export function sessionsOnWeekday(sessions: FitSession[], wd: number): FitSession[] {
  const key = String(wd)
  return sessions
    .filter((s) => !s.archived && !s.deletedAt && s.weekdays.includes(wd))
    .sort((a, b) => (a.planOrder[key] ?? 999) - (b.planOrder[key] ?? 999) || (a.time ?? '99').localeCompare(b.time ?? '99') || a.position - b.position)
}

/** A nova ordem de um dia depois de mover um treino: { id: posição }. */
export function reorderDay(list: FitSession[], id: string, toIndex: number): { id: string; order: number }[] {
  const ids = list.map((s) => s.id).filter((x) => x !== id)
  ids.splice(Math.max(0, Math.min(toIndex, ids.length)), 0, id)
  return ids.map((x, i) => ({ id: x, order: i }))
}

/** A prescrição de um exercício num treino: o que o treino muda vale; o resto vem do cadastro do exercício. */
export type Prescription = { sets: number | null; reps: string | null; load: string | null; duration: string | null; restSec: number | null; notes: string | null }
export function prescription(item: FitSessionItem, ex: FitExercise | undefined): Prescription {
  return {
    sets: item.sets ?? ex?.sets ?? null,
    reps: item.reps || ex?.reps || null,
    load: item.load || ex?.load || null,
    duration: item.duration || ex?.duration || null,
    restSec: item.restSec ?? ex?.restSec ?? null,
    notes: item.notes || null,
  }
}
/** “4 × 10 · 20 kg · descanso 90 s” */
export function prescriptionLabel(p: Prescription): string {
  const main = p.sets && (p.reps || p.duration) ? `${p.sets} × ${p.reps || p.duration}` : p.sets ? `${p.sets} séries` : p.reps || p.duration || ''
  return [main, p.load, p.restSec ? `descanso ${restLabel(p.restSec)}` : null].filter(Boolean).join(' · ')
}
export const restLabel = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}` : `${s} s`)

/** O roteiro do “Iniciar treino”: cada exercício com as séries para marcar. */
export type RunEntry = { exerciseId: string; itemId: string; name: string; sets: { reps: string; load: string; done: boolean }[]; done: boolean; skipped: boolean; notes: string; rx: Prescription }
export function buildRun(session: FitSession, exercises: FitExercise[]): RunEntry[] {
  return session.items.map((it) => {
    const ex = exercises.find((e) => e.id === it.exerciseId)
    const rx = prescription(it, ex)
    const n = Math.max(1, Math.min(rx.sets ?? 1, 20))
    return { exerciseId: it.exerciseId, itemId: it.id, name: ex?.name ?? 'Exercício excluído', sets: Array.from({ length: n }, () => ({ reps: '', load: '', done: false })), done: false, skipped: false, notes: '', rx }
  })
}

/** O que vai para o histórico: só o que foi feito (as séries não marcadas ficam de fora). */
export function runToEntries(run: RunEntry[]) {
  return run.map((r) => ({
    exerciseId: r.exerciseId,
    name: r.name,
    done: r.done || r.sets.some((s) => s.done),
    skipped: r.skipped && !r.sets.some((s) => s.done),
    sets: r.sets.filter((s) => s.done).map((s) => ({ reps: s.reps.trim() || r.rx.reps || r.rx.duration || null, load: s.load.trim() || r.rx.load || null, done: true })),
    notes: r.notes.trim() || null,
  }))
}
/** Concluído quando todos os exercícios foram feitos (pulados contam como não feitos). */
export const runStatus = (entries: { done: boolean }[]): 'concluido' | 'parcial' => (entries.length && entries.every((e) => e.done) ? 'concluido' : 'parcial')

/** Um número de dentro de um texto (“22,5 kg” → 22.5). */
export function numberIn(t: string | null | undefined): number | null {
  const m = (t ?? '').replace(',', '.').match(/-?\d+(\.\d+)?/)
  return m ? Number(m[0]) : null
}

/** O resumo do fim do treino: séries feitas, kg no total (vezes × carga) e quanto a carga subiu desde a última vez. */
export function runSummary(run: RunEntry[], before: FitLog[]) {
  let sets = 0
  let kg = 0
  let up: { name: string; kg: number } | null = null
  const old = [...before].filter((l) => !l.deletedAt).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
  for (const e of run) {
    const done = e.sets.filter((s) => s.done)
    sets += done.length
    const loads = done.map((s) => numberIn(s.load || e.rx.load)).filter((n): n is number => n !== null)
    for (const s of done) kg += (numberIn(s.load || e.rx.load) ?? 0) * (numberIn(s.reps || e.rx.reps) ?? 0)
    const last = old.flatMap((l) => l.entries).find((x) => x.exerciseId === e.exerciseId && x.sets.some((s) => numberIn(s.load) !== null))
    if (!last || !loads.length) continue
    const diff = Math.round((Math.max(...loads) - Math.max(...last.sets.map((s) => numberIn(s.load) ?? 0))) * 10) / 10
    if (diff > 0 && diff > (up?.kg ?? 0)) up = { name: e.name, kg: diff }
  }
  return { sets, kg: Math.round(kg), up }
}

/** A evolução de um exercício: em cada treino feito, a maior carga e o total de repetições. */
export function exerciseEvolution(logs: FitLog[], exerciseId: string): { date: string; load: number | null; reps: number; sets: number }[] {
  const out: { date: string; load: number | null; reps: number; sets: number }[] = []
  for (const l of [...logs].sort((a, b) => a.date.localeCompare(b.date))) {
    if (l.deletedAt) continue
    for (const e of l.entries) {
      if (e.exerciseId !== exerciseId || !e.sets.length) continue
      const loads = e.sets.map((s) => numberIn(s.load)).filter((n): n is number => n !== null)
      out.push({ date: l.date, load: loads.length ? Math.max(...loads) : null, reps: e.sets.reduce((s, x) => s + (numberIn(x.reps) ?? 0), 0), sets: e.sets.length })
    }
  }
  return out
}

/** Planejados × feitos, de `from` a `to` (os planejados vêm dos dias da semana de cada treino). */
export function trainingStats(sessions: FitSession[], logs: FitLog[], from: string, to: string, modality?: string | null) {
  const okMod = (m: string | null | undefined) => !modality || fold(m ?? '') === fold(modality)
  let planned = 0
  for (let d = from; d <= to; d = addDaysISO(d, 1)) {
    const wd = weekdayOfISO(d)
    planned += sessions.filter((s) => !s.archived && !s.deletedAt && s.weekdays.includes(wd) && s.createdAt.slice(0, 10) <= d && okMod(s.modality)).length
  }
  const done = logs.filter((l) => !l.deletedAt && l.date >= from && l.date <= to && okMod(l.modality))
  const weeks = Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 86400000 + 1) / 7)
  return {
    planned,
    done: done.length,
    complete: done.filter((l) => l.status === 'concluido').length,
    exercises: done.reduce((s, l) => s + l.entries.filter((e) => e.done).length, 0),
    perWeek: Math.round((done.length / weeks) * 10) / 10,
    minutes: Math.round(done.reduce((s, l) => s + (l.seconds ?? 0), 0) / 60),
  }
}

/** Quantos treinos feitos em cada semana (domingo a sábado), das `n` últimas, da mais antiga para a atual. */
export function weeklyCounts(logs: FitLog[], today: string, n: number): { start: string; count: number }[] {
  const cur = weekStart(today)
  return Array.from({ length: n }, (_, i) => {
    const start = addDaysISO(cur, -7 * (n - 1 - i))
    const end = addDaysISO(start, 6)
    return { start, count: logs.filter((l) => !l.deletedAt && l.date >= start && l.date <= end).length }
  })
}

/* ---------- Hábito ligado ao treino (uma fonte só, sem duplicar) ---------- */

/** Ao terminar um treino com hábito ligado: o que fazer com a marcação do hábito no dia. */
export function habitOnFinish(existing: HabitLog | undefined): 'nada' | 'marcar' | 'criar' {
  if (!existing) return 'criar'
  if (existing.done) return 'nada' // já marcado (por ela ou por outro treino): não duplica nem muda a origem
  return 'marcar'
}

/**
 * Ao apagar um treino feito: só desfaz a marcação que ESTE treino fez.
 * Se outro treino do mesmo dia com o mesmo hábito continua lá, a marcação passa a ser dele.
 */
export function habitOnLogRemoved(log: HabitLog | undefined, removedId: string, others: string[]): { action: 'nada' } | { action: 'desmarcar' } | { action: 'passar'; to: string } {
  if (!log || log.source !== 'treino' || log.sourceId !== removedId || !log.done) return { action: 'nada' }
  const to = others.find((x) => x !== removedId)
  return to ? { action: 'passar', to } : { action: 'desmarcar' }
}

/* ================= Progresso ================= */

export const MEASURES: { key: string; label: string }[] = [
  { key: 'cintura', label: 'Cintura' },
  { key: 'abdomen', label: 'Abdômen' },
  { key: 'quadril', label: 'Quadril' },
  { key: 'busto', label: 'Busto' },
  { key: 'bracos', label: 'Braços' },
  { key: 'coxas', label: 'Coxas' },
  { key: 'panturrilhas', label: 'Panturrilhas' },
]
export const PHOTO_ANGLES = ['frente', 'lado', 'costas']
export const ANGLE_LABELS: Record<string, string> = { frente: 'Frente', lado: 'Lado', costas: 'Costas' }
export const angleLabel = (a: string) => ANGLE_LABELS[a] ?? a

/** As medidas (as sugeridas + as que ela criou), com o nome para mostrar. */
export function measureList(custom: string[]): { key: string; label: string }[] {
  return [...MEASURES, ...custom.filter((c) => c.trim()).map((c) => ({ key: `x:${c.trim()}`, label: c.trim() }))]
}

/** Uma medida (ou o peso) ao longo do tempo: um ponto por registro, ou a média de cada mês. */
export function measureSeries(checkins: BodyCheckin[], key: string, by: 'semana' | 'mes'): { date: string; value: number }[] {
  const pts = checkins
    .filter((c) => !c.deletedAt)
    .map((c) => ({ date: c.date, value: key === 'peso' ? (c.weight ?? null) : (c.measures[key] ?? null) }))
    .filter((p): p is { date: string; value: number } => typeof p.value === 'number' && Number.isFinite(p.value))
    .sort((a, b) => a.date.localeCompare(b.date))
  if (by === 'semana') return pts
  const months = new Map<string, number[]>()
  for (const p of pts) months.set(p.date.slice(0, 7), [...(months.get(p.date.slice(0, 7)) ?? []), p.value])
  return [...months].map(([m, vs]) => ({ date: `${m}-01`, value: Math.round((vs.reduce((s, v) => s + v, 0) / vs.length) * 10) / 10 }))
}

/** A diferença entre o primeiro e o último ponto (só o número: sem dizer se é bom ou ruim). */
export function seriesChange(pts: { value: number }[]): number | null {
  if (pts.length < 2) return null
  return Math.round((pts[pts.length - 1]!.value - pts[0]!.value) * 10) / 10
}

/** As fotos de um ângulo, da mais antiga para a mais nova. */
export function photosOfAngle(checkins: BodyCheckin[], angle: string): { date: string; ref: string; checkinId: string }[] {
  return checkins
    .filter((c) => !c.deletedAt)
    .flatMap((c) => c.photos.filter((p) => p.angle === angle).map((p) => ({ date: c.date, ref: p.ref, checkinId: c.id })))
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** Os ângulos que já têm foto (os sugeridos primeiro). */
export function usedAngles(checkins: BodyCheckin[]): string[] {
  const set = new Set<string>()
  for (const c of checkins) if (!c.deletedAt) for (const p of c.photos) set.add(p.angle)
  return [...PHOTO_ANGLES.filter((a) => set.has(a)), ...[...set].filter((a) => !PHOTO_ANGLES.includes(a))]
}

/** Formata um número com vírgula (70.5 → “70,5”). */
export const num = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')
/** Lê um número digitado (“70,5” → 70.5); vazio → null. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}
