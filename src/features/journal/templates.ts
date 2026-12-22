import type { NoteBlock } from '@/domain/entities'
import { newBlockId } from '@/domain/studies'

/** Modelos das páginas extras: só um começo (títulos e espaços), tudo editável. “Em branco” começa vazia. */
export interface PageTemplate {
  id: string
  label: string
  emoji: string
  color: string
  make: () => NoteBlock[]
}

const h = (text: string): NoteBlock => ({ id: newBlockId(), type: 'h2', text })
const p = (text = ''): NoteBlock => ({ id: newBlockId(), type: 'p', text })
const ul = (text = ''): NoteBlock => ({ id: newBlockId(), type: 'ul', text })
const todo = (text = ''): NoteBlock => ({ id: newBlockId(), type: 'todo', text, checked: false })
const quote = (text = ''): NoteBlock => ({ id: newBlockId(), type: 'quote', text })
const callout = (text: string, color: string): NoteBlock => ({ id: newBlockId(), type: 'callout', text, color })
const image = (): NoteBlock => ({ id: newBlockId(), type: 'image', text: '', url: '' })
const gallery = (): NoteBlock => ({ id: newBlockId(), type: 'gallery', text: '', refs: [] })
const divider = (): NoteBlock => ({ id: newBlockId(), type: 'divider', text: '' })

export const PAGE_TEMPLATES: PageTemplate[] = [
  { id: 'branco', label: 'Em branco', emoji: '✎', color: '#8a8698', make: () => [] },
  { id: 'memoria', label: 'Memória especial', emoji: '✦', color: '#7a4fa0', make: () => [callout('O que aconteceu, com quem e por que quero lembrar.', '#7a4fa0'), h('O momento'), p(), h('Como me senti'), p(), image()] },
  { id: 'lugar', label: 'Lugar visitado', emoji: '⌖', color: '#3f8f5a', make: () => [h('Onde'), p(), h('Como era'), p(), h('O que mais gostei'), ul(), gallery()] },
  { id: 'pessoas', label: 'Pessoas', emoji: '♡', color: '#c2577f', make: () => [h('Quem'), p(), h('O que vivemos'), p(), h('O que quero guardar dessa pessoa'), p()] },
  { id: 'passeio', label: 'Passeio', emoji: '☀', color: '#d9a21b', make: () => [h('Para onde fui'), p(), h('Com quem'), p(), h('Momentos'), ul(), gallery()] },
  { id: 'fotos', label: 'Fotos e colagem', emoji: '▦', color: '#4778d0', make: () => [gallery(), p(), gallery()] },
  { id: 'poema', label: 'Poema', emoji: '❦', color: '#9a6a4a', make: () => [{ id: newBlockId(), type: 'h1', text: '' }, p(), p(), p()] },
  { id: 'descobertas', label: 'Descobertas', emoji: '✧', color: '#3f8f5a', make: () => [h('O que descobri'), p(), h('Onde ou como'), p(), callout('O que quero fazer com isso', '#3f8f5a')] },
  { id: 'lista', label: 'Lista', emoji: '☰', color: '#8a8698', make: () => [todo(), todo(), todo()] },
  { id: 'ideias', label: 'Ideias e inspirações', emoji: '☼', color: '#d9a21b', make: () => [h('Ideias'), ul(), h('Inspirações'), quote(), image()] },
  { id: 'sonho', label: 'Sonho', emoji: '☾', color: '#5a4a8a', make: () => [h('O sonho'), p(), h('Como acordei'), p(), h('Detalhes que lembro'), ul()] },
  { id: 'objetivos', label: 'Objetivos', emoji: '◎', color: '#c0642c', make: () => [h('O que quero'), p(), h('Primeiros passos'), todo(), todo(), h('Por que importa'), p()] },
  { id: 'reflexao', label: 'Reflexão', emoji: '❝', color: '#7a4fa0', make: () => [quote(), divider(), p()] },
]

export const templateOf = (id: string | null | undefined) => PAGE_TEMPLATES.find((t) => t.id === id) ?? PAGE_TEMPLATES[0]!
