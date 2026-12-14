/**
 * Conteúdo do Laboratório. Os textos e os exemplos foram escritos para o VIDARI (não são citações de autores).
 * O app ensina e propõe; quem escreve é ela. Nada aqui gera poema.
 */
export type Lesson = { id: string; title: string; what: string; example: string; notice: string; tip?: string; try: string }

export const LESSONS: Lesson[] = [
  {
    id: 'metafora',
    title: 'Metáfora',
    what: 'Dizer que uma coisa é outra, sem o “como”. A metáfora junta dois mundos e deixa quem lê sentir a ligação sozinho.',
    example: 'a tarde é um gato deitado no muro',
    notice: 'A tarde ganhou o jeito do gato: lenta, quente, sem pressa. Ninguém precisou explicar isso.',
    tip: 'Funciona melhor quando as duas coisas são de mundos diferentes, mas têm um detalhe em comum.',
    try: 'Escolha um objeto da sua cozinha e diga que ele é outra coisa. Depois escreva dois versos que continuem essa ideia.',
  },
  {
    id: 'comparacao',
    title: 'Comparação',
    what: 'Aproximar duas coisas usando “como”, “feito”, “igual a”, “parece”. É a prima da metáfora, mais clara e mais suave.',
    example: 'tua voz chega feito chuva em telhado de zinco',
    notice: 'O “feito” avisa que é uma comparação. O som da chuva no zinco traz junto o barulho, o ritmo e a lembrança.',
    tip: 'Evite as comparações gastas (“branco como a neve”). Procure a que só você faria.',
    try: 'Complete de três jeitos diferentes: “o silêncio da casa é como…”. Fique com o mais estranho.',
  },
  {
    id: 'personificacao',
    title: 'Personificação',
    what: 'Dar a algo que não é gente (um objeto, um bicho, um lugar, um sentimento) gestos, vontades ou falas de gente.',
    example: 'a cadeira vazia ainda espera alguém para o jantar',
    notice: '“Esperar” é coisa de gente. Dado à cadeira, ele conta a ausência sem dizer a palavra saudade.',
    try: 'Escolha um lugar da sua casa e escreva o que ele faria se pudesse agir por uma noite.',
  },
  {
    id: 'aliteracao',
    title: 'Aliteração',
    what: 'Repetir o mesmo som de consoante em palavras próximas. Cria música e às vezes imita o que está sendo dito.',
    example: 'o vento varre a varanda vazia',
    notice: 'O som de “v” se repete e lembra o sopro do vento. O verso soa antes de ser entendido.',
    tip: 'Leia em voz alta. Se a repetição travar a boca, tire uma palavra.',
    try: 'Escolha um som (s, r, m, p…) e escreva um verso sobre a chuva que repita esse som pelo menos três vezes.',
  },
  {
    id: 'assonancia',
    title: 'Assonância',
    what: 'Repetir o mesmo som de vogal. Dá cor ao verso: vogais abertas (a, é, ó) soam largas; fechadas (u, i) soam íntimas ou tristes.',
    example: 'na lua nua, tudo é escuro e mudo',
    notice: 'O “u” volta muitas vezes e deixa o verso fechado, noturno, quase sussurrado.',
    try: 'Escreva dois versos sobre uma manhã de sol usando muitas palavras com “a” aberto.',
  },
  {
    id: 'sinestesia',
    title: 'Sinestesia',
    what: 'Misturar os sentidos: ouvir uma cor, tocar um cheiro, provar um som.',
    example: 'o cheiro amarelo do bolo saindo do forno',
    notice: 'Cheiro não tem cor, mas “amarelo” traz o morno, o doce e a luz da cozinha de uma vez só.',
    try: 'Descreva uma música que você ama como se ela tivesse gosto e textura.',
  },
  {
    id: 'antitese',
    title: 'Antítese',
    what: 'Colocar lado a lado ideias opostas: claro e escuro, perto e longe, ficar e partir. O contraste acende as duas.',
    example: 'tão perto da porta, tão longe de ir',
    notice: 'Perto e longe juntos mostram a dúvida sem precisar falar dela.',
    try: 'Escreva quatro versos em que cada um tenha um par de opostos sobre um mesmo dia.',
  },
  {
    id: 'anafora',
    title: 'Anáfora',
    what: 'Repetir a mesma palavra ou expressão no começo de versos seguidos. Cria insistência, oração, ladainha.',
    example: 'volto pela rua de pedra,\nvolto pelo cheiro de pão,\nvolto pela voz que me chamava',
    notice: 'O “volto” repetido dá ritmo e faz cada verso parecer mais um passo do mesmo caminho.',
    try: 'Comece cinco versos com “Lembro”. Deixe cada um levar a uma lembrança diferente.',
  },
  {
    id: 'hiperbole',
    title: 'Hipérbole',
    what: 'Exagerar de propósito para mostrar a força de um sentimento.',
    example: 'chorei um rio inteiro e ainda sobrou sede',
    notice: 'Ninguém chora um rio, mas o exagero mede o tamanho da dor melhor que um número.',
    try: 'Escreva sobre um cansaço ou uma alegria exagerando sem medo. Depois veja qual exagero ficou bonito.',
  },
  {
    id: 'sentidos',
    title: 'Imagens dos sentidos',
    what: 'Mostrar em vez de explicar: o que se vê, ouve, cheira, toca e prova. A imagem concreta faz quem lê estar lá.',
    example: 'a toalha de crochê, a xícara lascada,\no relógio que adiantava cinco minutos',
    notice: 'Nenhuma palavra fala de saudade ou de avó, mas os objetos fazem o trabalho.',
    tip: 'Troque palavras abstratas (tristeza, amor, beleza) por coisas que se podem tocar.',
    try: 'Escreva sobre uma pessoa querida usando só objetos e cheiros, sem dizer o nome dela nem o que você sente.',
  },
  {
    id: 'ritmo',
    title: 'Ritmo e musicalidade',
    what: 'O ritmo vem do tamanho dos versos, das sílabas fortes, das pausas e das repetições. Verso curto acelera ou corta; verso longo respira.',
    example: 'corri.\ncorri até a esquina onde a tarde se dobrava em laranja',
    notice: 'O primeiro verso é um susto de uma palavra. O segundo se espalha, como a própria tarde.',
    tip: 'Leia em voz alta batendo o dedo na mesa nas sílabas fortes. Você vai ouvir onde o verso tropeça.',
    try: 'Escreva um poema de seis versos alternando um verso bem curto e um bem longo.',
  },
  {
    id: 'verso-estrofe',
    title: 'Verso e estrofe',
    what: 'Verso é cada linha do poema; estrofe é o grupo de versos separado por uma linha em branco. Onde a linha quebra muda o sentido e a respiração.',
    example: 'eu ia dizer\nfica\nmas a porta já',
    notice: 'A quebra depois de “dizer” e o “fica” sozinho fazem a palavra pesar. O verso que termina no meio da frase deixa o silêncio falar.',
    tip: 'Experimente quebrar a mesma frase em lugares diferentes e leia cada versão.',
    try: 'Escreva uma frase comum do seu dia e quebre em versos de três jeitos diferentes, um embaixo do outro.',
  },
  {
    id: 'livre-rimada',
    title: 'Poesia livre e rimada',
    what: 'Na poesia rimada, os finais dos versos combinam no som e costuma haver uma medida. Na poesia livre, não há rima nem medida fixa: o ritmo nasce do próprio texto. As duas são poesia.',
    example: 'rimada: a casa dorme, a rua cala,\n          só a lua entra na sala\nlivre: a casa dorme\ne a lua entra sem pedir licença, como sempre fez',
    notice: 'A rima (cala/sala) dá um fecho redondo. O verso livre ganha a liberdade de seguir o pensamento.',
    tip: 'Rima interna (no meio do verso) e rima toante (só a vogal) são jeitos mais sutis de rimar.',
    try: 'Escreva duas versões da mesma ideia: uma com rima no fim dos versos e outra livre.',
  },
]

export type Exercise = { id: string; title: string; prompt: string }

/** Praticar: exercícios curtos. */
export const PRACTICE: Exercise[] = [
  { id: 'emocao-imagem', title: 'Emoção em imagem', prompt: 'Escolha uma emoção (medo, alívio, ciúme, ternura…). Escreva sobre ela sem dizer o nome: só com uma cena, um objeto e um gesto.' },
  { id: 'lembranca', title: 'Uma lembrança', prompt: 'Volte a um cômodo da sua infância. Escreva o que havia na parede, no chão e na janela. Termine com um som que só existia lá.' },
  { id: 'cinco-sentidos', title: 'Os cinco sentidos', prompt: 'Escreva cinco versos sobre o lugar onde você está agora: um para cada sentido. Depois corte o verso mais fraco.' },
  { id: 'carta', title: 'Carta que não será enviada', prompt: 'Escreva para alguém (ou algo) que não vai ler. Comece com “Ainda”.' },
  { id: 'objeto', title: 'Um objeto qualquer', prompt: 'Pegue o objeto mais perto da sua mão. Escreva a vida dele antes de chegar até você.' },
  { id: 'lista', title: 'Poema-lista', prompt: 'Faça uma lista: “coisas que cabem num bolso”, “coisas que esqueci de dizer” ou “o que a chuva leva”. Cada item é um verso.' },
  { id: 'estrutura-3', title: 'Estrutura: três estrofes', prompt: 'Primeira estrofe: o que se vê. Segunda: o que se lembra. Terceira: o que se deseja. Três versos em cada.' },
  { id: 'pergunta', title: 'Só perguntas', prompt: 'Escreva um poema feito só de perguntas para a lua, o mar ou o seu próprio nome.' },
]

/** Aprimorar: olhar de novo para o que já existe. */
export const IMPROVE: Lesson[] = [
  {
    id: 'vocabulario',
    title: 'Vocabulário',
    what: 'A palavra exata faz o verso. “Andar” é diferente de “vagar”, “arrastar-se”, “flanar”.',
    example: 'antes: ela andou pela rua\ndepois: ela arrastou os pés pela rua',
    notice: 'O verbo novo traz cansaço sem precisar de adjetivo.',
    tip: 'Na Oficina você vê as palavras que se repetem no poema e as que você mais usa em todos.',
    try: 'Escolha um verso seu e troque o verbo principal por três verbos mais precisos. Fique com o melhor.',
  },
  {
    id: 'ritmo-aprimorar',
    title: 'Ritmo',
    what: 'Leia o poema em voz alta. Onde a boca tropeça, o verso pede ajuste: uma palavra a menos, uma pausa, outra ordem.',
    example: 'antes: e então naquele momento eu percebi que\ndepois: e então eu soube',
    notice: 'Menos sílabas, o mesmo sentido, mais força.',
    tip: 'O botão “Ouvir em voz alta” da página do poema ajuda a escutar o próprio texto.',
    try: 'Pegue um verso longo seu e escreva uma versão com metade das sílabas.',
  },
  {
    id: 'fluidez',
    title: 'Fluidez',
    what: 'Fluidez é o poema correr sem engasgos: as ideias se ligam, os versos puxam o próximo.',
    example: 'antes: o mar. a areia. eu estava triste.\ndepois: o mar recolhia a areia\ne eu, a mim mesma',
    notice: 'A segunda versão liga as imagens: o gesto do mar vira o gesto dela.',
    try: 'Escolha duas imagens soltas de um poema seu e escreva um verso que ligue uma à outra.',
  },
  {
    id: 'imagens',
    title: 'Imagens',
    what: 'Troque o abstrato pelo concreto. “Senti solidão” vira um lugar, uma luz, um objeto.',
    example: 'antes: senti muita solidão\ndepois: só a luz da geladeira me via',
    notice: 'A imagem é mais precisa que o sentimento dito, e mais nova.',
    try: 'Encontre no seu poema uma palavra abstrata (amor, dor, paz…) e troque por uma cena de um verso.',
  },
  {
    id: 'construcao',
    title: 'Construção dos versos',
    what: 'Onde o verso termina importa. A última palavra do verso fica no ar; a primeira dá a entrada.',
    example: 'antes: e a porta fechou devagar\ndepois: e a porta\nfechou devagar',
    notice: 'A quebra cria um instante de espera antes do fechamento.',
    tip: 'Na Oficina, “Reconstruir um verso” abre um rascunho ao lado: o original não muda.',
    try: 'Reescreva uma estrofe sua mudando só as quebras de linha. Compare as duas.',
  },
]

/** Experimentar: sorteio. */
export const DRAW = {
  temas: ['uma janela', 'a primeira chuva', 'um nome esquecido', 'a cozinha de madrugada', 'o mar visto de longe', 'uma carta antiga', 'o caminho de volta', 'um jardim abandonado', 'uma fotografia', 'a última luz do dia', 'um trem que passa', 'a casa depois da festa', 'um par de sapatos', 'o espelho', 'uma ponte', 'a feira', 'um quintal', 'o silêncio depois da briga', 'um aniversário', 'o primeiro frio'],
  palavras: ['sal', 'fresta', 'linho', 'âmbar', 'retalho', 'maré', 'cal', 'orvalho', 'ferrugem', 'pólen', 'brasa', 'vidraça', 'novelo', 'musgo', 'cântaro', 'pedra', 'eco', 'trigo', 'farol', 'pluma', 'raiz', 'cinza', 'hortelã', 'lume', 'varal', 'concha', 'neblina', 'tear', 'chave', 'semente'],
  imagens: ['uma xícara esfriando na mesa', 'roupas balançando num varal', 'pegadas na areia molhada', 'uma luz acesa numa casa distante', 'um gato dormindo no sol', 'flores secas dentro de um livro', 'chuva escorrendo no vidro do ônibus', 'uma escada que não leva a lugar nenhum', 'um barco parado na lama', 'a sombra de uma árvore no muro'],
  sentimentos: ['saudade', 'alívio', 'espera', 'ternura', 'raiva mansa', 'coragem', 'cansaço', 'deslumbramento', 'culpa', 'paz', 'esperança', 'vergonha', 'gratidão', 'medo', 'alegria pequena'],
}

export const pickFrom = <T>(list: T[], rand = Math.random) => list[Math.floor(rand() * list.length)]!
export function drawSet(rand = Math.random) {
  const words = new Set<string>()
  while (words.size < 3) words.add(pickFrom(DRAW.palavras, rand))
  return { tema: pickFrom(DRAW.temas, rand), palavras: [...words], imagem: pickFrom(DRAW.imagens, rand), sentimento: pickFrom(DRAW.sentimentos, rand) }
}

/**
 * Convites para escrever, no topo de Poemas (14/12: no lugar do “Boa tarde”). Um por dia, sempre o mesmo no mesmo dia;
 * o botão “Outro convite” passa para o seguinte. Frases do próprio VIDARI, sem citar ninguém.
 */
export const INVITES: string[] = [
  'Escreva o que você viu hoje e ninguém notou.',
  'Toda palavra começa pequena. Comece pela sua.',
  'Que cor tem o que você está sentindo agora?',
  'Escreva uma carta para quem você era há dez anos.',
  'Um cheiro que te leva de volta para algum lugar.',
  'O que a janela mostra agora? Comece por aí.',
  'Escreva sobre as suas mãos e o que elas já fizeram.',
  'Uma palavra que você ama só pelo som dela.',
  'O que você guardaria numa caixa para nunca esquecer?',
  'Escreva o silêncio da casa à noite.',
  'Um lugar onde você foi feliz sem perceber.',
  'Comece com “eu lembro” e deixe vir.',
  'O que a Lua de hoje diria se pudesse falar?',
  'Escreva o que você não disse em voz alta.',
  'Uma pessoa, um gesto, um detalhe. Só isso.',
  'Se este dia fosse um bicho, qual seria?',
  'Escreva sobre algo que mudou devagar.',
  'O primeiro verso não precisa ser bom. Só precisa existir.',
  'Descreva uma xícara, uma chave ou uma porta como se fosse a primeira vez.',
  'O que você está esperando? Escreva a espera.',
  'Uma música que tocou e ficou. O que ela deixou?',
  'Escreva o seu nome e o que ele carrega.',
  'O que floresce em você nesta estação?',
  'Escreva um verso para alguém que nunca vai ler.',
]
