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
- `useCollection / useInsert / useUpdate / useRemove / useRestore` (`src/data/hooks.ts`) compartilham um único cache (TanStack Query).
- Mudanças de outros dispositivos chegam por Supabase Realtime e atualizam a tela sem recarregar.
- Exclusão é sempre suave (`deletedAt`): o item vai para a Lixeira.

### Salvamento automático (fila de gravação)

Não existe botão “salvar”. Toda escrita passa por `src/data/write-queue.ts`:

1. A mudança entra na **fila** e aparece na tela na hora (a fila é sobreposta aos dados do servidor em `useCollection`).
2. A fila envia uma operação por vez. Edições seguidas no mesmo registro são **agrupadas** em uma só.
3. **Falha de conexão:** a operação fica na fila e é reenviada sozinha (1 s, 3 s, 8 s, 15 s, 30 s) e quando a internet volta. A fila é guardada no navegador (`vidari:fila`) para sobreviver a um fechamento acidental, e o navegador avisa se você tentar fechar com algo pendente.
4. **Recusa do servidor** (dado inválido, permissão): a operação vai para “não salvos”, com opção de tentar de novo ou descartar. Nada é perdido em silêncio.
5. Inserções usam `upsert` por `id` (gerado no aparelho), então um reenvio nunca duplica o registro.

Campos de texto usam `useAutosave` (`src/data/useAutosave.ts`): salva 0,8 s depois que você para de digitar, e ao sair da página.
O indicador `SaveStatus` (canto superior direito) mostra **Salvando… / Salvo / Sem conexão / Não salvo**.

### Proteção contra exclusão

- Excluir mostra um aviso com **Desfazer**.
- Itens excluídos ficam em Configurações › Lixeira por **30 dias** (`src/data/trash.ts`), podendo ser restaurados. Exclusão definitiva pede confirmação.
- Ao sair da conta com alterações pendentes, o app avisa antes.

### Dados do app × código do projeto

- **Dados do app** (tarefas, hábitos, aparência, layout do Dashboard…) ficam no banco Supabase, protegidos por RLS. Publicar uma nova versão do app **não** altera nem apaga esses dados.
- **Código** fica no GitHub. Mudanças de estrutura do banco são feitas por migrações versionadas em `supabase/migrations`.

### Entidades centrais

`tasks` (todas as tarefas, separadas por `area`; a Caixa de entrada é `area = inbox`), `events` (com recorrência RRULE e `views`: visões do Calendário em que aparece), `habits`, `habit_logs`, `routine_blocks` (com `spiritual`), `routine_logs`, `spiritual_connections`, `spiritual_types`, `goals`, `projects`, `entity_links`, `views`, `appearance_layers`, `palettes`, `dashboard_layouts`.

Consultas "do dia" compartilhadas: `src/domain/day.ts` (compromissos com recorrência, rotina com conclusão, conexões espirituais).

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
- As páginas usam `usePageViews` (`features/common/PageViews.tsx`): cada visualização ligada é uma linha em `views`; as escolhas de cada uma (horário do dia, Matriz, Foco do dia, Contagem) ficam em `config.options`.
- Todas as páginas listam todas as visualizações (`allViewOptions`): as próprias primeiro e depois as "Outras do app", desenhadas por `features/catalog/ForeignView.tsx` com os dados só daquela página.
- Em qual visão do Calendário cada item aparece: `domain/calendar-rules.ts` (regra automática + escolha manual), usada por `calendarItemsOn`.
- Etiquetas para editar ali mesmo em qualquer visualização: `features/common/EditChips.tsx`.
- O catálogo (nome, ícone, dica) fica em `features/catalog/options.ts`; as visualizações de datas reaproveitáveis (Linha do tempo, Agenda, Ano, Mapa de calor, Roda lunar, Contagem, Corrente, Equilíbrio) ficam em `features/catalog/`, com as regras sem tela em `domain/catalog.ts`.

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
