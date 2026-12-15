/**
 * "Minha reflexão de hoje": uma pergunta por dia, independente das jornadas.
 * Os 13 temas se alternam dia a dia e, dentro de cada tema, as perguntas também (a mesma o dia todo).
 * "Outra pergunta" passa para a próxima da lista, sem apagar o que já foi escrito.
 */
export interface ReflectionTheme {
  key: string
  label: string
  questions: string[]
}

export const REFLECTION_THEMES: ReflectionTheme[] = [
  {
    key: 'identidade',
    label: 'Identidade',
    questions: [
      'Que parte de você apareceu hoje que quase ninguém conhece?',
      'Se alguém descrevesse o seu dia de hoje, o que diria sobre quem você é?',
      'Em que momento de hoje você se sentiu mais você mesma?',
      'Que palavra descreve a pessoa que você está sendo nesta semana?',
      'O que você fez hoje por escolha própria, e não por hábito ou obrigação?',
      'Que traço seu você gostaria que fosse mais visto pelas pessoas?',
      'Que papel você ocupou hoje que pesou mais, e qual pesou menos?',
      'O que em você permanece igual, mesmo quando tudo em volta muda?',
      'Que gosto, interesse ou opinião seu você deixou de mostrar recentemente?',
      'Se você pudesse se apresentar sem falar do trabalho nem da família, o que diria?',
    ],
  },
  {
    key: 'emocoes',
    label: 'Emoções',
    questions: [
      'Qual emoção ocupou mais espaço em você hoje? Onde ela apareceu no corpo?',
      'Que emoção você tentou esconder ou disfarçar hoje? O que aconteceria se ela fosse vista?',
      'O que mexeu com você hoje mais do que você esperava?',
      'Teve alguma emoção misturada hoje, duas coisas sentidas ao mesmo tempo?',
      'Qual emoção você costuma sentir e ter dificuldade de nomear?',
      'O que a sua emoção mais forte de hoje parecia estar pedindo?',
      'Em que momento de hoje você se sentiu leve, mesmo que por pouco tempo?',
      'Que emoção você recebeu de outra pessoa e carregou como se fosse sua?',
      'Como você reagiu à primeira emoção difícil do dia?',
      'Se o seu humor de hoje fosse um clima, qual seria? E o que o formou?',
    ],
  },
  {
    key: 'autocuidado',
    label: 'Autocuidado',
    questions: [
      'O que você fez hoje que foi bom para você, por menor que seja?',
      'Do que o seu corpo precisou hoje e o que ele recebeu?',
      'Que necessidade sua ficou para depois hoje? Para quando ela vai ficar?',
      'Como foi o seu descanso nos últimos dias? O que ajudou e o que atrapalhou?',
      'Que gesto de cuidado consigo mesma você costuma esquecer?',
      'O que você faria amanhã se pudesse se tratar como trata alguém que ama?',
      'Que pausa você fez hoje? Se não fez, o que impediu?',
      'Que tipo de cuidado você mais sente falta de receber, e consegue se dar um pouco dele?',
      'O que você comeu, bebeu, ouviu ou viu hoje que te nutriu de verdade?',
      'Qual é o menor passo de cuidado possível para amanhã?',
    ],
  },
  {
    key: 'relacoes',
    label: 'Relações',
    questions: [
      'Com quem você se sentiu mais à vontade hoje? O que tornou isso possível?',
      'Que conversa de hoje ficou ecoando em você?',
      'Quem você gostaria de ter por perto agora, e por quê?',
      'Teve algum momento hoje em que você se sentiu incompreendida? O que você queria que tivessem entendido?',
      'O que você ofereceu a alguém hoje? E o que recebeu?',
      'Que relação na sua vida pede mais atenção neste momento?',
      'O que você não disse hoje e ainda está guardado?',
      'Como você se sentiu depois de estar com pessoas hoje: mais cheia ou mais vazia?',
      'Quem te fez bem recentemente sem saber?',
      'Que tipo de presença você quer ser para as pessoas próximas?',
    ],
  },
  {
    key: 'gratidao',
    label: 'Gratidão',
    questions: [
      'Que coisa pequena de hoje merece ser lembrada?',
      'Pelo que você é grata hoje que ontem passou despercebido?',
      'Que parte da sua rotina sustenta você sem que você perceba?',
      'Quem facilitou o seu dia hoje, de algum jeito?',
      'Que coisa simples você teria saudade se perdesse?',
      'Que dificuldade de antes hoje já não pesa tanto?',
      'O que o seu corpo permitiu que você fizesse hoje?',
      'Que lugar, cheiro, som ou imagem de hoje te trouxe algo bom?',
      'Que aprendizado recente você agradece, mesmo que tenha custado?',
      'O que de bom você fez por alguém e merece reconhecer?',
    ],
  },
  {
    key: 'limites',
    label: 'Limites',
    questions: [
      'Em que momento desta semana você disse sim querendo dizer não?',
      'O que você tolerou hoje que não gostaria de tolerar mais?',
      'Que limite seu foi respeitado hoje? Como foi sentir isso?',
      'Que pedido você recebeu e ficou sem saber como recusar?',
      'Onde o seu tempo foi para coisas que não eram suas?',
      'Que limite você precisa colocar em si mesma, e não nos outros?',
      'Como o seu corpo avisa quando um limite foi ultrapassado?',
      'Que frase simples ajudaria você a dizer não com mais tranquilidade?',
      'Com quem é mais difícil sustentar um limite? O que você teme que aconteça?',
      'O que mudaria nos seus dias se você protegesse um pouco mais o seu espaço?',
    ],
  },
  {
    key: 'desejos',
    label: 'Desejos',
    questions: [
      'O que você quis hoje, de verdade, mesmo sem fazer?',
      'Que vontade antiga voltou a aparecer recentemente?',
      'Se você tivesse um dia livre amanhã, o que faria primeiro?',
      'Que desejo você costuma achar bobo demais para levar a sério?',
      'O que você deseja sentir mais vezes?',
      'Que desejo seu você raramente diz em voz alta?',
      'Qual foi a última vez que você fez algo só porque queria?',
      'O que você deseja que ainda não tem nome nem forma?',
      'Que vontade sua entra em conflito com o que se espera de você?',
      'Que pequeno desejo dá para realizar ainda esta semana?',
    ],
  },
  {
    key: 'escolhas',
    label: 'Escolhas',
    questions: [
      'Que escolha de hoje combinou com quem você quer ser?',
      'Que decisão você está adiando? O que torna difícil decidir?',
      'Que escolha recente você faria igual, e qual faria diferente?',
      'O que pesou mais na sua decisão mais importante desta semana: medo, desejo, dever ou cuidado?',
      'Que escolha você fez para agradar alguém?',
      'O que você escolheu não fazer hoje, e como foi isso?',
      'Que caminho você descartou rápido demais e talvez mereça outro olhar?',
      'Que escolha pequena, repetida todo dia, está moldando a sua vida?',
      'Quando você confia mais nas suas escolhas? O que está presente nesses momentos?',
      'Se ninguém fosse julgar, que escolha você faria agora?',
    ],
  },
  {
    key: 'autoconhecimento',
    label: 'Autoconhecimento',
    questions: [
      'O que você percebeu hoje sobre o jeito como reage às coisas?',
      'Que pensamento se repetiu na sua cabeça hoje?',
      'O que te irritou hoje e o que isso diz sobre o que é importante para você?',
      'Em que situação você agiu no automático hoje?',
      'O que você descobriu recentemente sobre si mesma que te surpreendeu?',
      'Que pergunta sobre você mesma ainda não tem resposta?',
      'O que a sua reação mais forte de hoje revela sobre as suas necessidades?',
      'Em que você mudou no último ano, mesmo que ninguém tenha notado?',
      'Que crença sua foi posta à prova hoje?',
      'O que você costuma fazer quando não sabe o que sente?',
    ],
  },
  {
    key: 'futuro',
    label: 'Futuro',
    questions: [
      'Como você gostaria de estar daqui a um ano? Que detalhe dessa imagem é mais nítido?',
      'Que semente você plantou hoje para o futuro, mesmo pequena?',
      'O que te dá esperança quando pensa no que vem pela frente?',
      'Que preocupação com o futuro tem ocupado a sua cabeça? O que está ao seu alcance hoje?',
      'O que você gostaria que a você do futuro soubesse sobre este momento?',
      'Que hábito de hoje você quer que ainda exista daqui a cinco anos?',
      'O que você deseja deixar de carregar até o fim deste ano?',
      'Que futuro você imaginava antes e já não deseja mais?',
      'Qual é o próximo passo pequeno em direção à vida que você quer?',
      'Que tipo de pessoa você está se tornando com as escolhas desta semana?',
    ],
  },
  {
    key: 'conquistas',
    label: 'Conquistas',
    questions: [
      'O que você conseguiu hoje que merece ser reconhecido, mesmo que pareça pouco?',
      'Que dificuldade você atravessou recentemente e ainda não se deu crédito por isso?',
      'O que você faz bem e costuma tratar como se fosse nada?',
      'Que conquista sua ninguém viu, mas você sabe o quanto custou?',
      'Do que a você de alguns anos atrás teria orgulho hoje?',
      'Que coisa você aprendeu a fazer sozinha?',
      'Qual foi o momento desta semana em que você foi corajosa?',
      'Como você costuma comemorar o que conquista? Gostaria de fazer diferente?',
      'Que progresso lento está acontecendo na sua vida, longe dos olhos?',
      'O que você concluiu recentemente, do começo ao fim?',
    ],
  },
  {
    key: 'necessidades',
    label: 'Necessidades',
    questions: [
      'Do que você mais precisa neste momento: descanso, companhia, silêncio, movimento ou outra coisa?',
      'Que necessidade sua ficou sem resposta hoje?',
      'O que você precisa ouvir hoje e de quem?',
      'Que necessidade você costuma esconder para não incomodar?',
      'Como seria pedir, com clareza, uma coisa de que você precisa?',
      'Que necessidade sua foi atendida hoje, mesmo que só um pouco?',
      'Por trás do cansaço de hoje, o que você estava precisando?',
      'Que tipo de apoio faria diferença nesta semana?',
      'O que você precisa deixar de fazer para cuidar melhor das suas necessidades?',
      'Que necessidade sua mudou nos últimos tempos?',
    ],
  },
  {
    key: 'imagem',
    label: 'Minha imagem',
    questions: [
      'Como você se sentiu com a sua imagem hoje?',
      'Que roupa ou detalhe fez você se sentir mais você mesma recentemente?',
      'Que cor, forma ou estilo você tem vontade de experimentar, e o que te segura?',
      'Em que momento você se olhou no espelho e gostou do que viu?',
      'O que a sua imagem de hoje contava sobre o seu humor?',
      'Que peça você guarda mas não usa, e por quê?',
      'De quem você herdou ideias sobre o que fica “bem” em você? Elas ainda fazem sentido?',
      'Se a sua imagem pudesse mudar uma coisa este mês, qual seria?',
      'Como você quer se sentir quando se arruma?',
      'Que elogio sobre a sua aparência você recebeu e não acreditou?',
    ],
  },
]

export const themeByKey = (key: string) => REFLECTION_THEMES.find((t) => t.key === key)

/** Número do dia (a partir de 1970) de uma data AAAA-MM-DD, sem fuso. */
const dayNumber = (iso: string) => Math.floor(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000)

/** A pergunta de um dia: o tema muda a cada dia; `shift` = quantas vezes ela tocou em "Outra pergunta". */
export function reflectionOf(day: string, shift = 0): { theme: ReflectionTheme; q: string } {
  const n = dayNumber(day)
  const theme = REFLECTION_THEMES[(((n + shift) % REFLECTION_THEMES.length) + REFLECTION_THEMES.length) % REFLECTION_THEMES.length]!
  const round = Math.floor(n / REFLECTION_THEMES.length) + Math.floor(shift / REFLECTION_THEMES.length) * 3
  return { theme, q: theme.questions[round % theme.questions.length]! }
}
