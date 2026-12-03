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
      'Paletas prontas mudam fundo, textos, menu e cards, mas nunca as cores dos pilares e dos status.',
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
      'No topo ficam a data e a fase da Lua de hoje, com a porcentagem iluminada. Toque na Lua para ver os detalhes e as próximas fases.',
      'Logo abaixo, os números do dia: rotina, agenda, pendências, casa, beleza, hábitos e conexões espirituais. Toque em um número para abrir a página dele.',
      'O botão + no número de conexão espiritual registra uma oração, meditação, ritual, leitura de tarô ou qualquer outra prática. Você pode criar novos tipos. O histórico fica na área de Espiritualidade.',
      'Os blocos mostram rotina (com o filtro Espiritual), hábitos, agenda, pendências (filtros Hoje, Semana, Mês e Atrasadas), casa, beleza, metas e projetos, mini calendário e os atalhos dos Pilares da vida. Blocos da mesma linha ficam sempre com a mesma altura.',
      'A Agenda mostra só compromissos: os marcados para hoje e os que se repetem toda semana ou todo mês. A rotina fica no bloco dela.',
      'No mini calendário, os pontinhos indicam dias com compromissos e cada dia mostra a fase da Lua; as fases principais (nova, crescente, cheia e minguante) têm um anel em volta. Toque em um dia para ver a mini página dele, ou na Lua para ver os detalhes da fase.',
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
    id: 'navegacao',
    title: 'Navegação no computador, tablet e celular',
    body: [
      'No computador, o menu lateral fica expandido e pode ser recolhido para mostrar só os ícones.',
      'No tablet, o menu começa recolhido e pode ser expandido pelo botão no topo.',
      'No celular, a barra inferior traz Início, Calendário, Pendências e Hábitos, e o botão Menu abre todas as páginas.',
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
