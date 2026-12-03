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
      'Paletas prontas mudam fundo, textos, menu e cards, mas nunca as cores dos pilares e dos status. Há paletas claras e escuras; nas escuras, as cores dos pilares e dos status ficam um pouco mais claras para continuar fáceis de ler (o color code é o mesmo).',
      'Automático (no topo das Paletas): uma paleta clara de dia (6h às 18h) e uma escura à noite, no horário de Brasília. Você escolhe as duas, inclusive entre as suas. Vale para todas as páginas; aplicar outra paleta para todas as páginas desliga o automático.',
      'Em Tipografia, a fonte dos títulos e a do texto são escolhidas separadas, cada uma com a sua lista de fontes clássicas e fáceis de ler.',
      'Em Ícones, toque numa página para trocar o ícone dela (no menu e no cabeçalho). Muda na hora; “Voltar ao padrão” desfaz.',
      'Em Ornamentos, escolha o ornamento do topo e o da página vazia de cada página, entre os ornamentos em linha dourada ou os seus. “Adicionar o seu” aceita uma imagem PNG ou SVG do aparelho, de até 400 KB.',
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
      'Logo abaixo, a faixa da Lua mostra a fase de hoje, a porcentagem iluminada e a próxima fase principal (ex.: “nova em 8/12”). Toque nela para ver os detalhes e as próximas fases.',
      'Ao lado da Lua fica uma vela acesa: tocar nela abre o registro da conexão espiritual.',
      'Logo abaixo, os números do dia: rotina, agenda, pendências, casa, beleza, hábitos e conexões espirituais. Toque em um número para abrir a página dele.',
      'O botão + no número de conexão espiritual registra uma oração, meditação, ritual, leitura de tarô ou qualquer outra prática. Você pode criar novos tipos. O histórico fica na área de Espiritualidade.',
      'Os blocos mostram rotina (com o filtro Espiritual), hábitos, agenda, pendências (filtros Hoje, Semana, Mês e Atrasadas), casa, beleza, metas e projetos, mini calendário e os atalhos dos Pilares da vida. Blocos da mesma linha ficam sempre com a mesma altura.',
      'A Agenda mostra só compromissos: os marcados para hoje e os que se repetem toda semana ou todo mês. A rotina fica no bloco dela.',
      'No mini calendário, os pontinhos indicam dias com compromissos e cada dia mostra a fase da Lua; o 1º dia de cada uma das 8 fases tem um anel fino em volta. Passe o mouse (ou segure o dedo) sobre a Lua para ver a fase, o dia da fase e o horário exato das fases principais. Toque em um dia para ver a mini página dele, ou na Lua para ver os detalhes da fase.',
      'O botão de pena, no canto inferior direito, abre a captura rápida em forma de conversa: escreva e envie (Enter). A 1ª linha vira o título e as outras, a descrição. Tudo vai para a Caixa de entrada.',
      'Tudo o que você marca aqui atualiza a página de origem, e vice-versa. Use “Organizar blocos” para escolher quais blocos aparecem, em que ordem e o tamanho de cada um (P, M, G ou Inteiro).',
    ],
  },
  {
    id: 'caixa-de-entrada',
    title: 'Caixa de entrada',
    body: [
      'É onde fica tudo o que você capturou para não esquecer, pela captura rápida (botão de pena) ou pelo campo no topo desta página. A 1ª linha vira o título e as outras, a descrição.',
      'Os itens aparecem do mais recente para o mais antigo, com a data e a hora em que foram registrados. Use a busca e os filtros Hoje, Esta semana e Parados há mais de 7 dias.',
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
      'Visualizações: Mensal, Semanal, Diária, Linha do tempo (a semana em faixas, do tamanho que cada coisa dura), Agenda corrida (os próximos 30 dias, um embaixo do outro), Ano inteiro (12 meses; dias mais cheios mais escuros), Roda lunar (o mês num círculo com a Lua de cada dia), Contagem regressiva, Lista e Tabela dos compromissos. Em “Visualizações” você escolhe quais aparecem como abas; a escolha fica salva.',
      'Contagem regressiva: toque em “Escolher acontecimentos” e marque com a estrela o que quer acompanhar; cada um mostra quantos dias faltam. As fases principais da Lua aparecem junto (dá para desligar).',
      'Junta compromissos, tarefas de todas as páginas (Pendências, Casa, Beleza, Saúde…), rotina e hábitos de dias fixos. Cada tarefa e compromisso pode escolher em quais visões aparece (Mensal, Semanal, Diária).',
      'Toque num compromisso, tarefa ou atividade da rotina para abrir a mini página dele: detalhes, conflitos, o check “Feito”, Editar, Ver o dia e Excluir. Se ele se repete, Editar e Excluir perguntam: “Só este dia” ou “Todos”. Toque no espaço vazio de um dia (na Mensal) para abrir a mini página do dia.',
      'O check funciona nas três visões, inclusive na Mensal.',
      'Fases da Lua: todas as 8 fases (nova, crescente, quarto crescente, crescente gibosa, cheia, minguante gibosa, quarto minguante e minguante). No dia exato de cada fase principal (nova, quarto crescente, cheia e quarto minguante), a Lua ganha um anel dourado, com o nome e o horário. Passe o mouse ou toque na Lua de qualquer dia para ver a fase.',
      'Visão diária: o dia hora a hora, com alerta de conflito quando dois itens ocupam o mesmo horário e os horários livres. Escolha em “Resumo do dia” de que horas a que horas contar o seu dia. Toque num horário vazio para criar um compromisso.',
      'Tarefas que se repetem (ex.: toda terça) são marcadas como feitas em cada dia, separadamente, e nunca ficam “atrasadas”.',
    ],
  },
  {
    id: 'pendencias',
    title: 'Pendências',
    body: [
      'Tudo o que precisa ser feito, de todas as páginas. A Lista abre no dia (atrasadas primeiro); use Próximos 7 dias, Este mês, Atrasadas ou Todas para ver mais.',
      'Filtre por página (Casa, Beleza, Finanças…) e por pilar. A faixa colorida é a cor do pilar; a prioridade aparece como ↑ Alta, = Média e ↓ Baixa.',
      'Visualizações: Lista, Tabela (edite pilar, status, prioridade e prazo direto na célula, ordene e esconda colunas), Kanban por status, Board por página, Cards, Galeria, Moodboard, Pôsteres, Calendário por prazo, Mensal, Semanal, Diária, Linha do tempo, Agenda corrida, Ano inteiro, Matriz, Foco do dia, Diário de bolinhas, Por pilar e Contagem regressiva. Escolha quais aparecem em “Visualizações”.',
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
      'O que você faz todo dia, toda semana e todo mês, com check de cada vez. Fica no menu, em Organização.',
      'Diária: as atividades do dia, mais as da semana e do mês marcadas para aquele dia. Semanal: os 7 dias para marcar. Mensal: os dias do mês para marcar. Dias que ainda não chegaram ficam bloqueados.',
      'Nova atividade: horário (opcional), pilar, se é rotina espiritual e a frequência: diária (todo dia ou dias escolhidos), semanal (dias fixos ou X vezes por semana) ou mensal (dias fixos do mês ou X vezes no mês). Dias 29, 30 e 31 caem no último dia nos meses mais curtos.',
      'Filtro Espiritual: mostra só a rotina espiritual.',
      'Outras visualizações (escolha em “Visualizações”): Linha do tempo (a semana em faixas de horário), Lista (todas as atividades por frequência, com o check de hoje), Tabela e Corrente (os dias seguidos feitos viram elos ligados).',
      'No Calendário, a rotina diária e a semanal aparecem na Semanal e na Diária; a mensal também na Mensal. Dá para dar check em qualquer uma delas.',
    ],
  },
  {
    id: 'habitos',
    title: 'Hábitos',
    body: [
      'Hábitos diários (todo dia ou em dias escolhidos), semanais (X vezes por semana ou em dias fixos) e mensais (X vezes no mês).',
      'Diária: o check do dia. Semanal: os 7 dias para marcar; dias apagados não são dias do hábito. Mensal: um quadradinho por dia. Dias que ainda não chegaram ficam bloqueados.',
      'Evolução: percentual feito na semana, no mês ou no ano, sequências, o hábito mais constante, o que precisa de atenção e a tendência das últimas 8 semanas.',
      'Tudo segue a cor do pilar de cada hábito: o anel do dia ganha um pedaço na cor de cada hábito feito, as barras da Evolução são divididas pelas cores, e as legendas mostram as cores de verdade. Sem pilar = cinza-lavanda.',
      'Hábitos de dias fixos também aparecem nas visões semanal e diária do Calendário.',
      'Outras visualizações (escolha em “Visualizações”): Mapa de calor (cada quadradinho é um dia do ano, na cor do pilar), Corrente (“não quebre a corrente”: dias seguidos viram elos; dias que não são do hábito não quebram), Ano inteiro (dias com mais hábitos feitos mais escuros), Equilíbrio dos pilares (gráfico de 5 pontas com quanto cada pilar recebeu de atenção na semana), Tabela e Cards.',
    ],
  },
  {
    id: 'navegacao',
    title: 'Navegação no computador, tablet e celular',
    body: [
      'No computador, o menu lateral fica expandido e pode ser recolhido para mostrar só os ícones.',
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
