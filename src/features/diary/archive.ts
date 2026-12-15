import type { TherapyEntry, TherapySession } from '@/domain/entities'
import { fold } from '@/domain/poems'
import { INTEGRATION_QUESTIONS, journeyByKey } from './content/journeys'
import { INVENTORY_CATEGORIES, PATTERN_FIELDS, REVIEW_TYPES, TRIGGER_FIELDS, EMOTION_FIELDS } from './content/tools'
import { chapterHref, dataList, dataText, type DiaryData } from './data'
import { STEPS } from './content/types'

export type ArchiveType = 'sessao' | 'reflexao' | 'emocao' | 'descoberta' | 'revisao' | 'ferramenta'
export const ARCHIVE_TYPES: { key: ArchiveType | 'tudo'; label: string }[] = [
  { key: 'tudo', label: 'Tudo' },
  { key: 'sessao', label: 'Sessões das jornadas' },
  { key: 'reflexao', label: 'Reflexões diárias' },
  { key: 'emocao', label: 'Registros emocionais' },
  { key: 'descoberta', label: 'Descobertas' },
  { key: 'revisao', label: 'Revisões' },
  { key: 'ferramenta', label: 'Ferramentas' },
]

/** Um registro do Arquivo, já no formato de leitura (e de PDF): blocos de "rótulo + texto". */
export interface ArchiveRecord {
  id: string
  type: ArchiveType
  typeLabel: string
  at: string
  title: string
  sub: string
  blocks: { label?: string; text: string }[]
  to: string
  search?: Record<string, unknown>
  favorite: boolean
  haystack: string
  /** registro solto (não sessão de jornada): pode ser ligado a outras coisas do app */
  entry?: boolean
}

const ORDER = (id: string) => {
  const [step, n] = id.split('-') as [string, string]
  const s = STEPS.findIndex((x) => x.id === step)
  return (s < 0 ? 99 : s) * 1000 + (Number(n) || 0)
}

function sessionRecord(s: TherapySession): ArchiveRecord | null {
  const m = journeyByKey(s.journey)
  if (!m) return null
  const integ = s.chapter === 0
  const intOrder = (id: string) => INTEGRATION_QUESTIONS.findIndex((q) => q.id === id)
  const blocks = Object.entries(s.answers ?? {})
    .filter(([, a]) => a.a.trim())
    .sort(([a], [b]) => (integ ? intOrder(a) - intOrder(b) : ORDER(a) - ORDER(b)))
    .map(([, a]) => ({ label: a.q, text: a.a }))
  const title = integ ? 'Integração da jornada' : `Capítulo ${s.chapter}: ${m.chapters[s.chapter - 1] ?? ''}`
  return {
    id: s.id,
    type: 'sessao',
    typeLabel: integ ? 'Integração' : 'Sessão',
    at: s.completedAt ?? s.lastAt,
    title,
    sub: `${m.title}${s.round > 1 ? ` · ${s.round}ª vez` : ''} · ${s.status === 'concluida' ? 'concluída' : 'em andamento'}`,
    blocks,
    to: chapterHref(m.key, s.chapter),
    search: { rodada: s.round },
    favorite: false,
    haystack: fold(`${m.title} ${title} ${blocks.map((b) => `${b.label} ${b.text}`).join(' ')}`),
  }
}

const TOOL_TAB: Record<string, string> = { gatilho: 'gatilhos', padrao: 'padroes', estrategia: 'caixa', inventario: 'inventario', descoberta: 'descobertas' }

function entryRecord(e: TherapyEntry): ArchiveRecord {
  const base = { id: e.id, at: e.at, favorite: e.favorite }
  let r: Omit<ArchiveRecord, 'haystack' | 'id' | 'at' | 'favorite'>
  if (e.kind === 'emocao') {
    const emotions = dataList(e, 'emotions').join(', ')
    r = {
      type: 'emocao',
      typeLabel: 'Registro emocional',
      title: `${emotions}${e.data?.intensity ? ` · intensidade ${String(e.data.intensity)}` : ''}`,
      sub: dataText(e, 'situation').slice(0, 90),
      blocks: [...EMOTION_FIELDS.map((f) => ({ label: f.label, text: dataText(e, f.id) })), { label: 'Observações livres', text: e.body }].filter((b) => b.text.trim()),
      to: '/palavras/diario/emocional',
    }
  } else if (e.kind === 'reflexao') {
    r = { type: 'reflexao', typeLabel: 'Reflexão diária', title: e.title ?? 'Reflexão', sub: String(e.data?.q ?? ''), blocks: [{ label: String(e.data?.q ?? ''), text: e.body }], to: '/palavras/diario/emocional', search: undefined }
  } else if (e.kind === 'descoberta') {
    const src = (e.data?.source as { label?: string } | undefined)?.label
    r = { type: 'descoberta', typeLabel: 'Descoberta', title: e.title || 'Descoberta', sub: [src ? `de ${src}` : '', e.tags.map((t) => `#${t}`).join(' ')].filter(Boolean).join(' · '), blocks: [{ text: e.body }], to: '/palavras/diario/ferramentas', search: { aba: 'descobertas' } }
  } else if (e.kind === 'revisao') {
    const t = REVIEW_TYPES.find((x) => x.key === e.data?.type)
    const answers = Object.values((e.data?.answers ?? {}) as Record<string, { q: string; a: string }>).filter((a) => a.a?.trim())
    r = { type: 'revisao', typeLabel: `Revisão ${t?.label.toLowerCase() ?? ''}`.trim(), title: e.title ?? '', sub: `${answers.length} ${answers.length === 1 ? 'resposta' : 'respostas'}`, blocks: answers.map((a) => ({ label: a.q, text: a.a })), to: '/palavras/diario/revisoes', search: { abrir: e.id } }
  } else {
    const fields = e.kind === 'gatilho' ? TRIGGER_FIELDS : e.kind === 'padrao' ? PATTERN_FIELDS : []
    const label = e.kind === 'gatilho' ? 'Gatilho' : e.kind === 'padrao' ? 'Padrão' : e.kind === 'estrategia' ? `Estratégia · ${dataText(e, 'situation')}` : `Inventário · ${INVENTORY_CATEGORIES.find((c) => c.key === dataText(e, 'category'))?.label ?? ''}`
    r = {
      type: 'ferramenta',
      typeLabel: label,
      title: e.title ?? '',
      sub: '',
      blocks: fields.length ? fields.map((f) => ({ label: f.label, text: dataText(e, f.id) })).filter((b) => b.text.trim()) : [{ text: e.title ?? '' }],
      to: '/palavras/diario/ferramentas',
      search: { aba: TOOL_TAB[e.kind] },
    }
  }
  return { ...base, ...r, entry: true, haystack: fold(`${r.typeLabel} ${r.title} ${r.sub} ${e.tags.join(' ')} ${r.blocks.map((b) => `${b.label ?? ''} ${b.text}`).join(' ')}`) }
}

/** Tudo o que ela escreveu no Diário, do mais novo para o mais antigo. Sessões sem nenhuma resposta ficam de fora. */
export function archiveOf(data: Pick<DiaryData, 'sessions' | 'entries'>): ArchiveRecord[] {
  const out: ArchiveRecord[] = []
  for (const s of data.sessions) {
    const r = sessionRecord(s)
    if (r && r.blocks.length) out.push(r)
  }
  for (const e of data.entries) out.push(entryRecord(e))
  return out.sort((a, b) => b.at.localeCompare(a.at))
}
