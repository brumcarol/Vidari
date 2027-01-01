import type { PillarKey } from '@/domain/pillars'

/**
 * FONTE ÚNICA DO MENU.
 * Menu lateral, trilho recolhido, barra inferior do celular, rotas,
 * escopos de personalização e a busca leem esta lista.
 */
export type NavGroupKey = 'organizacao' | 'interesses' | 'palavras' | 'corpo' | 'financas' | 'saude' | 'estudos' | 'espiritualidade' | 'beleza' | 'sistema'

export interface PageDef {
  key: string
  path: string
  label: string
  icon: string
  group: NavGroupKey
  pillar?: PillarKey
  /** Frase curta usada no cabeçalho e nos cartões. */
  summary: string
  /** 'ready' = funcional; 'planned' = estrutura pronta, aguardando especificação */
  stage: 'ready' | 'planned'
  /** subpágina: chave da página-mãe (aparece dentro dela no menu) */
  parent?: string
  /** mostra "em construção" no menu */
  construction?: boolean
  /** mora dentro de outra página (não aparece no menu; o endereço antigo leva para lá) */
  inside?: string
  /** mora em outra categoria do menu, mas continua ligada a este pilar: aparece também nos cartões da página dele (22/12) */
  linkedTo?: string
  /** subpágina que não aparece no menu lateral, só nos cartões da página-mãe (o Cofre, 21/12) */
  hidden?: boolean
  /** fora do menu lateral, mas com cartão na página-mãe (28/12: o menu fica como ela gosta) */
  inHub?: boolean
  /** página nova que entra no começo do grupo do menu, mesmo para quem já arrumou a ordem (depois vale a ordem dela) */
  first?: boolean
  /** a cor da página quando ela ainda não escolheu outra */
  color?: string
}

/** As partes do Tarô e do Baralho Cigano (29/12): cada uma é uma subpágina, com bloco na página do baralho. */
const deckPages = (deck: 'taro' | 'baralho-cigano', parts: [id: string, slug: string, label: string, icon: string, color: string, summary: string][]): PageDef[] =>
  parts.map(([id, slug, label, icon, color, summary]) => ({ key: `${deck}-${id}`, path: `/pilares/espiritualidade/${deck}/${slug}`, label, icon, group: 'espiritualidade', pillar: 'espiritualidade', parent: deck, stage: 'ready', hidden: true, inHub: true, color, summary }))
const SHARED_PARTS = (of: string): [string, string, string, string, string, string][] => [
  ['significados', 'significados', 'Significados', 'eye', '#8a4a86', 'O que observar em cada desenho, para mudar como quiser.'],
  ['tiragens', 'tipos-de-tiragem', 'Tipos de tiragem', 'layout-grid', '#6b4c9a', 'Os métodos, com a posição de cada carta.'],
  ['estudos', 'estudos', 'Estudos', 'book-open', '#57508c', `O que você já estudou ${of}.`],
  ['grimorio', 'grimorio', 'Grimório', 'star', '#5a5fae', `As cartas e as tiragens ${of} em livro, com os mesmos textos.`],
  ['sombras', 'livro-das-sombras', 'Livro das Sombras', 'moon', '#3f5296', `As suas tiragens e anotações ${of}.`],
]

/** As partes de Bruxaria e de Pombagira (28/12): cada uma é uma página, fora do menu geral, com bloco na inicial e no menu de Espiritualidade. */
const traditionPages = (area: 'bruxaria' | 'pombagira', colors: string[]): PageDef[] => {
  const witch = area === 'bruxaria'
  const of = witch ? 'de Bruxaria' : 'de Pombagira'
  const part = (id: string, slug: string, label: string, icon: string, i: number, summary: string): PageDef => ({ key: `${area}-${id}`, path: `/pilares/espiritualidade/${area}/${slug}`, label, icon, group: 'espiritualidade', pillar: 'espiritualidade', parent: area, stage: 'ready', hidden: true, inHub: true, color: colors[i], summary })
  return [
    part('estudos', 'estudos', 'Estudos', 'book-open', 0, 'Tudo o que está nos dois livros, no seu ritmo.'),
    part('biblioteca', 'biblioteca', witch ? 'Biblioteca bruxa' : 'Biblioteca de Pombagira', 'library', 1, `Só os livros ${of}. São os mesmos da Biblioteca geral.`),
    part('calendario', 'calendario', witch ? 'Calendário bruxo' : 'Calendário de Pombagira', 'calendar-moon', 2, `O mês, a semana e o dia só com o que é ${of}.`),
    part('praticas', 'catalogo-de-praticas', 'Catálogo de práticas', 'notebook-pen', 3, 'O que eu faço todo dia, toda semana e todo mês. Muda aqui, muda em todos os calendários.'),
    part('montar', 'montar-a-rotina', 'Montar a rotina', 'calendar-check', 4, `Encaixe as práticas ${of} na semana e no mês.`),
    part('propriedades', 'propriedades', 'Propriedades e práticas', 'gem', 5, `As propriedades e os tipos de prática, com o que há ${of} em cada um.`),
  ]
}

/**
 * Grupos do menu. Os pilares (14/12) são grupos com página própria (`page`): o nome abre o painel do pilar
 * e a setinha, separada, mostra ou esconde as páginas de dentro (as que têm `parent` = o pilar).
 */
export interface NavGroup {
  key: NavGroupKey
  label: string
  /** pilar: a página principal do grupo */
  page?: string
  /** categoria ligada a um pilar (22/12): Corpo → Saúde, Palavras → Estudos (aparece ao lado do nome no menu) */
  linked?: PillarKey
}
export const NAV_GROUPS: NavGroup[] = [
  { key: 'organizacao', label: 'Organização' },
  { key: 'interesses', label: 'Interesses' },
  { key: 'palavras', label: 'Palavras', linked: 'estudos' },
  { key: 'corpo', label: 'Corpo', linked: 'saude' },
  { key: 'financas', label: 'Finanças', page: 'financas' },
  { key: 'saude', label: 'Saúde', page: 'saude' },
  { key: 'estudos', label: 'Estudos', page: 'estudos' },
  { key: 'espiritualidade', label: 'Espiritualidade', page: 'espiritualidade' },
  { key: 'beleza', label: 'Beleza', page: 'beleza' },
  { key: 'sistema', label: 'Sistema' },
]

export const PAGES: PageDef[] = [
  { key: 'dashboard', path: '/', label: 'Dashboard', icon: 'layout-grid', group: 'organizacao', stage: 'ready', summary: 'Centro de comando: o que está acontecendo hoje na sua vida.' },
  { key: 'planejamento', path: '/planejamento', label: 'Planejamento', icon: 'notebook-pen', group: 'organizacao', stage: 'ready', summary: 'Prepare o próximo mês passo a passo e revise a próxima semana, com o que já está nas outras páginas.' },
  { key: 'inbox', path: '/caixa-de-entrada', label: 'Caixa de entrada', icon: 'inbox', group: 'organizacao', stage: 'ready', summary: 'Captura rápida de tudo que ainda vai ser organizado.' },
  { key: 'calendario', path: '/calendario', label: 'Calendário', icon: 'calendar', group: 'organizacao', stage: 'ready', summary: 'Tudo num lugar só: compromissos, tarefas de todas as páginas, rotina, hábitos e fases da Lua.' },
  { key: 'montar-rotina', path: '/calendario/montar-a-rotina', label: 'Montar a rotina', icon: 'calendar-check', group: 'organizacao', parent: 'calendario', stage: 'ready', summary: 'Encaixe na semana a rotina, a casa, a beleza, os estudos, os treinos e as suas mini rotinas.' },
  { key: 'rotina', path: '/rotina', label: 'Rotina', icon: 'sun', group: 'organizacao', stage: 'ready', inside: 'calendario', summary: 'O que você faz todo dia, toda semana e todo mês, com check de cada vez.' },
  { key: 'habitos', path: '/habitos', label: 'Hábitos', icon: 'repeat', group: 'organizacao', stage: 'ready', summary: 'Hábitos diários, semanais e mensais, com check do dia e a evolução de cada um.' },
  { key: 'pendencias', path: '/pendencias', label: 'Pendências', icon: 'list-checks', group: 'organizacao', stage: 'ready', summary: 'Tudo o que precisa ser feito, de todas as páginas: lista, tabela, kanban e mais.' },
  { key: 'casa', path: '/casa', label: 'Casa', icon: 'house', group: 'organizacao', stage: 'ready', summary: 'O resumo da casa, com atalhos para o Catálogo de cômodos e a Rotina da casa.' },
  { key: 'casa-catalogo', path: '/casa/catalogo', label: 'Catálogo de cômodos', icon: 'notebook-pen', group: 'organizacao', parent: 'casa', stage: 'ready', summary: 'Tudo o que a casa pede, cômodo por cômodo: todo dia, toda semana e todo mês.' },
  { key: 'casa-rotina', path: '/casa/rotina', label: 'Rotina da casa', icon: 'clock', group: 'organizacao', parent: 'casa', stage: 'ready', summary: 'As tarefas do Catálogo que estão na rotina, com check. Elas aparecem também no Calendário.' },
  { key: 'casa-estoque', path: '/casa/estoque', label: 'Estoque', icon: 'archive', group: 'organizacao', parent: 'casa', stage: 'ready', summary: 'O que tem em casa, da comida à limpeza. É o mesmo Estoque da Alimentação.' },
  { key: 'casa-montar', path: '/casa/montar-a-rotina', label: 'Montar a rotina', icon: 'calendar-check', group: 'organizacao', parent: 'casa', stage: 'ready', summary: 'Encaixe as tarefas da casa e as mini rotinas nos dias da semana ou do mês. Nada muda antes de você confirmar.' },
  { key: 'documentos', path: '/casa/documentos', label: 'Documentos', icon: 'file-text', group: 'organizacao', parent: 'casa', hidden: true, inHub: true, stage: 'ready', summary: 'Prazos, garantias e onde cada papel está guardado. A foto fica cifrada no Cofre.' },
  { key: 'metas', path: '/metas-e-projetos', label: 'Metas e projetos', icon: 'target', group: 'organizacao', stage: 'ready', summary: 'A meta se liga ao que você já faz nas outras páginas e o progresso anda sozinho. Projetos têm etapas que são pendências.' },

  { key: 'explorar', path: '/explorar', label: 'Explorar', icon: 'compass', group: 'interesses', stage: 'ready', summary: 'Os lugares que você quer conhecer, os que já planejou e os que já visitou.' },
  { key: 'explorar-avaliacoes', path: '/explorar/avaliacoes', label: 'Avaliações', icon: 'notebook-pen', group: 'interesses', parent: 'explorar', stage: 'ready', summary: 'Os lugares que você visitou e os itens e produtos que experimentou, com as suas notas.' },
  { key: 'viagens', path: '/explorar/viagens', label: 'Viagens', icon: 'luggage', group: 'interesses', parent: 'explorar', stage: 'ready', summary: 'Roteiro, mala, gastos e lugares de cada viagem.' },
  { key: 'inspiracoes', path: '/inspiracoes', label: 'Inspirações', icon: 'feather', group: 'interesses', stage: 'ready', summary: 'As playlists e pastas do que você salva, por pilar, categoria e subcategoria.' },
  { key: 'assistir', path: '/assistir', label: 'Assistir', icon: 'clapperboard', group: 'interesses', stage: 'ready', summary: 'O resumo dos seus filmes e séries: o que está assistindo, o que falta avaliar e o seu ano.' },
  { key: 'assistir-filmes', path: '/assistir/filmes', label: 'Filmes', icon: 'film', group: 'interesses', parent: 'assistir', stage: 'ready', summary: 'Os filmes que você quer ver, está vendo e já viu, com pôster, review e coleções.' },
  { key: 'assistir-series', path: '/assistir/series', label: 'Séries', icon: 'tv', group: 'interesses', parent: 'assistir', stage: 'ready', summary: 'As suas séries, com temporadas e episódios, e review da série, de cada temporada e de cada episódio.' },
  { key: 'assistir-colecoes', path: '/assistir/colecoes', label: 'Coleções', icon: 'layers', group: 'interesses', parent: 'assistir', stage: 'ready', summary: 'As sagas e os filmes que andam juntos, na ordem, com quantos você já viu.' },
  { key: 'assistir-avaliacoes', path: '/assistir/avaliacoes', label: 'Avaliações', icon: 'notebook-pen', group: 'interesses', parent: 'assistir', stage: 'ready', summary: 'As suas escritas guiadas de filmes e séries: o que falta escrever e o que você já escreveu.' },
  { key: 'hobbies', path: '/hobbies', label: 'Hobbies', icon: 'palette', group: 'interesses', stage: 'ready', summary: 'Os hobbies que você pratica e quer aprender, com diário, materiais e as fotos do que você fez.' },
  { key: 'ouvir', path: '/ouvir', label: 'Ouvir', icon: 'headphones', group: 'interesses', stage: 'ready', summary: 'Música e Sons em cartões com os números de cada parte, o que tocou há pouco e os seus favoritos.' },
  { key: 'musica', path: '/ouvir/musica', label: 'Música', icon: 'music', group: 'interesses', parent: 'ouvir', stage: 'ready', summary: 'Suas músicas, álbuns e playlists com todas as músicas, tocando aqui dentro.' },
  { key: 'artistas', path: '/ouvir/artistas', label: 'Artistas', icon: 'mic-vocal', group: 'interesses', parent: 'ouvir', stage: 'ready', summary: 'As bandas, os cantores e as cantoras que você ama, com as músicas e os álbuns deles.' },
  { key: 'sons', path: '/ouvir/sons', label: 'Sons', icon: 'audio-waveform', group: 'interesses', parent: 'ouvir', stage: 'ready', summary: 'Sons de ambiente, ambientes misturados e frequências.' },
  { key: 'ouvir-avaliacoes', path: '/ouvir/avaliacoes', label: 'Avaliações', icon: 'notebook-pen', group: 'interesses', parent: 'ouvir', stage: 'ready', summary: 'As suas escritas guiadas dos álbuns: o que falta escrever e o que você já escreveu.' },
  { key: 'biblioteca', path: '/biblioteca', label: 'Biblioteca', icon: 'library', group: 'interesses', stage: 'ready', summary: 'O resumo das suas leituras: o que está lendo, o que falta avaliar e o seu ano.' },
  { key: 'biblioteca-livros', path: '/biblioteca/livros', label: 'Livros', icon: 'book', group: 'interesses', parent: 'biblioteca', stage: 'ready', summary: 'Os livros que você quer ler, está lendo e já leu, com capa, diário de leitura, citações e review.' },
  { key: 'biblioteca-estante', path: '/biblioteca/estante', label: 'Estante', icon: 'book-heart', group: 'interesses', parent: 'biblioteca', stage: 'ready', summary: 'Os seus livros numa estante de verdade, no tamanho real, com filtros por status e enfeites.' },
  { key: 'biblioteca-autores', path: '/biblioteca/autores', label: 'Autores', icon: 'feather', group: 'interesses', parent: 'biblioteca', stage: 'ready', summary: 'Quem escreveu os livros que eu amo.' },
  { key: 'biblioteca-sagas', path: '/biblioteca/sagas', label: 'Sagas', icon: 'library-big', group: 'interesses', parent: 'biblioteca', stage: 'ready', summary: 'As suas sagas e coleções: os livros em ordem, quanto já leu e a avaliação de cada uma.' },
  { key: 'biblioteca-avaliacoes', path: '/biblioteca/diario-de-leitura', label: 'Diário de leitura', icon: 'book-open', group: 'interesses', parent: 'biblioteca', stage: 'ready', summary: 'A sua experiência com cada livro: registros de leitura, frases, impressões, a avaliação e os números por período.' },
  { key: 'generos', path: '/generos', label: 'Gêneros', icon: 'tags', group: 'interesses', stage: 'ready', summary: 'Os gêneros e subgêneros dos seus filmes, séries e livros, e os de música, cada um com a sua página.' },
  { key: 'generos-midia', path: '/generos/filmes-series-e-livros', label: 'Filmes, Séries e Livros', icon: 'film', group: 'interesses', parent: 'generos', stage: 'ready', summary: 'Os gêneros das histórias, com os subgêneros: valem para o que você assiste e lê.' },
  { key: 'generos-musica', path: '/generos/musicas', label: 'Músicas', icon: 'music', group: 'interesses', parent: 'generos', stage: 'ready', summary: 'Os gêneros do que você ouve: músicas, álbuns e playlists.' },
  { key: 'tudo-que-escrevi', path: '/palavras/tudo-que-escrevi', label: 'Tudo que escrevi', icon: 'layers', group: 'palavras', first: true, stage: 'ready', summary: 'O que você escreveu em qualquer parte do app: os textos, a leitura, as avaliações, os sonhos e os poemas, dia por dia.' },
  { key: 'avaliacoes', path: '/avaliacoes', label: 'Avaliações', icon: 'notebook-pen', group: 'palavras', stage: 'ready', summary: 'Todas as suas escritas guiadas num lugar só: filmes, séries, livros, sagas, álbuns e lugares, o que falta escrever e o que já escreveu.' },
  { key: 'favoritos-do-mes', path: '/palavras/favoritos-do-mes', label: 'Favoritos do Mês', icon: 'heart', group: 'palavras', stage: 'ready', summary: 'O que você mais gostou em cada mês, com as capas e as fotos que já estão no app.' },
  { key: 'poemas', path: '/palavras/poemas', label: 'Poemas', icon: 'pen-tool', group: 'palavras', stage: 'ready', summary: 'O seu ateliê de poesia: escrever, guardar, revisar e ver a sua escrita crescer.' },
  { key: 'poemas-biblioteca', path: '/palavras/poemas/biblioteca', label: 'Biblioteca', icon: 'library', group: 'palavras', parent: 'poemas', stage: 'ready', summary: 'Todos os seus poemas, em capas ou em lista, com busca no texto, filtros e etiquetas.' },
  { key: 'poemas-fragmentos', path: '/palavras/poemas/fragmentos', label: 'Fragmentos', icon: 'sprout', group: 'palavras', parent: 'poemas', stage: 'ready', summary: 'Palavras, frases e versos soltos, guardados na hora para virar poema um dia.' },
  { key: 'poemas-colecoes', path: '/palavras/poemas/colecoes', label: 'Coleções', icon: 'library-big', group: 'palavras', parent: 'poemas', stage: 'ready', summary: 'Os seus poemas reunidos por tema, na ordem que você escolher.' },
  { key: 'poemas-laboratorio', path: '/palavras/poemas/laboratorio', label: 'Laboratório', icon: 'flask-conical', group: 'palavras', parent: 'poemas', stage: 'ready', summary: 'Aprender, praticar, experimentar e aprimorar: para você escrever cada vez melhor.' },
  { key: 'poemas-oficina', path: '/palavras/poemas/oficina', label: 'Oficina', icon: 'wrench', group: 'palavras', parent: 'poemas', stage: 'ready', summary: 'Revisar um poema: repetições, ritmo, estrofes e vocabulário, sem mudar o original.' },
  { key: 'poemas-mapa', path: '/palavras/poemas/mapa', label: 'Mapa da escrita', icon: 'chart-column', group: 'palavras', parent: 'poemas', stage: 'ready', summary: 'Os números da sua escrita: poemas por período, temas, palavras que voltam e o histórico.' },
  { key: 'diario-pessoal', path: '/palavras/meu-diario', label: 'Diário', icon: 'notebook-pen', group: 'palavras', stage: 'ready', summary: 'O seu caderno do dia a dia: o que aconteceu, o que sentiu, o que quer guardar.' },
  { key: 'diario-pessoal-dia', path: '/palavras/meu-diario/dia', label: 'Caderno', icon: 'book-open', group: 'palavras', parent: 'diario-pessoal', stage: 'ready', summary: 'Cada dia numa página: como se sentiu, as perguntas, a escrita livre e as páginas extras.' },
  { key: 'diario-pessoal-arquivo', path: '/palavras/meu-diario/arquivo', label: 'Arquivo', icon: 'calendar-days', group: 'palavras', parent: 'diario-pessoal', stage: 'ready', summary: 'Os dias escritos no calendário, com busca e filtros.' },
  { key: 'diario-pessoal-retrospectiva', path: '/palavras/meu-diario/retrospectiva', label: 'Retrospectiva', icon: 'moon-star', group: 'palavras', parent: 'diario-pessoal', stage: 'ready', summary: 'O seu mês e o seu ano, só com o que você escreveu.' },
  { key: 'pessoas', path: '/palavras/meu-diario/pessoas', label: 'Pessoas', icon: 'users', group: 'palavras', parent: 'diario-pessoal', stage: 'ready', summary: 'Quem você ama: do que gosta, ideias de presente, aniversários e o que viveram juntos.' },
  { key: 'linha-da-vida', path: '/palavras/meu-diario/linha-da-vida', label: 'Linha da vida', icon: 'route', group: 'palavras', parent: 'diario-pessoal', stage: 'ready', summary: 'Os seus marcos, do começo até hoje.' },
  { key: 'diario-leitura', path: '/palavras/diario-de-leitura', label: 'Diário de leitura', icon: 'book-open', group: 'palavras', stage: 'ready', summary: 'A sua experiência com cada livro: registros de leitura, frases, impressões, a avaliação e os números por período.' },
  { key: 'diario', path: '/palavras/diario', label: 'Diário terapêutico', icon: 'notebook', group: 'palavras', stage: 'ready', summary: 'Um espaço só seu para se conhecer com calma: jornadas guiadas, emoções, reflexões e a sua trajetória.' },
  { key: 'diario-jornadas', path: '/palavras/diario/jornadas', label: 'Jornadas', icon: 'footprints', group: 'palavras', parent: 'diario', stage: 'ready', summary: 'Vinte jornadas guiadas de autoconhecimento, com capítulos em seis etapas, no seu ritmo.' },
  { key: 'diario-emocional', path: '/palavras/diario/emocional', label: 'Diário emocional', icon: 'smile-plus', group: 'palavras', parent: 'diario', stage: 'ready', summary: 'Registros do que você sente, com intensidade, situação e o que precisou, e o histórico deles.' },
  { key: 'diario-ferramentas', path: '/palavras/diario/ferramentas', label: 'Ferramentas', icon: 'puzzle', group: 'palavras', parent: 'diario', stage: 'ready', summary: 'Gatilhos, padrões, caixa de ferramentas emocionais, inventário pessoal e descobertas.' },
  { key: 'diario-evolucao', path: '/palavras/diario/evolucao', label: 'Minha evolução', icon: 'spiral', group: 'palavras', parent: 'diario', stage: 'ready', summary: 'A linha do tempo do Diário e as suas respostas de antes e de agora, lado a lado.' },
  { key: 'diario-revisoes', path: '/palavras/diario/revisoes', label: 'Revisões', icon: 'calendar-check', group: 'palavras', parent: 'diario', stage: 'ready', summary: 'Revisões opcionais do dia, da semana, do mês e de cada jornada.' },
  { key: 'diario-arquivo', path: '/palavras/diario/arquivo', label: 'Arquivo pessoal', icon: 'archive', group: 'palavras', parent: 'diario', stage: 'ready', summary: 'Tudo o que você escreveu no Diário, com busca, filtros e PDF. Também exportar tudo e apagar tudo.' },

  { key: 'financas', path: '/pilares/financas', label: 'Finanças', icon: 'wallet', group: 'financas', pillar: 'financas', stage: 'ready', summary: 'Visão geral: o que entrou, o que saiu, o que está guardado e o fechamento de cada mês.' },
  { key: 'financas-entradas', path: '/pilares/financas/entradas', label: 'Entradas', icon: 'trending-up', group: 'financas', pillar: 'financas', parent: 'financas', stage: 'ready', summary: 'O que você recebe: previsto, recebido e atrasado, com a evolução da renda.' },
  { key: 'financas-fixas', path: '/pilares/financas/despesas-fixas', label: 'Despesas fixas', icon: 'receipt', group: 'financas', pillar: 'financas', parent: 'financas', stage: 'ready', summary: 'As contas que se repetem, com cada vencimento separado até você marcar como paga.' },
  { key: 'financas-variaveis', path: '/pilares/financas/despesas-variaveis', label: 'Despesas variáveis', icon: 'shopping-bag', group: 'financas', pillar: 'financas', parent: 'financas', stage: 'ready', summary: 'Os gastos do dia a dia, com categorias, limites do mês e os maiores gastos.' },
  { key: 'financas-investimentos', path: '/pilares/financas/investimentos-e-reservas', label: 'Investimentos e reservas', icon: 'piggy-bank', group: 'financas', pillar: 'financas', parent: 'financas', stage: 'ready', summary: 'Os seus investimentos e a reserva de emergência, com aportes, resgates e a evolução.' },
  { key: 'wishlist', path: '/pilares/financas/wishlist', label: 'Wishlist', icon: 'gift', group: 'financas', pillar: 'financas', parent: 'financas', stage: 'ready', summary: 'Tudo o que você quer comprar, nas suas categorias, com foto, valor, loja e link.' },
  { key: 'wishlist-avaliacoes', path: '/pilares/financas/wishlist/avaliacoes', label: 'Avaliações da Wishlist', icon: 'notebook-pen', group: 'financas', pillar: 'financas', parent: 'wishlist', stage: 'ready', summary: 'O que você achou do que comprou.' },
  { key: 'mercado', path: '/pilares/financas/compras', label: 'Compras', icon: 'shopping-basket', group: 'financas', pillar: 'financas', parent: 'financas', stage: 'ready', summary: 'A central de compras: Compras gerais (Wishlist, Beleza e avulsos), o Mercado (o mesmo da Alimentação) e as listas.' },
  { key: 'compras-gerais', path: '/pilares/financas/compras/gerais', label: 'Compras gerais', icon: 'shopping-bag', group: 'financas', pillar: 'financas', parent: 'mercado', stage: 'ready', summary: 'Tudo o que você quer comprar: itens da Wishlist e da Beleza (os mesmos registros) e avulsos, em tabela, lista, kanban, galeria e calendário.' },
  { key: 'compras-mercado', path: '/pilares/financas/compras/mercado', label: 'Mercado', icon: 'shopping-basket', group: 'financas', pillar: 'financas', parent: 'mercado', stage: 'ready', summary: 'O Mercado completo (comida, limpeza, banheiro, lavanderia e casa), com o estoque da casa e da comida.' },
  { key: 'compras-listas', path: '/pilares/financas/compras/listas', label: 'Listas', icon: 'list-checks', group: 'financas', pillar: 'financas', parent: 'mercado', stage: 'ready', summary: 'As listas de compras, com estimado, pago e o lançamento em Finanças.' },
  { key: 'compras-avaliacoes', path: '/pilares/financas/compras/avaliacoes', label: 'Avaliações', icon: 'notebook-pen', group: 'financas', pillar: 'financas', parent: 'mercado', stage: 'ready', summary: 'O que você achou das compras: as da Wishlist, as gerais e o que escolher do Mercado.' },
  { key: 'financas-cartoes', path: '/pilares/financas/cartoes', label: 'Cartões', icon: 'credit-card', group: 'financas', pillar: 'financas', parent: 'financas', hidden: true, inHub: true, stage: 'ready', summary: 'As compras no cartão, em parcelas, e a fatura de cada mês.' },
  { key: 'alimentacao', path: '/corpo/alimentacao', label: 'Alimentação', icon: 'apple', group: 'corpo', pillar: 'saude', linkedTo: 'saude', stage: 'ready', summary: 'As refeições de hoje e de amanhã, o que falta e o que está acabando.' },
  { key: 'alimentacao-refeicoes', path: '/corpo/alimentacao/refeicoes', label: 'Cardápio', icon: 'utensils', group: 'corpo', pillar: 'saude', parent: 'alimentacao', stage: 'ready', summary: 'O planejamento do dia, da semana (começa no domingo) e do mês, com os cinco horários.' },
  { key: 'alimentacao-receitas', path: '/corpo/alimentacao/receitas', label: 'Receitas', icon: 'cooking-pot', group: 'corpo', pillar: 'saude', parent: 'alimentacao', stage: 'ready', summary: 'O que você prepara: frango xadrez, bolo de caneca, café gelado. Com ingredientes, foto e como ficou cada vez.' },
  { key: 'alimentacao-biblioteca', path: '/corpo/alimentacao/biblioteca', label: 'Biblioteca', icon: 'chef-hat', group: 'corpo', pillar: 'saude', parent: 'alimentacao', stage: 'ready', summary: 'O que você compra e tem em casa: peito de frango, arroz, leite, pó de café. As receitas e os pratos saem daqui.' },
  { key: 'alimentacao-estoque', path: '/corpo/alimentacao/estoque', label: 'Estoque', icon: 'archive', group: 'corpo', pillar: 'saude', parent: 'alimentacao', stage: 'ready', summary: 'O que tem em casa, o mínimo e o ideal, as entradas e saídas e a média real de preço.' },
  { key: 'alimentacao-mercado', path: '/corpo/alimentacao/mercado', label: 'Mercado', icon: 'shopping-basket', group: 'corpo', pillar: 'saude', parent: 'alimentacao', stage: 'ready', summary: 'O Mercado (o mesmo de Finanças › Compras), só com a comida: gerar lista pelas refeições, comprar e atualizar o estoque.' },
  { key: 'saude-treinos', path: '/corpo/treinos', label: 'Treinos', icon: 'dumbbell', group: 'corpo', pillar: 'saude', linkedTo: 'saude', stage: 'ready', summary: 'O treino de hoje, a semana e a sua evolução.' },
  { key: 'treinos-rotina', path: '/corpo/treinos/rotina', label: 'Rotina de treinos', icon: 'calendar-days', group: 'corpo', pillar: 'saude', parent: 'saude-treinos', stage: 'ready', summary: 'Os treinos de cada dia da semana e do mês, com o Iniciar.' },
  { key: 'treinos-catalogo', path: '/corpo/treinos/catalogo-de-treinos', label: 'Catálogo de treinos', icon: 'library-big', group: 'corpo', pillar: 'saude', parent: 'saude-treinos', stage: 'ready', summary: 'Os treinos que você montou com os exercícios do catálogo.' },
  { key: 'treinos-exercicios', path: '/corpo/treinos/catalogo-de-exercicios', label: 'Catálogo de exercícios', icon: 'person-standing', group: 'corpo', pillar: 'saude', parent: 'saude-treinos', stage: 'ready', summary: 'Tudo num lugar só: os que já vêm prontos e os que você criar.' },
  { key: 'treinos-evolucao', path: '/corpo/treinos/evolucao', label: 'Evolução', icon: 'trending-up', group: 'corpo', pillar: 'saude', parent: 'saude-treinos', stage: 'ready', summary: 'Uma foto e as medidas por semana, para comparar.' },
  { key: 'treinos-montar', path: '/corpo/treinos/montar-a-rotina', label: 'Montar a rotina', icon: 'calendar-check', group: 'corpo', pillar: 'saude', parent: 'saude-treinos', hidden: true, stage: 'ready', summary: 'Encaixe os treinos e as mini rotinas nos dias da semana. Nada muda antes de você confirmar.' },

  { key: 'saude', path: '/pilares/saude', label: 'Saúde', icon: 'heart', group: 'saude', pillar: 'saude', stage: 'ready', summary: 'Visão geral da saúde: próximas consultas, o que falta agendar, os treinos da semana e o registro de sábado.' },
  { key: 'saude-medicos', path: '/pilares/saude/medicos', label: 'Médicos', icon: 'stethoscope', group: 'saude', pillar: 'saude', parent: 'saude', stage: 'ready', summary: 'Tudo o que falta marcar, o que está marcado e o que já foi, de todas as especialidades.' },
  { key: 'saude-profissionais', path: '/pilares/saude/medicos/profissionais', label: 'Profissionais', icon: 'users', group: 'saude', pillar: 'saude', parent: 'saude-medicos', stage: 'ready', summary: 'Os seus médicos, dentistas e clínicas, cada um ligado às especialidades dele.' },
  { key: 'saude-especialidades', path: '/pilares/saude/medicos/especialidades', label: 'Especialidades', icon: 'heart-pulse', group: 'saude', pillar: 'saude', parent: 'saude-medicos', stage: 'ready', summary: 'Cada especialidade com a próxima e a última vez, os profissionais e tudo o que já foi feito nela.' },
  { key: 'saude-ocorrencias', path: '/pilares/saude/ocorrencias', label: 'Ocorrências', icon: 'activity', group: 'saude', pillar: 'saude', parent: 'saude', stage: 'ready', summary: 'Situações que voltam (ex.: Bartolinite): cada episódio com datas, intensidade, sintomas, remédios (tempo, efeito, troca e gasto), consultas, comparação e resumo para o médico.' },
  { key: 'saude-progresso', path: '/pilares/saude/progresso', label: 'Progresso', icon: 'trending-up', group: 'saude', pillar: 'saude', parent: 'saude', stage: 'ready', summary: 'O geral da sua saúde (Médicos, Alimentação, Treinos e Corpo) e o registro de sábado (peso, medidas e fotos).' },
  { key: 'saude-remedios', path: '/pilares/saude/remedios', label: 'Remédios e vacinas', icon: 'pill', group: 'saude', pillar: 'saude', parent: 'saude', hidden: true, inHub: true, stage: 'ready', summary: 'O que tomar hoje, quanto ainda tem na caixa e as suas vacinas.' },
  { key: 'estudos', path: '/pilares/estudos', label: 'Estudos', icon: 'book-open', group: 'estudos', pillar: 'estudos', stage: 'ready', summary: 'Visão geral dos estudos: o que você está estudando agora, as sessões de hoje, as anotações recentes e o progresso de cada parte.' },
  { key: 'estudos-idiomas', path: '/pilares/estudos/idiomas', label: 'Idiomas', icon: 'languages', group: 'estudos', pillar: 'estudos', parent: 'estudos', stage: 'ready', summary: 'Inglês, Espanhol, Italiano e Francês: o mapa de estudos por nível (A1 a C2), a tabela de acompanhamento, os materiais e o fichário.' },
  { key: 'estudos-pessoais', path: '/pilares/estudos/pessoais', label: 'Estudos Pessoais', icon: 'brain', group: 'estudos', pillar: 'estudos', parent: 'estudos', stage: 'ready', summary: 'As suas categorias de estudo, cada uma com os tópicos, a tabela de acompanhamento e o caderno de cada tópico.' },
  { key: 'estudos-curiosidades', path: '/pilares/estudos/curiosidades', label: 'Curiosidades', icon: 'sparkles', group: 'estudos', pillar: 'estudos', parent: 'estudos', stage: 'ready', summary: 'História, Arte e o que mais você quiser descobrir, no mesmo modelo de categorias e tópicos.' },
  { key: 'estudos-paises', path: '/pilares/estudos/paises', label: 'Países', icon: 'earth', group: 'estudos', pillar: 'estudos', parent: 'estudos', stage: 'ready', summary: 'Os países por continente, cada um com a sua página: informações, seções do caderno, materiais e status.' },
  { key: 'estudos-biblioteca', path: '/pilares/estudos/biblioteca', label: 'Biblioteca', icon: 'library', group: 'estudos', pillar: 'estudos', parent: 'estudos', stage: 'ready', summary: 'Os seus livros, filmes, séries e músicas ligados aos estudos (os mesmos de Livros, Filmes, Séries e Música, sem cópia).' },
  { key: 'estudos-materiais', path: '/pilares/estudos/materiais', label: 'Materiais', icon: 'book-open', group: 'estudos', pillar: 'estudos', parent: 'estudos', stage: 'ready', summary: 'Os vídeos, aulas, links, PDFs e apostilas de todos os tópicos, juntos. Dá para ver só uma área, um idioma, uma categoria ou um continente.' },
  { key: 'estudos-fichario', path: '/pilares/estudos/fichario', label: 'Fichário', icon: 'archive', group: 'estudos', pillar: 'estudos', parent: 'estudos', stage: 'ready', summary: 'Todas as anotações dos tópicos, com divisórias por área, idioma, categoria, nível e continente. Abrir leva ao caderno do tópico.' },
  { key: 'estudos-calendario', path: '/pilares/estudos/calendario', label: 'Calendário de Estudos', icon: 'calendar', group: 'estudos', pillar: 'estudos', parent: 'estudos', stage: 'ready', summary: 'As mesmas visualizações do Calendário geral, só com o que é de estudo: sessões, tarefas, rotina e hábitos de Estudos.' },
  { key: 'espiritualidade', path: '/pilares/espiritualidade', label: 'Espiritualidade', icon: 'moon-star', group: 'espiritualidade', pillar: 'espiritualidade', stage: 'ready', summary: 'A Lua de hoje, os quatro livros, as próximas datas e as práticas.' },
  { key: 'bruxaria', path: '/pilares/espiritualidade/bruxaria', label: 'Bruxaria', icon: 'cauldron', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'espiritualidade', stage: 'ready', color: '#6b4c9a', summary: 'O Grimório, o Livro das Sombras, os estudos, a biblioteca e a rotina de Bruxaria.' },
  { key: 'bruxaria-grimorio', path: '/pilares/espiritualidade/bruxaria/grimorio', label: 'Grimório', icon: 'pentagram', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'bruxaria', stage: 'ready', summary: 'A enciclopédia pessoal de Bruxaria: capítulos, páginas e fichas de conhecimento.' },
  { key: 'bruxaria-sombras', path: '/pilares/espiritualidade/bruxaria/livro-das-sombras', label: 'Livro das Sombras', icon: 'moon', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'bruxaria', stage: 'ready', summary: 'As práticas de Bruxaria, com cada vez que foram realizadas.' },
  ...traditionPages('bruxaria', ['#6b4c9a', '#57508c', '#7a4fae', '#8a5aa0', '#4b3a86', '#6f5a9c']),
  { key: 'pombagira', path: '/pilares/espiritualidade/pombagira', label: 'Pombagira', icon: 'rose', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'espiritualidade', stage: 'ready', color: '#8d2341', summary: 'O Grimório, o Livro das Sombras, os estudos, a biblioteca e a rotina de Pombagira.' },
  { key: 'pombagira-grimorio', path: '/pilares/espiritualidade/pombagira/grimorio', label: 'Grimório', icon: 'rose', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'pombagira', stage: 'ready', summary: 'A enciclopédia pessoal de Pombagira: capítulos, páginas e fichas de conhecimento.' },
  { key: 'pombagira-sombras', path: '/pilares/espiritualidade/pombagira/livro-das-sombras', label: 'Livro das Sombras', icon: 'flame', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'pombagira', stage: 'ready', summary: 'As práticas de Pombagira, com cada vez que foram realizadas.' },
  ...traditionPages('pombagira', ['#8d2341', '#a0405c', '#74213a', '#b05068', '#5a1530', '#96324f']),
  { key: 'calendario-espiritual', path: '/pilares/espiritualidade/calendario-espiritual', label: 'Calendário espiritual', icon: 'calendar-moon', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'espiritualidade', stage: 'ready', color: '#4f6fae', summary: 'O mês, a semana e o dia só com o que é espiritual: Lua, Sabás, Esbás, rituais, rotinas e sonhos.' },
  { key: 'biblioteca-espiritual', path: '/pilares/espiritualidade/biblioteca', label: 'Biblioteca espiritual', icon: 'library', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'espiritualidade', hidden: true, inHub: true, color: '#4d6a8c', stage: 'ready', summary: 'Todos os livros de espiritualidade. São os mesmos da Biblioteca geral.' },
  { key: 'espiritual-praticas', path: '/pilares/espiritualidade/catalogo-de-praticas', label: 'Catálogo de práticas', icon: 'notebook-pen', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'calendario-espiritual', hidden: true, color: '#8a5aa0', stage: 'ready', summary: 'O que eu faço todo dia, toda semana e todo mês. Muda aqui, muda em todos os calendários.' },
  { key: 'espiritual-montar', path: '/pilares/espiritualidade/montar-a-rotina', label: 'Montar a rotina', icon: 'calendar-check', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'calendario-espiritual', hidden: true, color: '#4b3a86', stage: 'ready', summary: 'Encaixe as práticas de Bruxaria e de Pombagira na semana e no mês.' },
  { key: 'conexao-espiritual', path: '/pilares/espiritualidade/conexao-espiritual', label: 'Conexão espiritual', icon: 'candle', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'espiritualidade', stage: 'ready', color: '#a0627c', summary: 'A vela, o caderno de cada dia, a linha do tempo das práticas e as celebrações vividas.' },
  { key: 'taro', path: '/pilares/espiritualidade/taro', label: 'Tarô', icon: 'sparkles', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'espiritualidade', stage: 'ready', color: '#7a4fae', summary: 'As 78 cartas, as tiragens, os estudos e o Livro das Sombras de Tarô.' },
  { key: 'baralho-cigano', path: '/pilares/espiritualidade/baralho-cigano', label: 'Baralho Cigano', icon: 'spade', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'espiritualidade', stage: 'ready', color: '#57508c', summary: 'As cartas, as tiragens, os estudos e o Livro das Sombras de Baralho Cigano.' },
  ...deckPages('taro', [
    ['maiores', 'arcanos-maiores', 'Arcanos Maiores', 'sun', '#7a4fae', 'As 22 cartas do caminho do Louco ao Mundo.'],
    ['menores', 'arcanos-menores', 'Arcanos Menores', 'layers', '#4f6fae', 'As 56 cartas dos quatro naipes.'],
    ['naipes', 'naipes', 'Naipes', 'wine', '#8a5aa0', 'Copas, Espadas, Paus e Ouros, cada um com as cartas dele.'],
    ...SHARED_PARTS('de Tarô'),
  ]),
  ...deckPages('baralho-cigano', [
    ['cartas', 'cartas', 'Cartas', 'spade', '#57508c', 'As 36 cartas do Baralho Cigano.'],
    ['grupos', 'categorias', 'Categorias e grupos', 'layers', '#2f7a60', 'As cartas separadas por grupo.'],
    ...SHARED_PARTS('de Baralho Cigano'),
  ]),
  { key: 'sonhos', path: '/pilares/espiritualidade/sonhos', label: 'Sonhos', icon: 'cloud-moon', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'espiritualidade', stage: 'ready', color: '#3f6a94', summary: 'O diário de sonhos, ligado aos símbolos do Grimório e ao Calendário.' },
  { key: 'rota-do-ano', path: '/pilares/espiritualidade/rota-do-ano', label: 'Roda do Ano', icon: 'orbit', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'espiritualidade', stage: 'ready', color: '#7c5a8e', summary: 'A Lua, os Sabás e os Esbás do ano, com o plano e o relato de cada um.' },
  { key: 'propriedades-magicas', path: '/pilares/espiritualidade/propriedades', label: 'Propriedades e práticas', icon: 'gem', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'espiritualidade', stage: 'ready', color: '#8a4a86', summary: 'O catálogo das propriedades mágicas e dos tipos de prática, com tudo o que se liga a cada um.' },
  { key: 'estoque-espiritual', path: '/pilares/espiritualidade/estoque', label: 'Estoque', icon: 'archive', group: 'espiritualidade', pillar: 'espiritualidade', parent: 'espiritualidade', stage: 'ready', color: '#6f5a9c', summary: 'Ervas, incensos, velas, cristais e o que mais você tem para as práticas.' },
  { key: 'beleza', path: '/pilares/beleza', label: 'Beleza', icon: 'sparkles', group: 'beleza', pillar: 'beleza', stage: 'ready', summary: 'As áreas e os cuidados, a rotina de beleza e os produtos, tudo ligado.' },
  { key: 'beleza-catalogo', path: '/pilares/beleza/catalogo', label: 'Catálogo de beleza', icon: 'notebook-pen', group: 'beleza', pillar: 'beleza', parent: 'beleza', stage: 'ready', summary: 'Cabelo, skincare, unhas…: as suas áreas e os cuidados de cada uma, com quantas vezes, produtos e passo a passo.' },
  { key: 'beleza-rotina', path: '/pilares/beleza/rotina', label: 'Rotina de beleza', icon: 'clock', group: 'beleza', pillar: 'beleza', parent: 'beleza', stage: 'ready', summary: 'Hoje, a semana e o mês dos cuidados, com o check. Monte a rotina arrastando para os dias.' },
  { key: 'beleza-produtos', path: '/pilares/beleza/produtos', label: 'Produtos', icon: 'droplet', group: 'beleza', pillar: 'beleza', parent: 'beleza', stage: 'ready', summary: 'Os seus produtos, com onde comprar, valor, link, usos e quando devem acabar. Ligados à Wishlist e a Finanças.' },
  { key: 'identidade-visual', path: '/pilares/beleza/identidade-visual', label: 'Identidade Visual', icon: 'palette', group: 'beleza', pillar: 'beleza', parent: 'beleza', stage: 'ready', summary: 'Uma jornada para descobrir do que você gosta: estilos, cores, referências, combinações, painéis e a sua evolução.' },
  { key: 'guarda-roupa', path: '/pilares/beleza/guarda-roupa', label: 'Guarda-roupa', icon: 'shirt', group: 'beleza', pillar: 'beleza', parent: 'beleza', stage: 'ready', summary: 'Suas roupas, calçados, bolsas e acessórios por foto: looks, calendário, usos e estatísticas.' },

  { key: 'aparencia', path: '/sistema/aparencia', label: 'Aparência', icon: 'palette', group: 'sistema', stage: 'ready', summary: 'Paletas, menu, blocos, letras, símbolos e a aparência de cada página.' },
  { key: 'configuracoes', path: '/sistema/configuracoes', label: 'Configurações', icon: 'settings', group: 'sistema', stage: 'ready', summary: 'Idioma e região, horário e datas, conta, conexão e lentidão.' },
  { key: 'lixeira', path: '/sistema/lixeira', label: 'Lixeira', icon: 'trash-2', group: 'sistema', stage: 'ready', summary: 'Tudo o que foi excluído, de todas as páginas: restaurar ou apagar de vez.' },
  { key: 'cofre', path: '/sistema/cofre', label: 'Cofre', icon: 'key-round', group: 'sistema', stage: 'ready', summary: 'Senhas e acessos, com criptografia no próprio aparelho.' },
]

export const pageByKey = (key: string) => PAGES.find((p) => p.key === key)
export const groupByKey = (g: NavGroupKey) => NAV_GROUPS.find((x) => x.key === g)
/** Os grupos que são pilares (têm página própria). */
export const isPillarGroup = (g: NavGroupKey | undefined) => !!g && !!groupByKey(g)?.page
/**
 * As páginas listadas embaixo do nome do grupo. Nos grupos comuns, as de primeiro nível (as subpáginas ficam dentro da página-mãe);
 * nos pilares, as páginas de dentro do pilar (a página do pilar é o próprio nome do grupo).
 */
export const pagesInGroup = (g: NavGroupKey) => {
  const main = groupByKey(g)?.page
  return PAGES.filter((p) => p.group === g && !p.inside && (main ? p.parent === main : !p.parent))
}
export const childrenOf = (key: string) => PAGES.filter((p) => p.parent === key)

/** Atalhos padrão da barra inferior do celular (4 + botão Menu). */
export const DEFAULT_MOBILE_SHORTCUTS = ['dashboard', 'calendario', 'pendencias', 'habitos']
