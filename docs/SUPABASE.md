# Conectar o Supabase (etapa futura, guiada)

O VIDARI já está pronto para o Supabase. Quando for a hora:

1. Crie uma conta e um projeto em supabase.com (região São Paulo, se disponível).
2. Em **SQL Editor**, execute as migrações em ordem, uma vez cada:
   - `supabase/migrations/20261203000000_fundacao.sql`
   - `supabase/migrations/20261204000000_dashboard.sql` (rotina espiritual e conclusões da rotina, conexões espirituais, tipos de conexão, paletas próprias)
   - `supabase/migrations/20261205000000_eventos_visoes.sql` (compromissos que se repetem e visões do Calendário)
   - `supabase/migrations/20261206000000_calendario_pendencias_habitos.sql` (prioridade, repetição e visões das tarefas, conclusão das tarefas repetidas, frequência dos hábitos)
   - `supabase/migrations/20261207000000_rotina_excecoes.sql` (frequência da rotina, "só este dia", check dos compromissos)
   - `supabase/migrations/20261208000000_ornamentos.sql` (ornamentos enviados por você)
   - `supabase/migrations/20261209000000_mini_rotinas.sql` (mini rotinas, passos da rotina e passos feitos em cada dia)
   - `supabase/migrations/20261210000000_novas_paginas.sql` (Casa: cômodos, tarefas e wishlist; Metas medidas; Explorar; Inspirações; Gêneros; Filmes e séries; Livros e estante; Avaliações; Hobbies; Sorteios; pasta de fotos "midia")
   - `supabase/migrations/20261218000000_sagas.sql` (sagas de livros com sinopse, links e avaliação; links dos livros). Rodada por ela em 09/12 ("Success").
3. Em **Authentication › Providers**, mantenha **Email** ativo. Desative cadastros públicos depois de criar sua conta (uso individual).
4. Em **Authentication › Users**, crie seu usuário.
5. Em **Project Settings › API Keys**, copie a *Project URL* e a chave pública **publishable** (`sb_publishable_…`; em projetos antigos, *anon public*).
6. Crie `.env.local` (nunca versionado) a partir de `.env.example` e preencha os dois valores. Na hospedagem, cadastre as mesmas variáveis no painel.
7. Reinicie o app: o aviso de “modo local” some e a tela de login aparece.

A chave *publishable* é pública por natureza; a proteção vem do Row Level Security, ativado em todas as tabelas, e visitantes sem login não têm permissão em nenhuma tabela. **Nunca** use a chave *secret* / *service_role* no app (o VIDARI se recusa a iniciar se detectar uma).

A migração roda numa transação: se algo falhar, nada é criado e ela pode ser executada de novo.

## Avisos no celular (28/12)
1. Rodar `supabase/migrations/20270113000000_central.sql` e `20270114000000_avisos_permissoes.sql` (a função usa o papel `service_role`, que não ganha mais permissão sozinho nas tabelas novas).
2. **Edge Functions › Deploy a new function › Via Editor**: nome `avisos`, conteúdo de `supabase/functions/avisos/index.ts`. Nas configurações da função, desligar a verificação de JWT (o agendamento chama sem login; a função só entrega o que já venceu e o teste confere a sessão por conta própria).
3. Agendar pelo SQL Editor (trocar `PROJETO` pela referência do projeto; rodar de novo só atualiza):
   ```sql
   create extension if not exists pg_cron;
   create extension if not exists pg_net;
   select cron.schedule('vidari-avisos', '*/5 * * * *', $$ select net.http_post(url := 'https://PROJETO.supabase.co/functions/v1/avisos', headers := '{"Content-Type":"application/json"}'::jsonb, body := '{"acao":"tocar"}'::jsonb) $$);
   ```
4. Em cada aparelho (celular, tablet e PC), com o app instalado: Configurações › Avisos no celular › Ligar neste aparelho › Mandar um teste.
Nenhuma chave é digitada ou copiada: a função usa as internas do Supabase.
