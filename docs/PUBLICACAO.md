# Publicação

## Como funciona

| Onde | O que é |
|---|---|
| GitHub (`main`) | versão oficial do código |
| GitHub Actions (`.github/workflows/verificacao.yml`) | verifica tipos, padrões, testes unitários e testes de interface em toda mudança |
| Vercel — Produção | o app que você usa, publicado automaticamente a cada atualização da `main` |
| Vercel — Prévia | cada proposta de mudança (pull request) ganha um endereço próprio para testar antes de ir para a `main` |
| Supabase | os seus dados; é o mesmo banco para produção e prévias |

Fluxo: ramo novo → pull request → verificação + endereço de prévia → você testa → mescla na `main` → produção atualiza sozinha.

## Configuração (`vercel.json`)

- Todas as rotas do app caem em `index.html` (navegação no navegador).
- Cabeçalhos de segurança: CSP (só permite código do próprio app e conexão com o Supabase), bloqueio de exibição dentro de outros sites, HSTS, sem câmera/microfone/localização.
- Arquivos com hash (`/assets`) ficam em cache por 1 ano; `sw.js`, `index.html` e o manifest nunca ficam presos em cache, para as atualizações chegarem.

Para conferir os cabeçalhos localmente: `node scripts/serve-like-vercel.mjs dist 4180`.

## Variáveis de ambiente na Vercel

Somente as públicas: `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`. Nunca a chave secreta.
