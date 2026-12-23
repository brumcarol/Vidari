import { PILLAR_KEYS, PILLARS } from '@/domain/pillars'
import { DISPLAY_STATUS_KEYS, STATUSES } from '@/domain/statuses'
import { fontChoices } from './fonts'

/**
 * CATÁLOGO DE TOKENS DE APARÊNCIA.
 * Tudo que pode ser personalizado é um token. Para tornar algo novo
 * personalizável, basta acrescentar um token aqui; o editor de aparência,
 * a prévia e o sistema de escopos passam a suportá-lo automaticamente.
 */
export type TokenGroup = 'cores' | 'menu' | 'cards' | 'tipografia' | 'componentes' | 'pilares' | 'status'
export type TokenType = 'color' | 'font' | 'choice'

export interface TokenDef {
  key: string
  label: string
  group: TokenGroup
  type: TokenType
  cssVar: string
  default: string
  options?: { value: string; label: string }[]
  /** Também expõe o valor como atributo data-* no contêiner (para variantes de CSS). */
  dataAttr?: string
  hint?: string
}

export const TOKEN_GROUPS: { key: TokenGroup; label: string; description: string }[] = [
  { key: 'cores', label: 'Cores gerais', description: 'Fundo, textos, cor principal e ornamentos.' },
  { key: 'menu', label: 'Menu', description: 'Menu lateral e barra inferior do celular.' },
  { key: 'cards', label: 'Cards', description: 'Blocos e painéis.' },
  { key: 'tipografia', label: 'Tipografia', description: 'Fontes e tamanho dos textos.' },
  { key: 'componentes', label: 'Componentes', description: 'Cantos, botões, densidade e ornamentos.' },
  { key: 'pilares', label: 'Cores dos pilares', description: 'Identidade fixa: não muda quando a paleta geral muda.' },
  { key: 'status', label: 'Cores dos status', description: 'Estados das tarefas, metas e projetos.' },
]


const PILLAR_DEFAULTS: Record<string, string> = {
  financas: '#3a9a72',
  estudos: '#4778d0',
  espiritualidade: '#9b3f96',
  saude: '#d9a21b',
  beleza: '#c23e74',
}
const STATUS_DEFAULTS: Record<string, string> = {
  pendente: '#e8705c',
  em_andamento: '#4f82e6',
  concluido: '#3fa873',
  cancelado: '#8a8698',
  pausado: '#9670d9',
  atrasado: '#a3122e',
}

export const TOKENS: TokenDef[] = [
  { key: 'color.bg', label: 'Fundo', group: 'cores', type: 'color', cssVar: '--v-bg', default: '#efedf5' },
  { key: 'color.surface2', label: 'Fundo secundário', group: 'cores', type: 'color', cssVar: '--v-surface-2', default: '#f6f4fa' },
  { key: 'color.ink', label: 'Texto', group: 'cores', type: 'color', cssVar: '--v-ink', default: '#241d33' },
  { key: 'color.muted', label: 'Texto secundário', group: 'cores', type: 'color', cssVar: '--v-muted', default: '#5f5872' },
  { key: 'color.line', label: 'Bordas e divisórias', group: 'cores', type: 'color', cssVar: '--v-line', default: '#dedae8' },
  { key: 'color.brand', label: 'Cor principal', group: 'cores', type: 'color', cssVar: '--v-brand', default: '#6b4c9a', hint: 'Botões principais, links e seleções.' },
  { key: 'color.brandInk', label: 'Texto sobre a cor principal', group: 'cores', type: 'color', cssVar: '--v-brand-ink', default: '#ffffff' },
  { key: 'color.strong', label: 'Cor forte', group: 'cores', type: 'color', cssVar: '--v-strong', default: '#4b3270', hint: 'Ações de destaque e detalhes em vinho.' },
  { key: 'color.ornament', label: 'Detalhes', group: 'cores', type: 'color', cssVar: '--v-ornament', default: '#4b3270' },

  { key: 'menu.bg', label: 'Fundo do menu', group: 'menu', type: 'color', cssVar: '--v-menu', default: '#e6e2ef' },
  { key: 'menu.ink', label: 'Texto do menu', group: 'menu', type: 'color', cssVar: '--v-menu-ink', default: '#5f5872' },
  { key: 'menu.active', label: 'Item ativo', group: 'menu', type: 'color', cssVar: '--v-menu-active', default: '#ffffff' },
  {
    key: 'menu.style', label: 'Tipo de menu', group: 'menu', type: 'choice', cssVar: '--v-menu-style', default: 'flutuante', dataAttr: 'menustyle',
    options: [ { value: 'flutuante', label: 'Flutuante' }, { value: 'fixo', label: 'Fixo (encolhe para só ícones)' } ],
    hint: 'Flutuante: um cartão solto da borda. Fixo: colado na borda, com o item ativo em tom clarinho.',
  },
  {
    key: 'menu.tone', label: 'Cor do menu', group: 'menu', type: 'choice', cssVar: '--v-menu-tone', default: 'branco', dataAttr: 'menutone',
    options: [ { value: 'branco', label: 'Branco' }, { value: 'lavanda', label: 'Lavanda' }, { value: 'escuro', label: 'Escuro' }, { value: 'livre', label: 'Cor livre' } ],
    hint: 'Branco acompanha os blocos. Cor livre usa o “Fundo do menu” (em Cor livre, logo abaixo).',
  },

  { key: 'card.bg', label: 'Fundo dos cards', group: 'cards', type: 'color', cssVar: '--v-surface', default: '#ffffff' },
  { key: 'card.border', label: 'Borda dos cards', group: 'cards', type: 'color', cssVar: '--v-card-border', default: '#dedae8' },
  {
    key: 'card.style', label: 'Estilo dos cards', group: 'cards', type: 'choice', cssVar: '--v-card-style', default: 'etereo', dataAttr: 'card',
    options: [ { value: 'etereo', label: 'Suave' }, { value: 'bordered', label: 'Borda fina' }, { value: 'elevated', label: 'Sombra' }, { value: 'flat', label: 'Sem borda' } ],
  },

  { key: 'font.display', label: 'Fonte dos títulos', group: 'tipografia', type: 'font', cssVar: '--font-display', default: 'spectral', options: [{ value: 'manrope', label: 'Manrope (a mesma do texto)' }, ...fontChoices('title')] },
  { key: 'font.body', label: 'Fonte do texto', group: 'tipografia', type: 'font', cssVar: '--font-body', default: 'manrope', options: fontChoices('text') },
  {
    key: 'font.scale', label: 'Tamanho dos textos', group: 'tipografia', type: 'choice', cssVar: '--v-text-scale', default: '1',
    options: [ { value: '0.9375', label: 'Menor' }, { value: '1', label: 'Padrão' }, { value: '1.0625', label: 'Maior' }, { value: '1.125', label: 'Bem maior' } ],
  },

  {
    key: 'shape.radius', label: 'Cantos', group: 'componentes', type: 'choice', cssVar: '--v-radius', default: '8px',
    options: [ { value: '2px', label: 'Retos' }, { value: '6px', label: 'Discretos' }, { value: '8px', label: 'Suaves' }, { value: '14px', label: 'Arredondados' } ],
  },
  {
    key: 'button.style', label: 'Estilo dos botões', group: 'componentes', type: 'choice', cssVar: '--v-button-style', default: 'solid', dataAttr: 'buttons',
    options: [ { value: 'solid', label: 'Preenchido' }, { value: 'soft', label: 'Suave' }, { value: 'outline', label: 'Contorno' } ],
  },
  {
    key: 'header.style', label: 'Topo das páginas', group: 'componentes', type: 'choice', cssVar: '--v-header-style', default: 'faixa', dataAttr: 'topo',
    options: [ { value: 'faixa', label: 'Faixa colorida' }, { value: 'simbolo', label: 'Símbolo ao lado' }, { value: 'centro', label: 'Nome no centro' } ],
    hint: 'O topo de todas as páginas: maior na página, mais leve na subpágina e em uma linha na de dentro. A cor e o símbolo são os de cada página.',
  },
  {
    key: 'hub.style', label: 'Cartões das subpáginas', group: 'componentes', type: 'choice', cssVar: '--v-hub-style', default: 'degrade', dataAttr: 'hub',
    options: [
      { value: 'degrade', label: 'Degradê' }, { value: 'bolinha', label: 'Branco com bolinha' }, { value: 'pastel', label: 'Pastel com desenho' }, { value: 'cheia', label: 'Cor cheia' },
      { value: 'faixa', label: 'Faixa em cima' }, { value: 'pilula', label: 'Pílula' }, { value: 'contorno', label: 'Contorno' }, { value: 'vidro', label: 'Vidro' },
      { value: 'numero', label: 'Número grande' }, { value: 'polaroid', label: 'Polaroid' },
    ],
    hint: 'Os atalhos no topo das páginas que têm subpáginas (Casa, Assistir, Biblioteca…). No Polaroid, a foto de cada cartão se escolhe no lápis dele.',
  },
  {
    key: 'items.style', label: 'Cor das atividades, hábitos e tarefas', group: 'componentes', type: 'choice', cssVar: '--v-items-style', default: 'media', dataAttr: 'items',
    options: [ { value: 'clarinho', label: 'Clarinha' }, { value: 'suave', label: 'Suave' }, { value: 'media', label: 'Média' }, { value: 'forte', label: 'Forte' } ],
    hint: 'A intensidade da cor delas (rotina, hábitos, pendências, casa, calendário…).',
  },
  {
    key: 'items.text', label: 'Letra das atividades, hábitos e tarefas', group: 'componentes', type: 'choice', cssVar: '--v-items-text', default: 'branca', dataAttr: 'itemtext',
    options: [ { value: 'branca', label: 'Branca' }, { value: 'preta', label: 'Preta' } ],
    hint: 'Na intensidade Clarinha a letra fica sempre escura. Na Branca, a letra fica sempre branca.',
  },
  {
    key: 'density', label: 'Densidade', group: 'componentes', type: 'choice', cssVar: '--v-density', default: '1',
    options: [ { value: '0.8', label: 'Compacta' }, { value: '1', label: 'Confortável' }, { value: '1.2', label: 'Espaçosa' } ],
  },
  {
    key: 'dashboard.clock', label: 'Relógio no Dashboard', group: 'componentes', type: 'choice', cssVar: '--v-clock', default: 'on', dataAttr: 'clock',
    options: [ { value: 'on', label: 'Mostrar' }, { value: 'off', label: 'Esconder' } ],
  },
  {
    key: 'ornaments', label: 'Ornamentos', group: 'componentes', type: 'choice', cssVar: '--v-ornaments', default: 'rich', dataAttr: 'ornaments',
    options: [ { value: 'none', label: 'Nenhum' }, { value: 'subtle', label: 'Discretos' }, { value: 'rich', label: 'Muitos' } ],
  },

  ...PILLAR_KEYS.map((k): TokenDef => ({
    key: `pillar.${k}`, label: PILLARS[k].name, group: 'pilares', type: 'color', cssVar: `--v-pillar-${k}`, default: PILLAR_DEFAULTS[k]!,
  })),
  ...DISPLAY_STATUS_KEYS.map((k): TokenDef => ({
    key: `status.${k}`, label: STATUSES[k].label, group: 'status', type: 'color', cssVar: `--v-status-${k.replace('_', '-')}`, default: STATUS_DEFAULTS[k]!,
  })),
]

export type TokenValues = Record<string, string>
export const TOKEN_MAP = new Map(TOKENS.map((t) => [t.key, t]))
export const DEFAULT_TOKENS: TokenValues = Object.fromEntries(TOKENS.map((t) => [t.key, t.default]))
export const tokensInGroup = (g: TokenGroup) => TOKENS.filter((t) => t.group === g)
