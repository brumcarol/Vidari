import type { ReviewTarget } from './entities'

/**
 * A escrita guiada: 12 etapas de perguntas (filme, série, temporada, coleção e livro), uma versão curta para
 * episódio e uma própria para lugares do Explorar. Todas podem ser puladas ou escondidas.
 * As perguntas criadas por ela ficam nas preferências e as respostas em answers com a chave "q:<pergunta>".
 * Os ids antigos (frase, sentimentos, expectativa, sobre, gostou…) continuam, para as avaliações já escritas.
 */
export type QuestionType = 'short' | 'long' | 'choice' | 'multi' | 'feelings' | 'rating' | 'aspects' | 'links'
export interface Question {
  id: string
  label: string
  type: QuestionType
  options?: string[]
  placeholder?: string
  /** dica pequena embaixo da pergunta */
  hint?: string
  /** na de várias respostas: a opção que desmarca as outras (ex.: “Nada disso”) */
  none?: string
}
export interface Step {
  key: string
  label: string
  questions: Question[]
}

export const FEELINGS = ['emocionada', 'surpresa', 'pensativa', 'feliz', 'apaixonada', 'ansiosa', 'assustada', 'chocada', 'nostálgica', 'triste', 'confortável', 'entediada']
export const PLACE_FEELINGS = ['acolhida', 'feliz', 'em paz', 'animada', 'inspirada', 'romântica', 'nostálgica', 'cansada', 'desconfortável', 'decepcionada']
export const CUSTOM_PREFIX = 'q:'

/** Grupo de perguntas próprias e escondidas (guardadas nas preferências). */
export type ReviewGroup = 'filme' | 'serie' | 'livro' | 'lugar' | 'album' | 'compra'
export const groupOf = (t: ReviewTarget): ReviewGroup => (t === 'desejo' || t === 'compra' ? 'compra' : t === 'album' ? 'album' : t === 'livro' || t === 'saga' ? 'livro' : t === 'lugar' ? 'lugar' : t === 'filme' || t === 'franquia' ? 'filme' : 'serie')

const isBook = (t: ReviewTarget) => t === 'livro' || t === 'saga'

export function aspectsFor(t: ReviewTarget): { id: string; label: string }[] {
  if (t === 'lugar')
    return [
      { id: 'ambiente', label: 'Ambiente' },
      { id: 'atendimento', label: 'Atendimento' },
      { id: 'qualidade', label: 'Comida ou experiência' },
      { id: 'preco', label: 'Preço' },
      { id: 'localizacao', label: 'Localização' },
    ]
  if (t === 'desejo' || t === 'compra')
    return [
      { id: 'qualidade', label: 'Qualidade' },
      { id: 'preco', label: 'Preço' },
      { id: 'beleza', label: 'Beleza' },
      { id: 'uso', label: 'Uso' },
    ]
  if (isBook(t))
    return [
      { id: 'historia', label: 'História' },
      { id: 'personagens', label: 'Personagens' },
      { id: 'escrita', label: 'Escrita' },
      { id: 'ritmo', label: 'Ritmo' },
      { id: 'final', label: 'Final' },
    ]
  return [
    { id: 'historia', label: 'História' },
    { id: 'personagens', label: 'Personagens' },
    { id: 'visual', label: 'Visual' },
    { id: 'trilha', label: 'Trilha sonora' },
    { id: 'final', label: 'Final' },
  ]
}

const choice = (id: string, label: string, options: string[], hint?: string): Question => ({ id, label, type: 'choice', options, hint })
/** Várias respostas (chips que marcam e desmarcam). A resposta fica num texto só, separada por vírgula. */
const multi = (id: string, label: string, options: string[], none?: string): Question => ({ id, label, type: 'multi', options, none })
export const MULTI_SEP = ', '
/** As respostas marcadas. Uma resposta antiga (de quando a pergunta era de uma resposta só) ou escrita por ela continua valendo. */
export function splitMulti(value: string | undefined, options: string[] = []): string[] {
  const v = (value ?? '').trim()
  if (!v) return []
  if (options.includes(v)) return [v]
  return [...new Set(v.split(MULTI_SEP).map((x) => x.trim()).filter(Boolean))]
}
/** Marca ou desmarca uma resposta; a opção “nenhuma” desmarca as outras (e vice-versa). */
export function toggleMulti(current: string[], option: string, none?: string): string[] {
  if (current.includes(option)) return current.filter((x) => x !== option)
  if (none && option === none) return [none]
  return [...current.filter((x) => x !== none), option]
}
export const joinMulti = (list: string[]) => list.join(MULTI_SEP)
const long = (id: string, label: string, hint?: string, placeholder?: string): Question => ({ id, label, type: 'long', hint, placeholder })
const short = (id: string, label: string, hint?: string, placeholder?: string): Question => ({ id, label, type: 'short', hint, placeholder })
const YES = ['Sim', 'Talvez', 'Não']

function placeSteps(): Step[] {
  return [
    { key: 'antes', label: 'Antes', questions: [long('por_que', 'Por que você quis ir?', 'Indicação, foto, vontade antiga…'), short('com_quem', 'Com quem você foi?'), short('quando', 'Quando foi? Que dia e horário?'), choice('expectativa', 'Correspondeu ao que você esperava?', ['Superou', 'Foi o esperado', 'Decepcionou'])] },
    { key: 'impressao', label: 'Primeira impressão', questions: [short('frase', 'Em uma frase: como foi?'), short('tres_palavras', 'Em três palavras', undefined, 'ex.: aconchegante, cheiroso, calmo'), long('chegada', 'Como foi a chegada?', 'Fachada, recepção, a primeira coisa que você notou.')] },
    { key: 'ambiente', label: 'Ambiente', questions: [long('ambiente', 'Como é o ambiente?', 'Luz, barulho, decoração, cheiro, música.'), long('lugar_favorito', 'Qual o melhor cantinho do lugar?'), choice('barulho', 'Barulho', ['Silencioso', 'Agradável', 'Barulhento'])] },
    { key: 'atendimento', label: 'Atendimento', questions: [long('atendimento', 'Como foi o atendimento?'), choice('espera', 'Esperou muito?', ['Nada', 'Um pouco', 'Bastante'])] },
    { key: 'experiencia', label: 'O que fez ou pediu', questions: [long('pediu', 'O que você pediu ou fez?'), long('melhor', 'O que foi o melhor?'), long('nao_gostou', 'O que não gostou?')] },
    { key: 'sentimentos', label: 'Sentimentos', questions: [{ id: 'sentimentos', label: 'Como você se sentiu lá?', type: 'feelings' }, long('momento', 'Um momento que você quer lembrar')] },
    { key: 'preco', label: 'Preço', questions: [short('gastou', 'Quanto gastou, mais ou menos?', undefined, 'ex.: R$ 80 para duas pessoas'), choice('vale', 'Vale o preço?', ['Vale muito', 'Vale', 'Caro para o que é'])] },
    { key: 'dicas', label: 'Dicas', questions: [short('horario', 'Melhor dia e horário para ir'), short('ir_com', 'Com quem ir?', undefined, 'ex.: com amigas, sozinha, a dois'), long('dicas', 'Dicas para a próxima vez', 'Reserva, estacionamento, o que pedir, o que evitar.')] },
    { key: 'fotos', label: 'Fotos e detalhes', questions: [long('detalhes', 'Detalhes que você não quer esquecer', 'As fotos ficam na página do lugar.')] },
    { key: 'me_lembra', label: 'Me lembra', questions: [{ id: 'me_lembra', label: 'O lugar te lembra o quê?', type: 'links', hint: 'Músicas, filmes, livros, séries, outros lugares, pessoas, épocas.' }, long('lembra_texto', 'Por que lembra?')] },
    { key: 'criticas', label: 'Críticas', questions: [long('mudaria', 'O que mudaria no lugar?')] },
    {
      key: 'fechamento',
      label: 'Fechamento',
      questions: [
        choice('voltaria', 'Voltaria?', YES),
        choice('recomendaria', 'Recomendaria?', YES),
        short('para_quem', 'Para quem?', undefined, 'ex.: para quem gosta de café especial'),
        { id: 'aspectos', label: 'Notas por aspecto', type: 'aspects' },
        { id: 'nota', label: 'Sua nota', type: 'rating' },
      ],
    },
  ]
}

/** A avaliação guiada do álbum (prévia de 09/12): 5 etapas. As 4 perguntas antigas continuam (frase, faixa_favorita, como_sentiu, momento). */
function albumSteps(): Step[] {
  return [
    { key: 'impressao', label: 'Primeira impressão', questions: [{ id: 'nota', label: 'Sua nota', type: 'rating' }, short('frase', 'Em uma frase: o que achou do álbum?'), long('conheceu', 'Como você conheceu o álbum?', 'Indicação, show, rádio, um filme…')] },
    { key: 'musicas', label: 'As músicas', questions: [long('faixa_favorita', 'Qual a faixa favorita, e por quê?'), short('pularia', 'Qual você pularia?'), long('marcou', 'Uma música que marcou', 'Um verso, um momento, um arrepio.')] },
    { key: 'sentimentos', label: 'Como te fez sentir', questions: [{ id: 'sentimentos', label: 'Como você se sentiu ouvindo?', type: 'feelings' }, long('como_sentiu', 'Como ele te fez sentir?')] },
    { key: 'momento', label: 'Momento e me lembra', questions: [long('momento', 'Combina com que momento da vida?'), { id: 'me_lembra', label: 'Ele te lembra o quê?', type: 'links', hint: 'Músicas, playlists, filmes, livros, séries, lugares.' }, long('lembra_texto', 'Pessoas, épocas ou momentos que ele lembra')] },
    { key: 'fechamento', label: 'Fechamento', questions: [short('tres_palavras', 'Em três palavras', undefined, 'ex.: leve, solar, saudade'), choice('recomendaria', 'Recomendaria?', YES), short('para_quem', 'Para quem?', undefined, 'ex.: para quem gosta de MPB calma')] },
  ]
}

/** A avaliação guiada do que ela comprou (prévia de 23/12): valeu o preço, a qualidade, se usa de verdade e se compraria de novo. */
function purchaseSteps(): Step[] {
  return [
    { key: 'impressao', label: 'Primeira impressão', questions: [{ id: 'nota', label: 'Sua nota', type: 'rating' }, short('frase', 'Em uma frase: o que achou?'), long('por_que', 'Por que você quis comprar?')] },
    { key: 'qualidade', label: 'Qualidade', questions: [choice('expectativa', 'A qualidade é o que você esperava?', ['Melhor', 'Igual', 'Pior']), long('gostou', 'O que mais gostou?'), long('nao_gostou', 'O que não gostou?')] },
    { key: 'uso', label: 'Uso', questions: [choice('usa', 'Usa de verdade?', ['Sempre', 'Às vezes', 'Quase nunca']), long('como_usa', 'Como e quando você usa?')] },
    { key: 'preco', label: 'Preço', questions: [choice('vale', 'Valeu o preço?', ['Valeu muito', 'Valeu', 'Caro para o que é']), short('loja', 'Onde comprou? Voltaria a comprar lá?')] },
    { key: 'me_lembra', label: 'Me lembra', questions: [{ id: 'me_lembra', label: 'Te lembra o quê?', type: 'links', hint: 'Músicas, filmes, livros, lugares.' }] },
    { key: 'fechamento', label: 'Fechamento', questions: [choice('compraria', 'Compraria de novo?', YES), choice('recomendaria', 'Recomendaria?', YES), short('para_quem', 'Para quem?'), { id: 'aspectos', label: 'Notas por aspecto', type: 'aspects' }] },
  ]
}

export function stepsFor(t: ReviewTarget): Step[] {
  if (t === 'desejo' || t === 'compra') return purchaseSteps()
  if (t === 'lugar') return placeSteps()
  if (t === 'album') return albumSteps()
  const book = isBook(t)
  const serie = t === 'serie' || t === 'temporada'
  const what = t === 'saga' ? 'a saga' : book ? 'o livro' : t === 'franquia' ? 'a coleção' : t === 'temporada' ? 'a temporada' : serie ? 'a série' : 'o filme'
  const again = book ? 'Leria de novo?' : 'Assistiria de novo?'
  if (t === 'episodio')
    return [
      { key: 'impressao', label: 'Primeira impressão', questions: [short('frase', 'Em uma frase: o que achou do episódio?'), { id: 'sentimentos', label: 'Como se sentiu?', type: 'feelings' }] },
      { key: 'cenas', label: 'Cenas', questions: [long('cena', 'Cena favorita'), short('frase_marcante', 'Frase marcante'), long('reviravolta', 'Teve alguma reviravolta?')] },
      { key: 'me_lembra', label: 'Me lembra', questions: [{ id: 'me_lembra', label: 'Este episódio te lembra o quê?', type: 'links' }] },
      { key: 'fechamento', label: 'Nota', questions: [{ id: 'nota', label: 'Nota do episódio', type: 'rating' }] },
    ]
  const historia: Question[] =
    t === 'franquia'
      ? [long('sobre', 'Do que se trata a coleção (sem spoiler)?'), long('melhor', 'Qual filme é o melhor? E o pior?'), long('gostou', 'O que mais gostou na coleção?'), long('nao_gostou', 'O que não gostou?'), long('evolucao', 'A história melhorou ou piorou ao longo dos filmes?')]
      : [
          long('sobre', t === 'temporada' ? 'O que aconteceu nesta temporada (sem spoiler)?' : 'Do que se trata (sem spoiler)?'),
          long('prendeu', 'O que te prendeu?', 'O mistério, um personagem, o clima…'),
          long('gostou', 'O que mais gostou?'),
          long('nao_gostou', 'O que não gostou?'),
          choice('ritmo', 'E o ritmo?', ['Rápido', 'No ponto', 'Lento']),
          long('reviravoltas', 'Reviravoltas: alguma te pegou?'),
          long('final', 'E o final?', 'Satisfeita, revoltada, querendo mais?'),
          ...(book ? [long('escrita', 'Como é a escrita?', 'Simples, poética, densa, engraçada…'), short('narracao', 'Quem narra? Funcionou?'), long('capitulos', 'Algum capítulo especial?')] : []),
          ...(serie ? [long('episodios', 'Episódios favoritos'), choice('enrolou', 'Enrolou em algum momento?', ['Não', 'Um pouco', 'Muito'])] : []),
        ]
  return [
    {
      key: 'antes',
      label: 'Antes',
      questions: [
        long('por_que', `Por que você escolheu ${what}?`, 'Indicação, capa, trailer, vontade antiga…'),
        long('esperava', 'O que você esperava?'),
        short('com_quem', book ? 'Leu sozinha, num clube ou junto com alguém?' : 'Com quem você viu?'),
        short('onde_quando', book ? 'Onde e quando leu?' : 'Onde e quando viu?', undefined, book ? 'ex.: nas férias, no Kindle' : 'ex.: domingo à noite, no sofá'),
      ],
    },
    {
      key: 'impressao',
      label: 'Primeira impressão',
      questions: [
        short('frase', 'Em uma frase: o que achou?'),
        short('tres_palavras', 'Em três palavras', undefined, 'ex.: tenso, lindo, inesquecível'),
        choice('expectativa', 'Correspondeu ao que você esperava?', ['Superou', 'Foi o esperado', 'Decepcionou']),
      ],
    },
    { key: 'historia', label: 'História', questions: historia },
    {
      key: 'personagens',
      label: 'Personagens',
      questions: [
        long('personagens', 'Personagens favoritos, e por quê?', 'Pense em uma cena, uma fala ou um gesto.'),
        long('odiei', 'Quem você odiou (ou odiou amar)?'),
        long('mudou', 'Alguém mudou ao longo da história? Como?'),
        long('identificou', 'Com quem você se identificou?'),
        short('casal', 'Algum casal ou amizade favorita?'),
      ],
    },
    {
      key: 'cenas',
      label: book ? 'Trechos' : 'Cenas',
      questions: [
        long('cena', book ? 'Trecho ou página favorita' : 'Cena favorita'),
        long('cena_forte', book ? 'O trecho mais forte' : 'A cena mais forte'),
        short('frase_marcante', book ? 'Frase marcante' : 'Frase ou diálogo marcante'),
      ],
    },
    {
      key: 'sentimentos',
      label: 'Sentimentos',
      questions: [
        { id: 'sentimentos', label: 'Como se sentiu ao terminar?', type: 'feelings' },
        multi('chorou', 'Chorou, riu ou arrepiou?', ['Chorei', 'Ri', 'Arrepiei', 'Nada disso'], 'Nada disso'),
        long('depois', 'Como você ficou depois?', 'Pensando nele por dias? Leve? Com vontade de mais?'),
      ],
    },
    {
      key: 'estetica',
      label: 'Estética',
      questions: book
        ? [long('capa', 'E a capa? E a edição?'), long('imagens', 'Que imagens ficaram na sua cabeça?'), short('cores', 'Que cores ele tem para você?')]
        : [long('fotografia', 'Fotografia e cores'), short('trilha', 'Alguma música da trilha marcou?'), long('cenarios', 'Cenários e figurino'), short('cores', 'Que cores ele tem para você?')],
    },
    {
      key: 'genero',
      label: 'Gênero e vibe',
      questions: [
        long('genero', 'Combina com o gênero dele? É o que você mais gosta?', 'Fale dos gêneros e subgêneros que você ama e por quê.'),
        short('vibe', 'Que vibe ele tem?', undefined, 'ex.: outono, chuva, chá quente'),
        short('sentidos', 'Que cheiro, estação do ano e hora do dia ele tem?'),
      ],
    },
    {
      key: 'temas',
      label: 'Temas',
      questions: [long('tema', 'Sobre o que ele realmente fala?'), long('mensagem', 'Que mensagem fica?'), long('pensar', 'O que te fez pensar?')],
    },
    {
      key: 'me_lembra',
      label: 'Me lembra',
      questions: [
        { id: 'me_lembra', label: 'Ele te lembra o quê?', type: 'links', hint: 'Músicas, álbuns, playlists, filmes, livros, séries, lugares.' },
        long('lembra_texto', 'Pessoas, épocas ou momentos da sua vida que ele lembra'),
      ],
    },
    {
      key: 'criticas',
      label: 'Críticas',
      questions: [long('tiraria', 'O que você tiraria?'), long('mudaria', 'O que você mudaria?'), long('furos', 'Algum furo ou coisa que não fez sentido?')],
    },
    {
      key: 'fechamento',
      label: 'Fechamento',
      questions: [
        choice('recomendaria', 'Recomendaria?', YES),
        short('para_quem', 'Para quem?', undefined, 'ex.: para quem gosta de mistério lento'),
        choice('de_novo', again, YES),
        { id: 'aspectos', label: 'Notas por aspecto', type: 'aspects' },
        { id: 'nota', label: 'Sua nota', type: 'rating' },
      ],
    },
  ]
}

type Answerable = { answers: Record<string, string>; feelings: string[]; rating?: number | null; aspects: Record<string, number>; links?: { questionId?: string | null }[] }

/** Quantas perguntas já têm resposta (para mostrar o andamento). */
export function answeredCount(t: ReviewTarget, r: Answerable) {
  let n = 0
  for (const s of stepsFor(t))
    for (const q of s.questions) {
      if (q.type === 'feelings') n += r.feelings.length ? 1 : 0
      else if (q.type === 'rating') n += r.rating ? 1 : 0
      else if (q.type === 'aspects') n += Object.keys(r.aspects).length ? 1 : 0
      else if (q.type === 'links') n += (r.links ?? []).some((l) => l.questionId === q.id) ? 1 : 0
      else n += r.answers[q.id]?.trim() ? 1 : 0
    }
  return n + Object.keys(r.answers).filter((k) => k.startsWith(CUSTOM_PREFIX) && r.answers[k]?.trim()).length
}

/** As perguntas e respostas para mostrar a review pronta (na ordem das etapas; as dela no fim). */
export function answeredList(t: ReviewTarget, answers: Record<string, string>): { q: string; a: string }[] {
  const out: { q: string; a: string }[] = []
  for (const s of stepsFor(t)) for (const q of s.questions) if (['short', 'long', 'choice'].includes(q.type) && answers[q.id]?.trim()) out.push({ q: q.label, a: answers[q.id]! })
  for (const [k, v] of Object.entries(answers)) if (k.startsWith(CUSTOM_PREFIX) && v.trim()) out.push({ q: k.slice(CUSTOM_PREFIX.length), a: v })
  return out
}

/** Os trechos que vão para a avaliação pequena, na ordem de preferência, com um rótulo curto. */
const DIGEST_BITS: [string, string][] = [
  ['personagens', 'Personagens favoritos'],
  ['faixa_favorita', 'Faixa favorita'],
  ['marcou', 'Uma música que marcou'],
  ['como_sentiu', 'Como me fez sentir'],
  ['momento', 'Combina com'],
  ['cena', 'Trecho favorito'],
  ['depois', 'Como fiquei depois'],
  ['mensagem', 'O que fica'],
  ['tema', 'Sobre o que fala'],
  ['identificou', 'Com quem me identifiquei'],
  ['cena_forte', 'O trecho mais forte'],
  ['pensar', 'O que me fez pensar'],
]
const clip = (s: string, n: number) => {
  const t = s.trim().replace(/\s+/g, ' ')
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t
}

/**
 * A avaliação em pequeno (página do livro e da saga): o resumo (a frase, ou as três palavras),
 * dois trechos do que ela escreveu e os sentimentos.
 */
export function reviewDigest(r: Pick<Answerable, 'answers' | 'feelings' | 'rating'>) {
  const a = r.answers
  const summary = a.frase?.trim() ? clip(a.frase, 180) : a.tres_palavras?.trim() ? clip(a.tres_palavras, 120) : null
  const bits = DIGEST_BITS.filter(([id]) => a[id]?.trim())
    .slice(0, 2)
    .map(([id, label]) => ({ label, text: clip(a[id]!, 170) }))
  if (bits.length < 2)
    for (const [k, v] of Object.entries(a))
      if (bits.length < 2 && k.startsWith(CUSTOM_PREFIX) && v.trim()) bits.push({ label: clip(k.slice(CUSTOM_PREFIX.length), 40), text: clip(v, 170) })
  return { rating: r.rating ?? null, summary, bits, feelings: r.feelings.slice(0, 6) }
}

