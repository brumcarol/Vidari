import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/700.css'
import '@fontsource-variable/manrope'
import '@fontsource/spectral/400.css'
import '@fontsource/spectral/500.css'
import './styles/spectral-soft.css'
import './styles/index.css'
import { applyTokens } from '@/design-system/theme/engine'
import { DEFAULT_TOKENS } from '@/design-system/tokens/definitions'
import './views/builtin'
import { App } from './app/App'
import { enterNewVersion } from './app/enter-new-version'

// Aplica a aparência padrão antes do primeiro desenho, evitando “piscar” sem estilo.
applyTokens(document.documentElement, DEFAULT_TOKENS)

void enterNewVersion().then((reloading) => {
  if (reloading) return
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
