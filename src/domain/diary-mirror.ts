import { fold } from '@/lib/search'

/**
 * As perguntas que o Diário e o Diário terapêutico fazem com outras palavras (31/12, pedido dela): respondeu em um, o outro já
 * vem preenchido. Os diários continuam separados; só estas, que perguntam a mesma coisa, conversam.
 */
export const MIRROR: { journal: string; therapy: string; where: 'revisao' | 'reflexao' }[] = [
  { journal: 'Qual foi o momento mais marcante?', therapy: 'O que aconteceu de mais marcante hoje?', where: 'revisao' },
  { journal: 'Descobri ou percebi alguma coisa?', therapy: 'O que você percebeu sobre si mesma hoje?', where: 'revisao' },
  { journal: 'Alguma conversa ficou na minha cabeça?', therapy: 'Que conversa de hoje ficou ecoando em você?', where: 'reflexao' },
  { journal: 'O que quero guardar na memória?', therapy: 'Que coisa pequena de hoje merece ser lembrada?', where: 'reflexao' },
  { journal: 'O que fiz por mim?', therapy: 'O que você fez hoje que foi bom para você, por menor que seja?', where: 'reflexao' },
  { journal: 'Pelo que sou grata?', therapy: 'Pelo que você é grata hoje que ontem passou despercebido?', where: 'reflexao' },
]
export const twinOfJournal = (q: string) => MIRROR.find((m) => fold(m.journal) === fold(q))
export const twinOfTherapy = (q: string) => MIRROR.find((m) => fold(m.therapy) === fold(q))
/** Só preenche o que está em branco ou o que ainda é a mesma resposta de antes: o que ela escreveu diferente lá fica. */
export const mirrors = (there: string | undefined, before: string | undefined) => !there?.trim() || there.trim() === before?.trim()
