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
      'O Dashboard mostra a rotina, os hábitos, a agenda, as pendências, a casa, os cuidados de beleza, as metas e projetos, os próximos acontecimentos e o resumo dos pilares.',
      'Os blocos leem as informações direto das páginas de origem. Marcar uma tarefa ou um hábito aqui atualiza a página correspondente, e vice-versa.',
      'Use “Organizar blocos” para escolher quais blocos aparecem e em que ordem.',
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
