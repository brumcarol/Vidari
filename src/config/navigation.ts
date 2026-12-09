import type { PillarKey } from '@/domain/pillars'

/**
 * FONTE ÚNICA DO MENU.
 * Menu lateral, trilho recolhido, barra inferior do celular, rotas,
 * escopos de personalização e o Guia leem esta lista.
 */
export type NavGroupKey = 'organizacao' | 'interesses' | 'pilares' | 'sistema'

export interface PageDef {
  key: string
  path: string
  label: string
  icon: string
  group: NavGroupKey
  pillar?: PillarKey
  /** Frase curta usada no cabeçalho e no Guia. */
  summary: string
  /** 'ready' = funcional; 'planned' = estrutura pronta, aguardando especificação */
  stage: 'ready' | 'planned'
  /** subpágina: chave da página-mãe (aparece dentro dela no menu) */
  parent?: string
  /** mostra "em construção" no menu */
  construction?: boolean
  /** mora dentro de outra página (não aparece no menu; o endereço antigo leva para lá) */
  inside?: string
}

export const NAV_GROUPS: { key: NavGroupKey; label: string }[] = [
  { key: 'organizacao', label: 'Organização' },
  { key: 'interesses', label: 'Interesses' },
  { key: 'pilares', label: 'Pilares da vida' },
  { key: 'sistema', label: 'Sistema' },
]

export const PAGES: PageDef[] = [
  { key: 'dashboard', path: '/', label: 'Dashboard', icon: 'layout-grid', group: 'organizacao', stage: 'ready', summary: 'Centro de comando: o que está acontecendo hoje na sua vida.' },
  { key: 'inbox', path: '/caixa-de-entrada', label: 'Caixa de entrada', icon: 'inbox', group: 'organizacao', stage: 'ready', summary: 'Captura rápida de tudo que ainda vai ser organizado.' },
  { key: 'calendario', path: '/calendario', label: 'Calendário', icon: 'calendar', group: 'organizacao', stage: 'ready', summary: 'Tudo num lugar só: compromissos, tarefas de todas as páginas, rotina, hábitos e fases da Lua.' },
  { key: 'rotina', path: '/rotina', label: 'Rotina', icon: 'sun', group: 'organizacao', stage: 'ready', inside: 'calendario', summary: 'O que você faz todo dia, toda semana e todo mês, com check de cada vez.' },
  { key: 'habitos', path: '/habitos', label: 'Hábitos', icon: 'repeat', group: 'organizacao', stage: 'ready', summary: 'Hábitos diários, semanais e mensais, com check do dia e a evolução de cada um.' },
  { key: 'pendencias', path: '/pendencias', label: 'Pendências', icon: 'list-checks', group: 'organizacao', stage: 'ready', summary: 'Tudo o que precisa ser feito, de todas as páginas: lista, tabela, kanban e mais.' },
  { key: 'casa', path: '/casa', label: 'Casa', icon: 'house', group: 'organizacao', stage: 'ready', summary: 'O resumo da casa, com atalhos para o Catálogo de cômodos e a Rotina da casa.' },
  { key: 'casa-catalogo', path: '/casa/catalogo', label: 'Catálogo de cômodos', icon: 'notebook-pen', group: 'organizacao', parent: 'casa', stage: 'ready', summary: 'Tudo o que a casa pede, cômodo por cômodo: todo dia, toda semana e todo mês.' },
  { key: 'casa-rotina', path: '/casa/rotina', label: 'Rotina da casa', icon: 'clock', group: 'organizacao', parent: 'casa', stage: 'ready', summary: 'As tarefas do Catálogo que estão na rotina, com check. Elas aparecem também no Calendário.' },
  { key: 'metas', path: '/metas-e-projetos', label: 'Metas e projetos', icon: 'target', group: 'organizacao', stage: 'ready', summary: 'A meta se liga ao que você já faz nas outras páginas e o progresso anda sozinho. Projetos têm etapas que são pendências.' },
  { key: 'mercado', path: '/mercado-e-cardapio', label: 'Mercado e cardápio', icon: 'shopping-basket', group: 'organizacao', stage: 'planned', summary: 'Lista de compras e planejamento de refeições.' },
  { key: 'cofre', path: '/cofre', label: 'Cofre de acesso', icon: 'key-round', group: 'organizacao', stage: 'planned', summary: 'Senhas e dados de acesso, com criptografia no próprio dispositivo.' },

  { key: 'explorar', path: '/explorar', label: 'Explorar', icon: 'compass', group: 'interesses', stage: 'ready', summary: 'Os lugares que você quer conhecer, os que já planejou e os que já visitou.' },
  { key: 'explorar-avaliacoes', path: '/explorar/avaliacoes', label: 'Avaliações', icon: 'notebook-pen', group: 'interesses', parent: 'explorar', stage: 'ready', summary: 'As escritas guiadas dos lugares que você visitou: o que falta escrever e o que você já escreveu.' },
  { key: 'inspiracoes', path: '/inspiracoes', label: 'Inspirações', icon: 'feather', group: 'interesses', stage: 'ready', summary: 'As playlists e pastas do que você salva, por pilar, categoria e subcategoria.' },
  { key: 'assistir', path: '/assistir', label: 'Assistir', icon: 'clapperboard', group: 'interesses', stage: 'ready', summary: 'O resumo dos seus filmes e séries: o que está assistindo, o que falta avaliar e o seu ano.' },
  { key: 'assistir-filmes', path: '/assistir/filmes', label: 'Filmes', icon: 'film', group: 'interesses', parent: 'assistir', stage: 'ready', summary: 'Os filmes que você quer ver, está vendo e já viu, com pôster, review e franquias.' },
  { key: 'assistir-series', path: '/assistir/series', label: 'Séries', icon: 'tv', group: 'interesses', parent: 'assistir', stage: 'ready', summary: 'As suas séries, com temporadas e episódios, e review da série, de cada temporada e de cada episódio.' },
  { key: 'assistir-avaliacoes', path: '/assistir/avaliacoes', label: 'Avaliações', icon: 'notebook-pen', group: 'interesses', parent: 'assistir', stage: 'ready', summary: 'As suas escritas guiadas de filmes e séries: o que falta escrever e o que você já escreveu.' },
  { key: 'hobbies', path: '/hobbies', label: 'Hobbies', icon: 'palette', group: 'interesses', stage: 'ready', summary: 'Os hobbies que você pratica e quer aprender, com diário, materiais e as fotos do que você fez.' },
  { key: 'ouvir', path: '/ouvir', label: 'Ouvir', icon: 'headphones', group: 'interesses', stage: 'ready', summary: 'Música e Sons em cartões com os números de cada parte, o que tocou há pouco e os seus favoritos.' },
  { key: 'musica', path: '/ouvir/musica', label: 'Música', icon: 'music', group: 'interesses', parent: 'ouvir', stage: 'ready', summary: 'Suas músicas, álbuns e playlists com todas as músicas, tocando aqui dentro.' },
  { key: 'sons', path: '/ouvir/sons', label: 'Sons', icon: 'audio-waveform', group: 'interesses', parent: 'ouvir', stage: 'ready', summary: 'Sons de ambiente, ambientes misturados e frequências.' },
  { key: 'ouvir-avaliacoes', path: '/ouvir/avaliacoes', label: 'Avaliações', icon: 'notebook-pen', group: 'interesses', parent: 'ouvir', stage: 'ready', summary: 'As suas escritas guiadas dos álbuns: o que falta escrever e o que você já escreveu.' },
  { key: 'biblioteca', path: '/biblioteca', label: 'Biblioteca', icon: 'library', group: 'interesses', stage: 'ready', summary: 'O resumo das suas leituras: o que está lendo, o que falta avaliar e o seu ano.' },
  { key: 'biblioteca-livros', path: '/biblioteca/livros', label: 'Livros', icon: 'book', group: 'interesses', parent: 'biblioteca', stage: 'ready', summary: 'Os livros que você quer ler, está lendo e já leu, com capa, diário de leitura, citações e review.' },
  { key: 'biblioteca-estante', path: '/biblioteca/estante', label: 'Estante', icon: 'book-heart', group: 'interesses', parent: 'biblioteca', stage: 'ready', summary: 'Os seus livros numa estante de verdade, no tamanho real, com filtros por status e enfeites.' },
  { key: 'biblioteca-sagas', path: '/biblioteca/sagas', label: 'Sagas', icon: 'library-big', group: 'interesses', parent: 'biblioteca', stage: 'ready', summary: 'As suas sagas e coleções: os livros em ordem, quanto já leu e a avaliação de cada uma.' },
  { key: 'biblioteca-avaliacoes', path: '/biblioteca/avaliacoes', label: 'Avaliações', icon: 'notebook-pen', group: 'interesses', parent: 'biblioteca', stage: 'ready', summary: 'As suas escritas guiadas dos livros e das sagas: o que falta escrever e o que você já escreveu.' },
  { key: 'generos', path: '/generos', label: 'Gêneros', icon: 'tags', group: 'interesses', stage: 'ready', summary: 'Todos os gêneros e subgêneros, ligados aos seus filmes, séries e livros.' },
  { key: 'avaliacoes', path: '/avaliacoes', label: 'Avaliações', icon: 'notebook-pen', group: 'interesses', stage: 'ready', summary: 'Todas as suas escritas guiadas num lugar só: filmes, séries, livros, sagas, álbuns e lugares, o que falta escrever e o que já escreveu.' },

  { key: 'financas', path: '/pilares/financas', label: 'Finanças', icon: 'wallet', group: 'pilares', pillar: 'financas', stage: 'planned', summary: 'Pilar Finanças: dinheiro, orçamento e metas financeiras.' },
  { key: 'wishlist', path: '/pilares/financas/wishlist', label: 'Wishlist', icon: 'gift', group: 'pilares', pillar: 'financas', parent: 'financas', stage: 'ready', summary: 'Tudo o que você quer comprar, nas suas categorias, com foto, valor, loja e link.' },
  { key: 'saude', path: '/pilares/saude', label: 'Saúde', icon: 'heart', group: 'pilares', pillar: 'saude', stage: 'planned', summary: 'Pilar Saúde: corpo, consultas e bem-estar.' },
  { key: 'estudos', path: '/pilares/estudos', label: 'Estudos', icon: 'book-open', group: 'pilares', pillar: 'estudos', stage: 'planned', summary: 'Pilar Estudos: cursos, leituras e aprendizados.' },
  { key: 'espiritualidade', path: '/pilares/espiritualidade', label: 'Espiritualidade', icon: 'moon-star', group: 'pilares', pillar: 'espiritualidade', stage: 'planned', summary: 'Pilar Espiritualidade: práticas, rituais e fé.' },
  { key: 'bruxaria', path: '/pilares/espiritualidade/bruxaria', label: 'Bruxaria', icon: 'cauldron', group: 'pilares', pillar: 'espiritualidade', parent: 'espiritualidade', construction: true, stage: 'planned', summary: 'Subpágina da Espiritualidade, em construção.' },
  { key: 'pombagira', path: '/pilares/espiritualidade/pombagira', label: 'Pombagira', icon: 'rose', group: 'pilares', pillar: 'espiritualidade', parent: 'espiritualidade', construction: true, stage: 'planned', summary: 'Subpágina da Espiritualidade, em construção.' },
  { key: 'calendario-espiritual', path: '/pilares/espiritualidade/calendario-espiritual', label: 'Calendário espiritual', icon: 'calendar-moon', group: 'pilares', pillar: 'espiritualidade', parent: 'espiritualidade', construction: true, stage: 'planned', summary: 'Subpágina da Espiritualidade, em construção.' },
  { key: 'conexao-espiritual', path: '/pilares/espiritualidade/conexao-espiritual', label: 'Conexão espiritual', icon: 'candle', group: 'pilares', pillar: 'espiritualidade', parent: 'espiritualidade', construction: true, stage: 'planned', summary: 'Subpágina da Espiritualidade, em construção.' },
  { key: 'beleza', path: '/pilares/beleza', label: 'Beleza', icon: 'sparkles', group: 'pilares', pillar: 'beleza', stage: 'planned', summary: 'Pilar Beleza: cuidados e cronogramas.' },

  { key: 'sistema', path: '/sistema', label: 'Sistema', icon: 'settings', group: 'sistema', stage: 'ready', summary: 'Aparência, Configurações, Guia e Ajuda, num lugar só.' },
  { key: 'configuracoes', path: '/configuracoes', label: 'Configurações', icon: 'settings', group: 'sistema', stage: 'ready', inside: 'sistema', summary: 'Idioma e região, dados e conta, lixeira e sobre.' },
  { key: 'guia', path: '/guia', label: 'Guia', icon: 'book-marked', group: 'sistema', stage: 'ready', inside: 'sistema', summary: 'Como usar cada página do VIDARI.' },
  { key: 'ajuda', path: '/ajuda', label: 'Ajuda', icon: 'message-circle-question', group: 'sistema', stage: 'ready', inside: 'sistema', summary: 'Dúvidas frequentes e atalhos.' },
]

export const pageByKey = (key: string) => PAGES.find((p) => p.key === key)
/** Páginas de primeiro nível do grupo (as subpáginas ficam dentro da página-mãe). */
export const pagesInGroup = (g: NavGroupKey) => PAGES.filter((p) => p.group === g && !p.parent && !p.inside)
export const childrenOf = (key: string) => PAGES.filter((p) => p.parent === key)

/** Atalhos padrão da barra inferior do celular (4 + botão Menu). */
export const DEFAULT_MOBILE_SHORTCUTS = ['dashboard', 'calendario', 'pendencias', 'habitos']
