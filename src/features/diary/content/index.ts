import { useQuery } from '@tanstack/react-query'
import { parseChapters, type Chapter } from './types'

/**
 * O texto de cada jornada só é baixado quando ela abre (cada arquivo é um pedaço separado do app).
 * Assim a primeira abertura do VIDARI não fica mais pesada por causa das 20 jornadas.
 */
export const LOADERS: Record<string, () => Promise<{ default: string }>> = {
  'quem-sou-eu': () => import('./j01-quem-sou-eu'),
  'minha-historia': () => import('./j02-minha-historia'),
  'mundo-emocional': () => import('./j03-mundo-emocional'),
  'minha-sombra': () => import('./j04-minha-sombra'),
  'crencas-e-padroes': () => import('./j05-crencas-e-padroes'),
  relacionamentos: () => import('./j06-relacionamentos'),
  'comigo-mesma': () => import('./j07-comigo-mesma'),
  'mulher-que-me-torno': () => import('./j08-mulher-que-me-torno'),
  'lutos-e-perdas': () => import('./j09-lutos-e-perdas'),
  'trabalho-e-vocacao': () => import('./j10-trabalho-e-vocacao'),
  'dinheiro-e-merecimento': () => import('./j11-dinheiro-e-merecimento'),
  'fe-e-sentido': () => import('./j12-fe-e-sentido'),
  criatividade: () => import('./j13-criatividade'),
  'medo-e-coragem': () => import('./j14-medo-e-coragem'),
  'mudancas-e-recomecos': () => import('./j15-mudancas-e-recomecos'),
  perdao: () => import('./j16-perdao'),
  'gratidao-e-alegria': () => import('./j17-gratidao-e-alegria'),
  pertencimento: () => import('./j18-pertencimento'),
  'ser-mulher': () => import('./j19-ser-mulher'),
  'cuidar-e-ser-cuidada': () => import('./j20-cuidar-e-ser-cuidada'),
}

export async function loadJourney(key: string): Promise<Chapter[]> {
  const load = LOADERS[key]
  if (!load) return []
  return parseChapters((await load()).default)
}

/** Os capítulos de uma jornada (o texto não muda: fica guardado enquanto o app está aberto). */
export function useJourneyContent(key: string | undefined) {
  return useQuery({ queryKey: ['diario-conteudo', key], queryFn: () => loadJourney(key!), enabled: !!key, staleTime: Infinity, gcTime: Infinity })
}
