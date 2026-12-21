/**
 * Traços observáveis: o que uma resposta pode sugerir. Cada um tem o tema (onde aparece no perfil)
 * e uma frase escrita como hipótese — nunca como diagnóstico.
 */
export const TOPICS = ['cores', 'formas', 'texturas', 'estampas', 'pecas', 'silhueta', 'acessorios', 'maquiagem', 'cabelo', 'ambientes', 'sensacoes', 'palavras', 'estilos', 'evitar', 'coloracao', 'corpo', 'rosto', 'escala', 'outros'] as const
export type Topic = (typeof TOPICS)[number]
export const TOPIC_LABELS: Record<Topic, string> = {
  cores: 'Cores',
  formas: 'Formas e linhas',
  texturas: 'Texturas e materiais',
  estampas: 'Estampas',
  pecas: 'Peças',
  silhueta: 'Silhuetas',
  acessorios: 'Acessórios',
  maquiagem: 'Maquiagem',
  cabelo: 'Cabelo',
  ambientes: 'Ambientes',
  sensacoes: 'Sensações',
  palavras: 'Palavras que me descrevem',
  estilos: 'Estilos que me atraem',
  evitar: 'O que não tem a ver comigo',
  coloracao: 'Minha coloração',
  corpo: 'Meu corpo',
  rosto: 'Meu rosto',
  escala: 'Escala e linhas',
  outros: 'Outros',
}
export const topicLabel = (t: string) => TOPIC_LABELS[t as Topic] ?? t

export const TRAITS: Record<string, { topic: Topic; text: string }> = {
  // cores
  quentes: { topic: 'cores', text: 'Cores quentes (terracota, caramelo, dourado, coral) parecem chamar a sua atenção.' },
  frias: { topic: 'cores', text: 'Cores frias (azuis, verdes-azulados, lilases) parecem agradar você.' },
  neutras: { topic: 'cores', text: 'Os neutros (bege, off-white, cinza, marrom) aparecem bastante nas suas escolhas.' },
  terrosas: { topic: 'cores', text: 'Tons terrosos e de natureza parecem ter a ver com você.' },
  pastel: { topic: 'cores', text: 'Cores suaves e claras (tons pastel) aparecem com frequência no que você escolhe.' },
  vibrantes: { topic: 'cores', text: 'Cores vivas e saturadas parecem animar você.' },
  escuras: { topic: 'cores', text: 'Cores escuras e profundas (vinho, marinho, berinjela, preto) parecem atrair você.' },
  claras: { topic: 'cores', text: 'Composições claras e luminosas aparecem bastante nas suas escolhas.' },
  'contraste-alto': { topic: 'cores', text: 'Você parece gostar de contraste alto: claro e escuro lado a lado.' },
  'contraste-baixo': { topic: 'cores', text: 'Combinações de contraste baixo, tudo próximo e suave, parecem agradar você.' },
  monocromia: { topic: 'cores', text: 'Looks e ambientes numa cor só (tom sobre tom) parecem ter a ver com você.' },
  'mistura-cores': { topic: 'cores', text: 'Misturar várias cores parece ser algo que você aprecia.' },
  rosados: { topic: 'cores', text: 'Rosas e tons rosados aparecem com frequência nas suas escolhas.' },
  verdes: { topic: 'cores', text: 'Verdes aparecem bastante no que você escolhe.' },
  azuis: { topic: 'cores', text: 'Azuis aparecem bastante no que você escolhe.' },
  roxos: { topic: 'cores', text: 'Roxos e lilases aparecem bastante no que você escolhe.' },
  // formas
  curvas: { topic: 'formas', text: 'Formas curvas e arredondadas parecem atrair você.' },
  retas: { topic: 'formas', text: 'Linhas retas e limpas parecem agradar você.' },
  geometrico: { topic: 'formas', text: 'Formas geométricas e organizadas aparecem nas suas escolhas.' },
  organico: { topic: 'formas', text: 'Formas orgânicas, que lembram a natureza, parecem ter a ver com você.' },
  assimetria: { topic: 'formas', text: 'Assimetria e um certo movimento parecem interessar você.' },
  simetria: { topic: 'formas', text: 'Equilíbrio e simetria parecem trazer conforto para você.' },
  // texturas e materiais
  macio: { topic: 'texturas', text: 'Texturas macias e aconchegantes (tricô, veludo, lã) parecem agradar você.' },
  fluido: { topic: 'texturas', text: 'Tecidos fluidos, que se movem com o corpo, aparecem bastante nas suas escolhas.' },
  estruturado: { topic: 'texturas', text: 'Materiais com estrutura e firmeza parecem ter a ver com você.' },
  brilho: { topic: 'texturas', text: 'Um pouco de brilho (cetim, metal, paetê) parece chamar a sua atenção.' },
  fosco: { topic: 'texturas', text: 'Acabamentos foscos e sem brilho parecem agradar você.' },
  'materiais-naturais': { topic: 'texturas', text: 'Materiais naturais (linho, algodão cru, madeira, palha) parecem ter a ver com você.' },
  rendado: { topic: 'texturas', text: 'Renda, transparências e detalhes delicados aparecem nas suas escolhas.' },
  couro: { topic: 'texturas', text: 'Couro e materiais mais marcantes parecem atrair você.' },
  // estampas
  liso: { topic: 'estampas', text: 'Peças e superfícies lisas parecem ser as suas preferidas.' },
  floral: { topic: 'estampas', text: 'Estampas florais parecem agradar você.' },
  listras: { topic: 'estampas', text: 'Listras aparecem nas suas escolhas.' },
  poa: { topic: 'estampas', text: 'Poá (bolinhas) parece ter a ver com você.' },
  xadrez: { topic: 'estampas', text: 'Xadrez parece chamar a sua atenção.' },
  'estampa-geometrica': { topic: 'estampas', text: 'Estampas geométricas parecem agradar você.' },
  'estampa-abstrata': { topic: 'estampas', text: 'Estampas abstratas e artísticas parecem interessar você.' },
  'estampa-animal': { topic: 'estampas', text: 'Estampas de animais (oncinha, zebra) parecem atrair você.' },
  // silhuetas
  justo: { topic: 'silhueta', text: 'Silhuetas mais justas ao corpo parecem agradar você.' },
  amplo: { topic: 'silhueta', text: 'Peças amplas e confortáveis parecem ter a ver com você.' },
  cintura: { topic: 'silhueta', text: 'Cintura marcada aparece com frequência nas suas escolhas.' },
  evase: { topic: 'silhueta', text: 'Saias e vestidos que abrem (evasê, godê) parecem agradar você.' },
  alfaiataria: { topic: 'silhueta', text: 'Alfaiataria (blazers, calças de corte reto) parece chamar a sua atenção.' },
  camadas: { topic: 'silhueta', text: 'Sobrepor peças em camadas parece ser algo que você gosta.' },
  // acessórios, maquiagem, cabelo
  'acessorios-delicados': { topic: 'acessorios', text: 'Acessórios delicados e pequenos parecem combinar com o que você gosta.' },
  'acessorios-marcantes': { topic: 'acessorios', text: 'Acessórios grandes e marcantes parecem atrair você.' },
  dourado: { topic: 'acessorios', text: 'Metais dourados aparecem nas suas escolhas.' },
  prateado: { topic: 'acessorios', text: 'Metais prateados aparecem nas suas escolhas.' },
  perolas: { topic: 'acessorios', text: 'Pérolas parecem ter a ver com você.' },
  'maquiagem-natural': { topic: 'maquiagem', text: 'Maquiagem natural, de pele leve, parece agradar você.' },
  'maquiagem-marcante': { topic: 'maquiagem', text: 'Maquiagem marcante (olho ou boca em destaque) parece interessar você.' },
  'cabelo-natural': { topic: 'cabelo', text: 'Cabelo com movimento natural, sem muita produção, parece ter a ver com você.' },
  'cabelo-produzido': { topic: 'cabelo', text: 'Penteados mais produzidos (presos, ondas marcadas) parecem agradar você.' },
  // ambientes
  aconchego: { topic: 'ambientes', text: 'Ambientes aconchegantes, com tecidos e luz quente, parecem atrair você.' },
  'ambiente-minimal': { topic: 'ambientes', text: 'Ambientes limpos e com pouca coisa parecem trazer calma para você.' },
  'ambiente-cheio': { topic: 'ambientes', text: 'Ambientes cheios de objetos, histórias e cores parecem agradar você.' },
  plantas: { topic: 'ambientes', text: 'Plantas e natureza dentro de casa aparecem nas suas escolhas.' },
  'luz-natural': { topic: 'ambientes', text: 'Luz natural e janelas grandes parecem importantes para você.' },
  'luz-baixa': { topic: 'ambientes', text: 'Luz baixa, velas e penumbra parecem ter a ver com você.' },
  // sensações
  leveza: { topic: 'sensacoes', text: 'Leveza parece ser uma sensação que você procura.' },
  forca: { topic: 'sensacoes', text: 'Força e presença parecem ser sensações que você procura.' },
  misterio: { topic: 'sensacoes', text: 'Um ar de mistério parece atrair você.' },
  delicadeza: { topic: 'sensacoes', text: 'Delicadeza aparece muito nas suas escolhas.' },
  sofisticacao: { topic: 'sensacoes', text: 'Sofisticação parece ser algo que você aprecia.' },
  liberdade: { topic: 'sensacoes', text: 'Liberdade e descontração parecem importantes para você.' },
  nostalgia: { topic: 'sensacoes', text: 'Coisas que lembram outras épocas parecem tocar você.' },
  calma: { topic: 'sensacoes', text: 'Calma e serenidade aparecem nas suas escolhas.' },
  alegria: { topic: 'sensacoes', text: 'Alegria e energia aparecem nas suas escolhas.' },
  criatividade: { topic: 'sensacoes', text: 'Expressão criativa e originalidade parecem importantes para você.' },
  conforto: { topic: 'sensacoes', text: 'Conforto parece ser uma prioridade nas suas escolhas.' },
  ordem: { topic: 'sensacoes', text: 'Organização e clareza visual parecem trazer conforto para você.' },
  // detalhes
  detalhes: { topic: 'formas', text: 'Detalhes (laços, babados, bordados, botões) parecem chamar a sua atenção.' },
  'sem-detalhes': { topic: 'formas', text: 'Peças sem muitos detalhes parecem ser as suas preferidas.' },
  ornamentado: { topic: 'formas', text: 'Ornamentos e riqueza de detalhes parecem atrair você.' },
}

/** Os traços de estilo são `st:<estilo>`: o texto vem do nome do estilo. */
export const traitText = (key: string, styleName?: (k: string) => string | undefined): { topic: string; text: string } => {
  if (key.startsWith('st:')) {
    const name = styleName?.(key.slice(3)) ?? key.slice(3)
    return { topic: 'estilos', text: `O estilo ${name} aparece com frequência nas suas escolhas.` }
  }
  return TRAITS[key] ?? { topic: 'outros', text: key }
}
