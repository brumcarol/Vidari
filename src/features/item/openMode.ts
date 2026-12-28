import { usePreference } from '../prefs/usePreference'

/**
 * “Ao tocar, abrir:” (22/12, prévia aprovada): cada página escolhe, no olho, se tocar numa coisa abre a
 * paginazinha (padrão), a página lateral ou direto a página grande. Guardado por endereço da página.
 */
export type OpenMode = 'mini' | 'lateral' | 'grande'
export const OPEN_MODES: { value: OpenMode; label: string }[] = [
  { value: 'mini', label: 'Paginazinha' },
  { value: 'lateral', label: 'Página lateral' },
  { value: 'grande', label: 'Página grande' },
]

/** Onde o padrão não é a paginazinha: em Artistas, a prévia aprovada abre na lateral, já com as músicas. */
const START: Record<string, OpenMode> = { '/ouvir/artistas': 'lateral' }

export function useOpenModes() {
  const pref = usePreference<{ paths: Record<string, OpenMode> }>('abrir-como', { paths: {} })
  const modeOf = (path: string): OpenMode => pref.value.paths[path] ?? START[path] ?? 'mini'
  const setMode = (path: string, mode: OpenMode) => {
    const paths = { ...pref.value.paths }
    if (mode === (START[path] ?? 'mini')) delete paths[path]
    else paths[path] = mode
    pref.save({ paths })
  }
  return { modeOf, setMode }
}
