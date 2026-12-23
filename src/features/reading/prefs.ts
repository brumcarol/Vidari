import type { Book } from '@/domain/entities'
import { BOOK_MEDIA_LABELS } from '@/domain/books'
import { currentReadingNumber } from '@/domain/journal'
import { usePreference } from '../prefs/usePreference'

/**
 * Diário de leitura (22/12, como o caderno dela): os dados ao lado da capa e as estrelinhas por critério
 * são escolhidos por ela (tirar, pôr outros, criar os seus). Guardados nas preferências, valem para todos os livros.
 */
export type Criterion = { id: string; label: string }
/** “geral” é a nota do livro; os outros ficam nas notas por aspecto da avaliação completa (as mesmas). */
export const DEFAULT_CRITERIA: Criterion[] = [
  { id: 'personagens', label: 'Personagens' },
  { id: 'historia', label: 'Enredo' },
  { id: 'mundo', label: 'Mundo' },
  { id: 'escrita', label: 'Escrita' },
  { id: 'ritmo', label: 'Ritmo' },
  { id: 'final', label: 'Final' },
  { id: 'geral', label: 'Geral' },
]

export function useCriteria() {
  const pref = usePreference<{ list: Criterion[] }>('diario-leitura-criterios', { list: DEFAULT_CRITERIA })
  return { list: pref.value.list, save: (list: Criterion[]) => pref.save({ list }) }
}

/** Os dados que podem ir ao lado da capa. Os criados por ela começam com "c:" e o valor é escrito em cada livro. */
export type FieldDef = { id: string; label: string; value: (b: Book, genres: Map<string, string>) => string | null }
const date = (iso: string | null | undefined) => (iso ? iso.split('-').reverse().join('/') : null)
export const FIELD_CATALOG: FieldDef[] = [
  { id: 'autor', label: 'Autora/autor', value: (b) => b.author ?? null },
  { id: 'paginas', label: 'Páginas', value: (b) => (b.pages ? String(b.pages) : null) },
  { id: 'comecei', label: 'Comecei', value: (b) => date(b.startedOn) },
  { id: 'terminei', label: 'Terminei', value: (b) => date(b.finishedOn) },
  { id: 'genero', label: 'Gênero', value: (b, g) => b.genreIds.map((id) => g.get(id)).filter(Boolean).join(', ') || null },
  { id: 'saga', label: 'Saga', value: (b) => (b.seriesName ? `${b.seriesName}${b.seriesOrder ? `, ${b.seriesOrder}º` : ''}` : null) },
  { id: 'editora', label: 'Editora', value: (b) => b.publisher ?? null },
  { id: 'ano', label: 'Ano', value: (b) => (b.year ? String(b.year) : null) },
  { id: 'formato', label: 'Formato', value: (b) => (b.bookFormat ? BOOK_MEDIA_LABELS[b.bookFormat] : null) },
  { id: 'idioma', label: 'Idioma', value: (b) => b.language ?? null },
  { id: 'leitura', label: 'Leitura', value: (b) => `${currentReadingNumber(b)}ª` },
]
export const DEFAULT_FIELDS = ['autor', 'ano', 'comecei', 'terminei', 'paginas', 'genero']
export const CUSTOM = 'c:'

export function useFields() {
  const pref = usePreference<{ list: string[] }>('diario-leitura-dados', { list: DEFAULT_FIELDS })
  return { list: pref.value.list, save: (list: string[]) => pref.save({ list }) }
}

/** Os valores dos dados criados por ela, por livro. */
export function useCustomValues(bookId: string) {
  const pref = usePreference<{ values: Record<string, string> }>(`diario-leitura-livro:${bookId}`, { values: {} })
  return { values: pref.value.values, set: (label: string, v: string) => pref.save({ values: { ...pref.value.values, [label]: v } }) }
}
