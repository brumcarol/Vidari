/** O símbolo que cada tópico ganha pelo nome enquanto ela não escolhe outro (28/12). A ordem importa: o mais específico vem antes. */
const RULES: [RegExp, string][] = [
  [/banho/, '🛁'], [/oleo/, '🫙'], [/spray/, '🌬️'], [/poc(ao|oes)/, '🧪'], [/encantamento/, '🪄'], [/feitico/, '✨'], [/amuleto/, '🧿'], [/talisma/, '🔱'],
  [/lua escura|lua nova/, '🌑'], [/lua cheia|esba/, '🌕'], [/fases? (da lua|lunar)/, '🌗'], [/\bsabas?\b/, '🌞'], [/lua/, '🌙'], [/roda do ano|celebra/, '🎡'],
  [/dias? da semana|calendario/, '🗓️'], [/noturn/, '🌌'], [/matina|manha/, '🌅'],
  [/sete dias/, '🕯️'], [/incenso|defuma/, '💨'], [/consagra/, '🙌'], [/circulo/, '⭕'], [/vela/, '🕯️'],
  [/erva|planta/, '🌿'], [/flor/, '🌸'], [/cristal|cristais|pedra/, '💎'], [/\bcor(es)?\b/, '🎨'], [/animal|animais/, '🦉'], [/comida|alimento/, '🍞'], [/bebida/, '🍷'],
  [/\bterra\b/, '⛰️'], [/\bfogo\b/, '🔥'], [/\bar\b/, '🍃'], [/\bagua\b/, '💧'], [/elemento/, '🌐'],
  [/deus e a deusa|divindade/, '🌗'], [/deusa/, '🌙'], [/deus\b/, '🌞'], [/pante/, '🏛️'], [/cosmologia/, '🪐'],
  [/altar/, '⛩️'], [/instrumento|ferramenta/, '🔔'], [/anel/, '💍'],
  [/historia/, '📜'], [/tradic/, '🏺'], [/termo|gloss/, '🔤'], [/livro/, '📚'], [/wicca|bruxaria/, '🌒'],
  [/etapa/, '🪜'], [/invoca/, '🗣️'], [/oferenda/, '🥂'], [/ponto/, '🎶'], [/orac/, '🙏'], [/ritua/, '🔥'],
  [/energia/, '⚡'], [/magia|magic/, '🔮'], [/chakra/, '🪷'], [/conex/, '🤍'], [/reencarna/, '🦋'],
  [/arcanos maiores/, '🌟'], [/\bcopas\b/, '🏆'], [/\bespadas\b/, '⚔️'], [/\bpaus\b/, '🪵'], [/\bouros\b/, '🪙'], [/tiragem|metodo/, '🎴'],
  [/taro|baralho|carta/, '🃏'], [/divinat|adivinha/, '🔮'], [/sonho/, '💤'], [/numer/, '🔢'], [/simbolo/, '🔯'], [/runa/, '🪨'], [/chave/, '🗝️'], [/protec/, '🛡️'], [/amor/, '❤️'], [/cura/, '🩹'], [/prosper/, '🌾'],
]
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export const symbolFor = (title: string, parent?: string): string => {
  const t = norm(title)
  return RULES.find(([re]) => re.test(t))?.[1] ?? (parent ? symbolFor(parent) : '🔖')
}
