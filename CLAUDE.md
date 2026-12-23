# VIDARI — regras de trabalho

App pessoal de organização da vida (PWA). Leia antes de começar:
- `docs/PROXIMAS-PARTES.md`: o que falta fazer, já aprovado.
- `docs/DECISOES.md` e `docs/CHANGELOG.md`: decisões e histórico.
- `docs/ARQUITETURA.md`, `docs/SUPABASE.md`, `docs/PUBLICACAO.md`.

## Como falar com a usuária
- Sempre em português do Brasil, simples e direto. Ela não é programadora.
- Em plataformas externas (Supabase, Vercel, GitHub), explicar exatamente onde clicar.
- Um passo de cada vez.

## Processo
- Antes de criar ou mudar uma página, mostrar uma prévia visual (artefato) e esperar a aprovação. O que está em `docs/PROXIMAS-PARTES.md` já foi aprovado.
- Depois: implementar, testar (`npx tsc -b`, `npx eslint src e2e`, `npx vitest run`, `npx playwright test --trace off` nos 3 tamanhos, só os testes das partes que mudaram, a pedido dela em 23/12) e publicar direto na `main`. A `main` publica na Vercel (https://vidari-sigma.vercel.app).
- Migração SQL nova: validar no Postgres local, mandar o SQL para ela rodar no Supabase (SQL Editor) e só fazer o push depois que ela confirmar "Success".
- Qualidade acima de velocidade. Verificar a estrutura que já existe antes de mudar.
- Não inventar funcionalidades nem descartar pedidos sem perguntar. Não mexer em páginas fora do escopo sem explicar.
- Atualizar CHANGELOG e DECISOES a cada entrega. (A página Guia saiu em 22/12, a pedido dela.)
- Formatação: o projeto não tem config do Prettier. Não rode `prettier --write` com o padrão (ele troca aspas e põe ponto e vírgula). Estilo: sem ponto e vírgula, aspas simples, linhas longas (~200).

## Segurança e dados
- Nunca pedir nem aceitar a senha dela, a senha do banco ou a chave secret/service_role. Só a chave pública (publishable).
- `.env.local` nunca vai para o Git. Nada de dados pessoais ou senhas no código.
- O Cofre deve usar criptografia de verdade, sem guardar senhas em texto puro.
- Nunca criar dados fictícios como se fossem dela. Exemplos só no modo local e marcados "(exemplo)".
