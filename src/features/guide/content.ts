/**
 * CONTEÚDO DO GUIA.
 * Atualize este arquivo sempre que uma funcionalidade for implementada.
 * Cada página do menu ganha um tópico; páginas ainda não especificadas
 * aparecem como "em construção".
 */
export interface GuideTopic {
  id: string
  title: string
  body: string[]
}

export const GENERAL_TOPICS: GuideTopic[] = [
  {
    id: 'cores',
    title: 'Cores dos pilares e dos status',
    body: [
      'Cada pilar da vida tem uma cor própria: Finanças (verde), Estudos (azul), Espiritualidade (orquídea), Saúde (amarelo) e Beleza (framboesa).',
      'O pilar aparece como uma faixa fina à esquerda dos itens, um ponto colorido no menu ou uma etiqueta com contorno.',
      'O status aparece sempre como um selo preenchido, com ícone e texto: Pendente, Em andamento, Concluído, Cancelado, Pausado e Atrasado.',
      '“Atrasado” é automático: qualquer item com prazo vencido que não foi concluído, cancelado ou pausado aparece como atrasado.',
    ],
  },
  {
    id: 'aparencia',
    title: 'Personalizar a aparência',
    body: [
      'Em Configurações › Aparência você muda fontes, tamanho dos textos, cores gerais, menu, cards, cantos, botões, densidade, ornamentos e as cores dos pilares e status.',
      'Todas as mudanças aparecem primeiro na prévia. Ative “Ver no app inteiro” para testar na tela toda antes de aplicar.',
      'Ao aplicar, escolha onde: todas as páginas, somente a página atual, uma página específica ou várias páginas.',
      'Mudanças gerais nunca apagam as personalizações próprias de uma página sem perguntar. Você decide se mantém ou substitui.',
      'Paletas prontas mudam fundo, textos, menu e cards, mas nunca as cores dos pilares e dos status. Ficam por tema (Místicos, Natureza, Roda do Ano, Whimsical, Estéticas e as clássicas), com busca pelo nome e filtro Claras / Escuras; nas escuras, as cores dos pilares e dos status ficam um pouco mais claras para continuar fáceis de ler (o color code é o mesmo).',
      'Automático (no topo das Paletas): uma paleta clara de dia (6h às 18h) e uma escura à noite, no horário de Brasília. Você escolhe as duas, inclusive entre as suas. Vale para todas as páginas; aplicar outra paleta para todas as páginas desliga o automático.',
      'Em Tipografia, a fonte dos títulos e a do texto são escolhidas separadas, cada uma com a sua lista. As fontes de caligrafia (marcadas “só títulos grandes”) aparecem só no título da página e na saudação; os outros títulos usam uma fonte clássica, para continuar fácil de ler.',
      'Em Cards, o estilo Suave deixa os blocos com cantos bem arredondados e sombra leve.',
      'Em Ícones e cores, toque numa página para trocar o ícone e a cor dela (no menu e no cabeçalho). Muda na hora; “Voltar ao padrão” desfaz.',
      'Em Ornamentos, escolha a cor dos ornamentos (Dourado, Preto, Prata, Vinho, Malva, Lilás, Verde-musgo ou outra), e o enfeite do menu (as fases da Lua, só a Lua de hoje, um ornamento, um seu ou nada). O topo das páginas e os blocos vazios não têm mais ornamento. O “+” envia uma imagem sua (PNG ou SVG do aparelho, de até 400 KB) e já escolhe ela.',
      'Em Minhas paletas você cria uma paleta a partir de uma foto (por exemplo, uma paleta do Pinterest: baixe ou copie a imagem e escolha ou cole aqui) ou salva as cores atuais com um nome, e depois pode editar, duplicar ou excluir. Para aplicar, escolha a paleta e use “Aplicar…”: em todas as páginas ou só nas que quiser.',
    ],
  },
  {
    id: 'salvamento',
    title: 'Salvamento automático e Lixeira',
    body: [
      'Não existe botão salvar: tudo o que você muda é salvo sozinho, em poucos instantes.',
      'No canto superior direito aparece “Salvando…”, “Salvo”, “Sem conexão” ou “Não salvo”.',
      'Se a internet cair, suas alterações ficam guardadas e são enviadas quando a conexão voltar. Evite fechar o app enquanto aparece “Sem conexão”.',
      'Se algo não puder ser salvo, o aviso “Não salvo” mostra o motivo e as opções Tentar de novo ou Descartar.',
      'O que você altera em um aparelho aparece nos outros sem precisar recarregar.',
      'Ao excluir algo, aparece a opção Desfazer. Itens excluídos ficam 30 dias em Configurações › Lixeira, onde podem ser restaurados.',
    ],
  },
  {
    id: 'dashboard',
    title: 'Dashboard',
    body: [
      'No topo ficam a data, a saudação (Bom dia das 5h às 12h, Boa tarde das 12h às 18h, Boa noite das 18h às 5h) e um relógio grande no horário de Brasília. O relógio pode ser escondido em Configurações › Aparência › Componentes.',
      'Logo abaixo, a faixa da Lua mostra a fase de hoje e a porcentagem iluminada. Toque nela para ver os detalhes e as próximas fases.',
      'Ao lado da Lua fica a vela da prática espiritual: ela começa o dia apagada e acende quando você registra uma conexão espiritual ou marca uma atividade espiritual da rotina. Fica acesa, com a chama mexendo, até a meia-noite; no dia seguinte começa apagada de novo. Tocar nela abre o registro da conexão espiritual.',
      'Logo abaixo, os números do dia num cartão só: rotina, agenda (compromissos de hoje), pendências, casa, beleza, hábitos e conexões espirituais. Toque em um número para abrir a página dele.',
      'A vela registra uma oração, meditação, ritual, leitura de tarô ou qualquer outra prática. Você pode criar novos tipos. O histórico fica na área de Espiritualidade.',
      'Os blocos mostram rotina (com o filtro Espiritual), hábitos, pendências (filtros Hoje, Semana, Mês e Atrasadas), casa, beleza, metas e projetos, mini calendário e os atalhos dos Pilares da vida. Blocos da mesma linha ficam sempre com a mesma altura.',
      'Rotina: escolha Diária (o que é de hoje, com check), Semanal (cada atividade numa linha, com um quadradinho por dia da semana para marcar) ou Mensal (o mês, cada dia mais forte quanto mais da rotina foi feito; toque num dia para abrir). O bloco lembra a escolha. “✦ Espiritual” mostra só a rotina espiritual.',
      'Música: o bloco Música (e o botão redondo de nota musical, em todas as páginas) toca sons de ambiente e as suas playlists. Veja “Música e sons de ambiente”.',
      'Toque no nome de uma tarefa, atividade ou hábito para abrir a mini página dele.',
      'Pilares da vida: um mini bloco por pilar, na cor dele, com uma frase do que tem na página e o resumo de hoje (pendências, atrasadas, hábitos, metas). “Editar descrições” troca as frases.',
      'No mini calendário, os pontinhos indicam dias com compromissos e cada dia mostra a fase da Lua; o 1º dia de cada uma das 8 fases tem um anel fino em volta. Passe o mouse (ou segure o dedo) sobre a Lua para ver a fase, o dia da fase e o horário exato das fases principais. Toque em um dia para ver a mini página dele, ou na Lua para ver os detalhes da fase.',
      'O botão de pena, no canto inferior direito de todas as páginas, abre a captura rápida em forma de conversa: escreva e envie (Enter). A 1ª linha vira o título e as outras, a descrição. Tudo vai para a Caixa de entrada.',
      'Tudo o que você marca aqui atualiza a página de origem, e vice-versa. Use “Organizar blocos” para escolher quais blocos aparecem, em que ordem e o tamanho de cada um (P, M, G ou Inteiro).',
    ],
  },
  {
    id: 'caixa-de-entrada',
    title: 'Caixa de entrada',
    body: [
      'É onde fica tudo o que você capturou para não esquecer, pela captura rápida (botão de pena) ou pelo campo no topo desta página. A 1ª linha vira o título e as outras, a descrição.',
      'Os itens aparecem do mais recente para o mais antigo, com a data e a hora em que foram registrados. Use a busca e os filtros Todas, Hoje, Esta semana e Parados há mais de 7 dias.',
      'Cada item tem a etiqueta do pilar para trocar ali mesmo; nas outras visualizações (Cards, Kanban…), as etiquetas são “Organizar” e o pilar.',
      'Visualizações: Lista (com Organizar), Cards, Tabela, Kanban e todas as outras do app. Nelas, cada captura aparece no dia em que foi registrada e continua na Caixa de entrada até você organizar.',
      'Organizar: transforma o item em tarefa de uma página (Pendências, Casa, Beleza, Saúde, Estudos, Finanças, Espiritualidade ou um projeto), com prazo e pilar opcionais, ou em compromisso no Calendário, escolhendo se ele aparece na visão mensal, semanal, diária ou nas 3. Depois disso ele sai da Caixa de entrada e aparece na página escolhida.',
      'Resolvido (✓): para o que não precisa ir para lugar nenhum. Editar (lápis) e Excluir (lixeira) também ficam em cada item, sempre com Desfazer.',
      'Selecionar: escolha vários itens para mover, resolver ou excluir de uma vez.',
      'O número ao lado de “Caixa de entrada” no menu mostra quantos itens estão esperando.',
    ],
  },
  {
    id: 'calendario',
    title: 'Calendário',
    body: [
      'Tudo junto numa página só, puxando de todas as páginas (Pendências, Casa, Beleza, Saúde, Estudos, Finanças, Espiritualidade, Hábitos e Rotina). Mensal: o que tem data marcada (inclusive o que se repete todo mês ou todo ano e a rotina mensal). Semanal: tudo da Mensal + o que é de um dia da semana (“toda segunda”, rotina e hábitos de dias fixos). Diária: tudo, mais a rotina do dia (com passos e mini rotinas) e os hábitos de todo dia.',
      '“+ Novo” cria um Compromisso, uma Tarefa ou uma Atividade da rotina. “Mini rotinas” cria e edita as mini rotinas.',
      'Visualizações: Mensal, Semanal, Diária, Linha do tempo (a semana em faixas, do tamanho que cada coisa dura), Agenda corrida (os próximos 30 dias, um embaixo do outro), Ano inteiro (12 meses; dias mais cheios mais escuros), Roda lunar (o mês num círculo com a Lua de cada dia), Contagem regressiva, Lista e Tabela dos compromissos. Em “Visualizações” você escolhe quais aparecem como abas; a escolha fica salva. Toda página lista também as “Outras do app”, que mostram os dados dela do jeito de outra página.',
      'Contagem regressiva: toque em “Escolher acontecimentos” e marque com a estrela o que quer acompanhar; cada um mostra quantos dias faltam. As fases principais da Lua aparecem junto (dá para desligar).',
      'Em “Aparece no Calendário”, ao criar ou editar uma tarefa ou compromisso, fica marcado Automático (segue a regra acima). Se quiser, escolha à mão Mensal, Semanal e/ou Diária; tocar em Automático volta à regra.',
      'Editar ali mesmo: em qualquer lista, tabela ou card, as etiquetas com borda tracejada trocam na hora (pilar, data, horário, repetição, frequência…). O nome continua abrindo a mini página. Nas grades pequenas (mês, semana, linha do tempo), toque no nome.',
      'Toque num compromisso, tarefa ou atividade da rotina para abrir a mini página dele: detalhes, conflitos, o check “Feito”, Editar, Ver o dia e Excluir. Se ele se repete, Editar e Excluir perguntam: “Só este dia” ou “Todos”. Toque no espaço vazio de um dia (na Mensal) para abrir a mini página do dia.',
      'O check funciona nas três visões, inclusive na Mensal.',
      'Fases da Lua: todas as 8 fases (nova, crescente, quarto crescente, crescente gibosa, cheia, minguante gibosa, quarto minguante e minguante). No dia exato de cada fase principal (nova, quarto crescente, cheia e quarto minguante), a Lua ganha um anel dourado, com o nome e o horário. Passe o mouse ou toque na Lua de qualquer dia para ver a fase.',
      'Visão diária: uma lista só, dividida em Manhã, Tarde, Noite e Sem horário (o que não tem horário aparece também na Semanal, no dia certo). Em cima, etiquetas com quantos já foram feitos, os conflitos (quando dois itens ocupam o mesmo horário; o item ganha a etiqueta “conflito”) e o tempo livre do dia. Atividades com passos abrem ali mesmo. Os hábitos do dia ficam no fim, como pílulas com check. O que é “X vezes por semana/no mês” aparece na Diária enquanto falta para a meta. No fim do card, escolha de que horas a que horas contar o seu dia para o tempo livre.',
      'Tarefas que se repetem (ex.: toda terça) são marcadas como feitas em cada dia, separadamente, e nunca ficam “atrasadas”.',
    ],
  },
  {
    id: 'pendencias',
    title: 'Pendências',
    body: [
      'Tudo o que precisa ser feito, de todas as páginas. A Lista abre no dia (atrasadas primeiro); use Próximos 7 dias, Este mês, Atrasadas ou Todas para ver mais.',
      'Filtre por página (Casa, Beleza, Finanças…) e por pilar. A faixa colorida é a cor do pilar; a prioridade aparece como ↑ Alta, = Média e ↓ Baixa.',
      'Em todas as visualizações, as etiquetas tracejadas de cada pendência trocam ali mesmo: pilar, status, prioridade, prazo e página. O nome abre a mini página.',
      'Visualizações: Lista, Tabela (edite pilar, status, prioridade e prazo direto na célula, ordene e esconda colunas), Kanban por status, Board por página, Cards, Galeria, Moodboard, Pôsteres, Calendário por prazo, Mensal, Semanal, Diária, Linha do tempo, Agenda corrida, Ano inteiro, Matriz, Foco do dia, Diário de bolinhas, Por pilar e Contagem regressiva. Escolha quais aparecem em “Visualizações”.',
      'Kanban: Pendente, Em andamento e Concluído. Arraste o card ou toque na etiqueta de status. As pausadas ficam em Pendente, com a etiqueta “pausada”.',
      'Matriz importante × urgente: 4 quadros (Fazer já, Agendar, Delegar / rápido, Depois). Sozinha, ela considera importante a prioridade Alta e urgente o que está atrasado ou vence até amanhã; arraste um card (ou use a lista no card) para mudar de quadro, e a escolha fica guardada.',
      'Foco do dia: escolha as 3 coisas mais importantes de hoje; o resto fica escondido (toque em “Ver o resto”). Amanhã você escolhe de novo.',
      'Diário de bolinhas: o dia no estilo bullet journal. • tarefa, × feita, ○ compromisso do Calendário, > o que venceu antes e passou para hoje. Toque no símbolo para marcar como feito.',
      'Por pilar: uma coluna para cada pilar; arraste um card para mudar o pilar dele.',
      'Ao criar ou editar, escolha o prazo: “Com data” (com horário, repetição e em quais visões do Calendário aparece) ou “Sem prazo”.',
      'Sem prazo: a pendência fica no grupo “Quando der”, nunca fica atrasada e não aparece no Calendário. O filtro “Sem prazo” mostra só essas.',
    ],
  },
  {
    id: 'rotina',
    title: 'Rotina',
    body: [
      'O que você faz todo dia, toda semana e todo mês, com check de cada vez. Mora dentro do Calendário, junto com tudo (o endereço antigo leva para a visão Diária).',
      'A rotina de todo dia aparece na Diária; a de dias da semana, na Semanal e na Diária; a mensal, nas três. As de “X vezes por semana/no mês” aparecem na Diária enquanto falta para a meta. Dias que ainda não chegaram ficam bloqueados.',
      'Etiquetas tracejadas em cada atividade trocam ali mesmo: pilar, horário, frequência, meta e se é espiritual.',
      '“+ Novo › Atividade da rotina”: horário (opcional), pilar, se é rotina espiritual e a frequência: diária (todo dia ou dias escolhidos), semanal (dias fixos ou X vezes por semana) ou mensal (dias fixos do mês ou X vezes no mês). Dias 29, 30 e 31 caem no último dia nos meses mais curtos.',
      'Na Diária, cada atividade mostra o horário e quanto tempo dura (do início ao fim, ou a soma dos minutos dos passos). Se ela tem passos, toque em “0 de 5” para abrir e dar check em cada passo; quando todos estão feitos, a atividade fica feita.',
      'Passos: ao criar ou editar uma atividade, adicione passos (o que fazer, produto e minutos) ou uma mini rotina.',
      'Mini rotinas: no botão “Mini rotinas”, crie sequências que se repetem (ex.: skincare da manhã: lavar o rosto, tônico, hidratante, protetor) e use dentro de qualquer atividade. Uma mini rotina pode ter outra dentro (até 2 níveis). Mudar a mini rotina muda em todas as atividades que a usam.',
      'Nas visualizações Lista e Tabela do Calendário, a rotina aparece embaixo dos compromissos (todas as atividades por frequência, com o check de hoje). A Corrente mostra os dias seguidos feitos como elos ligados.',
    ],
  },
  {
    id: 'habitos',
    title: 'Hábitos',
    body: [
      'Hábitos diários (todo dia ou em dias escolhidos), semanais (X vezes por semana ou em dias fixos) e mensais (X vezes no mês).',
      'Diária: um mini bloco por hábito, com o quadradão do check (fica cheio na cor do pilar), a sequência e, embaixo, a semana (diários) ou quanto falta na semana/no mês (os de X vezes). O anel no topo mostra quantos foram feitos hoje; os feitos descem para o fim, riscados. “+ Novo hábito” no fim.',
      'Semanal: grade igual à Mensal, com os 7 dias (Diários e Semanais) e o Total. Os mensais ganham um calendário do mês para marcar os dias, com a barra de quanto falta. Mensal: um quadradinho por dia. Cinza = não é dia do hábito; dias que ainda não chegaram ficam bloqueados.',
      'Etiquetas tracejadas em cada hábito trocam ali mesmo: pilar, frequência e meta.',
      'Evolução: percentual feito na semana, no mês ou no ano, sequências, o hábito mais constante, o que precisa de atenção e a tendência das últimas 8 semanas.',
      'Tudo segue a cor do pilar de cada hábito: o anel do dia ganha um pedaço na cor de cada hábito feito, as barras da Evolução são divididas pelas cores, e as legendas mostram as cores de verdade. Sem pilar = cinza-lavanda.',
      'Hábitos de dias fixos também aparecem nas visões semanal e diária do Calendário.',
      'Outras visualizações (escolha em “Visualizações”): Mapa de calor (cada quadradinho é um dia do ano, na cor do pilar), Corrente (“não quebre a corrente”: dias seguidos viram elos; dias que não são do hábito não quebram), Ano inteiro (dias com mais hábitos feitos mais escuros), Equilíbrio dos pilares (gráfico de 5 pontas com quanto cada pilar recebeu de atenção na semana), Tabela e Cards.',
    ],
  },
  {
    id: 'casa',
    title: 'Casa, Catálogo de cômodos e Rotina da casa',
    body: [
      'A Casa tem duas subpáginas, que aparecem no menu dentro dela: Catálogo de cômodos e Rotina da casa.',
      'Catálogo de cômodos: na primeira vez, toque nos cômodos da sua casa e em “Criar”. Para editar um cômodo (nome e ícone) ou excluir, escolha o cômodo e toque em “Editar”. “+ Cômodo” cria outro.',
      'Cada tarefa fica em Todo dia, Toda semana ou Todo mês e tem descrição, passo a passo, produtos usados, tempo, esforço, cuidados e dicas. Toque no nome para abrir e mudar tudo, inclusive quando é feita: todo dia = um horário ou um período (manhã, tarde ou noite); toda semana = o dia da semana; todo mês = o dia do mês.',
      'O Catálogo é a lista de tudo o que existe para fazer. Só o que está “na rotina” entra na Rotina da casa e no Calendário: use “+ pôr na rotina” na tarefa, a chave “Na Rotina da casa” dentro dela, ou “+ Do catálogo” na Rotina da casa.',
      'Rotina da casa: Mensal, Semanal e Diária, com check. A Diária agrupa por cômodo ou por período e mostra as atrasadas (semanais e mensais cujo dia passou sem check). Na Semanal, as de todo dia ficam numa linha só, para não repetir 7 vezes.',
      'As tarefas da Rotina da casa aparecem também no Calendário (com “Casa” embaixo do nome) e no bloco Casa da página principal. Mudar o nome ou o dia pelo Calendário muda no Catálogo também.',
      'A Casa principal mostra os números (feitas hoje e na semana, atrasadas, desejos), Hoje na casa, as outras tarefas da área Casa (as que vêm da Caixa de entrada e de Pendências), a semana por cômodo, o que é do mês e a Wishlist da casa, separada por cômodo (com quantos itens e quanto falta comprar em cada um): prioridade e status trocam ali mesmo.',
      'Cor do cômodo: no Catálogo, escolha o cômodo › Editar › Cor. As tarefas dele aparecem nessa cor no Calendário, na Rotina da casa, na página Casa e no bloco Casa da página principal.',
      'As 3 páginas têm o botão “Visualizações”. Casa: Resumo, Por cômodo e Lista. Catálogo: Por frequência, Por cômodo, Tabela e Cards. Rotina da casa: Diária, Semanal, Mensal, Corrente e Lista. Também dá para ligar qualquer visualização do app (Calendário, Agenda, Kanban…), que mostra as coisas da casa do jeito dela.',
    ],
  },
  {
    id: 'metas',
    title: 'Metas e projetos',
    body: [
      'Diferença: meta é um resultado que você quer alcançar (ex.: ler 20 livros, guardar R$ 5.000). Projeto é um trabalho com começo e fim, dividido em etapas (ex.: organizar a festa). Um projeto pode ser ligado a uma meta: ele é o caminho, a meta é o resultado.',
      'Uma meta pode contar sozinha pelo que você já faz: dias de um hábito feito, vezes de uma atividade da rotina, pendências concluídas (de uma página ou de todas) ou tarefas da Rotina da casa. Ou pode ter um valor que você atualiza (ex.: reais guardados), com “+” e “−” no próprio card.',
      'Em “Como mede”, escolha também o período: até o prazo, por semana ou por mês. Ponha o número da meta e a unidade (livros, dias, R$). O card mostra “2 de 20 dias neste mês” e o ritmo até o prazo.',
      'Dentro da meta ainda tem: por que é importante, início e prazo, marcos (ex.: metade do caminho) e reflexões.',
      'Projeto tem etapas. Cada etapa é uma pendência de verdade: aparece em Pendências (área Metas e projetos) e, com prazo, no Calendário. Marcar a etapa em qualquer lugar faz o projeto andar. Um projeto pode ser ligado a uma meta.',
      'Visualizações: Por pilar, Cards, Linha do tempo (pelo prazo) e Tabela. Em “Visualizações” você liga também as do app (Kanban, Calendário, Agenda…), que mostram as etapas dos projetos. Os filtros são Pendentes (ainda não começou), Em progresso, Concluídas e Todas.',
      'No hábito e na atividade da rotina aparece “Conta para a meta …” quando eles alimentam uma meta.',
    ],
  },
  {
    id: 'explorar',
    title: 'Explorar',
    body: [
      'Guarde os lugares que você quer conhecer em “+ Novo lugar”: fotos, tipo, cidade, endereço, funcionamento, preço, melhor época, com quem, etiquetas, links e notas. A primeira foto é a principal; a estrela numa foto a torna principal.',
      'Os números no topo também são filtros: Quero conhecer (todos os que você ainda não visitou), Planejados, Visitados e Todos. Dá para ver em Cards, Tabela, Galeria (fotos grandes), Moodboard (mural de fotos) ou Lista, e filtrar por Tipo. Em “Visualizações” você escolhe quais aparecem; as do app (Calendário, Agenda…) mostram as visitas agendadas.',
      '“Agendar visita” cria um compromisso no Calendário (aparece na Mensal, Semanal e Diária) e o lugar vira Planejado. Quando você marca a visita como feita no Calendário, o lugar vira Visitado e aparece “Avaliar”. Se o dia passou sem check, o card pergunta: “Fui!” ou “Remarcar”.',
      'Depois de ir: marque “Já visitei” no lugar e ponha a nota (estrelas), o que mais gostou, se voltaria e como foi.',
      '“abrir no mapa” procura o endereço no Google Maps, ou abre o link do mapa que você colou.',
      'As fotos ficam numa pasta privada: só você vê.',
    ],
  },
  {
    id: 'inspiracoes',
    title: 'Inspirações',
    body: [
      'Organize as pastas e playlists que você salva nas redes: pilar (ou Casa/Outros) › categoria › subcategoria. Ex.: Beleza › Cabelo › Penteados.',
      'A página abre com as categorias em cartões. Toque num cartão para entrar na categoria; “‹ Todas as categorias” volta. Os filtros de pilar mostram só os cartões daquele pilar.',
      'Visualizações: Blocos, Lista (uma linha por item, com as bolinhas dos links) e Tabela. Em “Visualizações” dá para ligar outras do app, mas as inspirações não têm data, então elas ficam vazias aqui.',
      '“+ Categoria” cria uma categoria e escolhe o pilar. Dentro dela, “+ Subcategoria”. Cada bloco tem os links do Instagram, TikTok, Pinterest e YouTube (com um nome, se quiser) e quantos outros links precisar. Tocar num link abre a pasta ou playlist.',
      'Cada bloco tem uma capa na cor do pilar. Os links são bolinhas coloridas: tocar abre. As bolinhas apagadas são as redes sem link: tocar põe o link. O “+” põe outro link. O lápis ao lado do nome da categoria edita a categoria.',
      'A estrela favorita uma categoria ou subcategoria; o filtro “★ Favoritos” mostra todos juntos. A busca acha pelo nome ou descrição, mesmo sem acento.',
    ],
  },
  {
    id: 'generos',
    title: 'Gêneros',
    body: [
      'Todos os gêneros e subgêneros, ligados aos seus filmes, séries e livros. Na primeira vez, “Começar com a lista pronta” cria os gêneros mais comuns (só os nomes, com subgêneros). Depois você edita, apaga ou cria os seus em “+ Gênero”.',
      'Cada cartão mostra quantos subgêneros e quantos filmes, séries e livros estão ligados. Toque num cartão: à esquerda aparecem os subgêneros (com “+ subgênero”); à direita, o detalhe do escolhido: descrição, a vibe (palavras), exemplos de títulos da vibe (mesmo os que você ainda não viu), referências visuais (fotos), quanto você já consumiu, a nota média e os pôsteres ligados.',
      'Cada gênero diz para onde vale: Filmes, Séries e/ou Livros. Os filtros do topo mostram só os de cada tipo, e “★ Favoritos” os favoritos. Visualizações: Cards, Lista (em árvore) e Tabela.',
      'Para ligar um título a um gênero: na página do filme ou da série, “Editar informações” › Gênero e subgênero. Dá para escolher vários e criar um gênero novo ali mesmo.',
    ],
  },
  {
    id: 'assistir',
    title: 'Assistir: Filmes e Séries',
    body: [
      'Assistir tem um resumo e 3 subpáginas no menu: Filmes, Séries e Avaliações. O resumo mostra atalhos, “Continuar assistindo” (com “+1 episódio”, que marca o próximo episódio) e o seu ano: filmes vistos, séries finalizadas, nota média e os gêneros mais vistos.',
      'Em Filmes e em Séries, os números do topo (Todos, Quero assistir, Assistindo, Finalizados) também filtram. Visualizações: Pôsteres (pôster com ano, gênero, subgênero e onde assistir), Tabela, Kanban (por status, dá para mudar o status ali) e Galeria. Filtre por Gênero e Plataforma.',
      '“+ Novo filme” ou “+ Nova série”: nome, ano, status, onde assistir, gênero e subgênero, pôster (enviar a imagem ou colar o link), sinopse, criação/direção, elenco, datas e com quem viu. Numa série nova, diga quantas temporadas e episódios por temporada (dá para mudar depois).',
      'A página do título: o status muda ali mesmo (Assistindo põe a data de começo; Finalizado, a de fim). A nota tem meia estrela: toque numa estrela para a nota cheia e de novo para meia a menos. Abas: Review, Temporadas e episódios (séries), Personagens (com foto e por quê), Trilha sonora (com link para ouvir), Favoritos (cenas, frases, momentos) e Criação/Direção e elenco.',
      'Séries: marque cada episódio visto (fica a data). No primeiro, a série vira Assistindo; no último, Finalizada. Cada episódio e cada temporada tem nota e review própria. Dá para pôr ou tirar episódios e temporadas e dar nome aos episódios.',
      'Franquias: em “Editar informações” de um filme, escolha a franquia (ou crie uma) e a ordem. Em Filmes aparece o atalho da franquia: a página dela mostra os filmes na ordem e a review da franquia inteira.',
    ],
  },
  {
    id: 'avaliacoes',
    title: 'Avaliações (escrita guiada)',
    body: [
      'Quando você termina um filme, uma série, uma temporada (em séries com 2 ou mais) ou todos os filmes de uma franquia, ele aparece em “Para escrever”, em Assistir › Avaliações e no resumo de Assistir.',
      'A escrita guiada abre em 5 passos: Primeira impressão, História, Personagens, Detalhes e Nota (com notas por aspecto: história, personagens, visual, trilha e final). Pule qualquer pergunta; em Detalhes, “Criar uma pergunta sua” põe perguntas suas. Salva sozinha: dá para fechar e continuar depois. “Concluir avaliação” leva para “Escritas”.',
      'As perguntas mudam um pouco: episódio tem uma versão curta; temporada pergunta sobre a temporada; franquia pergunta qual filme é o melhor e o pior.',
      'Em “Escritas”: filtre por Filmes ou Séries, nota, ano e gênero, ou busque palavras dentro das reviews. Tocar numa avaliação abre para ler ou mudar.',
    ],
  },
  {
    id: 'musica',
    title: 'Música e sons de ambiente',
    body: [
      'O botão redondo com a nota musical, no canto de baixo de todas as páginas (logo acima do botão de pena), abre a música. O bloco Música da página principal tem as mesmas opções.',
      'Ambiente: 16 sons, gravados de verdade (de uso livre): chuva, tempestade, mar, rio, vento, lareira, floresta, noite com grilos, cafeteria, biblioteca, escrevendo (caneta no papel), páginas virando, livros e os ruídos branco, rosa e marrom. Toque para ligar ou desligar; dá para misturar vários.',
      'Em “Tocando agora” aparece cada som ligado, com 3 intensidades (ex.: chuva fraca, média ou forte; biblioteca e cafeteria vazia, média ou cheia) e o X para desligar. O app lembra a intensidade de cada som. O volume vale para todos e “Parar tudo” desliga tudo.',
      'Cada som baixa só na primeira vez que você liga; depois fica guardado no aparelho e toca mesmo sem internet.',
      'Minhas músicas: “Colar link de playlist” guarda o link de uma playlist, álbum, música ou vídeo do Spotify ou do YouTube, com um nome. O ▶ toca dentro do app. No Spotify, a música inteira toca se você estiver logada nele no mesmo navegador; sem login, toca 30 segundos de cada. Links de outros sites abrem no site.',
      'Fechar o painel ou trocar de página não para a música. Quando algo está tocando, o botão ganha um anel em volta.',
    ],
  },
  {
    id: 'como-usar',
    title: 'Caixa “Como usar”',
    body: [
      'As páginas prontas mostram, embaixo do título, a linha “Como usar esta página”. Toque nela para abrir ou encolher as dicas. “Não mostrar” fecha; o ⓘ ao lado do título traz de volta. Cada página lembra como você deixou, neste aparelho.',
    ],
  },
  {
    id: 'navegacao',
    title: 'Navegação no computador, tablet e celular',
    body: [
      'No computador, o menu lateral fica expandido e pode ser recolhido nas duas setinhas do topo para mostrar só os ícones.',
      'Abaixo do nome VIDARI ficam as 8 fases da Lua em ordem, com a de hoje marcada (dá para trocar em Personalizar › Ornamentos).',
      'Cada grupo do menu abre e fecha na setinha, e o menu lembra como você deixou neste aparelho.',
      'Espiritualidade tem as subpáginas Bruxaria, Pombagira, Calendário espiritual e Conexão espiritual (em construção). Com o menu recolhido, passe o mouse ou toque no ícone da Espiritualidade para ver as subpáginas ao lado.',
      'Cada página tem um ícone duotom: na cor do pilar nas páginas de pilar e na cor principal da paleta nas outras.',
      'No tablet, o menu começa recolhido e pode ser expandido pelo botão no topo.',
      'No celular, a barra inferior traz Início, Calendário, Pendências e Hábitos, e o botão Menu abre o mesmo menu numa gaveta.',
    ],
  },
  {
    id: 'instalar',
    title: 'Instalar o VIDARI no celular',
    body: [
      'No Android (Chrome): abra o VIDARI, toque no menu ⋮ do navegador e escolha “Instalar app” ou “Adicionar à tela inicial”.',
      'No iPhone/iPad (Safari): toque em Compartilhar e escolha “Adicionar à Tela de Início”.',
      'O VIDARI funciona online. Quando houver uma nova versão, um aviso aparece para atualizar.',
    ],
  },
]
