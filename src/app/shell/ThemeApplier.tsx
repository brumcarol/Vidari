import { useLayoutEffect } from 'react'
import { useResolvedTokens } from '@/design-system/theme/hooks'
import { applyTokens } from '@/design-system/theme/engine'
import { ensureFontLoaded } from '@/design-system/tokens/fonts'

/**
 * Aplica a aparência da página atual (padrão → global → página → prévia)
 * no <html>, para valer também em menus, diálogos e a barra do celular.
 */
export function ThemeApplier({ pageKey }: { pageKey: string | null }) {
  const tokens = useResolvedTokens(pageKey)
  useLayoutEffect(() => {
    const display = tokens['font.display']
    const body = tokens['font.body']
    if (display) void ensureFontLoaded(display)
    if (body) void ensureFontLoaded(body)
    applyTokens(document.documentElement, tokens)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tokens['color.bg'] ?? '#f4eef3')
  }, [tokens])
  return null
}
