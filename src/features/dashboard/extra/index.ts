import { createElement, lazy, Suspense, type ComponentType } from 'react'
import { AgendaHoje, AtrasadasHoje, MarcosMeta, MetaDestaque, MetasPorPilar, Proximos7, SemanaColunas, SemanaHabitos } from './dia'
import { CasaPorComodo, SemanaCasa } from './casa'
import { ContinuarAssistindo, FraseSua, LendoAgora, MeuAnoAssistir, MeuAnoLeitura, MiniEstante, ParaEscrever, QueroVer, SagasAndamento } from './leitura'
import { DiscoMomento, MinhasPlaylists, MusicasFavoritas, SonsAgora, TocandoAgora } from './ouvir'
import { FotosFiz, LugaresAmei, LugaresIr, MeusHobbies, ProximaCoisa, ProximoPasseio, QueroComecar, SortearPasseio, TempoMes } from './lugares'
import { ContasPagar, GastosCategoria, RegistrarRapido, ReservaInvestimentos, SaldoMes } from './financas'
import { ContinuarEscrevendo, FragmentosPassando, MinhasColecoes, PoemaDoDia, VersoDoDia } from './poemas'
import { CoresGeneros, DesejoDestaque, GeneroDestaque, InspPorPilar, MeusGeneros, ParaVerGenero, PastasFavoritas, PastasNovas, Pesquisando, ProximosDesejos, TodasPastas, TotalPorArea } from './colecoes'

/**
 * Os blocos a mais de cada página (escolhidos por ela em 09/12; prévia “5 opções por página”).
 * `of`: a página em que aparecem no Personalizar (embaixo do bloco da página). `size`: largura × altura padrão,
 * medida para o que o bloco costuma mostrar (13/12: antes todos tinham altura 2 e ficavam vazios embaixo).
 * Regra: toda página nova ganha os blocos dela aqui (ver DECISOES D122).
 */
export interface ExtraDef {
  id: string
  label: string
  of: string
  size: [number, number]
  component: ComponentType
}

/** Blocos do Diário: o código (e as perguntas) só baixa quando o bloco aparece na página inicial. */
const lazyBlock = (name: 'MomentoParaVoce' | 'ContinuarJornada' | 'ComoEstouAgora' | 'MinhasJornadas' | 'MesNoDiario'): ComponentType => {
  const C = lazy(() => import('./diario').then((m) => ({ default: m[name] })))
  return () => createElement(Suspense, { fallback: null }, createElement(C))
}
const MomentoParaVoce = lazyBlock('MomentoParaVoce')
const ContinuarJornada = lazyBlock('ContinuarJornada')
const ComoEstouAgora = lazyBlock('ComoEstouAgora')
const MinhasJornadas = lazyBlock('MinhasJornadas')
const MesNoDiario = lazyBlock('MesNoDiario')
/** Blocos da Beleza: o código das páginas da Beleza só baixa quando o bloco aparece. */
const lazyBeauty = (name: 'CuidadosHoje' | 'PertoDeAcabar' | 'SemanaBeleza' | 'ProdutosFavoritos' | 'QueroComprarBeleza'): ComponentType => {
  const C = lazy(() => import('./beleza').then((m) => ({ default: m[name] })))
  return () => createElement(Suspense, { fallback: null }, createElement(C))
}
const CuidadosHoje = lazyBeauty('CuidadosHoje')
const PertoDeAcabar = lazyBeauty('PertoDeAcabar')
const SemanaBeleza = lazyBeauty('SemanaBeleza')
const ProdutosFavoritos = lazyBeauty('ProdutosFavoritos')
const QueroComprarBeleza = lazyBeauty('QueroComprarBeleza')
/** Blocos da Identidade Visual: o código dela só baixa quando o bloco aparece. */
const lazyVisual = (name: 'PaletaFavorita' | 'ReferenciaDoDia' | 'JornadaVisual' | 'HipotesesVisuais' | 'PainelFavorito'): ComponentType => {
  const C = lazy(() => import('./visual').then((m) => ({ default: m[name] })))
  return () => createElement(Suspense, { fallback: null }, createElement(C))
}
const PaletaFavorita = lazyVisual('PaletaFavorita')
const ReferenciaDoDia = lazyVisual('ReferenciaDoDia')
const JornadaVisual = lazyVisual('JornadaVisual')
const HipotesesVisuais = lazyVisual('HipotesesVisuais')
const PainelFavorito = lazyVisual('PainelFavorito')
/** Blocos do Guarda-roupa: o código dele só baixa quando o bloco aparece. */
const lazyWardrobe = (name: 'LookDeHoje' | 'NaLavanderia' | 'PecaRedescobrir' | 'LooksFavoritos' | 'ResumoAcervo'): ComponentType => {
  const C = lazy(() => import('./guardaRoupa').then((m) => ({ default: m[name] })))
  return () => createElement(Suspense, { fallback: null }, createElement(C))
}
const LookDeHoje = lazyWardrobe('LookDeHoje')
const NaLavanderia = lazyWardrobe('NaLavanderia')
const PecaRedescobrir = lazyWardrobe('PecaRedescobrir')
const LooksFavoritos = lazyWardrobe('LooksFavoritos')
const ResumoAcervo = lazyWardrobe('ResumoAcervo')

const lazySaude = (name: 'ProximasConsultas' | 'TreinosHoje' | 'ProgressoSemana'): ComponentType => {
  const C = lazy(() => import('./saude').then((m) => ({ default: m[name] })))
  return () => createElement(Suspense, { fallback: null }, createElement(C))
}
const ProximasConsultas = lazySaude('ProximasConsultas')
const TreinosHoje = lazySaude('TreinosHoje')
const ProgressoSemana = lazySaude('ProgressoSemana')

const x = (id: string, of: string, label: string, component: ComponentType, size: [number, number] = [1, 2]): ExtraDef => ({ id: `x:${id}`, of, label, component, size })

export const EXTRA_BLOCKS: ExtraDef[] = [
  x('agenda-hoje', 'calendario', 'Agenda de hoje', AgendaHoje, [1, 2]),
  x('proximos-7', 'calendario', 'Próximos 7 dias', Proximos7, [1, 2]),
  x('semana-colunas', 'calendario', 'Semana em colunas', SemanaColunas, [2, 2]),
  x('semana-habitos', 'habitos', 'Semana dos hábitos', SemanaHabitos, [1.5, 1.25]),
  x('meta-destaque', 'metas', 'Meta em destaque', MetaDestaque, [1, 1.5]),
  x('metas-pilar', 'metas', 'Metas por pilar', MetasPorPilar, [1, 1]),
  x('marcos-meta', 'metas', 'Marcos da meta', MarcosMeta, [1, 1.25]),
  x('atrasadas-hoje', 'pendencias', 'Atrasadas e hoje', AtrasadasHoje, [1, 1.25]),
  x('casa-comodo', 'casa', 'Casa por cômodo', CasaPorComodo, [1.5, 1]),
  x('semana-casa', 'casa', 'Semana da casa', SemanaCasa, [1.5, 1.25]),
  x('continuar-assistindo', 'assistir', 'Continuar assistindo', ContinuarAssistindo, [1, 1]),
  x('quero-ver', 'assistir', 'Quero ver', QueroVer, [1, 1.5]),
  x('ano-assistir', 'assistir', 'Meu ano (Assistir)', MeuAnoAssistir, [1, 1.25]),
  x('lendo-agora', 'biblioteca', 'Lendo agora', LendoAgora, [1, 1]),
  x('mini-estante', 'biblioteca', 'Mini estante', MiniEstante, [1, 1.25]),
  x('sagas-andamento', 'biblioteca', 'Sagas em andamento', SagasAndamento, [1, 1]),
  x('ano-leitura', 'biblioteca', 'Meu ano (Biblioteca)', MeuAnoLeitura, [1, 1.25]),
  x('para-escrever', 'avaliacoes', 'Para escrever', ParaEscrever, [1, 1.5]),
  x('frase-sua', 'avaliacoes', 'Uma frase sua', FraseSua, [1, 1]),
  x('disco-momento', 'ouvir', 'Disco do momento', DiscoMomento, [1, 1]),
  x('sons-agora', 'ouvir', 'Sons para agora', SonsAgora, [1, 1.5]),
  x('musicas-favoritas', 'ouvir', 'Músicas favoritas', MusicasFavoritas, [1, 1.25]),
  x('minhas-playlists', 'ouvir', 'Minhas playlists', MinhasPlaylists, [1, 1.25]),
  x('tocando-agora', 'ouvir', 'Tocando agora', TocandoAgora, [1, 1]),
  x('proximo-passeio', 'explorar', 'Próximo passeio', ProximoPasseio, [1, 1.75]),
  x('lugares-ir', 'explorar', 'Lugares para ir', LugaresIr, [1, 1.5]),
  x('lugares-amei', 'explorar', 'Lugares que amei', LugaresAmei, [1, 1.25]),
  x('sortear-passeio', 'explorar', 'Sortear um passeio', SortearPasseio, [1, 1.5]),
  x('meus-hobbies', 'hobbies', 'Meus hobbies', MeusHobbies, [1, 1]),
  x('fotos-fiz', 'hobbies', 'Fotos do que fiz', FotosFiz, [1, 1.25]),
  x('proxima-coisa', 'hobbies', 'Próxima coisa a tentar', ProximaCoisa, [1, 1]),
  x('tempo-mes', 'hobbies', 'Tempo no mês', TempoMes, [1, 1]),
  x('quero-comecar', 'hobbies', 'Quero começar', QueroComecar, [1, 1]),
  x('pastas-favoritas', 'inspiracoes', 'Pastas favoritas', PastasFavoritas, [1, 1]),
  x('insp-pilar', 'inspiracoes', 'Por pilar', InspPorPilar, [1, 1]),
  x('todas-pastas', 'inspiracoes', 'Todas as pastas', TodasPastas, [1, 1]),
  x('pastas-novas', 'inspiracoes', 'Pastas novas', PastasNovas, [1, 1]),
  x('proximos-desejos', 'wishlist', 'Próximos desejos', ProximosDesejos, [1, 1.5]),
  x('desejo-destaque', 'wishlist', 'Desejo em destaque', DesejoDestaque, [1, 1.75]),
  x('pesquisando', 'wishlist', 'Pesquisando', Pesquisando, [1, 1]),
  x('total-area', 'wishlist', 'Total por área', TotalPorArea, [1, 1.25]),
  x('meus-generos', 'generos', 'Meus gêneros', MeusGeneros, [1, 1]),
  x('genero-destaque', 'generos', 'Gênero em destaque', GeneroDestaque, [1, 1]),
  x('para-ver-genero', 'generos', 'Para ver e ler deste gênero', ParaVerGenero, [1, 1]),
  x('cores-generos', 'generos', 'Cores dos gêneros', CoresGeneros, [1, 1]),
  x('fragmentos-passando', 'poemas', 'Fragmentos', FragmentosPassando, [1, 2]),
  x('verso-do-dia', 'poemas', 'Verso do dia', VersoDoDia, [1, 1]),
  x('continuar-escrevendo', 'poemas', 'Continuar escrevendo', ContinuarEscrevendo, [1, 1.25]),
  x('poema-do-dia', 'poemas', 'Poema do dia', PoemaDoDia, [1, 1.5]),
  x('minhas-colecoes', 'poemas', 'Minhas coleções (Poemas)', MinhasColecoes, [1, 1.25]),
  x('momento-para-voce', 'diario', 'Um momento para você', MomentoParaVoce, [1, 1.25]),
  x('continuar-jornada', 'diario', 'Continuar minha jornada', ContinuarJornada, [1, 1.25]),
  x('como-estou-agora', 'diario', 'Como estou agora', ComoEstouAgora, [1, 1.5]),
  x('minhas-jornadas', 'diario', 'Minhas jornadas', MinhasJornadas, [1, 1.5]),
  x('mes-no-diario', 'diario', 'Meu mês no Diário', MesNoDiario, [1, 1]),
  x('cuidados-hoje', 'beleza', 'Cuidados de hoje', CuidadosHoje, [1, 1.5]),
  x('perto-de-acabar', 'beleza', 'Perto de acabar', PertoDeAcabar, [1, 1.25]),
  x('semana-beleza', 'beleza', 'Semana de beleza', SemanaBeleza, [1.5, 1.25]),
  x('produtos-favoritos', 'beleza', 'Produtos favoritos', ProdutosFavoritos, [1, 1.25]),
  x('quero-comprar-beleza', 'beleza', 'Quero comprar (Beleza)', QueroComprarBeleza, [1, 1.25]),
  x('paleta-favorita', 'identidade-visual', 'Minha paleta', PaletaFavorita, [1, 1]),
  x('referencia-do-dia', 'identidade-visual', 'Referência do dia', ReferenciaDoDia, [1, 1.75]),
  x('jornada-visual', 'identidade-visual', 'Jornada visual', JornadaVisual, [1, 1]),
  x('hipotese-visual', 'identidade-visual', 'Uma hipótese sobre você', HipotesesVisuais, [1, 1.25]),
  x('painel-favorito', 'identidade-visual', 'Meu painel', PainelFavorito, [1, 1.5]),
  x('look-de-hoje', 'guarda-roupa', 'Look de hoje', LookDeHoje, [1, 1.5]),
  x('na-lavanderia', 'guarda-roupa', 'Na lavanderia', NaLavanderia, [1, 1.25]),
  x('peca-redescobrir', 'guarda-roupa', 'Peça para redescobrir', PecaRedescobrir, [1, 1.25]),
  x('looks-favoritos', 'guarda-roupa', 'Looks favoritos', LooksFavoritos, [1, 1.5]),
  x('resumo-acervo', 'guarda-roupa', 'Resumo do acervo', ResumoAcervo, [1, 1]),
  x('proximas-consultas', 'saude-medicos', 'Próximas consultas', ProximasConsultas, [1, 1.25]),
  x('treinos-hoje', 'saude-treinos', 'Treinos de hoje', TreinosHoje, [1, 1.5]),
  x('progresso-semana', 'saude-progresso', 'Progresso da semana', ProgressoSemana, [1, 1]),
  x('saldo-mes', 'financas', 'Saldo e o mês', SaldoMes, [1, 1.25]),
  x('contas-pagar', 'financas', 'Contas a pagar', ContasPagar, [1, 1.5]),
  x('gastos-categoria', 'financas', 'Gastos do mês', GastosCategoria, [1, 1.25]),
  x('registrar-rapido', 'financas', 'Registrar em Finanças', RegistrarRapido, [1, 1]),
  x('reserva-investimentos', 'financas', 'Reserva e investimentos', ReservaInvestimentos, [1, 1.25]),
]
/** O tamanho padrão de antes de 13/12 (o resto era 1 × 2): blocos ainda com ele ganham o novo uma vez (ver `refitExtras`). */
const OLD_SIZES: Record<string, [number, number]> = { 'semana-colunas': [2, 2], 'semana-habitos': [1.5, 2], 'casa-comodo': [1.5, 2], 'semana-casa': [1.5, 2], 'ano-assistir': [1, 1.5], 'ano-leitura': [1, 1.5], 'disco-momento': [1, 1.5], 'sons-agora': [1, 1.5], 'tocando-agora': [1, 1.5] }
export const oldExtraSize = (id: string): [number, number] => OLD_SIZES[id.slice(2)] ?? [1, 2]
export const extraById = (id: string) => EXTRA_BLOCKS.find((b) => b.id === id)
