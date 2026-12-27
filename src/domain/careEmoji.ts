import { fold } from '@/lib/search'

/** O desenho de uma tarefa da casa ou de um cuidado, pelo nome dela (a primeira palavra que bater vale). */
const RULES: [RegExp, string][] = [
  [/esmalt|unha|cuticul|manicure|pedicure/, '💅'],
  [/skincare|rosto|facial|serum|pele|limpeza de pele|esfoli/, '🧖‍♀️'],
  [/protetor|solar/, '🌞'],
  [/pentear|escova|corte|franja/, '💇‍♀️'],
  [/cabelo|capilar|shampoo|condicionador|hidrat.*(fio|cabelo)|umect|cronograma/, '💆‍♀️'],
  [/depil|sobrancelh|buco|cera\b/, '🪒'],
  [/maquia|batom|cilio/, '💄'],
  [/perfum/, '🌸'],
  [/dente|fio dental|bucal/, '🪥'],
  [/hidrat|creme|corpo|massag/, '🧴'],
  [/banho|ducha/, '🛁'],
  [/pe\b|pes\b/, '🦶'],
  [/fogao|forno|panela/, '🍳'],
  [/geladeira|freezer/, '🧊'],
  [/louca|prato|pia/, '🍽️'],
  [/lixo|recicl/, '🗑️'],
  [/roupa de cama|lencol|cama|travesseir/, '🛏️'],
  [/roupa|lavar.*(pano|toalha)|maquina de lavar|passar/, '🧺'],
  [/toalha/, '🧺'],
  [/planta|regar|jardim|vaso(?! san)/, '🪴'],
  [/vaso san|privada|banheiro|box/, '🚽'],
  [/janela|vidro|espelho/, '🪟'],
  [/chao|varrer|aspirar|pano no|passar pano/, '🧹'],
  [/po\b|movel|moveis|estante/, '🪶'],
  [/gaveta|armario|guarda-roupa|organiz|arrumar/, '🗄️'],
  [/gato|cachorro|caixa de areia|racao/, '🐾'],
  [/compra|mercado/, '🛒'],
]
export function careEmoji(title: string, kind: 'casa' | 'beleza'): string {
  const t = fold(title)
  return RULES.find(([r]) => r.test(t))?.[1] ?? (kind === 'casa' ? '🧽' : '✨')
}
