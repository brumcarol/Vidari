import { maker, type ExtraMove, type PoseKey } from './kit'
import type { Movement } from './library'

const mv = maker('Alongamento', 'Alongamento', 'along', { hold: true, aims: ['flexibilidade'] }, (o) => ({ sets: 2, duration: o.side ? '30 s de cada lado' : '30 s' }))
const p = (name: string, region: string, works: string, mus: string, from: PoseKey, to: string, texts: string[], care: string, own: ExtraMove = {}) => mv(name, region, works, mus, from, to, texts, care, own)
const L = { side: true }

/** Alongamentos, da cabeça aos pés (31/12). */
export const ALONGAMENTO: Movement[] = [
  /* pescoço */
  p('Pescoço de lado', 'Pescoço', 'Pescoço (laterais)', 'c', 'fpe', 'fpescLado', ['Leve a orelha na direção do ombro.', 'O outro ombro desce.'], 'Sem subir o ombro até a orelha.', L),
  p('Pescoço de lado com a mão', 'Pescoço', 'Pescoço (laterais) e trapézio', 'c', 'cadf', 'cadfMao', ['Mão em cima da cabeça, incline para o lado.', 'Deixe só o peso da mão, sem puxar.'], 'A outra mão segura na cadeira.', L),
  p('Queixo no peito', 'Pescoço', 'Pescoço (atrás)', 'c', 'cad', 'cadNucaFrente', ['Mãos atrás da cabeça e desça o queixo.', 'Sinta alongar a nuca.'], 'Só o peso das mãos.'),
  p('Nariz na axila', 'Pescoço', 'Pescoço (atrás) e escápula', 'c', 'cad', 'cadDiag', ['Vire a cabeça e olhe para a axila.', 'A mão ajuda, bem de leve.'], 'Ombro do outro lado para baixo.', L),
  p('Frente do pescoço', 'Pescoço', 'Pescoço (frente)', 'c', 'cad', 'cadOlhaCima', ['Olhe para o teto, com a boca fechada.', 'Ombros para baixo.'], 'Se ficar tonta, pare.'),
  /* ombros e braços */
  p('Braço cruzado na frente', 'Ombros', 'Ombros (atrás)', 'o', 'fpe', 'fcruzado', ['Passe um braço na frente do peito.', 'O outro braço puxa para perto.'], 'Ombro baixo, sem girar o tronco.', L),
  p('Tríceps atrás da cabeça', 'Tríceps', 'Tríceps e ombros', 'ro', 'pe', 'peTri', ['Suba o braço e leve a mão às costas.', 'A outra mão empurra o cotovelo.'], 'Costelas para dentro.', L),
  p('Braços de águia', 'Ombros', 'Ombros (atrás) e alto das costas', 'oc', 'fsenta', 'fsentaAguia', ['Cruze um braço embaixo do outro.', 'Suba os cotovelos e respire nas costas.'], 'Se não der, abrace os ombros.', L),
  p('Abraço em você', 'Ombros', 'Ombros e alto das costas', 'oc', 'cadf', 'cadfAbraco', ['Cruze os braços e segure os ombros.', 'Afaste as escápulas, respirando.'], 'Queixo solto.'),
  p('Palmas para o teto', 'Ombros', 'Ombros, costas e laterais', 'oc', 'cadf', 'cadfAlto', ['Entrelace os dedos e vire as palmas para cima.', 'Cresça, com os ombros baixos.'], 'Sem arquear a lombar.'),
  p('Um braço para o alto e outro para o chão', 'Ombros', 'Ombros e laterais do corpo', 'oa', 'fpe', 'fdiag', ['Um braço estica para cima e o outro para baixo.', 'Sinta o lado inteiro crescer.'], 'Pés firmes.', L),
  p('Punho e antebraço', 'Braços', 'Antebraços e punhos', 'b', 'pe', 'pePunho', ['Estique o braço e puxe os dedos para trás.', 'Depois puxe os dedos para baixo.'], 'De leve, cotovelo esticado.', L),
  p('Punhos em quatro apoios', 'Braços', 'Punhos e antebraços', 'b', 'mesa', 'mesaFrente', ['Leve o peso um pouco à frente.', 'Repita com os dedos virados para os joelhos.'], 'Pouco peso no começo.'),
  p('Mãos juntas para baixo', 'Braços', 'Punhos e antebraços', 'b', 'fprece', 'fmaosBaixo', ['Desça as mãos juntas até a cintura.', 'Cotovelos abertos.'], 'Pare quando as palmas descolarem.'),
  /* peito */
  p('Peito na parede', 'Peito', 'Peito e ombros (frente)', 'eo', 'parPeito0', 'parPeito', ['Apoie a mão na parede, atrás de você.', 'Gire o corpo para o outro lado.'], 'Ombro baixo; pare se formigar.', L),
  p('Peito na parede com o braço alto', 'Peito', 'Peito (parte de baixo) e ombros', 'eo', 'parPeito0', 'parPeitoAlto', ['Apoie a mão acima da cabeça.', 'Leve o corpo à frente.'], 'Sem arquear a lombar.', L),
  p('Bíceps na parede', 'Bíceps', 'Bíceps e peito', 'be', 'parPeito0', 'parBiceps', ['Mão na parede, na altura da cintura, braço reto.', 'Gire o corpo para o outro lado.'], 'Cotovelo sem travar.', L),
  p('Braços em cruz deitada', 'Peito', 'Peito e ombros (frente)', 'eo', 'tcactoBaixo', 'tdeita', ['Abra os braços no chão, palmas para cima.', 'Deixe os ombros pesarem.'], 'Uma toalha enrolada nas costas aumenta.'),
  p('Peito aberto de joelhos', 'Peito', 'Peito e frente do corpo', 'eq', 'joelhosPe', 'cameloMeio', ['Mãos na lombar.', 'Suba o peito e leve o quadril à frente.'], 'Pescoço comprido.'),
  p('Peito aberto sentada', 'Peito', 'Peito e ombros (frente)', 'eo', 'reta', 'retaPeito', ['Mãos no chão, atrás do corpo.', 'Empurre e abra o peito.'], 'Ombros longe das orelhas.'),
  /* costas e coluna */
  p('Abraçar as pernas sentada', 'Costas', 'Costas e lombar', 'cl', 'encolhe', 'encolheRedonda', ['Segure as pernas e arredonde as costas.', 'Puxe o meio das costas para trás.'], 'Cabeça solta.'),
  p('Costas esticadas na parede', 'Costas', 'Costas, ombros e coxas (atrás)', 'cop', 'parLat0', 'parLat', ['Ande para trás e incline o tronco.', 'Peito na direção do chão.'], 'Joelhos um pouco dobrados.'),
  p('Empurrar à frente com as costas redondas', 'Costas', 'Alto das costas', 'c', 'pe', 'peRedonda', ['Entrelace os dedos e empurre para a frente.', 'Arredonde o alto das costas.'], 'Queixo perto do peito.'),
  p('Lateral com as pernas cruzadas', 'Costas', 'Laterais do corpo e do quadril', 'ag', 'fpe', 'fcruzaPe', ['Cruze uma perna atrás da outra.', 'Incline para o lado, com o braço por cima.'], 'Segure numa parede se precisar.', L),
  p('Pendurar o tronco', 'Coluna', 'Coluna e coxas (atrás)', 'lp', 'pe', 'pendurada', ['Dobre o tronco e segure os cotovelos.', 'Balance de leve, cabeça solta.'], 'Joelhos dobrados. Suba devagar.'),
  p('Um joelho no peito', 'Coluna', 'Lombar e glúteos', 'lg', 'deitaReta', 'abracaUm', ['Abrace um joelho.', 'A outra perna fica esticada no chão.'], 'Ombros no chão.', { side: true, aims: ['costas', 'dormir'] }),
  p('Criança com os braços para trás', 'Coluna', 'Lombar e costas', 'lc', 'heroi', 'criancaSolta', ['Deite o tronco nas coxas.', 'Braços ao lado do corpo, ombros caídos.'], 'Almofada embaixo da testa, se quiser.', { aims: ['dormir', 'costas', 'ansiedade'] }),
  p('Balanço nas costas', 'Coluna', 'Costas inteiras', 'cl', 'abraca', 'bolaTras', ['Abrace as pernas e balance para a frente.', 'Volte massageando as costas no chão.'], 'Num tapete macio.', { hold: false, rx: { sets: 1, reps: '10' } }),
  p('Espreguiçar em pé', 'Coluna', 'Frente do corpo e ombros', 'ao', 'pe', 'alto arqueio', ['Suba os braços.', 'Leve o peito para cima e um pouco para trás.'], 'Aperte o bumbum para proteger a lombar.'),
  p('Perna cruzada por cima deitada', 'Coluna', 'Lombar e glúteos', 'lg', 'tdeita', 'tcruza', ['Passe uma perna dobrada por cima da outra.', 'Os dois ombros no chão.'], 'Almofada embaixo do joelho, se ele não chegar.', L),
  p('Perna esticada para o outro lado', 'Quadril', 'Lateral da coxa e do quadril', 'gp', 'tdeita', 'tdiagonal', ['Leve a perna esticada por cima da outra.', 'O quadril fica pesado no chão.'], 'Use uma faixa no pé se precisar.', L),
  /* quadril */
  p('Quatro deitada', 'Quadril', 'Glúteos e quadril', 'g', 'figura4Chao', 'figura4', ['Tire o pé do chão e abrace a coxa.', 'Joelho cruzado empurrando para longe.'], 'Cabeça no chão.', { side: true, words: ['figura 4'], aims: ['flexibilidade', 'costas'] }),
  p('Quatro na cadeira', 'Quadril', 'Glúteos e quadril', 'g', 'cadQuatro', 'cadQuatroDobra', ['Incline o tronco reto para a frente.', 'Pare onde o bumbum alongar.'], 'Pé dobrado para proteger o joelho.', L),
  p('Quatro na parede', 'Quadril', 'Glúteos e quadril', 'g', 'parPernasDobra', 'parQuatro', ['Cruze um tornozelo em cima do outro joelho.', 'Empurre o joelho para longe, de leve.'], 'Chegue o quadril mais perto para aumentar.', L),
  p('Quatro em pé', 'Quadril', 'Glúteos e equilíbrio', 'gq', 'pe', 'peQuatro', ['Tornozelo em cima do joelho e sente no ar.', 'Costas retas, braços à frente.'], 'Segure numa cadeira.', L),
  p('Noventa graus', 'Quadril', 'Quadril (dentro e fora) e glúteos', 'g', 'fnoventa', 'fnoventaDobra', ['Incline o tronco sobre a perna da frente.', 'Costas compridas.'], 'Almofada embaixo do quadril, se ele não encostar.', { side: true, words: ['90 90'] }),
  p('Virilha em pé', 'Quadril', 'Coxas (dentro)', 'qg', 'fcinturaLarga', 'fadutor', ['Dobre um joelho e estique a outra perna.', 'Tronco reto.'], 'O pé esticado fica inteiro no chão.', L),
  p('Pé na cadeira de lado', 'Quadril', 'Coxas (dentro) e laterais do corpo', 'pa', 'peCadLado', 'peCadLadoDobra', ['Incline na direção da perna.', 'O braço passa por cima da cabeça.'], 'Cadeira firme, encostada na parede.', L),
  p('Borboleta de lado', 'Quadril', 'Coxas (dentro) e laterais do corpo', 'ga', 'fborboleta', 'fborboletaLado', ['Uma mão no chão e o outro braço por cima.', 'Os joelhos continuam pesando.'], 'Sente numa almofada.', L),
  p('Abrir as pernas sentada', 'Quadril', 'Coxas (dentro)', 'p', 'fsenta', 'faberta', ['Abra as pernas até onde for confortável.', 'Coluna comprida, joelhos para cima.'], 'Sente numa almofada se arredondar.'),
  p('Pernas abertas deitada', 'Quadril', 'Coxas (dentro)', 'p', 'tdeita', 'tabre', ['Abra as duas pernas no chão.', 'Solte os pés para fora.'], 'Sem forçar.'),
  p('Uma perna para o lado deitada', 'Quadril', 'Coxas (dentro) e quadril', 'pg', 'tdeita', 'tabreUma', ['Leve uma perna esticada para o lado.', 'O quadril não sai do chão.'], 'Dobre o joelho se puxar demais.', L),
  p('Joelho no peito em pé', 'Quadril', 'Glúteos e quadril', 'g', 'pe', 'peAbraca', ['Abrace um joelho.', 'Cresça na perna de base.'], 'Encoste numa parede para equilibrar.', L),
  p('Abraçar o joelho na cadeira', 'Quadril', 'Glúteos e lombar', 'gl', 'cad', 'cadAbraca', ['Puxe um joelho para o peito.', 'Costas retas.'], 'Bom para pausas no trabalho.', L),
  p('Flexor do quadril em pé', 'Quadril', 'Frente do quadril', 'q', 'passo', 'passoFundo', ['Encaixe a bacia e leve o quadril à frente.', 'Aperte o bumbum da perna de trás.'], 'A lombar não arqueia.', L),
  p('Afundo com o pé na cadeira', 'Quadril', 'Frente do quadril e glúteos', 'qg', 'peCadFlexor0', 'peCadFlexor', ['Leve o corpo à frente, dobrando o joelho.', 'A perna de trás fica esticada.'], 'Cadeira encostada na parede.', L),
  p('Cócoras fundas', 'Quadril', 'Quadril, lombar e tornozelos', 'gl', 'pe', 'agacha', ['Desça até ficar de cócoras.', 'Solte as costas e respire.'], 'Toalha embaixo dos calcanhares, se precisar.'),
  /* posterior de coxa */
  p('Calcanhar na cadeira', 'Posteriores de coxa', 'Coxas (atrás)', 'p', 'peCad', 'peCadDobra', ['Incline o tronco reto para a frente.', 'Sinta alongar atrás da coxa.'], 'Joelho sem travar.', L),
  p('Posterior deitada', 'Posteriores de coxa', 'Coxas (atrás)', 'p', 'deitaReta', 'pernaCima', ['Suba uma perna e segure atrás da coxa.', 'Estique o joelho até onde der.'], 'Use uma faixa no pé se não alcançar.', L),
  p('Dobrar e esticar a perna no ar', 'Posteriores de coxa', 'Coxas (atrás), com movimento', 'p', 'abracaUm', 'pernaCima', ['Estique o joelho para o teto.', 'Dobre de novo, sem soltar a coxa.'], 'Devagar, sem tranco.', { side: true, hold: false, rx: { sets: 2, reps: '10 de cada lado' }, first: 'Deitada, abrace uma coxa.' }),
  p('Posterior na cadeira', 'Posteriores de coxa', 'Coxas (atrás)', 'p', 'cad', 'cadPernaDobra', ['Estique uma perna, calcanhar no chão.', 'Incline o tronco com as costas retas.'], 'Na ponta da cadeira.', L),
  p('Dobra com as pernas cruzadas', 'Posteriores de coxa', 'Coxas (atrás) e lateral da coxa', 'p', 'pe', 'dobraCruza', ['Cruze os pés e dobre o tronco.', 'Solte a cabeça e os braços.'], 'Joelhos macios.', L),
  p('Calcanhar à frente', 'Posteriores de coxa', 'Coxas (atrás) e panturrilhas', 'pt', 'pe', 'peCalcDobra', ['Um calcanhar à frente, com os dedos para cima.', 'Leve o quadril para trás e incline.'], 'Costas retas, mãos na coxa.', L),
  p('Das cócoras à dobra', 'Posteriores de coxa', 'Coxas (atrás) e quadril', 'pg', 'agacha', 'dobra', ['Suba o quadril e estique as pernas.', 'As mãos continuam perto do chão.'], 'Estique só até onde for bom.', { hold: false, rx: { sets: 2, reps: '8' } }),
  p('Meia pinça com a perna para trás', 'Posteriores de coxa', 'Coxas (atrás) e quadril', 'pq', 'saltador', 'saltadorDobra', ['Incline o tronco sobre a perna esticada.', 'Alcance a canela ou o pé.'], 'Evite se o joelho dobrado doer.', L),
  /* quadríceps */
  p('Quadríceps de barriga para baixo', 'Quadríceps', 'Coxas (frente)', 'q', 'brucoLado', 'brucoPe', ['Segure um pé e puxe para o bumbum.', 'Quadril no chão.'], 'Joelhos juntos.', L),
  p('Afundo segurando o pé', 'Quadríceps', 'Coxas (frente) e quadril', 'q', 'baixo', 'pegaPe', ['Dobre o joelho de trás e segure o pé.', 'Leve o quadril à frente.'], 'Manta embaixo do joelho.', L),
  p('Quadríceps na parede', 'Quadríceps', 'Coxas (frente) e quadril', 'q', 'parQuad0', 'parQuad', ['Suba o tronco devagar.', 'Encaixe a bacia e respire.'], 'É forte: afaste o joelho da parede se doer.', { side: true, words: ['couch stretch'] }),
  p('Recostar nos calcanhares', 'Quadríceps', 'Coxas (frente) e tornozelos', 'q', 'heroi', 'heroiTras', ['Mãos no chão, atrás dos pés.', 'Incline o tronco para trás.'], 'Evite com dor no joelho.'),
  p('Pé atrás na cadeira', 'Quadríceps', 'Coxas (frente) e quadril', 'q', 'peCadAtras0', 'peCadAtras', ['Dobre um pouco a perna de base.', 'Encaixe a bacia, tronco reto.'], 'Segure em algo firme ao lado.', L),
  /* panturrilhas e pés */
  p('Panturrilha na parede', 'Panturrilhas', 'Panturrilhas', 't', 'parMaos', 'parPant', ['Um pé atrás, perna esticada.', 'Calcanhar no chão, empurre a parede.'], 'Pé de trás virado para a frente.', L),
  p('Panturrilha de joelho dobrado', 'Panturrilhas', 'Panturrilhas (parte de baixo) e tornozelos', 't', 'parMaos', 'parSoleo', ['Um pé atrás e dobre os dois joelhos.', 'O calcanhar fica no chão.'], 'Sinta mais perto do tornozelo.', { side: true, words: ['soleo'] }),
  p('Dedos na parede', 'Panturrilhas', 'Panturrilhas e sola do pé', 't', 'parMaos', 'parDedos', ['Calcanhar no chão e dedos na parede.', 'Leve o quadril para perto dela.'], 'Devagar.', L),
  p('Panturrilha sem apoio', 'Panturrilhas', 'Panturrilhas', 't', 'passo', 'panturrilhaPe', ['Dobre o joelho da frente.', 'A perna de trás fica reta, calcanhar no chão.'], 'Os dois pés para a frente.', L),
  p('Calcanhar para fora do degrau', 'Panturrilhas', 'Panturrilhas e tornozelos', 't', 'degrau', 'degrauBaixo', ['Desça os calcanhares abaixo do degrau.', 'Fique, respirando.'], 'Segure sempre no corrimão.'),
  p('Pedalar no cachorro', 'Panturrilhas', 'Panturrilhas e coxas (atrás)', 'tp', 'cao', 'caoPedala', ['Dobre um joelho e afunde o outro calcanhar.', 'Troque, como se andasse no lugar.'], 'Peso para trás, longe dos punhos.', { hold: false, rx: { sets: 1, duration: '1 min' }, last: 'Troque e continue.' }),
  p('Puxar a ponta dos pés sentada', 'Panturrilhas', 'Panturrilhas e coxas (atrás)', 'tp', 'retaPonta', 'retaDobra', ['Alcance os pés e puxe os dedos.', 'Joelhos para baixo, sem forçar.'], 'Use uma toalha se não alcançar.'),
  p('Pés para o teto', 'Panturrilhas', 'Panturrilhas e coxas (atrás)', 'tp', 'pernasAlto', 'pernasAltoFlex', ['Puxe os dedos dos pés na sua direção.', 'Empurre o teto com os calcanhares.'], 'Dobre um pouco os joelhos se puxar.'),
  p('Peito do pé no chão', 'Panturrilhas', 'Canelas e peito do pé', 't', 'pe', 'peCanela', ['Leve um pé atrás e apoie o peito dele no chão.', 'Dobre um pouco a perna da frente.'], 'Pouco peso no pé de trás.', L),
]
