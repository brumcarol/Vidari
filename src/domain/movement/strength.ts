import type { Frame, Movement } from './library'
import type { Muscle, Pose } from './figure'
import { bench, cintura, costasChao, mesa, P, s } from './pose'

/**
 * Os exercícios de musculação que ela listou em 30/12 e que ainda não existiam (os outros ficam em library.ts).
 * Os de lado direito e esquerdo são o mesmo desenho, espelhado (`flip`).
 */
type Extra = Partial<Pick<Movement, 'prop' | 'eq' | 'mat' | 'arrow' | 'look' | 'flow' | 'cable' | 'flip' | 'aims'>>
const mv = (id: string, name: string, region: string, works: string, muscles: Muscle[], words: string[], rx: Movement['rx'], care: string, frames: Frame[], extra: Extra = {}): Movement => ({ id, name, group: 'Academia', modality: 'Musculação', region, works, muscles, words, rx, care, frames, ...extra })
/** O mesmo exercício para os dois lados: “{l}” no texto vira direita ou esquerda. */
const sides = (make: (lado: 'direita' | 'esquerda', o: 'direito' | 'esquerdo', flip: boolean) => Movement) => [make('direita', 'direito', false), make('esquerda', 'esquerdo', true)]
/** Vista de frente: os braços abrem para fora. R é a esquerda da tela. */
const f = (m: [number, number], p: [number, number], o: Parameters<typeof s>[2] = {}) => s(m, p, { e: 1, ...o })
const fr = (p: Pose, ms: number, t: string): Frame => [p, ms, t]

const FRENTE = { look: { view: 'frente' } } as const
const TAPETE = '<rect class="eqb-mat" x="96" y="-14" width="108" height="222" rx="12"/>'
const PAREDE = '<rect class="eq" x="88" y="-14" width="10" height="216" rx="3"/>'
const A12 = { sets: 3, reps: '12' }
const LADO = { sets: 3, reps: '12 de cada lado' }

/* ---------- abdômen ---------- */
const deitada = P([160, 187], -90, 0, 2, s([82, 178], [218, 194]))
const pernasAlto = P([146, 187], -90, 2, 0, s([143, 194], [152, 102], { f: -165 }))
const pernasBaixo = P([146, 187], -90, 0, 0, s([143, 194], [226, 164], { f: -95 }))
const chute = (a: number, b: number) => P([146, 187], -88, 2, 14, s([143, 194], [222, a], { f: -90 }), s([143, 194], [222, b], { f: -90 }))
const russo = (x: number, y: number) => P([136, 184], -30, 6, 8, s([x, y], [204, 168], { f: -14 }))
const palma = (a: [number, number], b: [number, number], m: [number, number]) => P([132, 187], m[1] > 160 ? -12 : -30, m[1] > 160 ? 10 : 6, 8, s(m, a, { f: -60 }), s(m, b, { f: -78 }))
const emPeBike = (m: [number, number], x: Pose['R'], y: Pose['R'], t: number, c: number) => P([150, 109], t, c, 6, { ...x, m }, { ...y, m })
const curva = (t: number, r: [number, number], l: [number, number]) => P([150, 109], t, t / 4, t * 0.25, f(r, [138, 194]), f(l, [162, 194]))
const toque = (t: number, r: [number, number], l: [number, number]) => P([150, 122], t, 0, 0, f(r, [121, 133], { z: 0.4 }), f(l, [179, 133], { z: 0.4 }))
const ladoChao = (t: number, c: number, p: [number, number]) => P([158, 183], t, c, 4, f(t < -80 ? [50, 198] : [62, 199], [242, 192], { f: 8 }), f(p, [246, 182], { e: -1, f: 8 }))

const ABDOMEN: Movement[] = [
  mv('abdominal-estendido', 'Abdominal com os braços estendidos', 'Abdômen', 'Abdômen', ['abdomen'], ['bracos estendidos', 'abdominal com os bracos estendidos', 'abdominal bracos estendidos'], { sets: 3, reps: '12' }, 'Suba com a barriga, sem dar impulso com os braços.', [
    fr(P([160, 187], -90, 0, 2, s([54, 176], [218, 194])), 1000, 'Deitada, joelhos dobrados, braços esticados para trás.'),
    fr(P([160, 186], -52, 8, 12, s([167, 131], [218, 194])), 1300, 'Suba o tronco levando as mãos na direção dos joelhos.'),
    fr(P([160, 186], -52, 8, 12, s([167, 131], [218, 194])), 350, 'Solte o ar e aperte a barriga.'),
    fr(P([160, 187], -90, 0, 2, s([54, 176], [218, 194])), 1600, 'Desça devagar, uma parte das costas de cada vez.'),
  ], { mat: true, arrow: ['s', -4, -22] }),
  mv('abdominal-infra', 'Abdominal infra', 'Abdômen', 'Abdômen (parte de baixo)', ['abdomen'], ['abdominal infra', 'infra', 'infra abdominal'], { sets: 3, reps: '12' }, 'O quadril sobe pouco e sem tranco. Se a lombar sair do chão na descida, desça menos.', [
    fr(pernasBaixo, 1000, 'Deitada, pernas esticadas e fora do chão, mãos ao lado do corpo.'),
    fr(pernasAlto, 1300, 'Suba as pernas juntas até ficarem em pé.'),
    fr(P([143, 175], -101, 6, 6, s([143, 194], [140, 90], { f: -170 })), 800, 'Empurre os pés para o teto e tire o quadril do chão.'),
    fr(pernasAlto, 700, 'Volte o quadril para o chão, sem despencar.'),
    fr(pernasBaixo, 1500, 'Desça as pernas devagar, sem encostar os pés.'),
  ], { mat: true, arrow: ['p', 14, -4] }),
  mv('abdominal-inverso', 'Abdominal inverso', 'Abdômen', 'Abdômen (parte de baixo)', ['abdomen'], ['abdominal inverso', 'abdominal reverso', 'reverse crunch', 'inverso'], { sets: 3, reps: '12' }, 'Quem traz os joelhos é a barriga. Não balance as pernas para pegar impulso.', [
    fr(P([146, 187], -90, 0, 0, s([143, 194], [194, 148], { f: -40 })), 1000, 'Deitada, joelhos dobrados em cima do quadril.'),
    fr(P([141, 171], -107, 9, 10, s([143, 194], [150, 118], { f: -70 })), 1200, 'Enrole o quadril, levando os joelhos para o peito.'),
    fr(P([141, 171], -107, 9, 10, s([143, 194], [150, 118], { f: -70 })), 350, 'Aperte a barriga por um instante.'),
    fr(P([146, 187], -90, 0, 0, s([143, 194], [194, 148], { f: -40 })), 1500, 'Desça devagar até o quadril encostar no chão.'),
  ], { mat: true, arrow: ['h', 6, -26] }),
  mv('abdominal-lateral', 'Abdominal lateral', 'Abdômen', 'Laterais da barriga', ['abdomen'], ['abdominal lateral', 'abdominal obliquo', 'obliquo', 'lateral crunch'], LADO, 'Suba pouco, sem puxar o pescoço com a mão.', [
    fr(ladoChao(-90, 0, [76, 167]), 1000, 'Deitada de lado, pernas juntas, a mão de cima atrás da cabeça.'),
    fr(ladoChao(-72, 5, [87, 140]), 1200, 'Suba o tronco de lado, levando o cotovelo para o quadril.'),
    fr(ladoChao(-72, 5, [87, 140]), 400, 'Aperte a lateral da barriga.'),
    fr(ladoChao(-90, 0, [76, 167]), 1500, 'Desça devagar. Depois troque de lado.'),
  ], { ...FRENTE, mat: true, arrow: ['s', 0, -30] }),
  mv('abdominal-russo', 'Abdominal russo', 'Abdômen', 'Abdômen e laterais da barriga', ['abdomen'], ['abdominal russo', 'russian twist', 'giro russo', 'russo'], LADO, 'Quem gira é o tronco inteiro, não só os braços. Com os calcanhares no chão fica mais leve.', [
    fr(russo(152, 150), 700, 'Sentada, tronco para trás, pés fora do chão, mãos juntas.'),
    fr(russo(130, 180), 800, 'Gire o tronco e leve as mãos para um lado do quadril.'),
    fr(russo(152, 150), 700, 'Passe pelo meio, com a barriga firme.'),
    fr(P([136, 184], -30, 6, 4, s([146, 175], [204, 168], { f: -14 })), 800, 'Gire para o outro lado.'),
  ], { mat: true }),
  mv('curva-lateral', 'Curva lateral em pé', 'Abdômen', 'Laterais da barriga', ['abdomen'], ['curva lateral em pe', 'curva lateral', 'flexao lateral do tronco', 'inclinacao lateral'], LADO, 'Incline só para o lado, sem cair para a frente nem para trás.', [
    fr(curva(0, [121, 106], [179, 106]), 900, 'Em pé, pés na largura do quadril, braços ao lado do corpo.'),
    fr(curva(-24, [102, 121], [113, 7]), 1300, 'Incline o tronco para um lado, com o outro braço por cima da cabeça.'),
    fr(curva(0, [121, 106], [179, 106]), 1100, 'Volte ao meio usando a lateral da barriga.'),
    fr(curva(24, [187, 7], [198, 121]), 1300, 'Agora para o outro lado.'),
  ], FRENTE),
  mv('elevacao-joelhos', 'Elevação de joelhos deitada', 'Abdômen', 'Abdômen (parte de baixo)', ['abdomen'], ['elevacao de joelhos', 'elevacao de joelhos deitado', 'elevacao dos joelhos'], { sets: 3, reps: '12' }, 'A lombar fica encostada no chão o tempo todo.', [
    fr(P([146, 187], -90, 0, 0, s([143, 194], [228, 178], { f: -78 })), 1000, 'Deitada, pernas esticadas e um pouco fora do chão.'),
    fr(P([146, 187], -92, 3, 4, s([143, 194], [170, 146], { f: -45 })), 1200, 'Dobre os joelhos e traga as duas pernas para o peito.'),
    fr(P([146, 187], -92, 3, 4, s([143, 194], [170, 146], { f: -45 })), 350, 'Aperte a barriga e solte o ar.'),
    fr(P([146, 187], -90, 0, 0, s([143, 194], [228, 178], { f: -78 })), 1500, 'Estique de novo, sem encostar os pés no chão.'),
  ], { mat: true, arrow: ['p', 8, -10] }),
  mv('toque-calcanhar', 'Toque de calcanhar', 'Abdômen', 'Laterais da barriga', ['abdomen'], ['toque de calcanhar', 'toque no calcanhar', 'toque calcanhar', 'heel touch'], LADO, 'Os ombros ficam um pouco fora do chão. O movimento é de lado, curtinho.', [
    fr(toque(0, [117, 122], [183, 122]), 800, 'Vista de cima: deitada, joelhos dobrados, braços ao lado do corpo.'),
    fr(toque(-16, [118, 118], [174, 112]), 900, 'Incline para um lado até a mão tocar o calcanhar.'),
    fr(toque(0, [117, 122], [183, 122]), 700, 'Volte ao meio, sem descansar os ombros.'),
    fr(toque(16, [126, 112], [182, 118]), 900, 'Toque o outro calcanhar.'),
  ], { look: { view: 'frente', top: true }, eq: TAPETE }),
  mv('abdominal-cruzado', 'Abdominal cruzado', 'Abdômen', 'Abdômen e laterais da barriga', ['abdomen'], ['abdominal cruzado', 'cross crunch'], LADO, 'O cotovelo vai na direção do joelho contrário, sem puxar o pescoço.', [
    fr({ ...deitada, L: deitada.R }, 900, 'Deitada, joelhos dobrados, mãos atrás da cabeça.'),
    fr(P([160, 186], -56, 8, 14, s([116, 128], [218, 194]), s([116, 128], [186, 146], { f: -30 })), 1100, 'Suba e gire: um cotovelo vai ao encontro do joelho contrário.'),
    fr({ ...deitada, L: deitada.R }, 1200, 'Desça devagar e volte o pé para o chão.'),
    fr(P([160, 186], -56, 8, 14, s([116, 128], [186, 146], { f: -30 }), s([116, 128], [218, 194])), 1100, 'Agora o outro cotovelo com o outro joelho.'),
  ], { mat: true }),
  mv('chutes-alternados', 'Chutes alternados', 'Abdômen', 'Abdômen (parte de baixo)', ['abdomen'], ['chutes alternados', 'chute alternado', 'flutter kicks', 'pernada'], { sets: 3, duration: '30 s' }, 'Movimento pequeno e rápido. Se a lombar sair do chão, suba mais as pernas.', [
    fr(chute(148, 180), 420, 'Deitada, pernas esticadas e fora do chão. Uma sobe.'),
    fr(chute(180, 148), 420, 'Troque: a outra sobe, como quem bate os pés na água.'),
  ], { mat: true, flow: true }),
  mv('bicicleta-em-pe', 'Abdominal bicicleta em pé', 'Abdômen', 'Abdômen e laterais da barriga', ['abdomen', 'quad'], ['bicicleta em pe', 'abdominal bicicleta em pe', 'abdominal em pe', 'standing bicycle'], LADO, 'A coluna fica comprida; quem gira é a cintura.', [
    fr(emPeBike([137, 34], s([0, 0], [150, 194]), s([0, 0], [150, 194]), 0, -2), 700, 'Em pé, mãos atrás da cabeça, cotovelos abertos.'),
    fr(emPeBike([152, 42], s([0, 0], [184, 142], { f: 10 }), s([0, 0], [150, 194]), 15, 7), 900, 'Suba um joelho e leve o cotovelo contrário até ele.'),
    fr(emPeBike([137, 34], s([0, 0], [150, 194]), s([0, 0], [150, 194]), 0, -2), 800, 'Volte, com a barriga firme.'),
    fr(emPeBike([152, 42], s([0, 0], [150, 194]), s([0, 0], [184, 142], { f: 10 }), 15, 7), 900, 'Repita com o outro joelho.'),
  ]),
  mv('abdominal-palmas', 'Abdominal sentado com palmas', 'Abdômen', 'Abdômen e coxas', ['abdomen', 'quad'], ['abdominal sentado com palmas', 'abdominal com palmas', 'sentado com palmas', 'palmas'], LADO, 'As costas ficam retas. Se cansar, apoie um calcanhar no chão.', [
    fr(palma([216, 178], [216, 178], [150, 122]), 700, 'Sentada, tronco para trás, pernas esticadas e fora do chão.'),
    fr(palma([210, 149], [216, 180], [156, 175]), 800, 'Suba uma perna e bata palma embaixo dela.'),
    fr(palma([216, 178], [216, 178], [150, 122]), 700, 'Desça a perna e abra os braços.'),
    fr(palma([216, 180], [210, 149], [156, 175]), 800, 'Palma embaixo da outra perna.'),
  ], { mat: true }),
]

/* ---------- pernas ---------- */
const parada = (x: number, y: number) => P([x, y], 0, -2, 0, s(cintura(x, y), [150, 194]), s(cintura(x, y), [150, 194]))
const passo = (R: [number, number], L: [number, number], near: boolean) => { const a = s(cintura(144, 148), R, R[1] < 190 ? { f: 60 } : {}), b = s(cintura(144, 148), L, L[1] < 190 ? { f: 60 } : {}); return near ? P([144, 148], 2, -2, 0, a, b) : P([144, 148], 2, -2, 0, a, b) }
const bulg = (y: number, t: number, x = 140) => P([x, y], t, -2, 0, s(cintura(x, y), [170, 194]), s(cintura(x, y), [80, 150], { f: 86 }))
const sumo = (y: number) => P([150, y], 0, 0, 0, f([145, y - 34], [108, 194], { f: 28 }), f([155, y - 34], [192, 194], { f: 28 }))
const juelho = (near: boolean) => { const up = s([134, 92], [184, 140], { f: 14 }), dn = s([176, 74], [150, 192], { f: 10 }); return P([150, 107], 2, 0, 0, near ? up : dn, near ? dn : up) }

const PERNAS: Movement[] = [
  mv('bulgaro', 'Agachamento búlgaro', 'Quadríceps', 'Coxas (frente) e glúteos', ['quad', 'gluteo'], ['agachamento bulgaro', 'bulgaro', 'afundo bulgaro', 'bulgarian'], { sets: 3, reps: '10 de cada lado' }, 'O peso fica no pé da frente. O pé de trás só apoia.', [
    fr(bulg(113, 2), 1000, 'Um pé à frente e o peito do outro pé apoiado no banco, atrás.'),
    fr(bulg(147, 10, 136), 1400, 'Desça reto, dobrando o joelho da frente.'),
    fr(bulg(147, 10, 136), 350, 'O joelho aponta para o mesmo lado do pé.'),
    fr(bulg(113, 2), 1000, 'Empurre o chão com o pé da frente e suba. Depois troque a perna.'),
  ], { eq: bench(40, 158, 62), arrow: ['h', -30, 0] }),
  mv('subida-cadeira', 'Subida na cadeira', 'Quadríceps', 'Coxas (frente) e glúteos', ['quad', 'gluteo'], ['subida na cadeira', 'subir na cadeira', 'subida no banco', 'step up', 'subida no step', 'subida no caixote'], { sets: 3, reps: '10 de cada lado' }, 'Use uma cadeira firme, encostada na parede. Pise com o pé inteiro.', [
    fr(P([134, 110], 4, -2, 0, s([134, 104], [188, 162]), s([134, 104], [120, 194])), 1000, 'Um pé inteiro em cima da cadeira, o outro no chão.'),
    fr(P([180, 78], 6, -3, 0, s([180, 72], [188, 162]), s([180, 72], [116, 132], { f: 50 })), 1400, 'Empurre com o pé de cima e suba, esticando a outra perna para trás.'),
    fr(P([180, 78], 6, -3, 0, s([180, 72], [188, 162]), s([180, 72], [116, 132], { f: 50 })), 450, 'Aperte o glúteo lá em cima.'),
    fr(P([134, 110], 4, -2, 0, s([134, 104], [188, 162]), s([134, 104], [120, 194])), 1500, 'Desça controlando. Depois troque a perna.'),
  ], { eq: bench(162, 170, 62), arrow: ['h', -24, 0] }),
  mv('afundo-alternado', 'Afundo alternado', 'Quadríceps', 'Coxas (frente) e glúteos', ['quad', 'gluteo'], ['afundo alternado', 'avanco alternado', 'passada alternada'], { sets: 3, reps: '10 de cada lado' }, 'Dê um passo grande o bastante para o joelho da frente ficar em cima do pé.', [
    fr(parada(150, 109), 800, 'Em pé, pés juntos, mãos na cintura.'),
    fr(passo([184, 194], [98, 182], true), 1200, 'Dê um passo à frente e desça.'),
    fr(parada(150, 109), 1000, 'Empurre o chão e volte a juntar os pés.'),
    fr(passo([98, 182], [184, 194], false), 1200, 'Agora o passo é com a outra perna.'),
  ]),
  mv('sumo', 'Agachamento sumô', 'Quadríceps', 'Coxas (frente e parte de dentro) e glúteos', ['quad', 'gluteo'], ['agachamento sumo', 'sumo', 'plie'], { sets: 3, reps: '12' }, 'Os joelhos abrem na direção dos pés. Se fecharem, desça menos.', [
    fr(sumo(117), 1000, 'Pés bem afastados, com as pontas para fora.'),
    fr(sumo(153), 1400, 'Desça reto, abrindo os joelhos para os lados.'),
    fr(sumo(153), 450, 'Peito aberto, calcanhares no chão.'),
    fr(sumo(117), 1000, 'Empurre o chão e suba, apertando os glúteos.'),
  ], { ...FRENTE, arrow: ['h', -56, 0] }),
  mv('parede', 'Sentar na parede', 'Quadríceps', 'Coxas (frente)', ['quad'], ['sentar na parede', 'agachamento na parede', 'cadeirinha na parede', 'som na parede', 'isometria na parede', 'wall sit', 'cadeirinha'], { sets: 3, duration: '30 s' }, 'Costas inteiras na parede. Se o joelho doer, fique mais alta.', [
    fr(P([113, 117], 0, -1, 0, s([126, 106], [152, 194])), 900, 'Costas na parede, pés um passo à frente.'),
    fr(P([113, 152], 0, -1, 0, s([146, 144], [156, 194])), 1400, 'Escorregue até as coxas ficarem retas, como numa cadeira.'),
    fr(P([113, 152], 0, -1, 0, s([146, 144], [156, 194])), 2600, 'Segure, respirando normalmente.'),
    fr(P([113, 117], 0, -1, 0, s([126, 106], [152, 194])), 1200, 'Empurre o chão e suba, sem tirar as costas da parede.'),
  ], { eq: PAREDE, arrow: ['h', 34, 0] }),
  mv('estocada-lateral', 'Estocada lateral', 'Quadríceps', 'Coxas (frente e parte de dentro) e glúteos', ['quad', 'gluteo'], ['estocada lateral', 'afundo lateral', 'avanco lateral', 'agachamento lateral', 'side lunge'], { sets: 3, reps: '10 de cada lado' }, 'O quadril vai para trás e o joelho dobrado aponta para o pé. O outro fica esticado.', [
    fr(P([150, 110], 0, 0, 0, f([145, 74], [141, 194]), f([155, 74], [159, 194])), 900, 'Em pé, pés juntos, mãos na frente do peito.'),
    fr(P([176, 146], 8, 0, -4, f([172, 112], [102, 194], { f: 6 }), f([182, 112], [206, 194], { f: 14 })), 1300, 'Dê um passo para o lado e dobre só esse joelho.'),
    fr(P([150, 110], 0, 0, 0, f([145, 74], [141, 194]), f([155, 74], [159, 194])), 1000, 'Empurre o chão e volte ao meio.'),
    fr(P([124, 146], -8, 0, 4, f([118, 112], [94, 194], { f: 14 }), f([128, 112], [198, 194], { f: 6 })), 1300, 'Agora para o outro lado.'),
  ], FRENTE),
  mv('joelhos-elevados', 'Joelhos elevados', 'Quadríceps', 'Coxas (frente), abdômen e fôlego', ['quad', 'abdomen'], ['joelhos elevados', 'joelhos altos', 'corrida parada', 'corrida no lugar', 'high knees'], { sets: 3, duration: '30 s' }, 'Caia na ponta dos pés, com os joelhos macios. Sem pulo, só marchando, também vale.', [
    fr(juelho(true), 420, 'Corra no lugar, subindo um joelho até a altura do quadril.'),
    fr(juelho(false), 420, 'Troque rápido, com o braço contrário acompanhando.'),
  ], { flow: true, aims: ['energia'] }),
  mv('stiff', 'Stiff', 'Posteriores de coxa', 'Coxas (atrás) e glúteos', ['post', 'gluteo'], ['stiff', 'levantamento terra romeno', 'terra romeno', 'rdl'], { sets: 3, reps: '10-12' }, 'Joelhos quase esticados e costas retas. Desça só até sentir alongar atrás da coxa.', [
    fr(P([150, 110], 2, -2, 0, s([163, 107], [150, 194])), 1000, 'Em pé, a barra encostada nas coxas.'),
    fr(P([126, 113], 80, -2, -22, s([170, 155], [148, 194])), 1600, 'Leve o quadril para trás e desça a barra, com as pernas quase esticadas.'),
    fr(P([126, 113], 80, -2, -22, s([170, 155], [148, 194])), 350, 'Sinta alongar atrás das coxas.'),
    fr(P([150, 110], 2, -2, 0, s([163, 107], [150, 194])), 1200, 'Aperte os glúteos e volte a ficar em pé.'),
  ], { prop: 'barra', arrow: ['m', 24, 0] }),
  mv('panturrilha-unilateral', 'Panturrilha unilateral', 'Panturrilhas', 'Panturrilhas', ['pant'], ['panturrilha unilateral', 'panturrilha em um pe so', 'panturrilha uma perna'], LADO, 'Apoie a mão na parede para não balançar.', [
    fr(P([150, 109], 0, -2, 0, s(cintura(150, 109), [150, 194]), s(cintura(150, 109), [120, 168], { f: 70 })), 1000, 'Em pé numa perna só, no chão, o outro pé para trás.'),
    fr(P([155, 97], 0, -2, 0, s(cintura(155, 97), [155, 182], { f: 42 }), s(cintura(155, 97), [125, 156], { f: 70 })), 1000, 'Suba na ponta do pé, o mais alto que der.'),
    fr(P([155, 97], 0, -2, 0, s(cintura(155, 97), [155, 182], { f: 42 }), s(cintura(155, 97), [125, 156], { f: 70 })), 500, 'Aperte a panturrilha por um instante.'),
    fr(P([150, 109], 0, -2, 0, s(cintura(150, 109), [150, 194]), s(cintura(150, 109), [120, 168], { f: 70 })), 1400, 'Desça devagar. Depois troque a perna.'),
  ], { arrow: ['p', 26, -4] }),
]

/* ---------- glúteos ---------- */
const reverencia = (h: [number, number], R: [number, number], L: [number, number], o: object = {}, q: object = {}) => P(h, 0, 0, 0, f([h[0] - 19, h[1] - 9], R, o), f([h[0] + 19, h[1] - 9], L, q))
const pelvica = (h: [number, number], t: number, n: number, L: [number, number]) => P(h, t, 0, n, s([h[0] - 1, h[1] - 7], [200, 194]), s([h[0] - 1, h[1] - 7], L, { f: -60 }))
const ladoPerna = (p: [number, number]) => P([158, 183], -90, 0, -6, f([50, 198], [242, 192], { f: 8 }), f([134, 166], p, { f: 8 }))
const coicePe = (x: number, t: number, p: [number, number], g: number) => P([x, 110], t, -2, -t * 0.6, s(cintura(x, 110), p, { f: g }), s(cintura(x, 110), [150, 194]))
const prona = (a: number, b: number) => P([136, 189], 91, 0, -2, s([214, 194], [54, a], { f: 160, w: 0.45 }), s([214, 194], [54, b], { f: 160, w: 0.45 }))
const donkey = { ...mesa, R: s([176, 196], [74, 106], { f: 185 }), L: mesa.R }
// de quatro, vista de trás: só assim dá para ver a perna abrindo para o lado (31/12)
const tras = (R: Pose['R'], t = 0) => P([150, 146], t, 0, 0, R, f([172, 176], [159, 199], { z: 0.25, q: 4.2 }))
const quatro = tras(f([128, 176], [141, 199], { z: 0.25, q: 4.2 }))
const hidro = tras(f([128, 176], [101, 158], { z: 0.25, q: 4.2 }), 2)
const mesa2 = { ...mesa, L: mesa.R }

const GLUTEOS: Movement[] = [
  mv('reverencia', 'Afundo reverência', 'Glúteos', 'Glúteos e coxas (frente)', ['gluteo', 'quad'], ['afundo reverencia', 'reverencia', 'curtsy', 'afundo cruzado'], { sets: 3, reps: '10 de cada lado' }, 'O joelho da frente continua apontando para a frente, sem cair para dentro.', [
    fr(reverencia([150, 110], [139, 194], [161, 194]), 900, 'Em pé, pés na largura do quadril.'),
    fr(reverencia([150, 141], [212, 183], [164, 194], { f: -34, k: -1 }, { q: 0.55 }), 1400, 'Cruze um pé por trás do outro e desça, como numa reverência.'),
    fr(reverencia([150, 110], [139, 194], [161, 194]), 1100, 'Empurre com o pé da frente e volte.'),
    fr(reverencia([150, 141], [136, 194], [88, 183], { q: 0.55 }, { f: -34, k: -1 }), 1400, 'Agora cruze o outro pé.'),
  ], FRENTE),
  mv('pelvica-unilateral', 'Elevação pélvica unilateral', 'Glúteos', 'Glúteos e coxas (atrás)', ['gluteo', 'post'], ['elevacao pelvica unilateral', 'hip thrust unilateral', 'elevacao de quadril unilateral'], LADO, 'Suba com o glúteo, sem arquear a lombar. O queixo fica perto do peito.', [
    fr(pelvica([146, 178], -58, 16, [218, 160]), 1000, 'Costas apoiadas no banco, um pé no chão e a outra perna no ar.'),
    fr(pelvica([154, 149], -92, 24, [232, 116]), 1300, 'Empurre o pé e suba o quadril até alinhar com os ombros.'),
    fr(pelvica([154, 149], -92, 24, [232, 116]), 500, 'Aperte o glúteo lá em cima.'),
    fr(pelvica([146, 178], -58, 16, [218, 160]), 1500, 'Desça devagar. Depois troque a perna.'),
  ], { eq: bench(38, 158, 66), arrow: ['h', 0, -28] }),
  ...sides((lado, _, flip) => mv(`ponte-perna-${lado}`, `Ponte com elevação da perna ${lado}`, 'Glúteos', 'Glúteos e coxas (atrás)', ['gluteo', 'post'], [`ponte com elevacao de perna ${lado}`, `ponte com elevacao da perna ${lado}`, `ponte perna ${lado}`, ...(flip ? [] : ['ponte unilateral', 'ponte com elevacao'])], { sets: 3, reps: '12' }, 'O quadril sobe reto, sem cair para o lado da perna levantada.', [
    fr({ ...costasChao, R: s([159, 194], [232, 158], { f: -70 }), L: costasChao.R }, 1100, `Deitada, um pé no chão e a perna ${lado} esticada no ar.`),
    fr(P([158, 158], -118, -2, 28, s([159, 194], [226, 107], { f: -100 }), s([159, 194], [218, 194])), 1300, `Suba o quadril, com a perna ${lado} acompanhando.`),
    fr(P([158, 158], -118, -2, 28, s([159, 194], [226, 107], { f: -100 }), s([159, 194], [218, 194])), 500, 'Aperte o glúteo, quadril reto.'),
    fr({ ...costasChao, R: s([159, 194], [232, 158], { f: -70 }), L: costasChao.R }, 1500, 'Desça devagar, sem encostar a perna.'),
  ], { mat: true, arrow: ['h', 0, -26], flip })),
  ...sides((lado, _, flip) => mv(`burro-${lado}`, `Pontapé de burro (${lado})`, 'Glúteos', 'Glúteos', ['gluteo'], [`pontape de burro ${lado}`, `pontape de burro para a ${lado}`, ...(flip ? [] : ['pontape de burro', 'donkey kick'])], { sets: 3, reps: '15' }, 'A barriga fica firme para a lombar não afundar.', [
    fr(mesa2, 900, 'De quatro, mãos embaixo dos ombros, joelhos embaixo do quadril.'),
    fr(donkey, 1100, `Com o joelho dobrado, empurre o pé da perna ${lado} para o teto.`),
    fr(donkey, 400, 'Aperte o glúteo.'),
    fr(mesa2, 1200, 'Volte devagar, sem apoiar o peso no joelho.'),
  ], { mat: true, arrow: ['p', -14, 0], flip })),
  ...sides((lado, _, flip) => mv(`hidrante-${lado}`, `Boca de incêndio (${lado})`, 'Glúteos', 'Glúteos (lateral)', ['gluteo'], [`boca de incendio ${lado}`, `boca de incendio para a ${lado}`, `hidrante ${lado}`, ...(flip ? [] : ['boca de incendio', 'fire hydrant', 'hidrante'])], { sets: 3, reps: '15' }, 'O tronco fica parado: só a perna abre.', [
    fr(quatro, 900, 'Vista de trás: de quatro, costas retas como uma mesa.'),
    fr(hidro, 1100, `Abra a perna ${lado} para o lado, com o joelho dobrado, até a altura do quadril.`),
    fr(hidro, 500, 'Segure um instante, sem girar o quadril.'),
    fr(quatro, 1200, 'Feche devagar.'),
  ], { mat: true, flip, look: { view: 'costas', short: 0.42, hind: true } })),
  ...sides((lado, o, flip) => mv(`gluteo-pe-${lado}`, `Glúteo em pé (${lado})`, 'Glúteos', 'Glúteos e coxas (atrás)', ['gluteo', 'post'], [`gluteo em pe ${lado}`, `gluteo em pe ${o}`, `gluteo em pe lado ${o}`, `gluteos em pe ${lado}`, `gluteos em pe ${o}`, `gluteos em pe lado ${o}`, ...(flip ? [] : ['gluteo em pe', 'gluteos em pe'])], { sets: 3, reps: '15' }, 'O tronco inclina pouco e a lombar não arqueia. Apoie a mão na parede se precisar.', [
    fr(coicePe(148, 2, [146, 193], 0), 900, 'Em pé, mãos na cintura, barriga firme.'),
    fr(coicePe(146, 14, [84, 166], 48), 1100, `Leve a perna ${lado} esticada para trás.`),
    fr(coicePe(146, 14, [84, 166], 48), 450, 'Aperte o glúteo.'),
    fr(coicePe(148, 2, [146, 193], 0), 1200, 'Volte devagar, sem encostar o pé no chão.'),
  ], { arrow: ['p', -8, 6], flip })),
  mv('gluteo-chao', 'Glúteos no chão', 'Glúteos', 'Glúteos e coxas (atrás)', ['gluteo', 'post'], ['gluteos no chao', 'gluteo no chao', 'gluteo deitada', 'elevacao de perna de brucos'], LADO, 'O quadril não sai do chão. Suba pouco.', [
    fr(prona(194, 194), 900, 'De barriga para baixo, testa apoiada nas mãos.'),
    fr(prona(158, 194), 1100, 'Suba uma perna esticada, apertando o glúteo.'),
    fr(prona(194, 194), 1000, 'Desça devagar.'),
    fr(prona(194, 158), 1100, 'Agora a outra perna.'),
  ], { mat: true }),
  mv('perna-lateral', 'Elevação lateral das pernas deitada', 'Glúteos', 'Glúteos (lateral) e quadril', ['gluteo'], ['elevacao lateral das pernas', 'elevacao lateral das pernas deitada', 'elevacao lateral de perna', 'elevacao lateral da perna', 'abducao de quadril', 'abdutor', 'abducao'], { sets: 3, reps: '15 de cada lado' }, 'O quadril fica empilhado, sem rolar para trás. O pé aponta para a frente.', [
    fr(ladoPerna([246, 179]), 900, 'Deitada de lado, pernas esticadas, a cabeça apoiada no braço.'),
    fr(ladoPerna([225, 124]), 1200, 'Suba a perna de cima, esticada.'),
    fr(ladoPerna([225, 124]), 400, 'Segure um instante.'),
    fr(ladoPerna([246, 179]), 1400, 'Desça devagar, sem encostar. Depois troque de lado.'),
  ], { ...FRENTE, mat: true }),
]

/* ---------- ombros, tríceps e bíceps ---------- */
const bracos = (r: [number, number], l: [number, number]) => P([150, 109], 0, 0, 0, f(r, [139, 194]), f(l, [161, 194]))
const roda = (dx: number, dy: number) => bracos([79.5 + dx, 53 + dy], [220.5 - dx, 53 + dy])
const voa = (r: [number, number], l: [number, number]) => P([150, 111], 0, 0, 0, f(r, [136, 194]), f(l, [164, 194]))
const curvada = (m: [number, number]) => P([124, 117], 62, -2, -28, s(m, [142, 194]))
const testa = (m: [number, number]) => P([166, 149], -90, -2, 0, s(m, [204, 194]))
const roscaAlt = (a: [number, number], b: [number, number]) => P([150, 109], 0, -2, 0, s(a, [150, 194]), s(b, [154, 194]))
const conc = (m: [number, number]) => P([116, 147], 36, 4, 10, s(m, [172, 194]), s([150, 146], [176, 194], { v: 1 }))
const deJoelhos = (y: number, t: number, m: [number, number]) => P([y > 170 ? 144 : 140, y], t, -1, -2, s(m, [66, 176], { f: 130 }))

const BRACOS: Movement[] = [
  mv('elevacao-lateral', 'Elevação lateral', 'Ombros', 'Ombros (lateral)', ['ombro'], ['elevacao lateral', 'levantamento lateral dos bracos', 'levantamento lateral', 'elevacao lateral dos bracos', 'lateral raise'], A12, 'Suba só até a altura dos ombros, com os ombros longe das orelhas.', [
    fr(bracos([118, 106], [182, 106]), 1000, 'Em pé, braços ao lado do corpo.'),
    fr(bracos([80, 58], [220, 58]), 1200, 'Abra os braços até a altura dos ombros.'),
    fr(bracos([80, 58], [220, 58]), 350, 'Segure um instante.'),
    fr(bracos([118, 106], [182, 106]), 1500, 'Desça devagar, sem balançar.'),
  ], { ...FRENTE, prop: 'halter' }),
  mv('remada-alta', 'Remada alta', 'Ombros', 'Ombros e alto das costas', ['ombro'], ['remada alta', 'upright row'], A12, 'Os cotovelos sobem primeiro e não passam muito da altura dos ombros.', [
    fr(bracos([136, 107], [164, 107]), 1000, 'Em pé, os pesos na frente das coxas.'),
    fr(bracos([133, 68], [167, 68]), 1200, 'Puxe para cima, abrindo os cotovelos.'),
    fr(bracos([133, 68], [167, 68]), 350, 'Pesos perto do peito, cotovelos altos.'),
    fr(bracos([136, 107], [164, 107]), 1500, 'Desça devagar.'),
  ], { ...FRENTE, prop: 'halter' }),
  mv('crucifixo-inverso', 'Crucifixo inverso', 'Ombros', 'Ombros (atrás) e alto das costas', ['ombro'], ['crucifixo inverso', 'crucifixo invertido', 'voador inverso', 'reverse fly'], A12, 'Costas retas e pescoço comprido. Use pouco peso.', [
    fr(voa([134, 141], [166, 141]), 1000, 'Tronco inclinado para a frente, braços soltos.'),
    fr(voa([80, 86], [220, 86]), 1200, 'Abra os braços para os lados, como asas.'),
    fr(voa([80, 86], [220, 86]), 350, 'Junte as escápulas.'),
    fr(voa([134, 141], [166, 141]), 1500, 'Volte devagar.'),
  ], { look: { view: 'frente', short: 0.5 }, prop: 'halter' }),
  mv('circulo-bracos', 'Círculo com os braços', 'Ombros', 'Ombros', ['ombro'], ['circulo com os bracos', 'circulos com os bracos', 'circulo de bracos', 'arm circles'], { sets: 3, duration: '30 s' }, 'Círculos pequenos, com os ombros longe das orelhas. Na metade, troque o sentido.', [
    fr(roda(1, -9), 260, 'Braços abertos na altura dos ombros.'),
    fr(roda(0, 0), 260, 'Desenhe círculos pequenos com as mãos.'),
    fr(roda(1, 9), 260, 'Desenhe círculos pequenos com as mãos.'),
    fr(roda(3, 0), 260, 'Desenhe círculos pequenos com as mãos.'),
  ], { ...FRENTE, flow: true }),
  mv('triceps-coice', 'Tríceps coice', 'Tríceps', 'Tríceps (atrás do braço)', ['triceps'], ['triceps coice', 'coice de triceps', 'triceps kickback'], A12, 'O cotovelo fica alto e parado. Só o antebraço se mexe.', [
    fr(curvada([152, 128]), 1000, 'Tronco inclinado, cotovelos altos, colados no corpo.'),
    fr(curvada([120, 107]), 1200, 'Estique os braços para trás.'),
    fr(curvada([120, 107]), 400, 'Aperte atrás do braço.'),
    fr(curvada([152, 128]), 1400, 'Dobre de novo, sem descer o cotovelo.'),
  ], { prop: 'halter' }),
  mv('triceps-testa', 'Tríceps testa', 'Tríceps', 'Tríceps (atrás do braço)', ['triceps'], ['triceps testa', 'testa', 'skull crusher'], A12, 'Os cotovelos apontam para o teto e não abrem. Comece com pouco peso.', [
    fr(testa([112, 94]), 1000, 'Deitada no banco, braços esticados para cima.'),
    fr(testa([84, 116]), 1400, 'Dobre só os cotovelos e desça o peso até perto da testa.'),
    fr(testa([112, 94]), 1100, 'Estique de novo, com os cotovelos parados.'),
  ], { prop: 'halter', eq: bench(70, 160, 110) }),
  mv('flexao-fechada', 'Flexão fechada adaptada', 'Tríceps', 'Tríceps (atrás do braço) e peito', ['triceps', 'peito'], ['flexao fechada adaptada', 'flexao fechada', 'flexao diamante', 'diamante'], { sets: 3, reps: '8-10' }, 'Mãos juntas embaixo do peito e cotovelos colados no corpo.', [
    fr(deJoelhos(166, 64, [190, 196]), 1000, 'Joelhos no chão, mãos juntas embaixo do peito.'),
    fr(deJoelhos(176, 78, [190, 196]), 1400, 'Desça com os cotovelos rentes ao corpo.'),
    fr(deJoelhos(166, 64, [190, 196]), 1000, 'Empurre o chão com a parte de trás dos braços.'),
  ], { mat: true, arrow: ['s', -14, -26] }),
  mv('rosca-martelo', 'Rosca martelo', 'Bíceps', 'Bíceps (frente do braço) e antebraço', ['biceps'], ['rosca martelo', 'martelo', 'hammer curl'], A12, 'As palmas ficam uma de frente para a outra, como quem segura um martelo.', [
    fr(P([150, 109], 0, -2, 0, s([157, 107], [150, 194])), 1000, 'Em pé, braços esticados, palmas viradas para o corpo.'),
    fr(P([150, 109], 0, -2, 0, s([174, 64], [150, 194])), 1100, 'Dobre os cotovelos, sem girar o punho.'),
    fr(P([150, 109], 0, -2, 0, s([157, 107], [150, 194])), 1500, 'Desça devagar.'),
  ], { prop: 'martelo', arrow: ['m', 22, 0] }),
  mv('rosca-concentrada', 'Rosca concentrada', 'Bíceps', 'Bíceps (frente do braço)', ['biceps'], ['rosca concentrada', 'concentrada'], LADO, 'O cotovelo fica apoiado na coxa e não sai do lugar.', [
    fr(conc([160, 156]), 1000, 'Sentada, o cotovelo apoiado na parte de dentro da coxa.'),
    fr(conc([176, 112]), 1200, 'Suba o peso até perto do ombro.'),
    fr(conc([176, 112]), 350, 'Aperte a frente do braço.'),
    fr(conc([160, 156]), 1500, 'Desça devagar. Depois troque o braço.'),
  ], { prop: 'halter', eq: bench(76, 159, 70) }),
  mv('rosca-alternada', 'Rosca alternada', 'Bíceps', 'Bíceps (frente do braço)', ['biceps'], ['rosca alternada', 'biceps alternado', 'rosca alternado'], LADO, 'Um braço de cada vez, sem balançar o corpo.', [
    fr(roscaAlt([158, 107], [160, 107]), 800, 'Em pé, um peso em cada mão, braços esticados.'),
    fr(roscaAlt([172, 62], [160, 107]), 1100, 'Suba um braço, com o cotovelo parado.'),
    fr(roscaAlt([158, 107], [160, 107]), 1200, 'Desça devagar.'),
    fr(roscaAlt([158, 107], [174, 62]), 1100, 'Agora o outro braço.'),
  ], { prop: 'halter' }),
]

/* ---------- peito e costas ---------- */
const vertical = (m: [number, number], t = -5) => P([122, 150], t, -2, 0, s(m, [166, 194]))
const serrote = (m: [number, number]) => P([124, 113], 74, -2, -24, s(m, [112, 194]), s([180, 146], [92, 146], { f: 100, v: 1 }))
const inclinada = (h: [number, number], t: number) => P(h, t, -1, 0, s([204, 150], [64, 186], { f: 58 }))
const pull = (m: [number, number]) => P([166, 149], -90, -3, 0, s(m, [204, 194]))
const anjo = (r: [number, number], l: [number, number], e = 1) => P([150, 112], 0, 0, 0, s(r, [142, 194], { e }), s(l, [158, 194], { e }))

const TRONCO: Movement[] = [
  mv('supino-vertical', 'Supino vertical', 'Peito', 'Peito, ombros e tríceps', ['peito', 'ombro', 'triceps'], ['supino vertical', 'supino na maquina', 'chest press'], { sets: 3, reps: '10-12' }, 'Costas inteiras no encosto e punhos retos.', [
    fr(vertical([142, 104]), 1000, 'Sentada na máquina, mãos na altura do peito.'),
    fr(vertical([171, 98]), 1200, 'Empurre para a frente até quase esticar os braços.'),
    fr(vertical([142, 104]), 1500, 'Volte devagar, até sentir o peito abrir.'),
  ], { cable: [196, 8], eq: bench(96, 164, 60) + '<rect class="eq" x="94" y="78" width="9" height="88" rx="4.500"/><path class="eql" d="M98 78V-6H196V8"/>' }),
  mv('flexao-inclinada', 'Flexão inclinada', 'Peito', 'Peito e tríceps', ['peito', 'triceps'], ['flexao inclinada', 'flexao no banco', 'incline push up'], { sets: 3, reps: '10' }, 'Quanto mais alto o apoio, mais leve. O corpo desce reto, inteiro.', [
    fr(inclinada([133, 135], 53), 1000, 'Mãos na beirada do banco, corpo em linha reta.'),
    fr(inclinada([138, 143], 59), 1300, 'Dobre os cotovelos e leve o peito até o banco.'),
    fr(inclinada([133, 135], 53), 1000, 'Empurre e volte, sem deixar o quadril cair.'),
  ], { eq: bench(192, 158, 66), arrow: ['s', -14, -24] }),
  mv('flexao-joelhos', 'Flexão com os joelhos no chão', 'Peito', 'Peito e tríceps', ['peito', 'triceps'], ['flexao com os joelhos', 'flexao com joelhos', 'flexao de joelhos', 'flexao com os joelhos no chao', 'flexao com joelhos no chao'], { sets: 3, reps: '10' }, 'Do joelho ao ombro, uma linha reta. O quadril não fica para trás.', [
    fr(deJoelhos(166, 64, [206, 196]), 1000, 'Joelhos no chão, mãos embaixo dos ombros.'),
    fr(deJoelhos(176, 78, [206, 196]), 1300, 'Desça o peito dobrando os cotovelos.'),
    fr(deJoelhos(166, 64, [206, 196]), 1000, 'Empurre o chão e volte.'),
  ], { mat: true, arrow: ['s', -14, -26] }),
  mv('remada-unilateral', 'Remada unilateral', 'Costas', 'Costas e bíceps', ['costas', 'biceps'], ['remada unilateral', 'serrote', 'remada serrote'], LADO, 'As costas ficam retas, sem girar o tronco para puxar.', [
    fr(serrote([172, 146]), 1000, 'Um joelho e uma mão no banco, costas retas, o peso solto.'),
    fr(serrote([152, 108]), 1200, 'Puxe o cotovelo para trás, junto do corpo.'),
    fr(serrote([152, 108]), 350, 'Aperte as costas por um instante.'),
    fr(serrote([172, 146]), 1400, 'Desça devagar. Depois troque o lado.'),
  ], { prop: 'halter', eq: bench(74, 154, 124), arrow: ['m', 26, 0] }),
  mv('pullover', 'Pullover', 'Costas', 'Costas e peito', ['costas', 'peito'], ['pullover', 'pull over'], A12, 'Desça só até onde o ombro deixar, com os cotovelos quase esticados.', [
    fr(pull([114, 94]), 1000, 'Deitada no banco, o peso em cima do peito.'),
    fr(pull([58, 130]), 1600, 'Leve o peso para trás da cabeça, em arco.'),
    fr(pull([58, 130]), 300, 'Sinta alongar a lateral das costas.'),
    fr(pull([114, 94]), 1300, 'Volte pelo mesmo caminho.'),
  ], { prop: 'halter', eq: bench(70, 160, 110), arrow: ['m', -8, -12] }),
  mv('anjo-invertido', 'Anjo invertido', 'Costas', 'Costas e ombros (atrás)', ['costas', 'ombro'], ['anjo invertido', 'anjo reverso', 'anjo de neve invertido', 'reverse snow angel'], A12, 'Braços fora do chão o tempo todo e o olhar para baixo.', [
    fr(anjo([122, 106], [178, 106]), 900, 'Vista de cima: de barriga para baixo, braços ao lado do corpo.'),
    fr(anjo([79, 58], [221, 58]), 900, 'Abra os braços, sem encostar no chão.'),
    fr(anjo([122, 5], [178, 5]), 900, 'Continue até passarem da cabeça.'),
    fr(anjo([79, 58], [221, 58]), 900, 'Volte abrindo, como um anjo na neve.'),
  ], { look: { view: 'costas', top: true }, eq: TAPETE }),
]

export const STRENGTH: Movement[] = [...ABDOMEN, ...PERNAS, ...GLUTEOS, ...BRACOS, ...TRONCO]
