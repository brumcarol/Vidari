/** O endereço do Diário de leitura (leve: o roteador lê antes de carregar a página). */
export const READING_PARTS = ['lendo', 'capas', 'livros', 'linha', 'stats', 'avaliacoes'] as const
export type ReadingPart = (typeof READING_PARTS)[number]
export type ReadingSearch = { parte?: ReadingPart; livro?: string; /** abre já escrevendo a avaliação do livro */ escrever?: boolean; aba?: 'escrever' | 'escritas'; cat?: 'itens' }

export function validateReadingSearch(s: Record<string, unknown>): ReadingSearch {
  return { ...(s.escrever === true || s.escrever === 'true' ? { escrever: true } : {}),
    ...(READING_PARTS.includes(s.parte as ReadingPart) ? { parte: s.parte as ReadingPart } : {}),
    ...(typeof s.livro === 'string' && /^[\w-]{1,40}$/.test(s.livro) ? { livro: s.livro } : {}),
    // as abas da Avaliação (Escritas e Para escrever), como na antiga Biblioteca › Avaliações
    ...(s.aba === 'escrever' || s.aba === 'escritas' ? { aba: s.aba } : {}),
    ...(s.cat === 'itens' ? { cat: 'itens' as const } : {}),
  }
}
