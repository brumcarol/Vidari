/**
 * As imagens da Identidade visual são desenhadas pelo próprio app (nada de fotos da internet sem licença conferida).
 * Cada uma é descrita por um "pedido de desenho" e o componente `Art` desenha.
 */
export const TEXTURES = ['liso', 'listras', 'poa', 'floral', 'xadrez', 'geometrica', 'abstrata', 'animal', 'tricot', 'renda', 'brilho', 'linho', 'veludo', 'couro', 'palha', 'marmore'] as const
export type TextureKey = (typeof TEXTURES)[number]
export const TEXTURE_LABELS: Record<TextureKey, string> = { liso: 'Liso', listras: 'Listras', poa: 'Poá', floral: 'Floral', xadrez: 'Xadrez', geometrica: 'Geométrica', abstrata: 'Abstrata', animal: 'Animal', tricot: 'Tricô', renda: 'Renda', brilho: 'Brilho', linho: 'Linho', veludo: 'Veludo', couro: 'Couro', palha: 'Palha', marmore: 'Mármore' }

export type ShapeKey = 'curvas' | 'retas' | 'geometrico' | 'organico' | 'assimetria' | 'simetria'
export type SilhouetteKey = 'justa' | 'fluida' | 'estruturada' | 'ampla' | 'cintura' | 'reta' | 'evase' | 'camadas' | 'alfaiataria'
export type RoomKey = 'minimal' | 'aconchegante' | 'romantico' | 'boemio' | 'industrial' | 'classico' | 'natural' | 'colorido' | 'mistico'
export type AccKey = 'delicado' | 'marcante' | 'perolas' | 'dourado' | 'prata' | 'natural'
export type LightKey = 'quente' | 'fria' | 'suave' | 'dramatica' | 'natural'
export type FaceKey = 'natural' | 'olho' | 'boca' | 'glow' | 'grafico'
export type HairKey = 'solto' | 'preso' | 'ondas' | 'liso' | 'curto' | 'tranca'

export type Art =
  | { k: 'pal'; c: string[] }
  | { k: 'shape'; s: ShapeKey; c?: string[] }
  | { k: 'tex'; t: TextureKey; c?: [string, string] }
  | { k: 'sil'; s: SilhouetteKey; c?: string[] }
  | { k: 'room'; s: RoomKey; c?: string[] }
  | { k: 'acc'; s: AccKey }
  | { k: 'light'; s: LightKey }
  | { k: 'face'; s: FaceKey }
  | { k: 'hair'; s: HairKey }
  | { k: 'word'; w: string; c?: string[]; f?: 'serif' | 'sans' | 'script' }
