import {
  BookMarked, BookOpen, Calendar, Circle, CircleCheck, CircleDashed, CircleHelp, CirclePause, CircleSlash,
  Clapperboard, Compass, Feather, Gift, HeartPulse, House, Inbox, KeyRound, LayoutDashboard, Library, ListTodo,
  MoonStar, Palette, Repeat, Settings, ShoppingBasket, Sparkles, Sun, Sunrise, Tags, Target, TriangleAlert, Wallet,
  type LucideIcon, type LucideProps,
} from 'lucide-react'

/** Ícones referenciados por nome (para que configurações e banco guardem apenas strings). */
const ICONS: Record<string, LucideIcon> = {
  'book-marked': BookMarked, 'book-open': BookOpen, calendar: Calendar, circle: Circle, 'circle-check': CircleCheck,
  'circle-dashed': CircleDashed, 'circle-help': CircleHelp, 'circle-pause': CirclePause, 'circle-slash': CircleSlash,
  clapperboard: Clapperboard, compass: Compass, feather: Feather, gift: Gift, 'heart-pulse': HeartPulse, house: House,
  inbox: Inbox, 'key-round': KeyRound, 'layout-dashboard': LayoutDashboard, library: Library, 'list-todo': ListTodo,
  'moon-star': MoonStar, palette: Palette, repeat: Repeat, settings: Settings, 'shopping-basket': ShoppingBasket,
  sparkles: Sparkles, sun: Sun, sunrise: Sunrise, tags: Tags, target: Target, 'triangle-alert': TriangleAlert, wallet: Wallet,
}

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = ICONS[name] ?? Circle
  return <C aria-hidden="true" strokeWidth={1.75} {...props} />
}
