import { defineConfig, devices } from '@playwright/test'

/**
 * Dois servidores de teste:
 *  - 4173: modo local temporário (sem Supabase) — testes de interface em 3 tamanhos de tela.
 *  - 4174: Supabase real — só sobe quando há uma conta de TESTE em
 *    VIDARI_TEST_EMAIL / VIDARI_TEST_PASSWORD (nunca gravadas em arquivo).
 */
const withSupabase = Boolean(process.env.VIDARI_TEST_EMAIL && process.env.VIDARI_TEST_PASSWORD)

const localServer = {
  // variáveis vazias têm prioridade sobre o .env.local → app em modo local
  command: 'VITE_SUPABASE_URL= VITE_SUPABASE_PUBLISHABLE_KEY= npx vite build --outDir dist-e2e-local && npx vite preview --outDir dist-e2e-local --port 4173 --strictPort',
  port: 4173,
  reuseExistingServer: false,
  timeout: 120_000,
}
const supabaseServer = {
  command: 'npx vite build --outDir dist-e2e-supabase && npx vite preview --outDir dist-e2e-supabase --port 4174 --strictPort',
  port: 4174,
  reuseExistingServer: false,
  timeout: 120_000,
}

// o menu começa escondido (29/12); nos testes que passam por ele, vem com o alfinete. O jeito de fábrica está em livros-2912.
const local = { baseURL: 'http://localhost:4173', storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'vidari:ui', value: JSON.stringify({ state: { menuPinned: true }, version: 0 }) }] }] } }

export default defineConfig({
  testDir: './e2e',
  use: { trace: 'off' },
  webServer: withSupabase ? [localServer, supabaseServer] : [localServer],
  projects: [
    { name: 'computador', testIgnore: /supabase/, use: { ...local, viewport: { width: 1440, height: 900 } } },
    { name: 'tablet', testIgnore: /supabase/, use: { ...local, viewport: { width: 900, height: 1180 } } },
    { name: 'celular', testIgnore: /supabase/, use: { ...local, ...devices['Pixel 7'] } },
    { name: 'supabase', testMatch: /supabase/, use: { baseURL: 'http://localhost:4174', viewport: { width: 1440, height: 900 } } },
  ],
})
