import type { Limb, Muscle, Pose, Prop, Pt, TrailKey } from './figure'

/** Uma etapa: a pose, quanto demora para chegar nela (ms) e o que fazer, por escrito. */
export type Frame = [Pose, number, string]
export type MoveGroup = 'Academia' | 'Yoga' | 'Pilates' | 'Postura e coluna' | 'Alongamento'
export type MoveAim = 'ansiedade' | 'dormir' | 'flexibilidade' | 'energia' | 'cólica' | 'costas'
export interface Movement {
  id: string
  name: string
  group: MoveGroup
  modality: string
  /** o músculo no cadastro (o mesmo texto dos focos do app) */
  region: string
  /** por extenso, no cartão */
  works: string
  muscles: Muscle[]
  frames: Frame[]
  care: string
  aims?: MoveAim[]
  /** nomes que apontam para este movimento (sem acento, em minúsculas) */
  words: string[]
  rx: { sets?: number; reps?: string; duration?: string }
  prop?: Prop
  cable?: Pt
  /** o aparelho atrás da figura, em SVG */
  eq?: string
  mat?: boolean
  /** sequência (yoga): para um pouco em cada etapa */
  seq?: boolean
  arrow?: [TrailKey, number, number]
}

const P = (h: Pt, t: number, c: number, n: number, R: Limb, L?: Limb): Pose => ({ h, t, c, n, R, L })
const s = (m: Pt, p: Pt, o: Omit<Limb, 'm' | 'p'> = {}): Limb => ({ m, p, ...o })

const bench = (x: number, y: number, w: number) => `<rect class="eq" x="${x}" y="${y}" width="${w}" height="8" rx="4"/><path class="eql" d="M${x + 12} ${y + 8}V201M${x + w - 12} ${y + 8}V201"/>`
const mont = P([150, 109], 0, -2, 0, s([152, 109], [150, 194]))
const alto = P([150, 109], -3, -3, -4, s([160, -8], [150, 194]))
const dobra = P([143, 111], 152, 8, 6, s([170, 192], [150, 194]))
const prancha = P([152, 160], 72, -1, 2, s([213, 196], [70, 184], { f: 75 }))
const mesa = P([118, 152], 84, 0, -10, s([176, 196], [78, 193], { f: 170 }))
const costasChao = P([160, 187], -90, 0, 0, s([150, 193], [218, 194], { e: 1 }))
const cao = P([152, 116], 126, -3, -2, s([231, 193], [92, 178], { f: 62 }))
const cobra = P([146, 186], 52, -9, -34, s([196, 195], [62, 193], { f: 170 }))
const ajoelhada = P([86, 169], 4, -1, 0, s([116, 160], [82, 193], { f: 170 }))
const cintura = (x: number, y: number): Pt => [x - 1, y - 10]

export const MOVEMENTS: Movement[] = [
  /* ---------- Academia: pernas e glúteos ---------- */
  {
    id: 'agachamento', name: 'Agachamento', group: 'Academia', modality: 'Musculação', region: 'Quadríceps', works: 'Coxas (frente) e glúteos', muscles: ['quad', 'gluteo'], arrow: ['h', -26, 0],
    words: ['agachamento', 'agachar', 'squat', 'goblet', 'hack'], rx: { sets: 3, reps: '10-12' }, care: 'Joelhos na direção dos pés e coluna reta. Se o calcanhar sair do chão, desça menos.',
    frames: [[P([150, 109], 2, -2, 0, s([178, 62], [150, 194])), 1000, 'Em pé, pés na largura dos ombros.'], [P([116, 152], 40, -3, -22, s([206, 104], [150, 194])), 1300, 'Desça como quem senta numa cadeira, com o peito aberto.'], [P([116, 152], 40, -3, -22, s([206, 104], [150, 194])), 500, 'Joelhos na direção dos pés, calcanhares no chão.'], [P([150, 109], 2, -2, 0, s([178, 62], [150, 194])), 1000, 'Empurre o chão e suba, soltando o ar.']],
  },
  {
    id: 'avanco', name: 'Avanço', group: 'Academia', modality: 'Musculação', region: 'Quadríceps', works: 'Coxas e glúteos', muscles: ['quad', 'gluteo'], arrow: ['h', -34, 0],
    words: ['avanco', 'afundo', 'passada', 'lunge', 'agachamento bulgaro', 'bulgaro', 'recuo', 'step up', 'subida no banco'], rx: { sets: 3, reps: '10 de cada lado' }, care: 'O joelho da frente fica em cima do pé, sem passar muito da ponta.',
    frames: [[P([138, 118], 0, -2, 0, s(cintura(138, 118), [176, 194]), s(cintura(138, 118), [96, 184], { f: 45 })), 900, 'Um pé à frente e o outro atrás, mãos na cintura.'], [P([136, 150], 2, -2, 0, s(cintura(136, 150), [176, 194]), s(cintura(136, 150), [88, 182], { f: 60 })), 1300, 'Desça reto, até o joelho de trás quase tocar o chão.'], [P([138, 118], 0, -2, 0, s(cintura(138, 118), [176, 194]), s(cintura(138, 118), [96, 184], { f: 45 })), 1000, 'Empurre com o pé da frente e suba. Depois troque a perna.']],
  },
  {
    id: 'terra', name: 'Levantamento terra', group: 'Academia', modality: 'Musculação', region: 'Posteriores de coxa', works: 'Coxas (atrás), glúteos e lombar', muscles: ['post', 'gluteo', 'lombar'], prop: 'barra', arrow: ['m', 24, 0],
    words: ['levantamento terra', 'terra', 'stiff', 'deadlift', 'bom dia', 'good morning', 'posterior'], rx: { sets: 3, reps: '10' }, care: 'Coluna reta o tempo todo; quem dobra é o quadril. Comece com pouco peso.',
    frames: [[P([150, 110], 3, -2, 0, s([164, 108], [150, 194])), 1000, 'Em pé, a barra encostada nas coxas.'], [P([126, 118], 68, -3, -26, s([172, 150], [148, 194])), 1500, 'Leve o quadril para trás e desça a barra rente às pernas.'], [P([126, 118], 68, -3, -26, s([172, 150], [148, 194])), 300, 'Sinta alongar atrás da coxa, com as costas retas.'], [P([150, 110], 3, -2, 0, s([164, 108], [150, 194])), 1100, 'Empurre o quadril para a frente e suba.']],
  },
  {
    id: 'panturrilha', name: 'Elevação de panturrilha', group: 'Academia', modality: 'Musculação', region: 'Panturrilhas', works: 'Panturrilhas', muscles: ['pant'], arrow: ['p', -34, -6],
    words: ['panturrilha', 'gemeos', 'calf', 'ponta dos pes'], rx: { sets: 3, reps: '15' }, care: 'Suba e desça devagar. Apoie a mão na parede se precisar de equilíbrio.',
    frames: [[P([150, 109], 0, -2, 0, s(cintura(150, 109), [150, 194])), 1000, 'Em pé, pés paralelos, mãos na cintura.'], [P([155, 97], 0, -2, 0, s(cintura(155, 97), [155, 182], { f: 42 })), 900, 'Suba na ponta dos pés, o mais alto que der.'], [P([155, 97], 0, -2, 0, s(cintura(155, 97), [155, 182], { f: 42 })), 500, 'Aperte a panturrilha por um instante.'], [P([150, 109], 0, -2, 0, s(cintura(150, 109), [150, 194])), 1400, 'Desça devagar até o calcanhar encostar.']],
  },
  {
    id: 'cadeira-extensora', name: 'Cadeira extensora', group: 'Academia', modality: 'Musculação', region: 'Quadríceps', works: 'Coxas (frente)', muscles: ['quad'], eq: bench(92, 158, 74) + '<path class="eql" d="M98 158L88 92"/>', arrow: ['p', 18, 0],
    words: ['extensora', 'extensao de joelho', 'leg extension'], rx: { sets: 3, reps: '12' }, care: 'Não jogue a perna: suba controlando e desça mais devagar ainda.',
    frames: [[P([122, 146], -6, -1, 0, s([124, 154], [168, 186])), 1000, 'Sentada, costas apoiadas, mãos no banco.'], [P([122, 146], -6, -1, 0, s([124, 154], [206, 142], { f: -35 })), 1100, 'Estique os joelhos, levantando os pés.'], [P([122, 146], -6, -1, 0, s([124, 154], [206, 142], { f: -35 })), 400, 'Aperte a frente da coxa por um instante.'], [P([122, 146], -6, -1, 0, s([124, 154], [168, 186])), 1500, 'Desça devagar.']],
  },
  {
    id: 'mesa-flexora', name: 'Mesa flexora', group: 'Academia', modality: 'Musculação', region: 'Posteriores de coxa', works: 'Coxas (atrás)', muscles: ['post'], eq: bench(82, 158, 122), arrow: ['p', -16, -4],
    words: ['flexora', 'flexao de joelho', 'leg curl'], rx: { sets: 3, reps: '12' }, care: 'O quadril fica encostado no banco. Se a lombar reclamar, diminua o peso.',
    frames: [[P([128, 147], 90, 0, -12, s([200, 176], [46, 150], { f: 130 })), 1000, 'De barriga para baixo, joelhos na beirada do banco.'], [P([128, 147], 90, 0, -12, s([200, 176], [84, 107], { f: 200 })), 1100, 'Dobre os joelhos, trazendo os calcanhares para perto.'], [P([128, 147], 90, 0, -12, s([200, 176], [84, 107], { f: 200 })), 350, 'Segure um instante, sem levantar o quadril.'], [P([128, 147], 90, 0, -12, s([200, 176], [46, 150], { f: 130 })), 1500, 'Estique devagar.']],
  },
  {
    id: 'leg-press', name: 'Leg press', group: 'Academia', modality: 'Musculação', region: 'Quadríceps', works: 'Coxas (frente) e glúteos', muscles: ['quad', 'gluteo'], eq: '<path class="eqb" d="M58 122L98 186H136"/><path class="eql" d="M104 190V201M70 146V201"/>', arrow: ['p', 22, 8],
    words: ['leg press', 'legpress', 'prensa'], rx: { sets: 3, reps: '12' }, care: 'Lombar e quadril sempre no encosto. Não trave os joelhos lá em cima.',
    frames: [[P([112, 174], -42, 0, 6, s([116, 170], [158, 136], { f: -62 })), 1100, 'Costas no encosto, pés na plataforma, joelhos dobrados.'], [P([112, 174], -42, 0, 6, s([116, 170], [181, 126], { f: -62 })), 1200, 'Empurre com o pé inteiro, sem travar os joelhos.'], [P([112, 174], -42, 0, 6, s([116, 170], [158, 136], { f: -62 })), 1500, 'Volte devagar, joelhos na direção dos pés.']],
  },
  {
    id: 'coice', name: 'Coice de glúteo', group: 'Academia', modality: 'Musculação', region: 'Glúteos', works: 'Glúteos', muscles: ['gluteo'], mat: true, arrow: ['p', -14, 0],
    words: ['coice', 'quatro apoios', '4 apoios', 'kickback', 'gluteo no cabo', 'extensao de quadril', 'gluteo'], rx: { sets: 3, reps: '12 de cada lado' }, care: 'A barriga fica firme para a lombar não afundar.',
    frames: [[mesa, 900, 'De quatro, mãos embaixo dos ombros, joelhos embaixo do quadril.'], [{ ...mesa, R: s([176, 196], [74, 106], { f: 185 }), L: mesa.R }, 1100, 'Leve um pé para o teto, com o joelho dobrado.'], [{ ...mesa, R: s([176, 196], [74, 106], { f: 185 }), L: mesa.R }, 400, 'Aperte o glúteo, sem afundar a lombar.'], [{ ...mesa, L: mesa.R }, 1200, 'Volte devagar. Depois troque a perna.']],
  },
  /* ---------- Academia: peito, costas, ombros e braços ---------- */
  {
    id: 'flexao', name: 'Flexão de braço', group: 'Academia', modality: 'Musculação', region: 'Peito', works: 'Peito e parte de trás do braço', muscles: ['peito', 'triceps'], mat: true, arrow: ['s', -14, -30],
    words: ['flexao de braco', 'flexoes de braco', 'flexao', 'flexoes', 'push up', 'pushup', 'apoio de frente'], rx: { sets: 3, reps: '8-10' }, care: 'O corpo desce inteiro, em linha reta. Com os joelhos no chão fica mais leve.',
    frames: [[prancha, 1000, 'Mãos embaixo dos ombros, corpo em linha reta.'], [P([155.8, 180], 85, -1, -2, s([213, 196], [70, 184], { f: 75 })), 1300, 'Desça o peito dobrando os cotovelos para trás.'], [prancha, 1000, 'Empurre o chão e volte, sem deixar o quadril cair.']],
  },
  {
    id: 'supino', name: 'Supino', group: 'Academia', modality: 'Musculação', region: 'Peito', works: 'Peito, ombros e parte de trás do braço', muscles: ['peito', 'triceps', 'ombro'], prop: 'barra', eq: bench(70, 160, 110), arrow: ['m', 26, 0],
    words: ['supino', 'bench press', 'crucifixo', 'peck deck', 'voador', 'crossover', 'peitoral'], rx: { sets: 3, reps: '10' }, care: 'Pés firmes no chão e punhos retos. Com barra pesada, tenha alguém perto.',
    frames: [[P([166, 149], -90, -3, 0, s([112, 95], [204, 194])), 1000, 'Deitada no banco, braços esticados em cima do peito.'], [P([166, 149], -90, -3, 0, s([124, 126], [204, 194])), 1400, 'Desça a barra até perto do peito.'], [P([166, 149], -90, -3, 0, s([112, 95], [204, 194])), 1000, 'Empurre para cima, soltando o ar.']],
  },
  {
    id: 'remada', name: 'Remada curvada', group: 'Academia', modality: 'Musculação', region: 'Costas', works: 'Costas e frente do braço', muscles: ['costas', 'biceps'], prop: 'halter', arrow: ['m', 22, 0],
    words: ['remada', 'serrote', 'row', 'remo'], rx: { sets: 3, reps: '10-12' }, care: 'As costas ficam retas do começo ao fim; quem puxa é o cotovelo.',
    frames: [[P([124, 117], 62, -2, -28, s([176, 146], [142, 194])), 1000, 'Tronco inclinado, costas retas, braços soltos.'], [P([124, 117], 62, -2, -28, s([160, 112], [142, 194])), 1100, 'Puxe os cotovelos para trás, junto do corpo.'], [P([124, 117], 62, -2, -28, s([160, 112], [142, 194])), 350, 'Aperte as costas por um instante.'], [P([124, 117], 62, -2, -28, s([176, 146], [142, 194])), 1300, 'Volte devagar, controlando o peso.']],
  },
  {
    id: 'puxada', name: 'Puxada na polia', group: 'Academia', modality: 'Musculação', region: 'Costas', works: 'Costas e frente do braço', muscles: ['costas', 'biceps'], cable: [150, -16], eq: bench(100, 158, 60), arrow: ['m', 24, 0],
    words: ['puxada', 'pulldown', 'polia alta', 'puxador', 'pulley'], rx: { sets: 3, reps: '10-12' }, care: 'Puxe na frente do corpo, nunca atrás da nuca, sem balançar o tronco.',
    frames: [[P([132, 147], -4, -2, 0, s([147, 38], [172, 194])), 1000, 'Sentada, peito aberto, braços esticados para cima.'], [P([132, 147], -12, -4, 0, s([150, 82], [172, 194])), 1200, 'Puxe até a altura do peito, descendo os cotovelos.'], [P([132, 147], -12, -4, 0, s([150, 82], [172, 194])), 400, 'Junte as costas por um instante.'], [P([132, 147], -4, -2, 0, s([147, 38], [172, 194])), 1500, 'Suba devagar, sem soltar o peso.']],
  },
  {
    id: 'barra-fixa', name: 'Barra fixa', group: 'Academia', modality: 'Musculação', region: 'Costas', works: 'Costas e frente do braço', muscles: ['costas', 'biceps'], eq: '<path class="eql" d="M104 12H206M110 12V201M200 12V201"/>', arrow: ['h', 34, 0],
    words: ['barra fixa', 'pull up', 'pullup', 'chin up'], rx: { sets: 3, reps: '5' }, care: 'Use um elástico ou apoio nos pés enquanto não sobe sozinha.',
    frames: [[P([146, 122], -2, -1, 0, s([152, 14], [120, 184], { f: 70 })), 1100, 'Segure a barra, braços esticados, joelhos dobrados.'], [P([140, 96], -8, -4, -4, s([152, 14], [116, 166], { f: 70 })), 1400, 'Puxe o corpo para cima até o queixo chegar na barra.'], [P([146, 122], -2, -1, 0, s([152, 14], [120, 184], { f: 70 })), 1700, 'Desça devagar, sem despencar.']],
  },
  {
    id: 'desenvolvimento', name: 'Desenvolvimento de ombros', group: 'Academia', modality: 'Musculação', region: 'Ombros', works: 'Ombros e parte de trás do braço', muscles: ['ombro', 'triceps'], prop: 'halter', arrow: ['m', 24, 0],
    words: ['desenvolvimento', 'shoulder press', 'press militar', 'militar', 'arnold'], rx: { sets: 3, reps: '10' }, care: 'Barriga firme para não arquear a lombar quando os braços sobem.',
    frames: [[P([150, 109], 0, -2, 0, s([170, 46], [150, 194])), 1000, 'Em pé, os pesos na altura dos ombros.'], [P([150, 109], -1, -2, 0, s([156, 0], [150, 194])), 1200, 'Empurre para cima até quase esticar os braços.'], [P([150, 109], 0, -2, 0, s([170, 46], [150, 194])), 1400, 'Desça devagar até os ombros.']],
  },
  {
    id: 'elevacao-frontal', name: 'Elevação frontal', group: 'Academia', modality: 'Musculação', region: 'Ombros', works: 'Ombros (frente)', muscles: ['ombro'], prop: 'halter', arrow: ['m', 16, 8],
    words: ['elevacao frontal', 'front raise'], rx: { sets: 3, reps: '12' }, care: 'Suba só até a altura dos ombros, sem balançar o corpo.',
    frames: [[P([150, 109], 0, -2, 0, s([158, 108], [150, 194])), 1000, 'Em pé, os pesos na frente das coxas.'], [P([150, 109], -2, -2, 0, s([203, 54], [150, 194])), 1200, 'Suba os braços esticados até a altura dos ombros.'], [P([150, 109], 0, -2, 0, s([158, 108], [150, 194])), 1500, 'Desça devagar.']],
  },
  {
    id: 'rosca', name: 'Rosca de bíceps', group: 'Academia', modality: 'Musculação', region: 'Bíceps', works: 'Frente do braço', muscles: ['biceps'], prop: 'halter', arrow: ['m', 20, 0],
    words: ['rosca', 'biceps', 'curl'], rx: { sets: 3, reps: '12' }, care: 'O cotovelo fica parado, colado no corpo.',
    frames: [[P([150, 109], 0, -2, 0, s([158, 107], [150, 194])), 1000, 'Em pé, braços esticados, palmas para a frente.'], [P([150, 109], 0, -2, 0, s([172, 62], [150, 194])), 1100, 'Dobre os cotovelos e suba o peso até perto do ombro.'], [P([150, 109], 0, -2, 0, s([158, 107], [150, 194])), 1500, 'Desça devagar, sem balançar.']],
  },
  {
    id: 'triceps', name: 'Tríceps acima da cabeça', group: 'Academia', modality: 'Musculação', region: 'Tríceps', works: 'Parte de trás do braço', muscles: ['triceps'], prop: 'halter', arrow: ['m', -26, 0],
    words: ['triceps frances', 'triceps testa', 'triceps', 'tricep'], rx: { sets: 3, reps: '12' }, care: 'Só o antebraço se mexe. Os cotovelos apontam para a frente.',
    frames: [[P([150, 109], 0, -2, 0, s([152, -2], [150, 194])), 1000, 'Em pé, o peso acima da cabeça, braços esticados.'], [P([150, 109], 0, -2, 0, s([124, 38], [150, 194])), 1300, 'Dobre os cotovelos e desça o peso atrás da cabeça.'], [P([150, 109], 0, -2, 0, s([152, -2], [150, 194])), 1000, 'Estique os braços de novo, sem abrir os cotovelos.']],
  },
  {
    id: 'triceps-banco', name: 'Tríceps no banco', group: 'Academia', modality: 'Musculação', region: 'Tríceps', works: 'Parte de trás do braço', muscles: ['triceps'], eq: bench(62, 150, 70), arrow: ['h', 32, 0],
    words: ['triceps banco', 'triceps no banco', 'mergulho', 'dips', 'paralela'], rx: { sets: 3, reps: '10' }, care: 'O corpo desce perto do banco. Se o ombro doer, desça menos.',
    frames: [[P([146, 148], -2, -1, 0, s([124, 146], [208, 194])), 1000, 'Mãos na beirada do banco, quadril fora dele.'], [P([146, 174], -2, -1, 0, s([124, 146], [208, 194])), 1300, 'Dobre os cotovelos e desça o corpo.'], [P([146, 148], -2, -1, 0, s([124, 146], [208, 194])), 1000, 'Empurre o banco e suba.']],
  },
  /* ---------- Academia: abdômen e aeróbico ---------- */
  {
    id: 'abdominal', name: 'Abdominal', group: 'Academia', modality: 'Musculação', region: 'Abdômen', works: 'Abdômen', muscles: ['abdomen'], mat: true, arrow: ['s', -4, -22],
    words: ['abdominal', 'abdominais', 'crunch', 'sit up', 'abdomen'], rx: { sets: 3, reps: '15' }, care: 'As mãos só apoiam a cabeça: não puxe o pescoço.',
    frames: [[P([160, 187], -90, 0, 2, s([82, 178], [218, 194])), 1000, 'Deitada, joelhos dobrados, mãos atrás da cabeça.'], [P([160, 186], -62, 7, 14, s([106, 134], [218, 194])), 1200, 'Suba os ombros, levando as costelas para o quadril.'], [P([160, 186], -62, 7, 14, s([106, 134], [218, 194])), 350, 'Solte o ar e aperte a barriga.'], [P([160, 187], -90, 0, 2, s([82, 178], [218, 194])), 1500, 'Desça devagar, uma parte das costas de cada vez.']],
  },
  {
    id: 'elevacao-pernas', name: 'Elevação de pernas', group: 'Academia', modality: 'Musculação', region: 'Abdômen', works: 'Abdômen (parte de baixo)', muscles: ['abdomen'], mat: true, arrow: ['p', 14, -8],
    words: ['elevacao de pernas', 'infra', 'leg raise', 'abdominal infra'], rx: { sets: 3, reps: '10-12' }, care: 'A lombar não sai do chão. Se sair, desça menos ou dobre os joelhos.',
    frames: [[P([146, 187], -90, 0, 0, s([136, 194], [228, 180], { e: 1, f: -78 })), 1000, 'Deitada, pernas esticadas, mãos ao lado do corpo.'], [P([146, 187], -90, 2, 0, s([136, 194], [160, 104], { e: 1, f: -165 })), 1500, 'Suba as pernas juntas até ficarem em pé.'], [P([146, 187], -90, 0, 0, s([136, 194], [228, 180], { e: 1, f: -78 })), 1800, 'Desça devagar, sem encostar os pés no chão.']],
  },
  {
    id: 'bicicleta-abdominal', name: 'Abdominal bicicleta', group: 'Academia', modality: 'Musculação', region: 'Abdômen', works: 'Abdômen e laterais da barriga', muscles: ['abdomen', 'quad'], mat: true,
    words: ['abdominal bicicleta', 'bicicleta no chao', 'obliquo', 'russian twist', 'bicycle crunch'], rx: { sets: 3, reps: '12 de cada lado' }, care: 'Devagar funciona mais: não puxe o pescoço com as mãos.',
    frames: [[P([146, 185], -62, 7, 12, s([92, 134], [168, 146], { f: -50 }), s([92, 134], [228, 170], { f: -78 })), 1100, 'Ombros fora do chão, um joelho perto do peito e a outra perna esticada.'], [P([146, 185], -58, 7, 12, s([94, 131], [228, 170], { f: -78 }), s([94, 131], [168, 146], { f: -50 })), 1100, 'Troque as pernas, girando o cotovelo para o joelho que chega.'], [P([146, 185], -62, 7, 12, s([92, 134], [168, 146], { f: -50 }), s([92, 134], [228, 170], { f: -78 })), 1100, 'Continue trocando, respirando sempre.']],
  },
  {
    id: 'prancha', name: 'Prancha', group: 'Postura e coluna', modality: 'Postura', region: 'Abdômen', works: 'Abdômen, costas e ombros', muscles: ['abdomen', 'lombar', 'ombro'], mat: true, aims: ['costas'],
    words: ['prancha', 'plank', 'isometrico', 'isometria'], rx: { sets: 3, duration: '30 s' }, care: 'O quadril não sobe nem cai. Pare quando a lombar começar a afundar.',
    frames: [[P([146, 178], 78, 0, -4, s([228, 195], [68, 190], { f: 120 })), 1100, 'Apoie os antebraços no chão, cotovelos embaixo dos ombros.'], [P([146, 171], 83, 0, -4, s([228, 195], [64, 184], { f: 75 })), 900, 'Tire os joelhos do chão: corpo em linha reta.'], [P([146, 170], 83, 1, -4, s([228, 195], [64, 184], { f: 75 })), 2400, 'Barriga e glúteos firmes. Continue respirando.'], [P([146, 178], 78, 0, -4, s([228, 195], [68, 190], { f: 120 })), 1100, 'Desça os joelhos para descansar.']],
  },
  {
    id: 'escalador', name: 'Escalador', group: 'Academia', modality: 'Musculação', region: 'Corpo todo', works: 'Abdômen, pernas e fôlego', muscles: ['abdomen', 'quad'], mat: true, aims: ['energia'],
    words: ['escalador', 'mountain climber', 'corrida no chao'], rx: { sets: 3, duration: '30 s' }, care: 'O quadril fica baixo e as mãos embaixo dos ombros.',
    frames: [[P([152, 158], 72, 0, 0, s([213, 196], [70, 184], { f: 75 }), s([213, 196], [138, 180], { f: 60 })), 650, 'Na prancha, traga um joelho para perto do peito.'], [P([152, 158], 72, 0, 0, s([213, 196], [138, 180], { f: 60 }), s([213, 196], [70, 184], { f: 75 })), 650, 'Troque as pernas, como quem corre no chão.'], [P([152, 158], 72, 0, 0, s([213, 196], [70, 184], { f: 75 }), s([213, 196], [138, 180], { f: 60 })), 650, 'Mantenha o ritmo, sem levantar o quadril.']],
  },
  {
    id: 'burpee', name: 'Burpee', group: 'Academia', modality: 'Musculação', region: 'Corpo todo', works: 'Corpo todo e fôlego', muscles: ['quad', 'peito', 'abdomen'], mat: true, seq: true, aims: ['energia'],
    words: ['burpee'], rx: { sets: 3, reps: '8' }, care: 'Pode tirar o pulo e andar com os pés em vez de saltar.',
    frames: [[mont, 700, 'Em pé, pés na largura dos ombros.'], [P([116, 160], 62, 6, -14, s([172, 192], [144, 194])), 900, 'Agache e apoie as mãos no chão.'], [prancha, 700, 'Leve os pés para trás, até a prancha.'], [P([116, 160], 62, 6, -14, s([172, 192], [144, 194])), 700, 'Traga os pés de volta para perto das mãos.'], [P([150, 100], -2, -3, -4, s([156, -8], [150, 183], { f: 55 })), 600, 'Suba com um pulinho, braços para o alto.'], [mont, 600, 'Caia com os joelhos macios.']],
  },
  {
    id: 'corrida', name: 'Corrida', group: 'Academia', modality: 'Corrida', region: 'Corpo todo', works: 'Pernas e fôlego', muscles: ['quad', 'post', 'pant'], aims: ['energia'], eq: '<rect class="eq" x="60" y="200" width="180" height="7" rx="3.500"/>',
    words: ['corrida', 'correr', 'esteira', 'trote', 'cooper', 'running'], rx: { duration: '20 min' }, care: 'Comece caminhando uns 5 minutos. Ombros soltos e passos curtos.',
    frames: [[P([146, 105], 9, -2, -4, s([122, 82], [186, 168], { f: -8 }), s([182, 66], [92, 158], { f: 75 })), 420, 'Tronco levemente à frente, cotovelos dobrados.'], [P([146, 109], 9, -2, -4, s([150, 92], [150, 193]), s([150, 92], [118, 150], { f: 80 })), 330, 'O pé pousa embaixo do corpo, não lá na frente.'], [P([146, 105], 9, -2, -4, s([182, 66], [92, 158], { f: 75 }), s([122, 82], [186, 168], { f: -8 })), 330, 'Braço e perna contrários vão juntos.'], [P([146, 109], 9, -2, -4, s([150, 92], [118, 150], { f: 80 }), s([150, 92], [150, 193])), 330, 'Respire no ritmo dos passos.'], [P([146, 105], 9, -2, -4, s([122, 82], [186, 168], { f: -8 }), s([182, 66], [92, 158], { f: 75 })), 330, 'Respire no ritmo dos passos.']],
  },
  {
    id: 'caminhada', name: 'Caminhada', group: 'Academia', modality: 'Caminhada', region: 'Corpo todo', works: 'Pernas e fôlego', muscles: ['quad', 'pant'], aims: ['ansiedade', 'energia'],
    words: ['caminhada', 'caminhar', 'andar', 'walk'], rx: { duration: '30 min' }, care: 'Um ritmo em que dá para conversar já faz bem.',
    frames: [[P([150, 111], 2, -2, 0, s([134, 104], [180, 190], { f: -16 }), s([172, 98], [116, 188], { f: 32 })), 800, 'Cabeça alta, ombros soltos.'], [P([150, 109], 2, -2, 0, s([152, 107], [152, 194]), s([152, 107], [140, 182], { f: 25 })), 550, 'O calcanhar chega primeiro, depois a ponta do pé.'], [P([150, 111], 2, -2, 0, s([172, 98], [116, 188], { f: 32 }), s([134, 104], [180, 190], { f: -16 })), 550, 'Deixe os braços balançarem.'], [P([150, 109], 2, -2, 0, s([152, 107], [140, 182], { f: 25 }), s([152, 107], [152, 194])), 550, 'Respire fundo e siga no seu ritmo.'], [P([150, 111], 2, -2, 0, s([134, 104], [180, 190], { f: -16 }), s([172, 98], [116, 188], { f: 32 })), 550, 'Respire fundo e siga no seu ritmo.']],
  },
  {
    id: 'bicicleta', name: 'Bicicleta', group: 'Academia', modality: 'Bicicleta', region: 'Quadríceps', works: 'Pernas e fôlego', muscles: ['quad', 'gluteo', 'pant'], aims: ['energia'],
    eq: '<circle class="eqr" cx="206" cy="168" r="30"/><path class="eqb" d="M112 122L146 166L196 100M146 166H206M196 100L206 168M186 92L204 96"/><path class="eqb" d="M98 121H126"/><path class="eql" d="M146 166L118 201M92 202H232"/>',
    words: ['bicicleta', 'bike', 'spinning', 'pedalar', 'ergometrica', 'ciclismo'], rx: { duration: '20 min' }, care: 'Com o pedal embaixo, o joelho fica só um pouco dobrado.',
    frames: [[P([114, 110], 34, 2, -14, s([190, 90], [162, 160]), s([190, 90], [130, 160], { f: 12 })), 700, 'Sente com o banco na altura do quadril, mãos no guidão.'], [P([114, 110], 34, 2, -14, s([190, 90], [146, 176], { f: 8 }), s([190, 90], [146, 144], { f: 4 })), 380, 'Empurre o pedal para baixo com a frente do pé.'], [P([114, 110], 34, 2, -14, s([190, 90], [130, 160], { f: 12 }), s([190, 90], [162, 160])), 380, 'Enquanto um pé desce, o outro sobe.'], [P([114, 110], 34, 2, -14, s([190, 90], [146, 144], { f: 4 }), s([190, 90], [146, 176], { f: 8 })), 380, 'Ombros soltos, giro contínuo.'], [P([114, 110], 34, 2, -14, s([190, 90], [162, 160]), s([190, 90], [130, 160], { f: 12 })), 380, 'Ombros soltos, giro contínuo.']],
  },
  /* ---------- Postura e coluna ---------- */
  {
    id: 'gato', name: 'Gato e vaca', group: 'Postura e coluna', modality: 'Postura', region: 'Coluna', works: 'Coluna inteira e abdômen', muscles: ['lombar', 'abdomen'], mat: true, arrow: ['c', 0, -12], aims: ['costas', 'ansiedade', 'cólica'],
    words: ['gato e vaca', 'gato', 'vaca', 'cat cow'], rx: { sets: 1, reps: '10 respirações' }, care: 'Vá só até onde for confortável, no tempo da respiração.',
    frames: [[P([118, 152], 82, -9, -42, s([176, 196], [78, 193], { f: 170 })), 1900, 'Vaca: inspire, solte a barriga e olhe para a frente.'], [P([118, 150], 84, 17, 34, s([176, 196], [78, 193], { f: 170 })), 1900, 'Gato: solte o ar e arredonde as costas.'], [P([118, 150], 84, 17, 34, s([176, 196], [78, 193], { f: 170 })), 500, 'Leve o queixo ao peito, sem forçar.'], [P([118, 152], 82, -9, -42, s([176, 196], [78, 193], { f: 170 })), 1900, 'Volte devagar, junto com a respiração.']],
  },
  {
    id: 'ponte', name: 'Ponte', group: 'Postura e coluna', modality: 'Postura', region: 'Glúteos', works: 'Glúteos e lombar', muscles: ['gluteo', 'lombar', 'post'], mat: true, arrow: ['h', 0, -26], aims: ['costas', 'energia'],
    words: ['ponte', 'elevacao pelvica', 'elevacao de quadril', 'hip thrust', 'bridge'], rx: { sets: 3, reps: '12' }, care: 'Suba com o glúteo, não com a lombar. O pescoço fica parado.',
    frames: [[costasChao, 1100, 'Deitada, joelhos dobrados, pés perto do quadril.'], [P([158, 158], -118, -2, 28, s([150, 193], [218, 194], { e: 1 })), 1300, 'Empurre os pés e suba o quadril.'], [P([158, 158], -118, -2, 28, s([150, 193], [218, 194], { e: 1 })), 700, 'Aperte os glúteos: ombro, quadril e joelho em linha.'], [costasChao, 1600, 'Desça devagar, das costelas para o quadril.']],
  },
  {
    id: 'perdigueiro', name: 'Perdigueiro', group: 'Postura e coluna', modality: 'Postura', region: 'Coluna', works: 'Lombar, abdômen e glúteos', muscles: ['lombar', 'abdomen', 'gluteo'], mat: true, aims: ['costas'], arrow: ['p', 0, -14],
    words: ['perdigueiro', 'bird dog', 'superman em quatro'], rx: { sets: 3, reps: '8 de cada lado' }, care: 'Pense em crescer para os dois lados, não em subir alto.',
    frames: [[{ ...mesa, L: mesa.R }, 1000, 'De quatro, costas retas como uma mesa.'], [P([118, 152], 84, 0, -8, s([176, 196], [38, 142], { f: 110 }), s([228, 142], [78, 193], { f: 170 })), 1400, 'Estique uma perna para trás e o braço contrário para a frente.'], [P([118, 152], 84, 0, -8, s([176, 196], [38, 142], { f: 110 }), s([228, 142], [78, 193], { f: 170 })), 1000, 'Segure sem deixar o quadril girar.'], [{ ...mesa, L: mesa.R }, 1300, 'Volte devagar e troque os lados.']],
  },
  {
    id: 'extensao-lombar', name: 'Super-homem', group: 'Postura e coluna', modality: 'Postura', region: 'Coluna', works: 'Lombar, glúteos e costas', muscles: ['lombar', 'gluteo', 'costas'], mat: true, aims: ['costas'],
    words: ['super-homem', 'super homem', 'superman', 'extensao lombar', 'hiperextensao', 'lombar'], rx: { sets: 3, reps: '10' }, care: 'Suba pouco e sem tranco. Dor na lombar é sinal de parar.',
    frames: [[P([136, 189], 91, 0, -4, s([247, 190], [54, 194], { f: 165 })), 1000, 'De barriga para baixo, braços à frente.'], [P([136, 188], 79, -6, -10, s([244, 160], [54, 174], { f: 150 })), 1300, 'Levante um pouco os braços, o peito e as pernas.'], [P([136, 188], 79, -6, -10, s([244, 160], [54, 174], { f: 150 })), 700, 'Olhe para o chão, pescoço comprido.'], [P([136, 189], 91, 0, -4, s([247, 190], [54, 194], { f: 165 })), 1500, 'Desça devagar.']],
  },
  {
    id: 'peito-aberto', name: 'Abertura do peito', group: 'Postura e coluna', modality: 'Postura', region: 'Peito', works: 'Peito e ombros', muscles: ['peito', 'ombro'], arrow: ['m', -8, 10], aims: ['costas', 'ansiedade'],
    words: ['abertura do peito', 'abertura de peito', 'alongamento de peito', 'peito aberto'], rx: { sets: 2, duration: '30 s' }, care: 'Ombros longe das orelhas; a lombar não arqueia.',
    frames: [[P([150, 109], 3, 4, 10, s([134, 106], [150, 194])), 1200, 'Em pé, junte as mãos atrás do corpo.'], [P([150, 109], -4, -8, -8, s([106, 88], [150, 194])), 1500, 'Estique os braços para trás e abra o peito.'], [P([150, 109], -5, -9, -8, s([104, 86], [150, 194])), 1800, 'Respire fundo três vezes, juntando as escápulas.'], [P([150, 109], 3, 4, 10, s([134, 106], [150, 194])), 1300, 'Solte devagar.']],
  },
  {
    id: 'queixo', name: 'Retração do queixo', group: 'Postura e coluna', modality: 'Postura', region: 'Pescoço', works: 'Pescoço e alto das costas', muscles: ['costas'], aims: ['costas'],
    words: ['retracao do queixo', 'queixo', 'chin tuck', 'cervical', 'pescoco'], rx: { sets: 2, reps: '10' }, care: 'O movimento é pequeno. O olhar fica sempre na mesma altura.',
    frames: [[P([150, 109], 4, 5, 26, s([156, 108], [150, 194])), 1200, 'Repare na cabeça que costuma ir para a frente.'], [P([150, 109], -1, -3, -4, s([150, 109], [150, 194])), 1300, 'Leve o queixo para trás, como quem faz papada.'], [P([150, 109], -1, -3, -4, s([150, 109], [150, 194])), 1400, 'Segure 5 segundos, com a nuca comprida.'], [P([150, 109], 4, 5, 26, s([156, 108], [150, 194])), 1200, 'Solte e repita.']],
  },
  /* ---------- Alongamento ---------- */
  {
    id: 'joelhos-peito', name: 'Joelhos no peito', group: 'Alongamento', modality: 'Alongamento', region: 'Coluna', works: 'Lombar e glúteos', muscles: ['lombar', 'gluteo'], mat: true, aims: ['costas', 'dormir', 'cólica'],
    words: ['joelhos no peito', 'joelho no peito', 'alongamento lombar', 'apanasana'], rx: { sets: 2, duration: '30 s' }, care: 'Puxe de leve. O quadril pode balançar um pouquinho para os lados.',
    frames: [[P([160, 187], -90, 0, 0, s([150, 193], [232, 194], { e: 1 })), 1500, 'Deitada de costas, pés no chão.'], [P([158, 184], -90, 3, 3, s([150, 140], [176, 142], { f: -50 })), 1800, 'Traga os joelhos ao peito com a ajuda das mãos.'], [P([158, 184], -90, 3, 3, s([150, 140], [176, 142], { f: -50 })), 1700, 'Respire fundo e sinta a lombar soltar.'], [P([160, 187], -90, 0, 0, s([150, 193], [232, 194], { e: 1 })), 1500, 'Volte um pé de cada vez.']],
  },
  {
    id: 'torcao-deitada', name: 'Torção deitada', group: 'Alongamento', modality: 'Alongamento', region: 'Coluna', works: 'Lombar e laterais do corpo', muscles: ['lombar', 'gluteo'], mat: true, aims: ['costas', 'dormir', 'ansiedade'],
    words: ['torcao deitada', 'torcao', 'twist', 'rotacao de tronco'], rx: { sets: 2, duration: '30 s de cada lado' }, care: 'Os dois ombros ficam no chão. Uma almofada embaixo dos joelhos ajuda.',
    frames: [[P([160, 187], -90, 0, 0, s([126, 195], [214, 194], { e: 1 })), 1200, 'Deitada, joelhos dobrados, braços abertos.'], [P([160, 187], -90, 1, 0, s([126, 195], [188, 194], { e: 1, z: 0.55, f: 10 })), 1900, 'Deixe os dois joelhos caírem para um lado.'], [P([160, 187], -90, 1, 0, s([126, 195], [188, 194], { e: 1, z: 0.55, f: 10 })), 2000, 'Vire o rosto para o outro lado e respire.'], [P([160, 187], -90, 0, 0, s([126, 195], [214, 194], { e: 1 })), 1600, 'Volte ao meio e troque o lado.']],
  },
  {
    id: 'quadriceps-pe', name: 'Alongamento da coxa em pé', group: 'Alongamento', modality: 'Alongamento', region: 'Quadríceps', works: 'Coxas (frente)', muscles: ['quad'], aims: ['flexibilidade'],
    words: ['alongamento de quadriceps', 'alongamento da coxa', 'alongar coxa'], rx: { sets: 2, duration: '30 s de cada lado' }, care: 'Joelhos juntos e quadril encaixado, sem arquear a lombar.',
    frames: [[P([150, 109], 0, -2, 0, s([152, 108], [150, 194]), s([200, 74], [150, 194])), 1000, 'Em pé, uma mão apoiada na parede.'], [P([150, 109], 2, -3, 0, s([128, 103], [124, 112], { f: 120 }), s([200, 74], [150, 194])), 1400, 'Dobre um joelho e segure o pé atrás.'], [P([150, 109], 0, -3, 0, s([127, 102], [122, 110], { f: 120 }), s([200, 74], [150, 194])), 1900, 'Joelho apontando para o chão. Respire.'], [P([150, 109], 0, -2, 0, s([152, 108], [150, 194]), s([200, 74], [150, 194])), 1200, 'Solte e troque a perna.']],
    eq: '<path class="eql" d="M205 10V201"/>',
  },
  {
    id: 'flexor-quadril', name: 'Alongamento do quadril', group: 'Alongamento', modality: 'Alongamento', region: 'Quadril', works: 'Frente do quadril e da coxa', muscles: ['quad'], mat: true, aims: ['flexibilidade', 'costas'], arrow: ['h', 0, -18],
    words: ['alongamento do quadril', 'flexor do quadril', 'psoas', 'afundo baixo', 'anjaneyasana'], rx: { sets: 2, duration: '30 s de cada lado' }, care: 'Ponha uma almofada embaixo do joelho se incomodar.',
    frames: [[P([122, 150], 0, -2, 0, s(cintura(122, 150), [170, 194]), s(cintura(122, 150), [76, 193], { f: 170 })), 1200, 'Um joelho no chão, o outro pé à frente.'], [P([140, 156], -4, -4, 0, s(cintura(140, 156), [170, 194]), s(cintura(140, 156), [66, 193], { f: 170 })), 1500, 'Leve o quadril para a frente, tronco alto.'], [P([141, 157], -5, -4, 0, s(cintura(141, 157), [170, 194]), s(cintura(141, 157), [66, 193], { f: 170 })), 1800, 'Sinta alongar a frente do quadril. Respire.'], [P([122, 150], 0, -2, 0, s(cintura(122, 150), [170, 194]), s(cintura(122, 150), [76, 193], { f: 170 })), 1300, 'Volte e troque a perna.']],
  },
  {
    id: 'pinca', name: 'Pinça sentada', group: 'Alongamento', modality: 'Alongamento', region: 'Posteriores de coxa', works: 'Coxas (atrás) e costas', muscles: ['post', 'lombar'], mat: true, aims: ['flexibilidade', 'dormir'], arrow: ['s', 0, -34],
    words: ['pinca', 'paschimottanasana', 'alongamento posterior', 'alongamento de posterior', 'tocar os pes', 'isquiotibiais'], rx: { sets: 2, duration: '40 s' }, care: 'Pode dobrar um pouco os joelhos. O importante é dobrar no quadril.',
    frames: [[P([100, 185], 0, -2, 0, s([108, 76], [182, 192], { f: -78 })), 1300, 'Sentada, pernas esticadas, braços para o alto.'], [P([100, 185], 52, 5, 4, s([184, 170], [182, 192], { f: -78 })), 1800, 'Solte o ar e leve o peito na direção dos pés.'], [P([100, 185], 58, 7, 8, s([186, 174], [182, 192], { f: -78 })), 2000, 'Respire: a cada vez que soltar o ar, desça mais um pouquinho.'], [P([100, 185], 0, -2, 0, s([108, 130], [182, 192], { f: -78 })), 1500, 'Volte devagar, enrolando a coluna.']],
  },
  /* ---------- Pilates ---------- */
  {
    id: 'pilates-cem', name: 'O cem', group: 'Pilates', modality: 'Pilates', region: 'Abdômen', works: 'Abdômen e fôlego', muscles: ['abdomen'], mat: true, aims: ['energia'],
    words: ['o cem', 'hundred', 'pilates cem'], rx: { sets: 1, reps: '100 batidas' }, care: 'Se o pescoço cansar, apoie a cabeça. A lombar fica no chão.',
    frames: [[P([146, 187], -90, 0, 0, s([136, 194], [186, 194], { e: 1 })), 1100, 'Deitada, joelhos dobrados, braços ao lado do corpo.'], [P([146, 185], -62, 7, 12, s([164, 166], [222, 137], { f: -100 })), 1200, 'Suba a cabeça e os ombros e estique as pernas no alto.'], ...[0, 1, 2].flatMap((): Frame[] => [[P([146, 185], -62, 7, 12, s([164, 155], [222, 137], { f: -100 })), 260, 'Bata os braços, curtinho: puxe o ar por 5 e solte por 5.'], [P([146, 185], -62, 7, 12, s([164, 167], [222, 137], { f: -100 })), 260, 'Bata os braços, curtinho: puxe o ar por 5 e solte por 5.']]), [P([146, 187], -90, 0, 0, s([136, 194], [186, 194], { e: 1 })), 1400, 'Dobre os joelhos e desça a cabeça devagar.']],
  },
  {
    id: 'pilates-rolar', name: 'Rolar para cima', group: 'Pilates', modality: 'Pilates', region: 'Abdômen', works: 'Abdômen e coluna', muscles: ['abdomen', 'post'], mat: true, aims: ['flexibilidade', 'costas'],
    words: ['rolar para cima', 'roll up', 'rolamento'], rx: { sets: 1, reps: '6 a 8' }, care: 'Um pedacinho das costas de cada vez. Se travar, dobre um pouco os joelhos.',
    frames: [[P([150, 187], -90, 0, 0, s([40, 184], [240, 191], { f: -78 })), 1200, 'Deitada e comprida, braços para trás da cabeça.'], [P([150, 187], -48, 9, 16, s([146, 122], [240, 191], { f: -78 })), 1000, 'Leve os braços para a frente e comece a subir.'], [P([150, 187], 4, 8, 12, s([206, 146], [240, 191], { f: -78 })), 900, 'Suba enrolando a coluna até sentar.'], [P([150, 187], 42, 9, 10, s([226, 176], [240, 191], { f: -78 })), 1400, 'Passe do meio e alcance os pés.'], [P([150, 187], -48, 9, 16, s([146, 122], [240, 191], { f: -78 })), 1200, 'Volte desenrolando, sem cair.'], [P([150, 187], -90, 0, 0, s([40, 184], [240, 191], { f: -78 })), 1200, 'Encoste a cabeça por último.']],
  },
  {
    id: 'pilates-uma-perna', name: 'Esticar uma perna', group: 'Pilates', modality: 'Pilates', region: 'Abdômen', works: 'Abdômen e coxas (frente)', muscles: ['abdomen', 'quad'], mat: true,
    words: ['esticar uma perna', 'single leg stretch', 'alongamento de uma perna'], rx: { sets: 2, reps: '8 de cada lado' }, care: 'O quadril não balança quando as pernas trocam.',
    frames: [[P([146, 185], -62, 7, 12, s([160, 142], [180, 146], { f: -50 }), s([160, 142], [234, 163], { f: -80 })), 1200, 'Ombros fora do chão, mãos num joelho e a outra perna esticada.'], [P([146, 185], -62, 7, 12, s([160, 142], [234, 163], { f: -80 }), s([160, 142], [180, 146], { f: -50 })), 1200, 'Troque as pernas soltando o ar.'], [P([146, 185], -62, 7, 12, s([160, 142], [180, 146], { f: -50 }), s([160, 142], [234, 163], { f: -80 })), 1200, 'Continue trocando, barriga firme.']],
  },
  {
    id: 'pilates-duas-pernas', name: 'Esticar as duas pernas', group: 'Pilates', modality: 'Pilates', region: 'Abdômen', works: 'Abdômen', muscles: ['abdomen'], mat: true,
    words: ['esticar as duas pernas', 'double leg stretch', 'alongamento das duas pernas'], rx: { sets: 2, reps: '8' }, care: 'Quanto mais baixas as pernas, mais difícil. Suba se a lombar sair do chão.',
    frames: [[P([146, 185], -62, 7, 12, s([164, 142], [182, 148], { f: -50 })), 1100, 'Abrace os joelhos, com os ombros fora do chão.'], [P([146, 185], -62, 7, 12, s([62, 112], [227, 146], { f: -95 })), 1300, 'Puxe o ar e estique braços e pernas para longe.'], [P([146, 185], -62, 7, 12, s([164, 142], [182, 148], { f: -50 })), 1300, 'Solte o ar e abrace os joelhos de novo.']],
  },
  {
    id: 'pilates-tesoura', name: 'Tesoura', group: 'Pilates', modality: 'Pilates', region: 'Abdômen', works: 'Abdômen e coxas (atrás)', muscles: ['abdomen', 'post'], mat: true, aims: ['flexibilidade'],
    words: ['tesoura', 'scissors', 'scissor'], rx: { sets: 2, reps: '8 de cada lado' }, care: 'Segure atrás da coxa ou da canela, nunca no joelho.',
    frames: [[P([146, 185], -62, 7, 12, s([150, 134], [154, 95], { f: -165 }), s([150, 134], [234, 166], { f: -80 })), 1300, 'Uma perna no alto, a outra pertinho do chão.'], [P([146, 185], -62, 7, 12, s([150, 134], [234, 166], { f: -80 }), s([150, 134], [154, 95], { f: -165 })), 1300, 'Troque as pernas no ar, como uma tesoura.'], [P([146, 185], -62, 7, 12, s([150, 134], [154, 95], { f: -165 }), s([150, 134], [234, 166], { f: -80 })), 1300, 'Pernas bem compridas, sem pressa.']],
  },
  {
    id: 'pilates-v', name: 'Equilíbrio em V', group: 'Pilates', modality: 'Pilates', region: 'Abdômen', works: 'Abdômen e coxas (frente)', muscles: ['abdomen', 'quad'], mat: true, aims: ['energia'],
    words: ['equilibrio em v', 'teaser', 'v no ar'], rx: { sets: 1, reps: '5' }, care: 'Pode deixar os joelhos dobrados. O peito fica aberto.',
    frames: [[P([146, 187], -90, 0, 0, s([42, 184], [211, 124], { f: -120 })), 1300, 'Deitada, pernas no alto e braços para trás.'], [P([146, 186], -28, 2, 4, s([178, 122], [211, 123], { f: -120 })), 1300, 'Suba o tronco levando as mãos na direção dos pés.'], [P([146, 186], -26, 0, 2, s([180, 121], [211, 123], { f: -120 })), 1700, 'Equilibre, com o corpo em V.'], [P([146, 187], -90, 0, 0, s([42, 184], [211, 124], { f: -120 })), 1700, 'Desça devagar, uma parte das costas de cada vez.']],
  },
  /* ---------- Yoga ---------- */
  {
    id: 'saudacao-sol', name: 'Saudação ao sol', group: 'Yoga', modality: 'Yoga', region: 'Corpo todo', works: 'Corpo todo: pernas, costas e ombros', muscles: ['post', 'costas', 'ombro'], mat: true, seq: true, aims: ['energia', 'flexibilidade'],
    words: ['saudacao ao sol', 'surya namaskar', 'saudacao'], rx: { sets: 3, reps: '1 volta' }, care: 'Um movimento por respiração. Dobre os joelhos sempre que quiser.',
    frames: [[mont, 1200, 'Montanha: em pé, respire.'], [alto, 1300, 'Inspire e leve os braços para cima.'], [dobra, 1700, 'Solte o ar e dobre o corpo à frente.'], [P([134, 158], 58, -3, -26, s([196, 190], [190, 194]), s([196, 190], [66, 186], { f: 70 })), 1500, 'Inspire e leve uma perna para trás.'], [prancha, 1400, 'Prancha: corpo em linha reta.'], [cobra, 1600, 'Cobra: abra o peito, ombros longe das orelhas.'], [cao, 1700, 'Cachorro olhando para baixo: quadril para o alto.'], [dobra, 1600, 'Caminhe até as mãos e solte a cabeça.'], [alto, 1600, 'Suba desenrolando a coluna.'], [mont, 1200, 'Volte à montanha.']],
  },
  {
    id: 'cachorro', name: 'Cachorro olhando para baixo', group: 'Yoga', modality: 'Yoga', region: 'Posteriores de coxa', works: 'Coxas (atrás), panturrilhas e ombros', muscles: ['post', 'pant', 'ombro'], mat: true, arrow: ['h', 0, -20], aims: ['flexibilidade', 'energia', 'costas'],
    words: ['cachorro olhando para baixo', 'cachorro', 'adho mukha', 'downward dog', 'down dog'], rx: { sets: 1, reps: '5 respirações' }, care: 'Joelhos dobrados e calcanhar no alto valem. A coluna comprida vem primeiro.',
    frames: [[P([128, 152], 78, 0, -10, s([190, 196], [88, 190], { f: 110 })), 1300, 'De quatro, dedos das mãos abertos.'], [cao, 1700, 'Tire os joelhos do chão e leve o quadril para o alto.'], [cao, 2200, 'Empurre o chão com as mãos e solte a cabeça.'], [P([128, 152], 78, 0, -10, s([190, 196], [88, 190], { f: 110 })), 1500, 'Volte os joelhos ao chão.']],
  },
  {
    id: 'cobra', name: 'Cobra', group: 'Yoga', modality: 'Yoga', region: 'Coluna', works: 'Lombar, costas e peito', muscles: ['lombar', 'costas'], mat: true, arrow: ['s', 14, -8], aims: ['costas', 'energia', 'cólica'],
    words: ['cobra', 'bhujangasana'], rx: { sets: 2, reps: '5 respirações' }, care: 'Cotovelos levemente dobrados. Suba com as costas, não com os braços.',
    frames: [[P([146, 188], 86, 0, -6, s([192, 195], [62, 193], { f: 170 })), 1300, 'De barriga para baixo, mãos embaixo dos ombros.'], [cobra, 1700, 'Inspire e suba o peito, com o quadril no chão.'], [cobra, 1700, 'Ombros longe das orelhas, olhar à frente.'], [P([146, 188], 86, 0, -6, s([192, 195], [62, 193], { f: 170 })), 1700, 'Desça devagar, soltando o ar.']],
  },
  {
    id: 'esfinge', name: 'Esfinge', group: 'Yoga', modality: 'Yoga', region: 'Coluna', works: 'Lombar, de leve', muscles: ['lombar'], mat: true, aims: ['costas', 'dormir'],
    words: ['esfinge', 'sphinx', 'salamba'], rx: { sets: 1, duration: '1 min' }, care: 'É para ser confortável. Se apertar a lombar, leve os cotovelos mais à frente.',
    frames: [[P([146, 188], 86, 0, -6, s([242, 186], [62, 193], { f: 170 })), 1300, 'De barriga para baixo, braços à frente.'], [P([146, 188], 67, -6, -22, s([224, 195], [62, 193], { f: 170 })), 1600, 'Apoie os antebraços, cotovelos embaixo dos ombros.'], [P([146, 188], 66, -7, -22, s([224, 195], [62, 193], { f: 170 })), 2400, 'Abra o peito e respire, barriga solta.'], [P([146, 188], 86, 0, -6, s([242, 186], [62, 193], { f: 170 })), 1600, 'Desça e descanse a testa.']],
  },
  {
    id: 'crianca', name: 'Postura da criança', group: 'Yoga', modality: 'Yoga', region: 'Coluna', works: 'Lombar, costas e quadril', muscles: ['lombar', 'costas'], mat: true, aims: ['ansiedade', 'dormir', 'costas', 'cólica'], arrow: ['s', 6, -30],
    words: ['postura da crianca', 'crianca', 'balasana', 'child'], rx: { sets: 1, duration: '1 min' }, care: 'Joelhos mais abertos dão espaço para a barriga. Um travesseiro embaixo do peito é ótimo.',
    frames: [[ajoelhada, 1300, 'Sente nos calcanhares, mãos nas coxas.'], [P([86, 170], 101, 9, 6, s([194, 195], [82, 193], { f: 170 })), 2000, 'Deite o peito sobre as coxas, braços à frente.'], [P([86, 170], 102, 11, 6, s([194, 195], [82, 193], { f: 170 })), 2600, 'Descanse a testa no chão e respire nas costas.'], [ajoelhada, 1800, 'Suba devagar, a cabeça por último.']],
  },
  {
    id: 'guerreiro-1', name: 'Guerreiro 1', group: 'Yoga', modality: 'Yoga', region: 'Corpo todo', works: 'Coxas, glúteos e ombros', muscles: ['quad', 'gluteo', 'ombro'], mat: true, aims: ['energia'], arrow: ['m', -20, 0],
    words: ['guerreiro 1', 'guerreiro i', 'virabhadrasana', 'guerreiro'], rx: { sets: 1, reps: '5 respirações de cada lado' }, care: 'O joelho da frente fica em cima do tornozelo.',
    frames: [[P([134, 118], 0, -2, 0, s([136, 118], [182, 194]), s([136, 118], [82, 188], { f: 12 })), 1200, 'Um pé bem à frente, o outro atrás.'], [P([140, 146], 0, -3, -4, s([148, 34], [182, 194]), s([148, 34], [72, 188], { f: 12 })), 1600, 'Dobre o joelho da frente e suba os braços.'], [P([140, 147], -1, -4, -4, s([147, 35], [182, 194]), s([147, 35], [72, 188], { f: 12 })), 2000, 'Pé de trás firme, peito aberto. Respire.'], [P([134, 118], 0, -2, 0, s([136, 118], [182, 194]), s([136, 118], [82, 188], { f: 12 })), 1400, 'Estique a perna, desça os braços e troque o lado.']],
  },
  {
    id: 'guerreiro-2', name: 'Guerreiro 2', group: 'Yoga', modality: 'Yoga', region: 'Corpo todo', works: 'Coxas, glúteos e ombros', muscles: ['quad', 'gluteo', 'ombro'], mat: true, aims: ['energia'],
    words: ['guerreiro 2', 'guerreiro ii'], rx: { sets: 1, reps: '5 respirações de cada lado' }, care: 'Ombros soltos e tronco no meio, sem cair para a frente.',
    frames: [[P([134, 118], 0, -2, 0, s([136, 118], [182, 194]), s([132, 118], [82, 188], { f: 12 })), 1200, 'Pés afastados, um apontando para a frente.'], [P([138, 146], 0, -2, 0, s([192, 86], [182, 194]), s([84, 88], [72, 188], { f: 12 })), 1600, 'Dobre o joelho e abra os braços, um para cada lado.'], [P([138, 147], 0, -2, 0, s([192, 87], [182, 194]), s([84, 89], [72, 188], { f: 12 })), 2000, 'Olhe por cima da mão da frente. Respire.'], [P([134, 118], 0, -2, 0, s([136, 118], [182, 194]), s([132, 118], [82, 188], { f: 12 })), 1400, 'Volte e troque o lado.']],
  },
  {
    id: 'cadeira-yoga', name: 'Postura da cadeira', group: 'Yoga', modality: 'Yoga', region: 'Quadríceps', works: 'Coxas, glúteos e costas', muscles: ['quad', 'gluteo', 'costas'], mat: true, aims: ['energia'], arrow: ['h', -26, 0],
    words: ['postura da cadeira', 'utkatasana', 'cadeira na parede', 'cadeirinha'], rx: { sets: 2, reps: '5 respirações' }, care: 'O peso fica nos calcanhares: dá para mexer os dedos dos pés.',
    frames: [[mont, 1200, 'Em pé, pés juntos.'], [P([120, 146], 32, -3, -12, s([188, 56], [148, 194])), 1500, 'Sente numa cadeira imaginária e suba os braços.'], [P([120, 148], 32, -3, -12, s([188, 58], [148, 194])), 2000, 'Barriga firme, ombros longe das orelhas.'], [mont, 1200, 'Empurre o chão e volte a ficar em pé.']],
  },
  {
    id: 'dobra-frente', name: 'Dobra em pé', group: 'Yoga', modality: 'Yoga', region: 'Posteriores de coxa', works: 'Coxas (atrás) e costas', muscles: ['post', 'lombar'], mat: true, aims: ['flexibilidade', 'ansiedade', 'dormir'], arrow: ['s', 30, 0],
    words: ['dobra em pe', 'uttanasana', 'dobra para frente', 'dobra a frente', 'flexao a frente'], rx: { sets: 2, reps: '5 respirações' }, care: 'Joelhos dobrados à vontade. A cabeça pesa, solta.',
    frames: [[alto, 1300, 'Em pé, braços para o alto.'], [dobra, 1900, 'Solte o ar e dobre a partir do quadril.'], [dobra, 2200, 'Solte a cabeça e o pescoço. Respire.'], [mont, 1800, 'Dobre os joelhos e suba desenrolando a coluna.']],
  },
  {
    id: 'bebe-feliz', name: 'Bebê feliz', group: 'Yoga', modality: 'Yoga', region: 'Quadril', works: 'Quadril e lombar', muscles: ['gluteo', 'lombar'], mat: true, aims: ['dormir', 'ansiedade', 'cólica'],
    words: ['bebe feliz', 'happy baby', 'ananda balasana'], rx: { sets: 1, duration: '1 min' }, care: 'Se não alcançar os pés, segure atrás das coxas.',
    frames: [[P([150, 187], -90, 0, 0, s([140, 193], [208, 194], { e: 1 })), 1300, 'Deitada de costas, joelhos dobrados.'], [P([148, 184], -90, 2, 0, s([128, 138], [142, 120], { f: -176 })), 1700, 'Traga os joelhos para os lados do corpo e segure as pernas.'], [P([148, 183], -90, 4, 0, s([127, 137], [139, 121], { f: -176 })), 2200, 'Sola dos pés para o teto. Balance de leve.'], [P([150, 187], -90, 0, 0, s([140, 193], [208, 194], { e: 1 })), 1500, 'Solte um pé de cada vez.']],
  },
  {
    id: 'pernas-parede', name: 'Pernas na parede', group: 'Yoga', modality: 'Yoga', region: 'Corpo todo', works: 'Descanso das pernas e da lombar', muscles: ['post', 'lombar'], mat: true, aims: ['dormir', 'ansiedade', 'cólica'], eq: '<path class="eqb" d="M214 20V201"/>',
    words: ['pernas na parede', 'pernas para cima', 'viparita', 'legs up the wall'], rx: { sets: 1, duration: '5 min' }, care: 'Uma almofada embaixo do quadril deixa mais gostoso. Saia devagar, de lado.',
    frames: [[P([184, 187], -90, 0, 0, s([160, 195], [199, 150], { e: 1, f: -88 })), 1500, 'Deite com o quadril perto da parede.'], [P([184, 187], -90, 0, 0, s([160, 195], [202, 104], { e: 1, f: -88 })), 1900, 'Suba as pernas e apoie na parede.'], [P([184, 187], -90, 2, 0, s([160, 195], [202, 104], { e: 1, f: -88 })), 3000, 'Braços soltos, olhos fechados. Só respire.']],
  },
  {
    id: 'respiracao', name: 'Respiração sentada', group: 'Yoga', modality: 'Respiração', region: 'Corpo todo', works: 'Calma e postura', muscles: ['abdomen'], mat: true, aims: ['ansiedade', 'dormir'],
    words: ['respiracao', 'respirar', 'meditacao', 'sukhasana', 'pranayama', 'diafragma'], rx: { duration: '3 min' }, care: 'Solte o ar mais devagar do que puxou. Se ficar tonta, volte à respiração normal.',
    frames: [[P([140, 189], 2, 3, 4, s([172, 186], [178, 194], { z: 0.47, f: 4 }), s([168, 186], [170, 196], { z: 0.42, f: 4 })), 1400, 'Sente com as pernas cruzadas, mãos nos joelhos.'], [P([140, 188], -2, -5, -3, s([172, 186], [178, 194], { z: 0.47, f: 4 }), s([168, 186], [170, 196], { z: 0.42, f: 4 })), 3200, 'Inspire pelo nariz contando até 4, enchendo a barriga.'], [P([140, 189], 3, 5, 5, s([172, 186], [178, 194], { z: 0.47, f: 4 }), s([168, 186], [170, 196], { z: 0.42, f: 4 })), 4200, 'Solte o ar contando até 6, bem devagar.']],
  },
  {
    id: 'savasana', name: 'Relaxamento final', group: 'Yoga', modality: 'Yoga', region: 'Corpo todo', works: 'Descanso do corpo todo', muscles: [], mat: true, aims: ['dormir', 'ansiedade'],
    words: ['savasana', 'shavasana', 'relaxamento', 'postura do cadaver'], rx: { sets: 1, duration: '5 min' }, care: 'Um cobertor e uma almofada embaixo dos joelhos ajudam.',
    frames: [[P([146, 188], -90, 0, 0, s([146, 196], [230, 191], { e: 1, f: -62 })), 1500, 'Deite de costas, braços e pernas soltos.'], [P([146, 188], -90, -5, 0, s([146, 196], [230, 191], { e: 1, f: -62 })), 3000, 'Inspire e sinta a barriga subir.'], [P([146, 188], -90, 1, 0, s([146, 196], [230, 191], { e: 1, f: -62 })), 3600, 'Solte o ar e deixe o corpo pesar.']],
  },
]

const BY_ID = new Map(MOVEMENTS.map((m) => [m.id, m]))
export const movementById = (id: string | null | undefined) => (id ? BY_ID.get(id) : undefined)
/** As etapas por escrito, sem repetir. */
export const movementSteps = (m: Movement) => [...new Set(m.frames.map((f) => f[2]))]

const fold = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Reconhece o movimento pelo nome (vale a palavra mais comprida que aparecer nele). Sem certeza, não inventa: devolve nada. */
export function guessMovement(name: string): Movement | undefined {
  const n = ` ${fold(name).replace(/[^a-z0-9]+/g, ' ')} `
  let best: { m: Movement; size: number } | undefined
  for (const m of MOVEMENTS)
    for (const w of m.words) {
      const word = w.replace(/[^a-z0-9]+/g, ' ')
      if ((n.includes(` ${word} `) || n.includes(` ${word}s `)) && (!best || word.length > best.size)) best = { m, size: word.length }
    }
  return best?.m
}
/** O gesto pela palavra do nome: serve para montar a animação de um exercício que não está na biblioteca. */
const GESTURES: [RegExp, string][] = [
  [/agach|sumo|squat|pistol|sissy/, 'agachamento'],
  [/passada|afundo|bulgaro|step ?up|subida|degrau|lunge/, 'avanco'],
  [/stiff|deadlift|good morning|bom dia|kettlebell|swing/, 'terra'],
  [/gemeo|soleo|ponta do pe|panturr/, 'panturrilha'],
  [/extensor/, 'cadeira-extensora'],
  [/flexora/, 'mesa-flexora'],
  [/abdutor|adutor|abducao|coice|kickback|gluteo/, 'coice'],
  [/elevacao pelvica|quadril alto|hip thrust|ponte/, 'ponte'],
  [/crucifixo|peck|voador|crossover|supino|chest press/, 'supino'],
  [/push ?up|flexoes|diamante/, 'flexao'],
  [/serrote|cavalinho|remo|remada|row/, 'remada'],
  [/pulldown|pulley|pullover|puxa/, 'puxada'],
  [/pull ?up|chin ?up|muscle ?up/, 'barra-fixa'],
  [/arnold|militar|press de ombro|overhead/, 'desenvolvimento'],
  [/lateral|frontal|encolhimento|ombro/, 'elevacao-frontal'],
  [/rosca|curl|martelo|biceps|scott/, 'rosca'],
  [/mergulho|paralela|dips/, 'triceps-banco'],
  [/testa|frances|corda|triceps/, 'triceps'],
  [/infra|perna estendida|leg raise|vela|tesoura/, 'elevacao-pernas'],
  [/obliquo|russian|twist|bicicleta no ar|criss/, 'bicicleta-abdominal'],
  [/crunch|sit ?up|abdominal|hundred|cem|roll ?up/, 'abdominal'],
  [/plank|isometr|prancha/, 'prancha'],
  [/polichinelo|salto|pular|jump|burpee/, 'burpee'],
  [/mountain|escalada/, 'escalador'],
  [/sprint|trote|esteira|correr/, 'corrida'],
  [/marcha|andar|caminhar/, 'caminhada'],
  [/spinning|pedal|ergometrica|bike/, 'bicicleta'],
  [/swimming|natacao no solo|superman|lombar|swan/, 'extensao-lombar'],
  [/quatro apoios|bird/, 'perdigueiro'],
  [/borboleta|sapo/, 'bebe-feliz'],
]
const REGION_MUSCLES: [RegExp, Muscle[]][] = [
  [/quadri|coxa|perna/, ['quad']],
  [/poster|isquio/, ['post']],
  [/pantur|gemeo/, ['pant']],
  [/glut|bumbum/, ['gluteo']],
  [/peit/, ['peito']],
  [/costa|dorsa/, ['costas']],
  [/ombr|delto/, ['ombro']],
  [/bicep/, ['biceps']],
  [/tricep/, ['triceps']],
  [/abdom|core|barriga/, ['abdomen']],
  [/lomba|coluna/, ['lombar']],
]
/**
 * Exercício que não está na biblioteca (28/12): monta a animação no mesmo modelo, com o gesto que o nome conta, o peso que ele cita
 * e o músculo que ela escolheu aceso. Sem gesto no nome, vale o movimento mais próximo do músculo; sem nada disso, não inventa.
 */
export function composeMovement(ex: { name: string; region?: string | null; modality?: string | null }): Movement | undefined {
  const n = fold(ex.name).replace(/[^a-z0-9]+/g, ' ').trim()
  const r = fold(ex.region ?? '')
  if (n.length < 3) return undefined
  const gesture = movementById(GESTURES.find(([re]) => re.test(n))?.[1])
  const near = r ? MOVEMENTS.filter((m) => fold(`${m.region} ${m.works}`).includes(r)) : []
  const mod = fold(ex.modality ?? '')
  const base = gesture ?? near.find((m) => mod && fold(m.modality) === mod) ?? near[0]
  if (!base) return undefined
  const muscles = r ? REGION_MUSCLES.filter(([re]) => re.test(r)).flatMap(([, m]) => m) : []
  const prop: Prop | undefined = /halter|kettlebell|caneleira|peso/.test(n) ? 'halter' : /\bbarra\b/.test(n) && base.id !== 'barra-fixa' ? 'barra' : base.prop
  return { ...base, id: `novo:${base.id}`, name: ex.name.trim(), region: ex.region || base.region, works: ex.region || base.works, muscles: muscles.length ? muscles : base.muscles, prop }
}
/** O movimento de um exercício: o que ela escolheu, o reconhecido pelo nome ou o montado para ele. 'nenhum' = ela tirou. */
export const movementOf = (ex: { name: string; movement?: string | null; region?: string | null; modality?: string | null }) => (ex.movement === 'nenhum' ? undefined : (movementById(ex.movement) ?? guessMovement(ex.name) ?? composeMovement(ex)))
/** Montado pelo app (e não um dos prontos): o texto do passo a passo é o do gesto parecido, então não entra sozinho. */
export const isComposed = (m: Movement) => m.id.startsWith('novo:')
/** Parecidos, para quando o nome não foi reconhecido: os do mesmo músculo primeiro, depois os da mesma modalidade. */
export function similarMovements(region: string, modality: string): Movement[] {
  const r = fold(region)
  const mod = fold(modality)
  const rank = (m: Movement) => (r && fold(`${m.region} ${m.works}`).includes(r) ? 0 : mod && fold(m.modality) === mod ? 1 : 2)
  return [...MOVEMENTS].sort((a, b) => rank(a) - rank(b))
}
/** Como fazer: o que ela escreveu; onde ela não escreveu, o texto do movimento. */
export const howToDo = (ex: { name: string; movement?: string | null; steps: string[]; guidance?: string | null }) => {
  const found = movementOf(ex)
  const m = found && !isComposed(found) ? found : undefined
  return { steps: ex.steps.length ? ex.steps : m ? movementSteps(m) : [], care: ex.guidance || m?.care || null }
}
