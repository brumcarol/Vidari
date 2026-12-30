import type { EntityLink, Review } from './entities'

/** Tipos de coisa que podem ser ligadas (os mesmos da paginazinha, mais gênero). */
export const LINK_TYPES = ['titulo', 'livro', 'musica', 'album', 'artista', 'playlist', 'lugar', 'item', 'hobby', 'desejo', 'inspiracao', 'genero', 'meta', 'projeto', 'poema', 'fragmento', 'peca', 'look', 'referencia', 'painel', 'paleta', 'combinacao', 'produto', 'diario', 'gasto', 'profissional', 'consulta', 'treino', 'exercicio', 'estudo', 'estudo_grupo', 'habito', 'tarefa', 'atividade', 'compromisso', 'situacao', 'episodio', 'beleza', 'espirito', 'espirito_registro', 'receita', 'saga', 'autor', 'pessoa', 'viagem', 'documento', 'marco', 'conexao'] as const
export type LinkType = (typeof LINK_TYPES)[number]
export const LINK_TYPE_LABELS: Record<LinkType, string> = { conexao: 'Momento de conexão', pessoa: 'Pessoa', viagem: 'Viagem', documento: 'Documento', marco: 'Marco da linha da vida', titulo: 'Filme ou série', livro: 'Livro', musica: 'Música', album: 'Álbum', artista: 'Artista', playlist: 'Playlist', lugar: 'Lugar', item: 'Item de um lugar', hobby: 'Hobby', desejo: 'Wishlist', inspiracao: 'Inspiração', genero: 'Gênero', meta: 'Meta', projeto: 'Projeto', poema: 'Poema', fragmento: 'Fragmento', peca: 'Peça do Guarda-roupa', look: 'Look', referencia: 'Referência visual', painel: 'Painel', paleta: 'Paleta', combinacao: 'Combinação', produto: 'Produto de beleza', diario: 'Registro do Diário', gasto: 'Gasto', profissional: 'Profissional de saúde', consulta: 'Consulta, exame ou procedimento', treino: 'Treino', exercicio: 'Exercício', estudo: 'Tópico de estudo', estudo_grupo: 'Estudos (idioma, categoria ou continente)', habito: 'Hábito', tarefa: 'Tarefa', atividade: 'Atividade da rotina', compromisso: 'Compromisso', situacao: 'Situação de saúde', episodio: 'Episódio de saúde', beleza: 'Cuidado de beleza', espirito: 'Página ou ficha da Espiritualidade', espirito_registro: 'Registro da Espiritualidade', receita: 'Receita', saga: 'Saga de livros', autor: 'Autor' }
/** Motivos prontos (ela também escreve o seu). */
export const LINK_REASONS = ['me lembrou', 'parecido', 'mesmo clima', 'veio de', 'escrevi sobre'] as const

export type Ref = { type: string; id: string }
/** Uma ligação vista de um dos lados: a outra coisa, o motivo e o comentário. */
export type SideLink = { key: string; other: Ref; relation: string; note: string | null; fromReview: boolean; linkId?: string }

/** A ligação "me lembra" de uma avaliação aponta para que tipo de coisa. */
const REVIEW_KIND_TO_TYPE: Record<string, string> = { filme: 'titulo', serie: 'titulo', livro: 'livro', lugar: 'lugar', hobby: 'hobby', playlist: 'playlist', album: 'album', musica: 'musica' }
const REVIEW_TARGET_TO_TYPE: Record<string, string> = { filme: 'titulo', serie: 'titulo', temporada: 'titulo', episodio: 'titulo', franquia: 'franquia', livro: 'livro', lugar: 'lugar' }

/**
 * Todas as ligações de uma coisa, dos dois lados: as feitas em "+ Ligar" (tabela entity_links)
 * e as "me lembra" das avaliações (da avaliação dela e das avaliações que apontam para ela). Sem repetir.
 */
export function linksOf(me: Ref, links: EntityLink[], reviews: Review[]): SideLink[] {
  const out: SideLink[] = []
  const seen = new Set<string>()
  const push = (l: SideLink) => {
    const k = `${l.other.type}:${l.other.id}:${l.relation}`
    if (seen.has(k) || (l.other.type === me.type && l.other.id === me.id)) return
    seen.add(k)
    out.push(l)
  }
  for (const l of links) {
    if (l.deletedAt) continue
    if (l.fromType === me.type && l.fromId === me.id) push({ key: l.id, other: { type: l.toType, id: l.toId }, relation: l.relation, note: l.note ?? null, fromReview: false, linkId: l.id })
    else if (l.toType === me.type && l.toId === me.id) push({ key: l.id, other: { type: l.fromType, id: l.fromId }, relation: l.relation, note: l.note ?? null, fromReview: false, linkId: l.id })
  }
  for (const r of reviews) {
    if (r.deletedAt) continue
    const rType = REVIEW_TARGET_TO_TYPE[r.targetType]
    for (const l of r.links ?? []) {
      const lType = REVIEW_KIND_TO_TYPE[l.kind]
      if (!l.refId || !lType || !rType) continue
      if (rType === me.type && r.targetId === me.id) push({ key: `r-${r.id}-${l.id}`, other: { type: lType, id: l.refId }, relation: 'me lembrou', note: null, fromReview: true })
      else if (lType === me.type && l.refId === me.id) push({ key: `r-${r.id}-${l.id}`, other: { type: rType, id: r.targetId }, relation: 'me lembrou', note: null, fromReview: true })
    }
  }
  return out
}
