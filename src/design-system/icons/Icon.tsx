import type { CSSProperties, SVGProps } from 'react'
import {
  Activity, Anchor, Apple, Baby, Bike, Book, BookHeart, BookMarked, LibraryBig, Layers, BookOpen, Brain, Briefcase, Brush, Cake, Calendar, Camera, Car, Cat, Circle, CircleCheck,
  CircleDashed, CircleHelp, CirclePause, CircleSlash, Clapperboard, Clock, Cloud, Coffee, Coins, Compass, CreditCard, Crown, Dog, Droplet, Dumbbell, Eye, Feather,
  Film, Flame, Flower2, Gamepad2, Gem, Gift, GraduationCap, HandHeart, Headphones, Heart, HeartPulse, Hourglass, House, Inbox, Infinity as InfinityIcon, KeyRound,
  LayoutDashboard, LayoutGrid, Leaf, Library, Lightbulb, ListChecks, ListTodo, Lock, Map, MessageCircleQuestion, Moon, MoonStar, Mountain, Music, NotebookPen, Orbit,
  Palette, PawPrint, PiggyBank, Pill, Plane, Popcorn, Rainbow, Receipt, Repeat, Scissors, Settings, Shell, Shield, Shirt, ShoppingBasket, Smile, Snowflake, Sparkle,
  Sparkles, Sprout, Star, Stethoscope, Users, Sun, Sunrise, Sunset, Tags, Target, Ticket, TreePine, TriangleAlert, Tv, Umbrella, Utensils, Wallet, WandSparkles,
  type LucideProps,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { GalleryImg, isGalleryIcon } from '@/data/iconGallery'
import { DRAWN_ICONS, MORE_ICONS, OLD_ICON_GROUP, type IconGroup } from './moreIcons'

type IconComponent = React.ComponentType<LucideProps>

/** Ícones desenhados para o VIDARI (mesmo traço dos ícones da biblioteca). */
const custom = (children: React.ReactNode): IconComponent =>
  function CustomIcon({ size = 24, strokeWidth = 1.75, className, color = 'currentColor', absoluteStrokeWidth: _a, ...p }: LucideProps) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} {...(p as SVGProps<SVGSVGElement>)}>
        {children}
      </svg>
    )
  }

const Cauldron = custom(<><path d="M5 10h14l-1 7a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" /><path d="M4 10h16M9 6c0-1.5 1-2 2-2M14 7c0-1 .8-1.6 1.6-1.6" /></>)
const Rose = custom(<><circle cx="12" cy="9" r="4" /><path d="M12 5c-1 1.5-1 3 0 4M12 13v8M12 17c-2-1-4-1-5 0M12 16c2-1.5 4-1.5 5 0" /></>)
const CalendarMoon = custom(<><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 9.5h17M8 3v4M16 3v4" /><path d="M13.5 12.5a3 3 0 1 0 1.8 4.8 2.4 2.4 0 1 1-1.8-4.8z" /></>)
const Candle = custom(<><path d="M12 3c1.5 2 2.5 3.4 2.5 5a2.5 2.5 0 0 1-5 0c0-1.6 1-3 2.5-5z" /><rect x="9" y="11" width="6" height="10" rx="1.2" /></>)

/**
 * Ícones referenciados por nome (configurações e banco guardam só o nome).
 * `label` aparece no seletor de ícones em Personalizar › Ícones.
 */
const BASE_ICONS: { name: string; label: string; C: IconComponent }[] = [
  { name: 'layout-grid', label: 'Grade', C: LayoutGrid }, { name: 'inbox', label: 'Bandeja', C: Inbox }, { name: 'calendar', label: 'Calendário', C: Calendar },
  { name: 'sun', label: 'Sol', C: Sun }, { name: 'repeat', label: 'Repetir', C: Repeat }, { name: 'list-checks', label: 'Checklist', C: ListChecks },
  { name: 'house', label: 'Casa', C: House }, { name: 'target', label: 'Alvo', C: Target }, { name: 'shopping-basket', label: 'Cesta', C: ShoppingBasket },
  { name: 'wallet', label: 'Carteira', C: Wallet }, { name: 'heart', label: 'Coração', C: Heart }, { name: 'book-open', label: 'Livro aberto', C: BookOpen },
  { name: 'moon-star', label: 'Lua com estrela', C: MoonStar }, { name: 'cauldron', label: 'Caldeirão', C: Cauldron }, { name: 'rose', label: 'Rosa', C: Rose },
  { name: 'calendar-moon', label: 'Calendário com lua', C: CalendarMoon }, { name: 'candle', label: 'Vela', C: Candle }, { name: 'sparkles', label: 'Brilho', C: Sparkles },
  { name: 'gift', label: 'Presente', C: Gift }, { name: 'compass', label: 'Bússola', C: Compass }, { name: 'feather', label: 'Pena', C: Feather },
  { name: 'clapperboard', label: 'Claquete', C: Clapperboard }, { name: 'palette', label: 'Paleta de pintura', C: Palette }, { name: 'library', label: 'Livros', C: Library },
  { name: 'tags', label: 'Etiquetas', C: Tags }, { name: 'key-round', label: 'Chave', C: KeyRound }, { name: 'settings', label: 'Engrenagem', C: Settings },
  { name: 'book-marked', label: 'Livro com marcador', C: BookMarked }, { name: 'message-circle-question', label: 'Balão de ajuda', C: MessageCircleQuestion },
  // extras para trocar
  { name: 'moon', label: 'Lua', C: Moon }, { name: 'star', label: 'Estrela', C: Star }, { name: 'sparkle', label: 'Brilho simples', C: Sparkle }, { name: 'wand-sparkles', label: 'Varinha', C: WandSparkles },
  { name: 'gem', label: 'Joia', C: Gem }, { name: 'crown', label: 'Coroa', C: Crown }, { name: 'flame', label: 'Chama', C: Flame }, { name: 'eye', label: 'Olho', C: Eye },
  { name: 'orbit', label: 'Órbita', C: Orbit }, { name: 'infinity', label: 'Infinito', C: InfinityIcon }, { name: 'flower', label: 'Flor', C: Flower2 }, { name: 'leaf', label: 'Folha', C: Leaf },
  { name: 'sprout', label: 'Broto', C: Sprout }, { name: 'tree-pine', label: 'Pinheiro', C: TreePine }, { name: 'shell', label: 'Concha', C: Shell }, { name: 'rainbow', label: 'Arco-íris', C: Rainbow },
  { name: 'sunrise', label: 'Nascer do sol', C: Sunrise }, { name: 'sunset', label: 'Pôr do sol', C: Sunset }, { name: 'cloud', label: 'Nuvem', C: Cloud }, { name: 'snowflake', label: 'Floco de neve', C: Snowflake },
  { name: 'droplet', label: 'Gota', C: Droplet }, { name: 'umbrella', label: 'Guarda-chuva', C: Umbrella }, { name: 'mountain', label: 'Montanha', C: Mountain }, { name: 'map', label: 'Mapa', C: Map },
  { name: 'plane', label: 'Avião', C: Plane }, { name: 'car', label: 'Carro', C: Car }, { name: 'bike', label: 'Bicicleta', C: Bike }, { name: 'anchor', label: 'Âncora', C: Anchor },
  { name: 'heart-pulse', label: 'Batimento', C: HeartPulse }, { name: 'activity', label: 'Atividade', C: Activity }, { name: 'users', label: 'Pessoas', C: Users }, { name: 'stethoscope', label: 'Estetoscópio', C: Stethoscope }, { name: 'pill', label: 'Remédio', C: Pill },
  { name: 'dumbbell', label: 'Haltere', C: Dumbbell }, { name: 'apple', label: 'Maçã', C: Apple }, { name: 'utensils', label: 'Talheres', C: Utensils }, { name: 'coffee', label: 'Café', C: Coffee },
  { name: 'cake', label: 'Bolo', C: Cake }, { name: 'piggy-bank', label: 'Cofrinho', C: PiggyBank }, { name: 'coins', label: 'Moedas', C: Coins }, { name: 'credit-card', label: 'Cartão', C: CreditCard },
  { name: 'receipt', label: 'Recibo', C: Receipt }, { name: 'briefcase', label: 'Maleta', C: Briefcase }, { name: 'graduation-cap', label: 'Capelo', C: GraduationCap }, { name: 'book', label: 'Livro', C: Book },
  { name: 'book-heart', label: 'Livro com coração', C: BookHeart }, { name: 'layers', label: 'Coleções', C: Layers }, { name: 'library-big', label: 'Coleção de livros', C: LibraryBig }, { name: 'notebook-pen', label: 'Caderno', C: NotebookPen }, { name: 'lightbulb', label: 'Lâmpada', C: Lightbulb }, { name: 'brain', label: 'Mente', C: Brain },
  { name: 'brush', label: 'Pincel', C: Brush }, { name: 'scissors', label: 'Tesoura', C: Scissors }, { name: 'shirt', label: 'Roupa', C: Shirt }, { name: 'music', label: 'Música', C: Music },
  { name: 'headphones', label: 'Fones', C: Headphones }, { name: 'camera', label: 'Câmera', C: Camera }, { name: 'film', label: 'Filme', C: Film }, { name: 'tv', label: 'TV', C: Tv },
  { name: 'popcorn', label: 'Pipoca', C: Popcorn }, { name: 'ticket', label: 'Ingresso', C: Ticket }, { name: 'gamepad', label: 'Videogame', C: Gamepad2 }, { name: 'cat', label: 'Gato', C: Cat },
  { name: 'dog', label: 'Cachorro', C: Dog }, { name: 'paw-print', label: 'Patinha', C: PawPrint }, { name: 'baby', label: 'Bebê', C: Baby }, { name: 'hand-heart', label: 'Mão com coração', C: HandHeart },
  { name: 'smile', label: 'Sorriso', C: Smile }, { name: 'hourglass', label: 'Ampulheta', C: Hourglass }, { name: 'clock', label: 'Relógio', C: Clock }, { name: 'lock', label: 'Cadeado', C: Lock },
  { name: 'shield', label: 'Escudo', C: Shield },
]

/** Todos os ícones que dá para escolher, cada um com o seu grupo no seletor. */
export const ICON_LIBRARY: { name: string; label: string; C: IconComponent; group: IconGroup }[] = [
  ...BASE_ICONS.map((i) => ({ ...i, group: OLD_ICON_GROUP[i.name] ?? ('Básicos' as const) })),
  ...MORE_ICONS,
  ...DRAWN_ICONS,
]
export { ICON_GROUPS } from './moreIcons'

/** Nomes usados em outras partes do app (status, avisos) e nomes antigos. */
const OTHER: Record<string, IconComponent> = {
  circle: Circle, 'circle-check': CircleCheck, 'circle-dashed': CircleDashed, 'circle-help': CircleHelp, 'circle-pause': CirclePause, 'circle-slash': CircleSlash,
  'triangle-alert': TriangleAlert, 'layout-dashboard': LayoutDashboard, 'list-todo': ListTodo,
}

const ICONS: Record<string, IconComponent> = { ...OTHER, ...Object.fromEntries(ICON_LIBRARY.map((i) => [i.name, i.C])) }
export const hasIcon = (name: string) => name in ICONS || isGalleryIcon(name)

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  // imagem ou GIF da galeria dela (22/12): `img:<id>`
  if (isGalleryIcon(name)) return <GalleryImg value={name} className={props.className} />
  const C = ICONS[name] ?? Circle
  return <C aria-hidden="true" strokeWidth={1.75} {...props} />
}

/** Ícone duotom: círculo tingido + traço, na cor dada (pilar ou malva da paleta). */
export function DuoIcon({ name, color = 'var(--v-brand)', className, size = 'md' }: { name: string; color?: string; className?: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={cn('duo-icon', `is-${size}`, className)} style={{ '--c': color } as CSSProperties} aria-hidden="true">
      <Icon name={name} strokeWidth={1.7} />
    </span>
  )
}
