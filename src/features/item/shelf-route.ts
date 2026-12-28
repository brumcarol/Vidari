/** Onde fica a página grande de um filme, série, livro, leitura ou hobby (cada um abre dentro da estante dele). */
export function shelfRoute(tipo: 'titulo' | 'livro' | 'leitura' | 'hobby', id: string, titleKind?: string) {
  if (tipo === 'titulo') return { to: titleKind === 'serie' ? '/assistir/series' : '/assistir/filmes', search: { t: id } }
  if (tipo === 'leitura') return { to: '/palavras/diario-de-leitura', search: { livro: id } }
  if (tipo === 'livro') return { to: '/biblioteca/livros', search: { b: id } }
  return { to: '/hobbies', search: { h: id } }
}
