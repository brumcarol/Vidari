import type { ComponentType } from 'react'
import { AgendaHoje, AtrasadasHoje, MarcosMeta, MetaDestaque, MetasPorPilar, Proximos7, SemanaColunas, SemanaHabitos } from './dia'
import { CasaPorComodo, SemanaCasa } from './casa'
import { ContinuarAssistindo, FraseSua, LendoAgora, MeuAnoAssistir, MeuAnoLeitura, MiniEstante, ParaEscrever, QueroVer, SagasAndamento } from './leitura'
import { DiscoMomento, MinhasPlaylists, MusicasFavoritas, SonsAgora, TocandoAgora } from './ouvir'
import { FotosFiz, LugaresAmei, LugaresIr, MeusHobbies, ProximaCoisa, ProximoPasseio, QueroComecar, SortearPasseio, TempoMes } from './lugares'
import { CoresGeneros, DesejoDestaque, GeneroDestaque, InspPorPilar, MeusGeneros, ParaVerGenero, PastasFavoritas, PastasNovas, Pesquisando, ProximosDesejos, TodasPastas, TotalPorArea } from './colecoes'

/**
 * Os blocos a mais de cada página (escolhidos por ela em 09/12; prévia “5 opções por página”).
 * `of`: a página em que aparecem no Personalizar (embaixo do bloco da página). `size`: largura × altura padrão.
 * Regra: toda página nova ganha os blocos dela aqui (ver DECISOES D122).
 */
export interface ExtraDef {
  id: string
  label: string
  of: string
  size: [number, number]
  component: ComponentType
}

const x = (id: string, of: string, label: string, component: ComponentType, size: [number, number] = [1, 2]): ExtraDef => ({ id: `x:${id}`, of, label, component, size })

export const EXTRA_BLOCKS: ExtraDef[] = [
  x('agenda-hoje', 'calendario', 'Agenda de hoje', AgendaHoje),
  x('proximos-7', 'calendario', 'Próximos 7 dias', Proximos7),
  x('semana-colunas', 'calendario', 'Semana em colunas', SemanaColunas, [2, 2]),
  x('semana-habitos', 'habitos', 'Semana dos hábitos', SemanaHabitos, [1.5, 2]),
  x('meta-destaque', 'metas', 'Meta em destaque', MetaDestaque),
  x('metas-pilar', 'metas', 'Metas por pilar', MetasPorPilar),
  x('marcos-meta', 'metas', 'Marcos da meta', MarcosMeta),
  x('atrasadas-hoje', 'pendencias', 'Atrasadas e hoje', AtrasadasHoje),
  x('casa-comodo', 'casa', 'Casa por cômodo', CasaPorComodo, [1.5, 2]),
  x('semana-casa', 'casa', 'Semana da casa', SemanaCasa, [1.5, 2]),
  x('continuar-assistindo', 'assistir', 'Continuar assistindo', ContinuarAssistindo),
  x('quero-ver', 'assistir', 'Quero ver', QueroVer),
  x('ano-assistir', 'assistir', 'Meu ano (Assistir)', MeuAnoAssistir, [1, 1.5]),
  x('lendo-agora', 'biblioteca', 'Lendo agora', LendoAgora),
  x('mini-estante', 'biblioteca', 'Mini estante', MiniEstante),
  x('sagas-andamento', 'biblioteca', 'Sagas em andamento', SagasAndamento),
  x('ano-leitura', 'biblioteca', 'Meu ano (Biblioteca)', MeuAnoLeitura, [1, 1.5]),
  x('para-escrever', 'avaliacoes', 'Para escrever', ParaEscrever),
  x('frase-sua', 'avaliacoes', 'Uma frase sua', FraseSua),
  x('disco-momento', 'ouvir', 'Disco do momento', DiscoMomento, [1, 1.5]),
  x('sons-agora', 'ouvir', 'Sons para agora', SonsAgora, [1, 1.5]),
  x('musicas-favoritas', 'ouvir', 'Músicas favoritas', MusicasFavoritas),
  x('minhas-playlists', 'ouvir', 'Minhas playlists', MinhasPlaylists),
  x('tocando-agora', 'ouvir', 'Tocando agora', TocandoAgora, [1, 1.5]),
  x('proximo-passeio', 'explorar', 'Próximo passeio', ProximoPasseio),
  x('lugares-ir', 'explorar', 'Lugares para ir', LugaresIr),
  x('lugares-amei', 'explorar', 'Lugares que amei', LugaresAmei),
  x('sortear-passeio', 'explorar', 'Sortear um passeio', SortearPasseio),
  x('meus-hobbies', 'hobbies', 'Meus hobbies', MeusHobbies),
  x('fotos-fiz', 'hobbies', 'Fotos do que fiz', FotosFiz),
  x('proxima-coisa', 'hobbies', 'Próxima coisa a tentar', ProximaCoisa),
  x('tempo-mes', 'hobbies', 'Tempo no mês', TempoMes),
  x('quero-comecar', 'hobbies', 'Quero começar', QueroComecar),
  x('pastas-favoritas', 'inspiracoes', 'Pastas favoritas', PastasFavoritas),
  x('insp-pilar', 'inspiracoes', 'Por pilar', InspPorPilar),
  x('todas-pastas', 'inspiracoes', 'Todas as pastas', TodasPastas),
  x('pastas-novas', 'inspiracoes', 'Pastas novas', PastasNovas),
  x('proximos-desejos', 'wishlist', 'Próximos desejos', ProximosDesejos),
  x('desejo-destaque', 'wishlist', 'Desejo em destaque', DesejoDestaque),
  x('pesquisando', 'wishlist', 'Pesquisando', Pesquisando),
  x('total-area', 'wishlist', 'Total por área', TotalPorArea),
  x('meus-generos', 'generos', 'Meus gêneros', MeusGeneros),
  x('genero-destaque', 'generos', 'Gênero em destaque', GeneroDestaque),
  x('para-ver-genero', 'generos', 'Para ver e ler deste gênero', ParaVerGenero),
  x('cores-generos', 'generos', 'Cores dos gêneros', CoresGeneros),
]
export const extraById = (id: string) => EXTRA_BLOCKS.find((b) => b.id === id)
