# Conectar o Supabase (etapa futura, guiada)

O VIDARI já está pronto para o Supabase. Quando for a hora:

1. Crie uma conta e um projeto em supabase.com (região São Paulo, se disponível).
2. Em **SQL Editor**, execute `supabase/migrations/20261203000000_fundacao.sql`.
3. Em **Authentication › Providers**, mantenha **Email** ativo. Desative cadastros públicos depois de criar sua conta (uso individual).
4. Em **Authentication › Users**, crie seu usuário.
5. Em **Project Settings › API**, copie a *Project URL* e a chave *anon public*.
6. Crie `.env.local` (nunca versionado) a partir de `.env.example` e preencha os dois valores. Na hospedagem, cadastre as mesmas variáveis no painel.
7. Reinicie o app: o aviso de “modo local” some e a tela de login aparece.

A chave *anon* é pública por natureza; a proteção vem do Row Level Security, ativado em todas as tabelas. **Nunca** use a chave *service_role* no app.
