# Arquitetura do VIDARI

## Visão geral

```
Interface (React)  →  Domínio (regras)  →  Dados (hooks + cache)  →  Adaptador  →  Supabase (Postgres + RLS)
                                                                    ↘  Modo local temporário (dev)
```

Princípio central: **cada informação existe uma única vez**. Páginas, Dashboard e visualizações apenas consultam as mesmas coleções.

## Pastas

| Pasta | Conteúdo |
|---|---|
| `src/app` | inicialização, rotas, estrutura geral (menu, barra do celular, tema) |
| `src/config` | menu (fonte única de páginas), região |
| `src/design-system` | tokens, motor de aparência, componentes, ícones e ornamentos |
| `src/domain` | pilares, status, entidades (Zod) e consultas de domínio |
| `src/data` | contrato de dados, adaptadores (Supabase e local), hooks com cache |
| `src/views` | sistema de visualizações (registro, motor de filtros, Lista e Tabela) |
| `src/features` | uma pasta por página |
| `supabase/migrations` | schema SQL versionado |
| `e2e` | testes Playwright |

## Dados

- `DataAdapter` (`src/data/adapter.ts`) é o único caminho até o banco.
- `SupabaseAdapter` é o definitivo. `LocalDevAdapter` é **temporário**, usado só enquanto o Supabase não está conectado (a interface mostra aviso).
- `useCollection / useInsert / useUpdate / useRemove` (`src/data/hooks.ts`) compartilham um único cache (TanStack Query). Atualizações são otimistas e revertem em caso de erro.
- Mudanças de outros dispositivos chegam por Supabase Realtime e invalidam o cache.
- Exclusão é sempre suave (`deletedAt`).

### Entidades centrais

`tasks` (todas as tarefas, separadas por `area`), `events`, `habits`, `habit_logs`, `routine_blocks`, `goals`, `projects`, `entity_links`, `views`, `appearance_layers`, `dashboard_layouts`.

- “Atrasado” é **calculado** (`effectiveStatus`), nunca gravado.
- Datas de calendário são `AAAA-MM-DD` interpretadas no fuso de Brasília.
- Para adicionar uma área nova: tipo em `domain/entities.ts`, linha em `data/collections.ts`, migração SQL.

## Integração entre páginas

O Dashboard é um registro de blocos (`features/dashboard/registry.tsx`). Cada bloco lê as coleções reais. Concluir uma tarefa no Dashboard altera o mesmo registro exibido em Pendências, Casa etc. (coberto por `src/data/sync.test.tsx`). O layout (blocos visíveis e ordem) é salvo em `dashboard_layouts`.

## Personalização (aparência)

- Tudo que é personalizável é um **token** (`design-system/tokens/definitions.ts`). Um token novo aparece automaticamente no editor, na prévia e nos escopos.
- Camadas: padrão → global → página → rascunho (`theme/engine.ts › resolveTokens`).
- Cada camada guarda só o que mudou.
- Salvar pergunta o escopo: todas as páginas, página atual, uma página, várias páginas.
- Alteração global com exceções de página existentes: pergunta se mantém ou substitui (`findConflicts`, `planSave`).
- Cores dos pilares e dos status são grupos próprios; paletas prontas nunca as alteram.
- Tokens viram variáveis CSS `--v-*` no `<html>`; o Tailwind referencia essas variáveis.

## Color code

- **Pilar = identidade**: faixa lateral (`ItemRow`), ponto (`PillarDot`), etiqueta com contorno (`PillarTag`).
- **Status = estado**: selo preenchido com ícone + texto (`StatusBadge`); Atrasado usa selo sólido.
- Formas diferentes garantem que pilar e status nunca se confundam, mesmo com cores parecidas.

## Visualizações

- `SavedView` = página + fonte + tipo + nome + posição + `config` (filtros, combinação, ordenação, agrupamento, campos, opções).
- Tipos são registrados em `views/builtin.ts` via `registerViewType`; páginas escolhem quais permitem.
- `views/engine.ts` aplica filtros/ordenação/agrupamento como funções puras (nunca altera dados).
- `useViews(pageKey)` cria, renomeia, configura, reordena e exclui visualizações.
- Nesta etapa existem Lista e Tabela básicas; os demais tipos chegam com as páginas.

## Responsividade

| Largura | Navegação |
|---|---|
| ≥ 1280px | menu lateral expandido, recolhível (preferência salva) |
| 768–1279px | trilho de ícones, expansível |
| < 768px | barra inferior (Início, Calendário, Pendências, Hábitos, Menu) + menu em tela cheia |

## PWA

`vite-plugin-pwa`: manifest em pt-BR, ícones (inclui maskable), service worker com pré-cache da estrutura, fontes em cache sob demanda, aviso de nova versão. Dados nunca vão para o cache do service worker (o app é online-first).

## Segurança

- RLS em todas as tabelas; `user_id` preenchido pelo banco.
- Login obrigatório quando o Supabase está conectado (`features/auth/AuthGate.tsx`).
- Segredos só em `.env.local` (fora do Git). `.env.example` contém apenas nomes.
- Cofre: reservado para criptografia no dispositivo (ver `DECISOES.md`).
