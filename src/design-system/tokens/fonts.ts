/**
 * Fontes disponíveis para personalização. Todas são hospedadas junto com o
 * app (sem depender de serviços externos) e carregadas sob demanda.
 * `role` separa as listas: fontes para títulos e fontes para textos.
 */
export interface FontOption {
  id: string
  label: string
  kind: 'serif' | 'sans' | 'display'
  role: 'title' | 'text'
  /** caligrafia: bonita só em títulos grandes */
  script?: boolean
  stack: string
  load: () => Promise<unknown>
}

// "Vidari Flags" logo depois da fonte escolhida: o Windows não desenha as bandeiras dos países (mostra duas letras)
const SERIF = '"Vidari Flags", Georgia, serif'
const SANS = '"Vidari Flags", system-ui, sans-serif'

export const FONT_OPTIONS: FontOption[] = [
  // ---- para títulos ----
  { id: 'cormorant', label: 'Cormorant Garamond', kind: 'serif', role: 'title', stack: `"Cormorant Garamond", ${SERIF}`, load: () => Promise.all([import('@fontsource/cormorant-garamond/500.css'), import('@fontsource/cormorant-garamond/600.css'), import('@fontsource/cormorant-garamond/700.css')]) },
  { id: 'eb-garamond', label: 'EB Garamond', kind: 'serif', role: 'title', stack: `"EB Garamond Variable", ${SERIF}`, load: () => import('@fontsource-variable/eb-garamond') },
  { id: 'libre-baskerville', label: 'Libre Baskerville', kind: 'serif', role: 'title', stack: `"Libre Baskerville", ${SERIF}`, load: () => Promise.all([import('@fontsource/libre-baskerville/400.css'), import('@fontsource/libre-baskerville/700.css')]) },
  { id: 'crimson-pro', label: 'Crimson Pro', kind: 'serif', role: 'title', stack: `"Crimson Pro Variable", ${SERIF}`, load: () => import('@fontsource-variable/crimson-pro') },
  { id: 'spectral', label: 'Spectral', kind: 'serif', role: 'title', stack: `Spectral, ${SERIF}`, load: () => Promise.all([import('@fontsource/spectral/400.css'), import('@fontsource/spectral/500.css'), import('@/styles/spectral-soft.css')]) },
  { id: 'marcellus', label: 'Marcellus', kind: 'display', role: 'title', stack: `Marcellus, ${SERIF}`, load: () => import('@fontsource/marcellus/400.css') },
  { id: 'dm-serif-display', label: 'DM Serif Display', kind: 'display', role: 'title', stack: `"DM Serif Display", ${SERIF}`, load: () => import('@fontsource/dm-serif-display/400.css') },
  { id: 'prata', label: 'Prata', kind: 'display', role: 'title', stack: `Prata, ${SERIF}`, load: () => import('@fontsource/prata/400.css') },
  { id: 'gilda-display', label: 'Gilda Display', kind: 'display', role: 'title', stack: `"Gilda Display", ${SERIF}`, load: () => import('@fontsource/gilda-display/400.css') },
  { id: 'cardo', label: 'Cardo', kind: 'serif', role: 'title', stack: `Cardo, ${SERIF}`, load: () => Promise.all([import('@fontsource/cardo/400.css'), import('@fontsource/cardo/700.css')]) },
  { id: 'bellefair', label: 'Bellefair', kind: 'display', role: 'title', stack: `Bellefair, ${SERIF}`, load: () => import('@fontsource/bellefair/400.css') },
  { id: 'petrona', label: 'Petrona', kind: 'serif', role: 'title', stack: `"Petrona Variable", ${SERIF}`, load: () => import('@fontsource-variable/petrona') },
  { id: 'old-standard-tt', label: 'Old Standard TT', kind: 'serif', role: 'title', stack: `"Old Standard TT", ${SERIF}`, load: () => Promise.all([import('@fontsource/old-standard-tt/400.css'), import('@fontsource/old-standard-tt/700.css')]) },
  { id: 'noto-serif-display', label: 'Noto Serif Display', kind: 'display', role: 'title', stack: `"Noto Serif Display Variable", ${SERIF}`, load: () => import('@fontsource-variable/noto-serif-display') },
  { id: 'fraunces', label: 'Fraunces', kind: 'serif', role: 'title', stack: `"Fraunces Variable", ${SERIF}`, load: () => import('@fontsource-variable/fraunces') },
  { id: 'playfair', label: 'Playfair Display', kind: 'serif', role: 'title', stack: `"Playfair Display Variable", ${SERIF}`, load: () => import('@fontsource-variable/playfair-display') },
  { id: 'lora', label: 'Lora', kind: 'serif', role: 'title', stack: `"Lora Variable", ${SERIF}`, load: () => import('@fontsource-variable/lora') },
  { id: 'cinzel', label: 'Cinzel', kind: 'display', role: 'title', stack: `Cinzel, ${SERIF}`, load: () => Promise.all([import('@fontsource/cinzel/500.css'), import('@fontsource/cinzel/600.css')]) },
  // novas (03/12/2026): mágicas, antigas e de caligrafia
  { id: 'cinzel-decorative', label: 'Cinzel Decorative', kind: 'display', role: 'title', stack: `"Cinzel Decorative", ${SERIF}`, load: () => Promise.all([import('@fontsource/cinzel-decorative/400.css'), import('@fontsource/cinzel-decorative/700.css')]) },
  { id: 'italiana', label: 'Italiana', kind: 'display', role: 'title', stack: `"Italiana", ${SERIF}`, load: () => import('@fontsource/italiana/400.css') },
  { id: 'forum', label: 'Forum', kind: 'display', role: 'title', stack: `"Forum", ${SERIF}`, load: () => import('@fontsource/forum/400.css') },
  { id: 'uncial-antiqua', label: 'Uncial Antiqua', kind: 'display', role: 'title', stack: `"Uncial Antiqua", ${SERIF}`, load: () => import('@fontsource/uncial-antiqua/400.css') },
  { id: 'im-fell-english', label: 'IM Fell English', kind: 'serif', role: 'title', stack: `"IM Fell English", ${SERIF}`, load: () => import('@fontsource/im-fell-english/400.css') },
  { id: 'pinyon-script', label: 'Pinyon Script', kind: 'display', role: 'title', script: true, stack: `"Pinyon Script", ${SERIF}`, load: () => import('@fontsource/pinyon-script/400.css') },
  { id: 'great-vibes', label: 'Great Vibes', kind: 'display', role: 'title', script: true, stack: `"Great Vibes", ${SERIF}`, load: () => import('@fontsource/great-vibes/400.css') },
  { id: 'cormorant-upright', label: 'Cormorant Upright', kind: 'serif', role: 'title', stack: `"Cormorant Upright", ${SERIF}`, load: () => Promise.all([import('@fontsource/cormorant-upright/500.css'), import('@fontsource/cormorant-upright/600.css'), import('@fontsource/cormorant-upright/700.css')]) },
  { id: 'philosopher', label: 'Philosopher', kind: 'display', role: 'title', stack: `"Philosopher", ${SERIF}`, load: () => Promise.all([import('@fontsource/philosopher/400.css'), import('@fontsource/philosopher/700.css')]) },
  { id: 'yeseva-one', label: 'Yeseva One', kind: 'display', role: 'title', stack: `"Yeseva One", ${SERIF}`, load: () => import('@fontsource/yeseva-one/400.css') },
  { id: 'almendra', label: 'Almendra', kind: 'serif', role: 'title', stack: `"Almendra", ${SERIF}`, load: () => Promise.all([import('@fontsource/almendra/400.css'), import('@fontsource/almendra/700.css')]) },
  { id: 'alice', label: 'Alice', kind: 'serif', role: 'title', stack: `"Alice", ${SERIF}`, load: () => import('@fontsource/alice/400.css') },
  { id: 'tangerine', label: 'Tangerine', kind: 'display', role: 'title', script: true, stack: `"Tangerine", ${SERIF}`, load: () => Promise.all([import('@fontsource/tangerine/400.css'), import('@fontsource/tangerine/700.css')]) },
  { id: 'marcellus-sc', label: 'Marcellus SC', kind: 'display', role: 'title', stack: `"Marcellus SC", ${SERIF}`, load: () => import('@fontsource/marcellus-sc/400.css') },
  { id: 'rozha-one', label: 'Rozha One', kind: 'display', role: 'title', stack: `"Rozha One", ${SERIF}`, load: () => import('@fontsource/rozha-one/400.css') },
  { id: 'sorts-mill-goudy', label: 'Sorts Mill Goudy', kind: 'serif', role: 'title', stack: `"Sorts Mill Goudy", ${SERIF}`, load: () => import('@fontsource/sorts-mill-goudy/400.css') },

  // ---- para textos ----
  { id: 'manrope', label: 'Manrope', kind: 'sans', role: 'text', stack: `"Manrope Variable", ${SANS}`, load: () => import('@fontsource-variable/manrope') },
  { id: 'jost', label: 'Jost', kind: 'sans', role: 'text', stack: `"Jost Variable", ${SANS}`, load: () => import('@fontsource-variable/jost') },
  { id: 'dm-sans', label: 'DM Sans', kind: 'sans', role: 'text', stack: `"DM Sans Variable", ${SANS}`, load: () => import('@fontsource-variable/dm-sans') },
  { id: 'lexend', label: 'Lexend', kind: 'sans', role: 'text', stack: `"Lexend Variable", ${SANS}`, load: () => import('@fontsource-variable/lexend') },
  { id: 'nunito', label: 'Nunito', kind: 'sans', role: 'text', stack: `"Nunito Variable", ${SANS}`, load: () => import('@fontsource-variable/nunito') },
  { id: 'work-sans', label: 'Work Sans', kind: 'sans', role: 'text', stack: `"Work Sans Variable", ${SANS}`, load: () => import('@fontsource-variable/work-sans') },
  { id: 'source-sans-3', label: 'Source Sans 3', kind: 'sans', role: 'text', stack: `"Source Sans 3 Variable", ${SANS}`, load: () => import('@fontsource-variable/source-sans-3') },
  { id: 'figtree', label: 'Figtree', kind: 'sans', role: 'text', stack: `"Figtree Variable", ${SANS}`, load: () => import('@fontsource-variable/figtree') },
  { id: 'karla', label: 'Karla', kind: 'sans', role: 'text', stack: `"Karla Variable", ${SANS}`, load: () => import('@fontsource-variable/karla') },
  { id: 'mulish', label: 'Mulish', kind: 'sans', role: 'text', stack: `"Mulish Variable", ${SANS}`, load: () => import('@fontsource-variable/mulish') },
  { id: 'outfit', label: 'Outfit', kind: 'sans', role: 'text', stack: `"Outfit Variable", ${SANS}`, load: () => import('@fontsource-variable/outfit') },
  { id: 'plus-jakarta-sans', label: 'Plus Jakarta Sans', kind: 'sans', role: 'text', stack: `"Plus Jakarta Sans Variable", ${SANS}`, load: () => import('@fontsource-variable/plus-jakarta-sans') },
  { id: 'rubik', label: 'Rubik', kind: 'sans', role: 'text', stack: `"Rubik Variable", ${SANS}`, load: () => import('@fontsource-variable/rubik') },
  { id: 'open-sans', label: 'Open Sans', kind: 'sans', role: 'text', stack: `"Open Sans Variable", ${SANS}`, load: () => import('@fontsource-variable/open-sans') },
  { id: 'inter', label: 'Inter', kind: 'sans', role: 'text', stack: `"Inter Variable", ${SANS}`, load: () => import('@fontsource-variable/inter') },
  { id: 'nunito-sans', label: 'Nunito Sans', kind: 'sans', role: 'text', stack: `"Nunito Sans Variable", ${SANS}`, load: () => import('@fontsource-variable/nunito-sans') },
  // novas (03/12/2026)
  { id: 'quicksand', label: 'Quicksand', kind: 'sans', role: 'text', stack: `"Quicksand Variable", ${SANS}`, load: () => import('@fontsource-variable/quicksand') },
  { id: 'raleway', label: 'Raleway', kind: 'sans', role: 'text', stack: `"Raleway Variable", ${SANS}`, load: () => import('@fontsource-variable/raleway') },
  { id: 'poppins', label: 'Poppins', kind: 'sans', role: 'text', stack: `"Poppins", ${SANS}`, load: () => Promise.all([import('@fontsource/poppins/400.css'), import('@fontsource/poppins/500.css'), import('@fontsource/poppins/600.css'), import('@fontsource/poppins/700.css')]) },
  { id: 'josefin-sans', label: 'Josefin Sans', kind: 'sans', role: 'text', stack: `"Josefin Sans Variable", ${SANS}`, load: () => import('@fontsource-variable/josefin-sans') },
  { id: 'comfortaa', label: 'Comfortaa', kind: 'sans', role: 'text', stack: `"Comfortaa Variable", ${SANS}`, load: () => import('@fontsource-variable/comfortaa') },
  { id: 'lato', label: 'Lato', kind: 'sans', role: 'text', stack: `"Lato", ${SANS}`, load: () => Promise.all([import('@fontsource/lato/400.css'), import('@fontsource/lato/700.css')]) },
  { id: 'montserrat', label: 'Montserrat', kind: 'sans', role: 'text', stack: `"Montserrat Variable", ${SANS}`, load: () => import('@fontsource-variable/montserrat') },
  { id: 'sora', label: 'Sora', kind: 'sans', role: 'text', stack: `"Sora Variable", ${SANS}`, load: () => import('@fontsource-variable/sora') },
  { id: 'urbanist', label: 'Urbanist', kind: 'sans', role: 'text', stack: `"Urbanist Variable", ${SANS}`, load: () => import('@fontsource-variable/urbanist') },
  { id: 'albert-sans', label: 'Albert Sans', kind: 'sans', role: 'text', stack: `"Albert Sans Variable", ${SANS}`, load: () => import('@fontsource-variable/albert-sans') },
  { id: 'cabin', label: 'Cabin', kind: 'sans', role: 'text', stack: `"Cabin Variable", ${SANS}`, load: () => import('@fontsource-variable/cabin') },
  { id: 'alegreya-sans', label: 'Alegreya Sans', kind: 'sans', role: 'text', stack: `"Alegreya Sans", ${SANS}`, load: () => Promise.all([import('@fontsource/alegreya-sans/400.css'), import('@fontsource/alegreya-sans/500.css'), import('@fontsource/alegreya-sans/700.css')]) },
  { id: 'system', label: 'Fonte do sistema', kind: 'sans', role: 'text', stack: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', load: async () => undefined },
]

/** Lista para um seletor: as fontes daquele papel e, se for outra, a fonte escolhida hoje. */
export function fontChoices(role: FontOption['role'], current?: string) {
  return FONT_OPTIONS.filter((f) => f.role === role || f.id === current).map((f) => ({ value: f.id, label: f.script ? `${f.label} (caligrafia, só títulos grandes)` : f.label }))
}

const loaded = new Set<string>()
export function fontById(id: string): FontOption {
  return FONT_OPTIONS.find((f) => f.id === id) ?? FONT_OPTIONS.find((f) => f.id === 'manrope')!
}
export async function ensureFontLoaded(id: string) {
  if (loaded.has(id)) return
  loaded.add(id)
  // caligrafia vem com a fonte de apoio dos títulos pequenos
  if (fontById(id).script) void ensureFontLoaded('cormorant')
  try {
    await fontById(id).load()
  } catch {
    loaded.delete(id)
  }
}
