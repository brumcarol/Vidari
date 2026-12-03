# VIDARI

Sistema pessoal de organização da vida: dashboard, calendário, hábitos, pendências, metas, interesses e os pilares da vida, com identidade mística, feminina e sofisticada.

## Começando

```bash
npm install
npm run dev        # http://localhost:5173
```

Sem o Supabase configurado, o app roda no **modo local temporário** (dados só no navegador, com aviso no topo). Para conectar, veja [`docs/SUPABASE.md`](docs/SUPABASE.md).

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | verificação de tipos + build de produção (com PWA) |
| `npm run preview` | serve o build localmente |
| `npm test` | testes unitários e de integração (Vitest) |
| `npm run e2e` | testes de ponta a ponta em computador, tablet e celular (Playwright) |
| `npm run lint` | ESLint |
| `npm run icons` | regenera os ícones do PWA |

## Documentação

- [Arquitetura](docs/ARQUITETURA.md)
- [Decisões técnicas](docs/DECISOES.md)
- [Identidade visual](docs/IDENTIDADE-VISUAL.md)
- [Conectar o Supabase](docs/SUPABASE.md)
- [Histórico de etapas](docs/CHANGELOG.md)
