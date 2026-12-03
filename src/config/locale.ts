/**
 * Preferências regionais do VIDARI.
 * Centralizadas aqui para que datas, horas e moeda sejam formatadas
 * da mesma forma em todo o aplicativo.
 */
export const LOCALE = {
  language: 'pt-BR',
  currency: 'BRL',
  timeZone: 'America/Sao_Paulo',
  /** 0 = domingo */
  weekStartsOn: 0 as const,
  hourCycle: 'h23' as const,
  /** Hemisfério sul: a Lua crescente aparece iluminada do lado esquerdo. */
  southernHemisphere: true,
}
