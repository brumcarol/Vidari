import { createElement, lazy, Suspense, type ComponentType } from 'react'
import { AgendaHoje, AtrasadasHoje, MarcosMeta, MetaDestaque, MetasPorPilar, Proximos7, SemanaColunas, SemanaHabitos } from './dia'
import { CasaPorComodo, SemanaCasa } from './casa'
import { ContinuarAssistindo, FraseSua, LendoAgora, MeuAnoAssistir, MeuAnoLeitura, MiniEstante, ParaEscrever, QueroVer, SagasAndamento } from './leitura'
import { DiscoMomento, MinhasPlaylists, MusicasFavoritas, SonsAgora, TocandoAgora } from './ouvir'
import { FotosFiz, LugaresAmei, LugaresIr, MeusHobbies, ProximaCoisa, ProximoPasseio, QueroComecar, SortearPasseio, TempoMes } from './lugares'
import { ContasPagar, GastosCategoria, RegistrarRapido, ReservaInvestimentos, SaldoMes } from './financas'
import { FragmentosPassando } from './poemas'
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
const lazyBlock = (name: 'MomentoParaVoce' | 'ContinuarJornada' | 'ComoEstouAgora'): ComponentType => {
  const C = lazy(() => import('./diario').then((m) => ({ default: m[name] })))
  return () => createElement(Suspense, { fallback: null }, createElement(C))
}
const MomentoParaVoce = lazyBlock('MomentoParaVoce')
const ContinuarJornada = lazyBlock('ContinuarJornada')
const ComoEstouAgora = lazyBlock('ComoEstouAgora')
/** Blocos da Beleza: o código das páginas da Beleza só baixa quando o bloco aparece. */
const lazyBeauty = (name: 'CuidadosHoje' | 'PertoDeAcabar'): ComponentType => {
  const C = lazy(() => import('./beleza').then((m) => ({ default: m[name] })))
  return () => createElement(Suspense, { fallback: null }, createElement(C))
}
const CuidadosHoje = lazyBeauty('CuidadosHoje')
const PertoDeAcabar = lazyBeauty('PertoDeAcabar')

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
  x('momento-para-voce', 'diario', 'Um momento para você', MomentoParaVoce, [1, 1.25]),
  x('continuar-jornada', 'diario', 'Continuar minha jornada', ContinuarJornada, [1, 1.25]),
  x('como-estou-agora', 'diario', 'Como estou agora', ComoEstouAgora, [1, 1.5]),
  x('cuidados-hoje', 'beleza', 'Cuidados de hoje', CuidadosHoje, [1, 1.5]),
  x('perto-de-acabar', 'beleza', 'Perto de acabar', PertoDeAcabar, [1, 1.25]),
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
