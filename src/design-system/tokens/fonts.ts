/**
 * Fontes disponíveis para personalização. Todas são hospedadas junto com o
 * app (sem depender de serviços externos) e carregadas sob demanda.
 */
export interface FontOption {
  id: string
  label: string
  kind: 'serif' | 'sans' | 'display'
  stack: string
  load: () => Promise<unknown>
}

export const FONT_OPTIONS: FontOption[] = [
  { id: 'cormorant', label: 'Cormorant Garamond', kind: 'serif', stack: '"Cormorant Garamond", Georgia, serif', load: () => Promise.all([import('@fontsource/cormorant-garamond/500.css'), import('@fontsource/cormorant-garamond/600.css'), import('@fontsource/cormorant-garamond/700.css')]) },
  { id: 'manrope', label: 'Manrope', kind: 'sans', stack: '"Manrope Variable", system-ui, sans-serif', load: () => import('@fontsource-variable/manrope') },
  { id: 'fraunces', label: 'Fraunces', kind: 'serif', stack: '"Fraunces Variable", Georgia, serif', load: () => import('@fontsource-variable/fraunces') },
  { id: 'playfair', label: 'Playfair Display', kind: 'serif', stack: '"Playfair Display Variable", Georgia, serif', load: () => import('@fontsource-variable/playfair-display') },
  { id: 'lora', label: 'Lora', kind: 'serif', stack: '"Lora Variable", Georgia, serif', load: () => import('@fontsource-variable/lora') },
  { id: 'cinzel', label: 'Cinzel', kind: 'display', stack: 'Cinzel, Georgia, serif', load: () => Promise.all([import('@fontsource/cinzel/500.css'), import('@fontsource/cinzel/600.css')]) },
  { id: 'inter', label: 'Inter', kind: 'sans', stack: '"Inter Variable", system-ui, sans-serif', load: () => import('@fontsource-variable/inter') },
  { id: 'nunito-sans', label: 'Nunito Sans', kind: 'sans', stack: '"Nunito Sans Variable", system-ui, sans-serif', load: () => import('@fontsource-variable/nunito-sans') },
  { id: 'system', label: 'Fonte do sistema', kind: 'sans', stack: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', load: async () => undefined },
]

const loaded = new Set<string>()
export function fontById(id: string): FontOption {
  return FONT_OPTIONS.find((f) => f.id === id) ?? FONT_OPTIONS[1]!
}
export async function ensureFontLoaded(id: string) {
  if (loaded.has(id)) return
  loaded.add(id)
  try {
    await fontById(id).load()
  } catch {
    loaded.delete(id)
  }
}
