import { Archive, BookOpen, Compass, FlaskConical, History, LayoutDashboard, Shirt, Sparkles, UserRound, type LucideIcon } from 'lucide-react'
import type { VisualPart } from './search'

/** As 9 partes da Identidade Visual (cartões no início e abas no topo). */
export const PARTS: { key: VisualPart; label: string; short: string; icon: LucideIcon; color: string; text: string }[] = [
  { key: 'inicio', label: 'Meu universo visual', short: 'Início', icon: Sparkles, color: '#a8336a', text: 'O resumo de tudo, hipóteses e atalhos.' },
  { key: 'jornada', label: 'Jornada de descoberta', short: 'Jornada', icon: Compass, color: '#e07a5f', text: 'Etapas que ensinam e perguntam, no seu ritmo.' },
  { key: 'sobre', label: 'Sobre mim', short: 'Sobre mim', icon: UserRound, color: '#d1679a', text: 'Coloração, corpo e mais: aprender a escolher.' },
  { key: 'biblioteca', label: 'Biblioteca estética', short: 'Biblioteca', icon: BookOpen, color: '#6a4c93', text: 'Estilos, vocabulário, Atlas de cores e paletas.' },
  { key: 'laboratorio', label: 'Laboratório', short: 'Laboratório', icon: FlaskConical, color: '#2a9d8f', text: 'Monte combinações e faça testes visuais.' },
  { key: 'estilo', label: 'Meu estilo', short: 'Meu estilo', icon: Shirt, color: '#c9a227', text: 'Perfil, estilo atual e estilo desejado.' },
  { key: 'arquivo', label: 'Arquivo visual', short: 'Arquivo', icon: Archive, color: '#5b7a99', text: 'Suas referências e o seu universo estético.' },
  { key: 'paineis', label: 'Painéis de inspiração', short: 'Painéis', icon: LayoutDashboard, color: '#b5838d', text: 'Modelos e editor livre, com PNG e PDF.' },
  { key: 'evolucao', label: 'Minha evolução', short: 'Evolução', icon: History, color: '#1f3a5f', text: 'Retratos de cada momento e comparações.' },
]

