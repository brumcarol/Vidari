# Histórico

## Etapa A — Análise e planejamento ✔
Arquitetura, tecnologias, banco, integração, personalização, color code, visualizações, responsividade e PWA aprovados.

## Prancha visual ✔
Tema claro, Cormorant Garamond + Manrope, malva como cor principal, Beleza em framboesa, Espiritualidade em orquídea, Pendente × Atrasado bem distintos, cinco pilares, ornamentos abundantes.

## Etapa B — Fundação ✔
- Projeto React + TypeScript + Vite, Tailwind v4, TanStack Router/Query, Zustand, Zod.
- Camada de dados com adaptador Supabase e modo local temporário; migração SQL com RLS.
- Design system: tokens, componentes, ícones e ornamentos.
- Motor de aparência em camadas com editor, prévia, paletas, escopos e proteção de exceções.
- Menu lateral (expandido/recolhido), trilho no tablet, barra inferior + menu no celular.
- Dashboard com 9 blocos conectados aos dados reais e organização de blocos.
- Infraestrutura do sistema de visualizações (Lista e Tabela).
- Configurações (Aparência, Região, Dados, Sobre), Guia, Ajuda, Cofre (reservado), login.
- PWA (manifest, ícones, service worker, aviso de atualização).
- Testes: 21 unitários/integração + 12 ponta a ponta (computador, tablet, celular).

## Etapa C — Preparação das páginas ✔
Rotas e cabeçalhos para todas as páginas do menu, com páginas provisórias e personalização por página.

## Etapa 1 — Supabase (em andamento)
- Projeto Supabase criado; migração com 11 tabelas, RLS em todas, acesso anônimo bloqueado, cadastro público desativado.
- App conectado com a chave pública (publishable); chave guardada só em `.env.local` (fora do Git).
- Salvamento automático: fila de gravação, indicador Salvando/Salvo/Sem conexão/Não salvo, reenvio automático, aviso ao fechar com pendências.
- Sincronização entre aparelhos em tempo real.
- Proteção contra exclusão: Desfazer, Lixeira de 30 dias, confirmação na exclusão definitiva.
- Sair da conta em Configurações › Dados e conta.
- Testes: 29 unitários/integração + 12 ponta a ponta; teste real contra o Supabase (`e2e/supabase.spec.ts`) aprovado com conta de teste: login, salvar, recarregar, sincronizar entre dois aparelhos, queda de internet e aparência.

