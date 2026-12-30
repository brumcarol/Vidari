import type { CollectionName } from '@/data'
import { pageByKey } from '@/config/navigation'

/**
 * Lixeira geral (13/12): o que pode ir para a Lixeira, com o tipo, o campo do nome e a página de origem.
 * Ficam de fora só os registros internos (marcações, ligações, preferências, histórico do sorteio).
 */
type Row = Record<string, unknown> & { id: string; deletedAt: string }
export type TrashKind = { c: CollectionName; label: string; name: (r: Row, names: Map<string, string>) => string; page: (r: Row) => string }

const str = (v: unknown) => (typeof v === 'string' ? v : '')
const field = (k: string, fb?: string) => (r: Row) => str(r[k]) || (fb ? str(r[fb]) : '')
const fixed = (k: string) => () => k
const firstLine = (s: string) => s.split('\n').map((l) => l.trim()).find(Boolean)?.slice(0, 80) ?? ''

/** Tarefa vai para a página da área (Casa, Beleza, Metas...). */
const TASK_PAGE: Record<string, string> = { inbox: 'inbox', pendencias: 'pendencias', casa: 'casa', beleza: 'beleza', saude: 'saude', estudos: 'estudos', financas: 'financas', espiritualidade: 'espiritualidade', projetos: 'metas' }
/** Estudos: a página da área do tópico. */
const STUDY_PAGE: Record<string, string> = { idiomas: 'estudos-idiomas', pessoais: 'estudos-pessoais', curiosidades: 'estudos-curiosidades', paises: 'estudos-paises' }
const SPIRIT_PAGE: Record<string, string> = { 'bruxaria-grimorio': 'bruxaria-grimorio', 'bruxaria-sombras': 'bruxaria-sombras', 'pombagira-grimorio': 'pombagira-grimorio', 'pombagira-sombras': 'pombagira-sombras', taro: 'taro', cigano: 'baralho-cigano', ano: 'rota-do-ano', catalogo: 'propriedades-magicas' }
const REVIEW_PAGE: Record<string, string> = { filme: 'assistir-avaliacoes', serie: 'assistir-avaliacoes', temporada: 'assistir-avaliacoes', episodio: 'assistir-avaliacoes', franquia: 'assistir-avaliacoes', livro: 'biblioteca-avaliacoes', saga: 'biblioteca-avaliacoes', lugar: 'explorar-avaliacoes', album: 'ouvir-avaliacoes', desejo: 'wishlist-avaliacoes', compra: 'compras-avaliacoes' }
const REVIEW_WHAT: Record<string, string> = { filme: 'filme', serie: 'série', temporada: 'temporada', episodio: 'episódio', franquia: 'franquia', livro: 'livro', saga: 'saga', lugar: 'lugar', album: 'álbum', desejo: 'desejo', compra: 'compra' }
const INVEST_MOVE: Record<string, string> = { aporte: 'Aporte', resgate: 'Resgate', valor: 'Atualização de valor' }
const RESERVE_MOVE: Record<string, string> = { deposito: 'Depósito', retirada: 'Retirada', ajuste: 'Ajuste' }
const ORNAMENT: Record<string, string> = { vaso: 'Vaso de flores', vela: 'Vela', cristais: 'Cristais', planta: 'Plantinha', foto: 'Foto' }

export const TRASHABLE: TrashKind[] = [
  { c: 'tasks', label: 'Tarefa', name: field('title'), page: (r) => TASK_PAGE[str(r.area)] ?? 'pendencias' },
  { c: 'events', label: 'Compromisso', name: field('title'), page: fixed('calendario') },
  { c: 'habits', label: 'Hábito', name: field('name'), page: fixed('habitos') },
  { c: 'routine_blocks', label: 'Atividade da rotina', name: field('title'), page: (r) => (r.houseTaskId ? 'casa-rotina' : r.beautyTaskId ? 'beleza-rotina' : 'rotina') },
  { c: 'mini_routines', label: 'Mini rotina', name: field('title'), page: fixed('rotina') },
  { c: 'goals', label: 'Meta', name: field('title'), page: fixed('metas') },
  { c: 'projects', label: 'Projeto', name: field('title'), page: fixed('metas') },
  { c: 'house_rooms', label: 'Cômodo', name: field('name'), page: fixed('casa-catalogo') },
  { c: 'house_tasks', label: 'Tarefa da casa', name: field('title'), page: fixed('casa-catalogo') },
  { c: 'wishlist_items', label: 'Desejo', name: field('title'), page: fixed('wishlist') },
  { c: 'places', label: 'Lugar', name: field('name'), page: fixed('explorar') },
  { c: 'place_items', label: 'Item ou produto', name: field('name'), page: fixed('explorar-avaliacoes') },
  { c: 'inspirations', label: 'Pasta de inspiração', name: field('name'), page: fixed('inspiracoes') },
  { c: 'titles', label: 'Filme ou série', name: field('title'), page: (r) => (r.kind === 'serie' ? 'assistir-series' : 'assistir-filmes') },
  { c: 'franchises', label: 'Franquia', name: field('name'), page: fixed('assistir') },
  { c: 'reviews', label: 'Avaliação', name: (r, names) => `Avaliação de ${REVIEW_WHAT[str(r.targetType)] ?? 'item'}${names.get(str(r.targetId)) ? `: ${names.get(str(r.targetId))}` : ''}`, page: (r) => REVIEW_PAGE[str(r.targetType)] ?? 'avaliacoes' },
  { c: 'genres', label: 'Gênero', name: field('name'), page: fixed('generos') },
  { c: 'books', label: 'Livro', name: field('title'), page: fixed('biblioteca-livros') },
  { c: 'sagas', label: 'Saga', name: field('name'), page: fixed('biblioteca-sagas') },
  { c: 'shelf_items', label: 'Enfeite da estante', name: (r) => ORNAMENT[str(r.kind)] ?? str(r.kind), page: fixed('biblioteca-estante') },
  { c: 'hobbies', label: 'Hobby', name: field('name'), page: fixed('hobbies') },
  { c: 'music_tracks', label: 'Música', name: field('title'), page: fixed('musica') },
  { c: 'music_albums', label: 'Álbum', name: field('title'), page: fixed('musica') },
  { c: 'music_links', label: 'Playlist', name: field('name'), page: fixed('musica') },
  { c: 'spiritual_connections', label: 'Conexão espiritual', name: field('title', 'type'), page: fixed('conexao-espiritual') },
  { c: 'spirit_nodes', label: 'Página da Espiritualidade', name: field('title'), page: (r) => SPIRIT_PAGE[str(r.book)] ?? 'espiritualidade' },
  { c: 'book_authors', label: 'Autor', name: field('name'), page: fixed('biblioteca-autores') },
  { c: 'music_artists', label: 'Artista', name: field('name'), page: fixed('artistas') },
  { c: 'people', label: 'Pessoa', name: field('name'), page: fixed('pessoas') },
  { c: 'trips', label: 'Viagem', name: field('name'), page: fixed('viagens') },
  { c: 'documents', label: 'Documento', name: field('name'), page: fixed('documentos') },
  { c: 'life_marks', label: 'Marco da linha da vida', name: field('title'), page: fixed('linha-da-vida') },
  { c: 'fav_items', label: 'Favorito do mês', name: (r) => str(r.title) || str((r.snapshot as Row | null)?.title) || 'Favorito', page: fixed('favoritos-do-mes') },
  { c: 'fav_categories', label: 'Categoria de favoritos', name: field('name'), page: fixed('favoritos-do-mes') },
  { c: 'fav_questions', label: 'Pergunta de favoritos', name: field('text'), page: fixed('favoritos-do-mes') },
  { c: 'spirit_records', label: 'Registro da Espiritualidade', name: field('title', 'kind'), page: (r) => (r.kind === 'sonho' ? 'sonhos' : r.kind === 'tiragem' ? (r.area === 'cigano' ? 'baralho-cigano' : 'taro') : 'conexao-espiritual') },
  { c: 'spiritual_types', label: 'Tipo de conexão', name: field('name'), page: fixed('conexao-espiritual') },
  { c: 'fin_incomes', label: 'Entrada', name: field('description'), page: fixed('financas-entradas') },
  { c: 'fin_bills', label: 'Vencimento de conta fixa', name: field('name'), page: fixed('financas-fixas') },
  { c: 'fin_recurrences', label: 'Conta ou entrada que se repete', name: field('name'), page: (r) => (r.kind === 'entrada' ? 'financas-entradas' : 'financas-fixas') },
  { c: 'fin_expenses', label: 'Despesa variável', name: field('description'), page: fixed('financas-variaveis') },
  { c: 'fin_cards', label: 'Cartão de crédito', name: field('name'), page: fixed('financas-cartoes') },
  { c: 'fin_investments', label: 'Investimento', name: field('name'), page: fixed('financas-investimentos') },
  { c: 'fin_investment_moves', label: 'Movimentação de investimento', name: (r) => `${INVEST_MOVE[str(r.kind)] ?? 'Movimentação'} de ${str(r.date).split('-').reverse().join('/')}`, page: fixed('financas-investimentos') },
  { c: 'fin_reserves', label: 'Reserva', name: field('name'), page: fixed('financas-investimentos') },
  { c: 'fin_reserve_moves', label: 'Movimentação da reserva', name: (r) => `${RESERVE_MOVE[str(r.kind)] ?? 'Movimentação'} de ${str(r.date).split('-').reverse().join('/')}`, page: fixed('financas-investimentos') },
  { c: 'poems', label: 'Poema', name: (r) => str(r.title) || firstLine(str(r.body)) || 'Poema sem título', page: fixed('poemas-biblioteca') },
  { c: 'poem_versions', label: 'Versão de poema', name: (r) => `Versão ${String(r.number ?? '')}${str(r.title) ? ` de ${str(r.title)}` : ''}`, page: fixed('poemas-biblioteca') },
  { c: 'poem_collections', label: 'Coleção de poemas', name: field('name'), page: fixed('poemas-colecoes') },
  { c: 'poem_fragments', label: 'Fragmento', name: (r) => str(r.text).slice(0, 80), page: fixed('poemas-fragmentos') },
  // Diário terapêutico: na Lixeira só aparece que é um registro do Diário, nunca o texto (privacidade, 14/12)
  { c: 'therapy_journeys', label: 'Registro do Diário', name: () => 'Andamento de uma jornada', page: fixed('diario-jornadas') },
  { c: 'therapy_sessions', label: 'Registro do Diário', name: () => 'Sessão de uma jornada', page: fixed('diario-jornadas') },
  { c: 'therapy_entries', label: 'Registro do Diário', name: () => 'Registro do Diário', page: fixed('diario-arquivo') },
  { c: 'beauty_areas', label: 'Área da beleza', name: field('name'), page: fixed('beleza-catalogo') },
  { c: 'beauty_tasks', label: 'Cuidado de beleza', name: field('title'), page: fixed('beleza-catalogo') },
  { c: 'beauty_cares', label: 'Cuidado', name: field('title'), page: fixed('beleza') },
  { c: 'beauty_care_logs', label: 'Resultado de cuidado', name: (r) => `Resultado de ${str(r.date).split('-').reverse().join('/')}`, page: fixed('beleza') },
  { c: 'beauty_products', label: 'Produto de beleza', name: field('name'), page: fixed('beleza-produtos') },
  { c: 'beauty_packs', label: 'Embalagem', name: (r) => `Embalagem${str(r.boughtOn) ? ` comprada em ${str(r.boughtOn).split('-').reverse().join('/')}` : ''}`, page: fixed('beleza-produtos') },
  { c: 'beauty_uses', label: 'Uso de produto', name: (r) => `Uso de ${str(r.date).split('-').reverse().join('/')}`, page: fixed('beleza-produtos') },
  { c: 'visual_refs', label: 'Referência visual', name: field('title'), page: fixed('identidade-visual') },
  { c: 'visual_categories', label: 'Categoria visual', name: field('name'), page: fixed('identidade-visual') },
  { c: 'visual_palettes', label: 'Paleta de cores', name: field('name'), page: fixed('identidade-visual') },
  { c: 'visual_looks', label: 'Combinação do Laboratório', name: field('name'), page: fixed('identidade-visual') },
  { c: 'visual_panels', label: 'Painel de inspiração', name: field('name'), page: fixed('identidade-visual') },
  { c: 'visual_panel_versions', label: 'Versão de painel', name: (r) => str(r.note) || 'Versão de painel', page: fixed('identidade-visual') },
  { c: 'visual_library', label: 'Estilo ou termo', name: field('name'), page: fixed('identidade-visual') },
  { c: 'visual_traits', label: 'Item do perfil visual', name: (r) => str(r.text).slice(0, 80), page: fixed('identidade-visual') },
  { c: 'visual_answers', label: 'Resposta da jornada', name: (r) => str(r.text).slice(0, 80) || 'Resposta da jornada', page: fixed('identidade-visual') },
  { c: 'visual_snapshots', label: 'Momento da evolução', name: field('title'), page: fixed('identidade-visual') },
  { c: 'wardrobe_items', label: 'Peça do guarda-roupa', name: (r) => str(r.name) || 'Peça sem nome', page: fixed('guarda-roupa') },
  { c: 'wardrobe_looks', label: 'Look', name: field('name'), page: fixed('guarda-roupa') },
  { c: 'wardrobe_plans', label: 'Look no calendário', name: (r) => `Look de ${str(r.date).split('-').reverse().join('/')}`, page: fixed('guarda-roupa') },
  { c: 'wardrobe_wears', label: 'Uso de peça', name: (r) => `Uso de ${str(r.date).split('-').reverse().join('/')}`, page: fixed('guarda-roupa') },
  { c: 'wardrobe_options', label: 'Opção do guarda-roupa', name: field('name'), page: fixed('guarda-roupa') },
  { c: 'health_specialties', label: 'Especialidade', name: field('name'), page: fixed('saude-medicos') },
  { c: 'health_pros', label: 'Profissional de saúde', name: field('name'), page: fixed('saude-medicos') },
  { c: 'health_meds', label: 'Remédio', name: field('name'), page: fixed('saude-remedios') },
  { c: 'health_vaccines', label: 'Vacina', name: field('name'), page: fixed('saude-remedios') },
  { c: 'health_items', label: 'Consulta, exame ou procedimento', name: field('name'), page: fixed('saude-medicos') },
  { c: 'fit_exercises', label: 'Exercício', name: field('name'), page: fixed('saude-treinos') },
  { c: 'fit_sessions', label: 'Treino', name: field('name'), page: fixed('saude-treinos') },
  { c: 'fit_logs', label: 'Treino feito', name: (r) => `${str(r.sessionName) || 'Treino'} de ${str(r.date).split('-').reverse().join('/')}`, page: fixed('saude-treinos') },
  { c: 'body_checkins', label: 'Registro do Progresso', name: (r) => `Registro de ${str(r.date).split('-').reverse().join('/')}`, page: fixed('saude-progresso') },
  { c: 'study_groups', label: 'Idioma, categoria ou continente (Estudos)', name: field('name'), page: (r) => STUDY_PAGE[str(r.area)] ?? 'estudos' },
  { c: 'study_topics', label: 'Tópico de estudo', name: field('title'), page: (r) => STUDY_PAGE[str(r.area)] ?? 'estudos' },
  { c: 'study_materials', label: 'Material de estudo', name: field('title'), page: fixed('estudos') },
  { c: 'reading_entries', label: 'Registro do Diário de leitura', name: (r) => `Registro de ${str(r.date).split('-').reverse().join('/')}`, page: fixed('diario-leitura') },
  { c: 'health_situations', label: 'Situação de saúde (Ocorrências)', name: field('name'), page: fixed('saude-ocorrencias') },
  { c: 'health_episodes', label: 'Episódio de saúde', name: (r) => `Episódio de ${str(r.startDate).split('-').reverse().join('/')}`, page: fixed('saude-ocorrencias') },
  { c: 'journal_days', label: 'Dia do Diário', name: (r) => `Diário de ${str(r.day).split('-').reverse().join('/')}`, page: fixed('diario-pessoal-arquivo') },
  { c: 'journal_pages', label: 'Página extra do Diário', name: (r) => str(r.title) || 'Página sem título', page: fixed('diario-pessoal') },
  { c: 'check_records', label: 'Registro ao concluir', name: (r) => `Registro de ${str(r.date).split('-').reverse().join('/')}`, page: fixed('habitos') },
  { c: 'views', label: 'Visualização', name: field('name'), page: fixed('sistema') },
  { c: 'palettes', label: 'Paleta', name: field('name'), page: fixed('sistema') },
  { c: 'custom_ornaments', label: 'Ornamento', name: field('name'), page: fixed('sistema') },
  { c: 'food_items', label: 'Item da Biblioteca (Alimentação)', name: field('name'), page: fixed('alimentacao-biblioteca') },
  { c: 'food_meals', label: 'Refeição planejada', name: (r) => `${str(r.title) || 'Refeição'} de ${str(r.day).split('-').reverse().join('/')}`, page: fixed('alimentacao-refeicoes') },
  { c: 'stock_moves', label: 'Entrada/saída do estoque', name: (r) => `Movimento de ${str(r.day).split('-').reverse().join('/')}`, page: fixed('alimentacao-estoque') },
  { c: 'shop_lists', label: 'Lista de compras', name: field('name'), page: fixed('compras-listas') },
  { c: 'shop_items', label: 'Item de compra', name: field('name'), page: (r) => (r.kind === 'geral' ? 'compras-gerais' : 'compras-mercado') },
]

/** De onde vem o nome de cada avaliação (o filme, o livro, o lugar...). */
export const NAME_SOURCES: { c: CollectionName; key: string }[] = [
  { c: 'titles', key: 'title' },
  { c: 'franchises', key: 'name' },
  { c: 'books', key: 'title' },
  { c: 'sagas', key: 'name' },
  { c: 'places', key: 'name' },
  { c: 'music_albums', key: 'title' },
]

export type TrashItem = { c: CollectionName; type: string; name: string; page: string; module: string; deletedAt: string; record: Row }

export const moduleLabel = (key: string) => (key === 'sistema' ? 'Sistema' : (pageByKey(key)?.label ?? key))

export function toTrashItems(rows: { kind: TrashKind; records: Row[] }[], names: Map<string, string>): TrashItem[] {
  return rows
    .flatMap(({ kind, records }) => records.map((r) => ({ c: kind.c, type: kind.label, name: kind.name(r, names) || '(sem nome)', page: kind.page(r), module: moduleLabel(kind.page(r)), deletedAt: r.deletedAt, record: r })))
    .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Busca (nome, tipo ou página) e filtros de página e de tipo. */
export function filterTrash(items: TrashItem[], q: string, module: string, type: string) {
  const t = fold(q.trim())
  return items.filter((it) => (!module || it.module === module) && (!type || it.type === type) && (!t || fold(`${it.name} ${it.type} ${it.module}`).includes(t)))
}

/**
 * O que vai junto ao apagar para sempre (as regras do banco): o histórico de marcações,
 * as subpastas e subgêneros, e a rotina da casa de uma tarefa da casa. Nada mais é apagado em cascata.
 */
export function purgeNote(c: CollectionName) {
  if (c === 'habits' || c === 'tasks' || c === 'events' || c === 'routine_blocks') return 'O histórico de marcações dele vai junto.'
  if (c === 'genres') return 'Os subgêneros dele também são apagados.'
  if (c === 'inspirations') return 'As subpastas dela também são apagadas.'
  if (c === 'house_tasks') return 'Os horários dela na Rotina da casa também são apagados.'
  if (c === 'fin_investments') return 'Os aportes, resgates e atualizações dele também são apagados.'
  if (c === 'fin_reserves') return 'Os depósitos, retiradas e ajustes dela também são apagados.'
  if (c === 'fin_recurrences') return 'Os vencimentos que ela já criou continuam, só sem a ligação com a série.'
  if (c === 'documents') return 'A foto dele, cifrada no Cofre, também é apagada.'
  if (c === 'trips') return 'Os gastos dela continuam em Finanças.'
  return ''
}
