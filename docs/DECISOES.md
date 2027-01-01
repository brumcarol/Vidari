# Decisões técnicas

Registro curto das decisões que afetam a arquitetura. Novas decisões entram no fim.

## D1 — React + Vite (SPA) em vez de Next.js
App pessoal atrás de login, sem necessidade de SEO ou renderização no servidor. SPA é mais simples de manter e hospedar.

## D2 — Supabase como backend
PostgreSQL relacional (essencial para conexões entre áreas), autenticação, armazenamento de arquivos, Realtime e RLS. Open source, sem aprisionamento. Conexão real adiada para uma etapa guiada.

## D3 — Modelo híbrido de dados
Entidades centrais compartilhadas (`tasks` com `area`, `events`, `habits`…) + tabelas específicas quando cada página for especificada. Evita duplicação (uma tabela por página) e evita perda de integridade (tabela genérica única).

## D4 — “Atrasado” é derivado
Calculado a partir do prazo. Impede estados contraditórios e dispensa rotinas noturnas.

## D5 — Adaptador de dados com modo local temporário
A interface fala com um contrato (`DataAdapter`). Enquanto o Supabase não é conectado, um adaptador local permite desenvolver e testar. Não é solução definitiva: há aviso permanente na interface e os exemplos de demonstração nunca vão para a nuvem.

## D6 — Online-first, sem edição offline
Definido pela usuária. O service worker guarda só a estrutura do app; dados vêm sempre do servidor.

## D7 — Aparência por tokens em camadas
Padrão → global → página → rascunho. Camadas guardam apenas diferenças. Alterações globais nunca apagam exceções sem confirmação.

## D8 — Cores de pilares independentes da paleta
Grupo próprio de tokens; paletas prontas não os incluem.

## D9 — Pilar e status em formas visuais diferentes
Pilar: faixa/ponto/contorno. Status: selo preenchido com ícone e texto (Atrasado sólido).

## D10 — Somente tema claro
Definido pela usuária na aprovação visual. A estrutura de tokens permite paletas alternativas no futuro.

## D11 — Cinco pilares
Profissional foi removido na aprovação visual: Finanças, Estudos, Espiritualidade, Saúde, Beleza.

## D12 — Fontes hospedadas no app
Via Fontsource, carregadas sob demanda. Sem dependência de serviços externos.

## D13 — Cofre com criptografia no dispositivo (futuro)
Senha-mestra → derivação de chave (Argon2id/PBKDF2) → AES-GCM via WebCrypto. Servidor guarda só conteúdo cifrado. Nenhuma senha é aceita antes disso.

## D14 — Rotas geradas a partir do menu
`config/navigation.ts` é a fonte única; páginas provisórias são geradas automaticamente e substituídas quando especificadas.

## D15 — Fila de gravação única para o salvamento automático
Todas as escritas passam por uma fila persistida no navegador, com reenvio automático e separação entre falha de rede e recusa do servidor. Motivo: salvar tudo sem botão e sem perda silenciosa. Isso **não** é edição offline (D6): a fila só guarda o que estava sendo salvo quando a conexão caiu.

## D16 — IDs gerados no aparelho e inserção idempotente
Registros novos recebem `id` no aparelho e são gravados com `upsert`. Motivo: reenvios depois de falha de conexão nunca criam duplicatas.

## D17 — Lixeira de 30 dias
Exclusões são suaves e limpas definitivamente após 30 dias. Motivo: proteção contra exclusão acidental sem acumular dados para sempre.

## D18 — Última gravação vence
Se o mesmo item for editado em dois aparelhos ao mesmo tempo, vale a última gravação. Motivo: simples e suficiente para uso pessoal. Para textos longos (Diário) poderá ser adicionada uma verificação de conflito quando a página for desenvolvida.

## D19 — Fase da Lua por posição do Sol e da Lua
A fase é calculada pelos termos principais de Meeus (iluminação com cerca de 1% de precisão) e o desenho segue o hemisfério sul (crescente iluminada à esquerda).

## D20 — Recorrência de compromissos em RRULE
Compromissos repetidos usam o formato padrão RRULE (semanal, mensal, diário, anual, intervalo, dias da semana, dia do mês, data final). Uma única linha no banco gera todas as ocorrências; nada é duplicado.

## D21 — Conexões espirituais em tabela própria da área de Espiritualidade
O registro rápido do Dashboard grava em `spiritual_connections`, a mesma tabela que a página de Espiritualidade vai usar como histórico. Tipos fixos ficam no código; os criados pela usuária, em `spiritual_types`.

## D22 — Captura rápida = tarefa na Caixa de entrada
A captura grava uma tarefa com área `inbox`, sem categoria nem prazo. Organizar depois é só mudar a área.

## D23 — Conclusão da rotina por dia
A rotina é um modelo (dias da semana e horário); a conclusão de cada dia fica em `routine_logs`, como nos hábitos. A classificação "rotina espiritual" é um campo da atividade, não a página de Espiritualidade.

## D24 — Paletas próprias guardam só cores gerais
`palettes` guarda apenas fundo, textos, menu e cards (`pickPalette`). Aplicar uma paleta continua passando pelo "Aplicar…", com escolha de páginas.

## D25 — Paleta de foto lida no aparelho
A imagem é processada no navegador (k-means sobre os pixels) e nunca é enviada. Links do Pinterest não são lidos diretamente: o Pinterest bloqueia esse acesso e a política de segurança do app só permite imagens locais. A usuária baixa ou copia a imagem.


## D26 — Estilo de bloco Etéreo como padrão
Escolhido pela usuária entre 5 estilos. É uma opção do token `card.style` (`data-card='etereo'`), feita só com variáveis de cor, então funciona com qualquer paleta. Borda fina, Sombra suave e Sem borda continuam disponíveis. O bloco "Próximos acontecimentos" foi retirado a pedido; layouts salvos que ainda o citam são limpos por `resolveLayout`.

## D27 — Organizar um item da Caixa de entrada
Virar tarefa = mudar `area` (e prazo, pilar, projeto) do mesmo registro; páginas de pilar definem o pilar. Virar compromisso = criar um `event` e marcar o item como concluído (fica no histórico, não vai para a Lixeira). "Parado" = registrado há mais de 7 dias. O contador do menu lê o mesmo cache de tarefas, sem consulta extra.

## D28 — Visões do Calendário por compromisso
`events.views` (text[], padrão as 3: `mes`, `semana`, `dia`) diz em quais visões o compromisso aparece. Vazio ou ausente = nas 3. Telas de um dia (Agenda de hoje, indicador Agenda, mini página do dia) usam a visão diária; o mini calendário usa a mensal; a visão semanal será usada pela página Calendário.

## D29 — Processo das próximas páginas
A pedido da usuária: antes de construir ou mudar uma página, mostrar uma prévia visual (artefato) para aprovação. Só depois implementar, testar e publicar direto na versão principal, sem rodadas de versões de teste.

## D30 — 8 fases da Lua com 1º dia discreto
A fase de cada dia é calculada ao meio-dia de Brasília e dividida em 8 fases. O 1º dia de uma fase é o dia em que o nome muda em relação ao dia anterior; recebe só um anel fino e o nome pequeno (sem fundo de destaque), a pedido da usuária, porque a página de Espiritualidade vai ganhar rituais ligados às fases.

## D31 — Conclusão de tarefas que se repetem
Uma tarefa com repetição (RRULE) é um modelo; a conclusão de cada dia fica em `task_logs` (uma linha por tarefa e dia). Ela nunca fica "atrasada". Tarefas sem repetição continuam usando o status.

## D32 — Visualizações por página na tabela `views`
Cada página guarda quais visões aparecem como abas, uma linha por visão ativa em `views` (`page_key`, `type`). Enquanto nada foi mudado, valem as visões padrão; a primeira mudança grava a escolha. Opções de uma visão (ex.: início e fim do dia na visão diária) ficam em `config.options`.

## D33 — Frequência e meta dos hábitos
`habits.frequency` (diario, semanal, mensal) e `habits.target` (vezes no período). Semanal com dias fixos usa `weekdays`; sem dias, conta X vezes de domingo a sábado. Percentual da Evolução = marcações ÷ esperadas até hoje, sem contar dias antes da criação do hábito.

## D34 — Pendências reúnem todas as páginas
Pendências mostra tarefas de todas as áreas (menos a Caixa de entrada, que ainda não foi organizada). Prioridade é opcional (`tasks.priority`: alta, media, baixa) e cada tarefa escolhe em quais visões do Calendário aparece (`tasks.views`, como em D28).

## D35 — Exceções de itens que se repetem ("só este dia")
Compromissos, tarefas e rotina têm `exdates` (datas puladas). Excluir "só este dia" adiciona a data em `exdates`; "Todos" exclui o item (Lixeira). Editar "só este dia" cria um item avulso naquela data com as mudanças (compromisso ou tarefa sem repetição; na rotina, uma atividade com `only_date`) e adiciona a data em `exdates` da original. Preferimos uma coluna simples a regras RRULE com EXDATE para manter o código e as consultas legíveis.

## D36 — "Feito" dos compromissos
Compromissos ganham check do dia, guardado em `event_logs` (uma linha por compromisso e dia), como em D31.

## D37 — Frequência da rotina
`routine_blocks.frequency` (diario, semanal, mensal), `month_days` (dias do mês) e `target` (vezes no período). Semanal sem dias = X vezes por semana; mensal sem dias = X vezes no mês, marcadas em qualquer dia. Dias 29–31 caem no último dia dos meses mais curtos. O horário da rotina passa a ser opcional. A rotina mensal aparece também na visão mensal do Calendário.

## D38 — Lua no dia exato (substitui o destaque do 1º dia de D30)
A pedido da usuária, o destaque (anel dourado, nome e horário) vai para o dia do momento exato das 4 fases principais. O 1º dia de cada uma das 8 fases continua calculado como em D30, mas aparece só na dica ao passar o mouse.

## D39 — Pendências sem prazo
"Sem prazo" = `tasks.due_date` vazio, escolhido explicitamente no diálogo. Ficam no grupo "Quando der", nunca atrasam e não vão ao Calendário.

## D40 — Hábitos no color code
Anel do dia segmentado pela cor do pilar de cada hábito feito; barras "Semana a semana" da Evolução divididas por pilar; legendas com as cores reais. Sem pilar usa `--v-no-pillar`.

## D41 — Paletas escuras e modo escuro
O modo escuro é decidido pela cor de fundo (luminância < 0,2), então vale também para paletas criadas por ela. O motor marca `data-scheme="dark"` e clareia pilares e status (mistura com branco, no mínimo 20%, até contraste 4,5 sobre o card); os valores salvos não mudam. Textos sobre cor sólida usam `--v-on-solid` (branco no claro, cor do fundo no escuro). Das cores aprovadas, cada paleta usa fundo, card, linha, texto e cor principal; texto secundário, bordas, menu e cor forte são derivados com contraste conferido nos testes. Para os botões principais lerem bem (4,5), algumas cores principais ficaram um pouco mais escuras (claras: Pêssego e sálvia, Céu da manhã, Chá verde, Areia e ouro, Lilás e prata, Coral e creme, Menta e lavanda, Baunilha, Oliva e linho, Pôr do sol) ou mais claras (escuras: Vinho e ouro, Oceano à meia-noite, Grafite e rosa, Berinjela). Nas escuras, o texto dos botões principais é escuro.

## D42 — Modo Automático
Guardado na camada global de aparência (`scheme.auto`, `scheme.day`, `scheme.night`, sem migração). De dia = 6h às 17h59; noite = 18h às 5h59, horário de Brasília, conferido a cada minuto. A paleta do automático entra entre a camada global e as exceções de página. Aplicar uma paleta para todas as páginas desliga o automático (salvando a paleta inteira).

## D43 — Fontes por papel
Cada fonte tem `role` (título ou texto); cada seletor mostra só as do seu papel, mais a fonte escolhida hoje se for de outra lista. Todas pelo fontsource, carregadas sob demanda.

## D44 — Botões estilo B a partir da paleta
Os degradês da prévia (#c96aa0→#9c3570→#7a1f52 etc.) viram misturas da cor principal, da cor forte e da superfície, para acompanhar qualquer paleta (inclusive as escuras). `danger-solid` é o perigo principal das confirmações. O token "Estilo dos botões" (suave/contorno) continua valendo.

## D45 — Menu, subpáginas e enfeites por página
Subpáginas usam `parent` em `navigation.ts` (rota própria, fora da lista do grupo). Grupos e subpáginas recolhidos ficam no aparelho (`vidari:ui`), como o menu recolhido. Ícone e ornamentos de cada página ficam na camada global de aparência (`icon.<página>`, `ornament.header.<página>`, `ornament.empty.<página>`; vazio = padrão; `none` = nenhum) e valem na hora, sem "Aplicar…". O relógio do Dashboard é um token (`dashboard.clock`) e segue o fluxo normal de aplicar.

## D46 — Ornamentos próprios
Tabela `custom_ornaments` com a imagem como data URL base64 (PNG ou SVG, até ~400 KB; o banco recusa outros formatos). São mostrados sempre com `<img>`, então um SVG não executa código. Excluir vai para a Lixeira.

## D47 — Catálogo de visualizações
Um só catálogo (`src/features/catalog/options.ts`) com nome, ícone e dica de cada tipo; cada página escolhe a lista dela. As visualizações de datas (Linha do tempo, Agenda, Ano, Roda lunar, Contagem, Corrente, Equilíbrio) são componentes únicos em `src/features/catalog/`, alimentados por cada página (Pendências só com as tarefas, Rotina só com a rotina). Nas Pendências, Mensal, Semanal e Diária reaproveitam as do Calendário mostrando todas as tarefas, sem a escolha "aparece em" do Calendário.

## D48 — Regras das visualizações novas
- Matriz: importante = prioridade Alta; urgente = atrasada ou prazo até amanhã. Arrastar guarda só a exceção (`options.quadrants` da visualização); voltar ao quadro automático apaga a exceção.
- Foco do dia: guarda `{ data, ids }`; vale só para o dia (no dia seguinte começa vazio).
- Diário de bolinhas: ">" = tarefa atrasada (venceu antes e não foi feita), mostrada em Hoje. Os compromissos do Calendário entram como "○" para o dia ficar completo.
- Corrente: dias que não são do item não quebram a corrente. Hábitos e atividades "X vezes por semana/mês" mostram a sequência em semanas/meses (ou vezes nos últimos 30 dias, na Rotina).
- Ano inteiro do Calendário conta compromissos e tarefas; a rotina e os hábitos ficam de fora para não deixar todo dia igual. A Roda lunar inclui também a rotina espiritual (rituais).
- Equilíbrio dos pilares (Hábitos): vezes que os hábitos de cada pilar foram feitos na semana; hábitos sem pilar ficam de fora.
- Contagem regressiva: ela marca com a estrela (`options.marked`); no Calendário as fases principais da Lua aparecem por padrão, nas Pendências não (dá para ligar/desligar).
- Tudo isso fica em `views.config.options`, então não precisou de migração.

## D49 — Rotina dentro do Calendário
A Rotina continua sendo uma página (`PageDef` com `inside: 'calendario'`) para guardar as visualizações e a aparência dela, mas não aparece no menu. `/rotina` redireciona para `/calendario?aba=rotina` (`beforeLoad` + `redirect`).

## D50 — Mini rotinas
Tabela `mini_routines` (título, pilar, `steps` jsonb). Os passos de uma atividade ficam em `routine_blocks.steps` (jsonb: `{ id, title, product?, minutes?, miniId? }`); um passo com `miniId` é uma mini rotina. Até 2 níveis de mini rotina dentro de mini rotina; ciclos e minis excluídas são cortados. O que foi feito em cada dia fica em `routine_logs.steps_done` (caminhos como `a`, `a/b`); a atividade fica feita quando todos os passos estão feitos. Marcar a atividade inteira em outro lugar (Dashboard, Calendário) conta como todos os passos feitos. Duração = fim − início, ou a soma dos minutos dos passos.

## D51 — Todas as visualizações em todas as páginas
`allViewOptions` junta as visualizações próprias da página (grupo "Combinam com esta página") com todas as outras (grupo "Outras do app"). As outras usam `ForeignView` com os dados só daquela página (Pendências: tarefas; Hábitos: hábitos, com os de todo dia em todos os dias; Rotina: rotina; Calendário: tudo menos a Caixa de entrada; Caixa de entrada: as capturas no dia em que foram registradas, sem sair da caixa). Visualizações de tarefas numa página sem tarefas mostram um aviso e a Agenda corrida. No Calendário, as outras usam o próprio nome no endereço (`?visao=kanban`).

## D52 — Kanban, cores e enfeites
Kanban com 3 colunas (Pendente, Em andamento, Concluído); "Pausado" continua sendo um status e a tarefa pausada fica em Pendente com etiqueta. Cor de cada página: `color.page.<página>` na camada global (vale na hora). Enfeite do menu: `ornament.menu` (padrão: ciclo da Lua); enfeite padrão do topo: `ornament.backdrop` (padrão: Lua e estrelas). Descrições dos pilares: `pillar.desc.<pilar>`. O estilo de bloco "Suave" mantém o valor guardado `etereo`, para não perder o que já estava salvo.

## D53 — Paletas temáticas e fontes de caligrafia
As 40 paletas temáticas guardam só as 5 cores da prancha (fundo, card, texto, principal, ornamento); linhas, menu, texto suave e cor forte são derivados em `presets-themed.ts`, empurrando a cor até passar no teste de contraste (texto 7:1, texto suave e botões 4,5:1). Fontes de caligrafia (Pinyon Script, Great Vibes, Tangerine) têm `script: true`: valem só no `h1` (título da página e saudação, `--font-hero`); o resto dos títulos usa a Cormorant.

## D54 — Regra automática do Calendário
`domain/calendar-rules.ts`: sem repetição, todo mês ou todo ano = Mensal, Semanal e Diária; toda semana ou a cada N dias = Semanal e Diária; todo dia = só Diária. Rotina: mensal ou de um dia só = nas 3; semanal ou com dias da semana = Semanal e Diária; todo dia = Diária. Hábitos de dias fixos: Semanal e Diária; de todo dia: Diária. "X vezes" (sem dia fixo): só na Diária, enquanto a meta do período não foi cumprida (ou no dia em que foi feito). A escolha manual continua em `views`; guardar as 3 (ou nenhuma) = Automático, para os itens antigos (que guardavam as 3 por padrão) seguirem a regra nova. Por isso marcar as 3 à mão é o mesmo que Automático. Sem migração.

## D55 — Calendário de uma página só
Saíram as abas e o `?aba=rotina` (o endereço antigo abre `?visao=dia`); a página Rotina continua existindo só para o redirecionamento (D49). O que era exclusivo da Rotina foi para o Calendário: Mini rotinas, "+ Novo › Atividade da rotina", filtros (saíram depois, D58) e Lista/Tabela da rotina abaixo das dos compromissos. As visões Semanal e Mensal próprias da Rotina saíram: a Semanal e a Mensal do Calendário já mostram a rotina pela regra, e os de "X vezes" ficam na Diária.

## D56 — Bloco Agenda e vela
Agenda do Dashboard: `calendarItemsOn(hoje, 'semana' | 'mes')`, só compromissos e tarefas (rotina e hábitos têm blocos próprios); a escolha antiga "Hoje" vira Semanal. Vela: acesa se houver conexão espiritual registrada ou atividade espiritual da rotina marcada no dia (horário de Brasília); muda sozinha à meia-noite.

## D57 — Etiquetas editáveis
`features/common/EditChips.tsx`: `PickChip` (listinha), `InputChip` (data/horário) e os conjuntos `TaskChips`, `EventChips`, `RoutineChips`, `HabitChips` e `ItemChips` (qualquer item do Calendário). Salvam direto pela fila de gravação; nas Pendências usam o `onPatch` da página. Mudar a frequência pela etiqueta usa um padrão simples (semanal sem dias fixos = 3 vezes; mensal = 1 vez); dias fixos e detalhes continuam na mini página. Na Caixa de entrada, as outras visualizações mostram os itens como tarefas; um contexto (`InboxChipsContext`) troca as etiquetas por "Organizar" e pilar.

## D58 — Diária em lista por período, sem filtros
Os filtros do Calendário (D55) saíram a pedido dela: a página tem só Mensal, Semanal e Diária. A Diária deixou a grade de horas (Jeito A, entre 3 opções): `DayList` agrupa com `groupDay` em Manhã (< 12h), Tarde (12h–18h), Noite (≥ 18h) e Sem horário; hábitos saem dos grupos e vão como pílulas no fim. Conflitos e tempo livre continuam calculados por `layoutDay`, `conflictsOf` e `freeSlots` (itens sem fim contam 30 min) e viram etiquetas. O mesmo componente serve a Diária das Pendências e das outras páginas. Itens sem horário aparecem na Semanal (no dia) e na Diária ("Sem horário").

## D59 — Migração única das páginas novas e pasta de fotos
Uma só migração (`20261210000000_novas_paginas.sql`) cria as tabelas de todas as páginas aprovadas, para não pedir SQL a cada parte. Listas pequenas (passos, temporadas, citações, diário, fotos) ficam em `jsonb` dentro do próprio registro; o que é consultado sozinho (avaliações, cômodos, gêneros) tem tabela. Fotos vão para o Storage do Supabase, pasta privada "midia", em `<id da usuária>/…` (cada pessoa só vê a própria pasta; até 5 MB; JPG, PNG ou WebP).

## D60 — Casa: Catálogo × Rotina da casa
O Catálogo (`house_tasks`) guarda o que existe para fazer e o "quando". Pôr na rotina cria uma atividade da rotina comum com `houseTaskId` (`routineFieldsOf`): é ela que entra no Calendário, nos números e no check (`routine_logs`), sem regra nova. Salvar a tarefa atualiza a atividade; editar a atividade pelo Calendário atualiza o Catálogo (nome e "quando"). Tirar da rotina manda a atividade para a Lixeira; a tarefa fica. Semanal/mensal sem dia marcado = 1 vez no período, em qualquer dia (aparece na Diária até ser feita). Atrasada (`houseLate`) = semanal ou mensal com dia marcado que passou na semana/no mês sem check e sem check depois; as de todo dia não acumulam. Período (manhã/tarde/noite) sem horário: o Calendário recebe `houseTasks` e o item ganha `period`, usado por `groupDay`. Cômodos têm emoji como ícone. Excluir um cômodo deixa as tarefas em "Sem cômodo". A Wishlist já usa a tabela definitiva (`wishlist_items`, área "casa"); a página Wishlist em Finanças vem depois e lê a mesma tabela.

## D61 — Metas que contam sozinhas; etapas são pendências
A meta guarda `measure` ({kind, refId, area, per}): `manual`, `habito`, `rotina`, `tarefas` ou `casa`. O valor não é gravado: `autoCount` conta na hora a partir dos registros que já existem (`habit_logs` em dias distintos, `routine_logs`, tarefas concluídas por `completedAt`, logs das atividades com `houseTaskId`), dentro de `goalRange` (semana/mês atual ou do início ao prazo). Assim não há número desatualizado nem regra duplicada. `goalProgress` dá "x de y" e o %; metas antigas sem número continuam com o `progress` em %. O projeto não tem lista própria de etapas: as etapas são tarefas com `projectId` (área "projetos"), então entram em Pendências, Calendário e Dashboard sem código novo; o progresso do projeto é feitas ÷ etapas (canceladas não contam). "Conta para" nos hábitos e atividades vem de `goalsCountingFrom`.

## D62 — Explorar segue o Calendário; fotos na pasta privada
O status do lugar é calculado (`placeState`): "visitado" gravado, ou a visita (`visitEventId` → `events`) marcada como feita em `event_logs` (aí a página grava Visitado e a data); compromisso apagado → volta para Quero conhecer; sem check depois da data → "atrasada" (Fui!/Remarcar). Não existe regra nova no Calendário: a visita é um compromisso comum com "Explorar" nas notas. Fotos (`src/data/media.ts`): reduzidas no aparelho (WebP, lado maior 1600 px), enviadas para `midia/<id da usuária>/<pasta>/` e guardadas como `midia:<caminho>`; para mostrar, link assinado de 1 hora. No modo local viram data URL de 900 px. Foto tirada ao salvar é apagada do armazenamento; foto enviada e cancelada também.
Inspirações: uma tabela só (`inspirations`), categoria = sem `parentId`, subcategoria = com; o grupo é o pilar, ou `area = 'casa'`, ou nenhum (Outros). Subcategoria herda o grupo da categoria. Links em `jsonb` (`instagram`, `tiktok`, `pinterest`, `youtube`, `outros[]`); só links http(s) abrem. Excluir uma categoria esconde as subcategorias (voltam junto se ela desfizer).

## D63 — Visualizações próprias de cada página
Os ids `summary`, `rooms`, `frequency`, `blocks` e `cities` entraram no catálogo (`features/catalog/options.ts`) mas não em `ALL_VIEW_IDS`: são visualizações que só fazem sentido na página delas. Cada página usa `usePageViews` (registro na tabela `views`, sem migração: o tipo é texto livre). As "Outras do app" usam `ForeignView` com os dados com data da página: Casa = rotina com `houseTaskId` + tarefas da área Casa (`useHouseViewData`); Metas = etapas dos projetos; Explorar = os compromissos das visitas; Inspirações não têm data (a visualização avisa e fica vazia). Inspirações: estado `selected` nulo = cartões das categorias; busca e Favoritos continuam mostrando os blocos de qualquer lugar.

## D64 — Melhorias 3: cor do cômodo, música, contadores e "Como usar"
Cor do cômodo: `house_rooms.color` (hex, opcional). O Calendário recebe os cômodos (`houseRooms`) e o item da rotina que vem de uma tarefa da casa ganha `CalendarItem.color`; `itemStyle` usa essa cor no lugar da do pilar em todas as visões, então nenhuma visão precisou de regra própria.
Música: links em `music_links` (nome, url http(s), ordem), sincronizados como as outras coleções. Spotify e YouTube tocam por incorporação oficial (`open.spotify.com/embed`, `youtube-nocookie.com`), liberadas no CSP (`frame-src`); outros links só abrem no site. O player fica no botão redondo (montado no `AppShell`, painel escondido sem desmontar), por isso a música continua ao trocar de página; o bloco da página principal controla o mesmo estado (`useMusic`). Sons de ambiente gerados com Web Audio (ruído filtrado, osciladores lentos e eventos aleatórios), sem arquivos de áudio nem internet; o navegador só deixa tocar depois de um toque dela.
Contadores: `StatStrip` (`features/common`) substitui os blocos de números; vira botões de filtro (`buttons`) ou links (`to`).
Rotina da página principal: o período (Diária/Semanal/Mensal) fica na tabela `views` (`pageKey` "dashboard-rotina"), como as outras escolhas de visualização. O bloco Agenda saiu (o número de compromissos continua no resumo do dia).
"Como usar": textos curtos em `features/common/page-help.ts`, mostrados pelo `PageHeader`; o fechado/aberto é preferência do aparelho (`useUI.helpClosed`, localStorage), não dado pessoal. O Guia continua com tudo em detalhe.
Ornamentos de cabeçalho e de estado vazio saíram a pedido dela; tokens antigos `ornament.header.*` e `ornament.empty.*` ficam ignorados.

## D65 — Sons gravados, intensidade e botões em todas as páginas
Os sons gerados por síntese soavam artificiais; ela pediu sons limpos e reais. Agora são gravações do Freesound só com licença CC0 (sem crédito obrigatório; mesmo assim, `public/sons/CREDITOS.txt` lista a origem). Preparadas com ffmpeg: até ~70 s, volume igualado (−23 LUFS), emenda de 3 s em que o fim se mistura com o começo (o loop não tem corte), MP3 96 kbps. Ficam em `public/sons/` (~26 MB no total), fora do pré-cache do PWA; o service worker guarda cada uma na primeira vez que toca (`vidari-sons`, CacheFirst). `planFor` decide a intensidade: 3 gravações = uma por intensidade; menos = volume e um filtro que deixa o som mais distante. A intensidade escolhida fica no aparelho (`useMusic.levels`).
Ajuda "Como usar": três estados por página (aberta, encolhida, fechada) em `useUI.help`; o padrão é aberta.
Captura rápida e música agora ficam no `AppShell` (todas as páginas), uma em cima da outra; os conteúdos das páginas têm `pb-48` / `tablet:pb-36` para os botões não cobrirem o fim.

## D66 — Gêneros, Assistir e Avaliações
Filmes e séries numa tabela só (`titles`, `kind` filme|serie); as temporadas, episódios, personagens, trilha e favoritos ficam em `jsonb` dentro do título (uma série é um registro só; marcar um episódio é uma edição). O status segue os episódios: o primeiro visto passa para Assistindo, o último para Finalizada, desmarcar volta (`toggleEpisode`). A troca de status põe as datas de começo/fim sem apagar as que existem (`statusPatch`).
Gêneros: `genres` com `parentId` (subgênero); títulos e livros guardam todos os ids escolhidos em `genreIds`. Gênero principal e subgênero do cartão = o primeiro de cada um (`genrePair`). Um gênero conta ele e os subgêneros (`familyIds`); "consumido" = filme/série finalizado ou livro lido. A lista pronta só é criada quando ela toca no botão (nunca sozinha, para não duplicar entre aparelhos).
Avaliações: `reviews` com `targetType` filme|serie|temporada|episodio|franquia|livro; temporada e episódio apontam para a série e usam `season`/`episode`. Respostas em `answers` (id da pergunta → texto); perguntas dela com a chave `q:<pergunta>`. As perguntas ficam em `domain/review-questions.ts` (o livro já tem a versão dele, para a Biblioteca). A escrita salva sozinha ~0,7 s depois de cada mudança (rascunho); "Concluir" vira `feita` e a nota vai também para o título (filme ou série inteira). "Para escrever" é calculado (`toWrite`), sem guardar nada: finalizados sem avaliação feita, temporadas vistas inteiras em séries com 2+ temporadas, franquias com 2+ filmes todos vistos, e os rascunhos.
A página do título e a da franquia moram dentro de Filmes/Séries pelo endereço (`?t=<id>`, `?f=<id>`), assim o menu continua marcando a subpágina e o voltar do navegador funciona. O menu agora ignora o `?` ao marcar a página ativa (`includeSearch: false`).
Pôster: a mesma pasta privada das fotos (`midia`, pasta "posteres") ou um link http(s) colado.

## D67 — Biblioteca e Estante
Livros em `books`; a página do livro mora dentro de Livros pelo endereço (`?b=<id>`), como os títulos. O diário de leitura (`readingLog`) guarda uma linha por dia com a página em que ela parou; "Estou na página" grava a linha do dia (`logPage`) e passa Quero ler para Lendo. Chegar na última página não marca como lido sozinho: ela decide. As páginas por dia são a diferença entre os dias. Citações em `quotes`. O visual da lombada e o link da playlist ficam em `spine` (cor, cor das letras, letra, foto, playlist).
Busca do livro: primeiro Google Livros, depois Open Library, direto do navegador dela; só vai o que ela digitou. Para isso a política de segurança do site (vercel.json) libera `connect-src` para `www.googleapis.com` e `openlibrary.org`, e `img-src` para qualquer imagem https (capas e pôsteres por link, e os links temporários das fotos do Supabase, que antes ficavam bloqueados no site publicado). A capa achada fica como link.
Estante (`domain/books.ts`): entram os livros Lidos, na ordem de `finishedOn`. Tamanho em cm: formato (bolso 11×18, padrão 14×21, grande 16×23) ou as medidas; grossura = medida ou páginas × 0,0055 cm + capa (0,5 cm capa dura, 0,08 brochura). Escala 8 px/cm (6 no celular). Inclinado ocupa largura + altura × sen 12° e gira apoiado no canto de baixo, então nunca invade o vizinho. Deitado forma pilha: `stackOn` aponta para o livro de baixo; a pilha fica no lugar do primeiro lido dela; ciclos viram uma pilha só. As prateleiras se enchem na ordem e passam para a de baixo quando não cabe; cada enfeite reserva o seu espaço na prateleira escolhida (`shelf`) e entra no começo, meio ou fim (`position` 0, 0,5 ou 1). Sempre pelo menos 3 prateleiras.
Cor da lombada: a escolhida; sem ela, a média da faixa esquerda da capa (lida no navegador, quando o site da imagem deixa); sem as duas, uma cor de lombada de verdade sorteada pelo nome. A cor das letras contrasta sozinha. Letras: 8 fontes que já vêm com o app. A madeira fica num registro de `shelf_items` com `kind = "_estante"`.
Metas: novos tipos de contagem `livros`, `filmes`, `series` e `lugares` (data de término/visita dentro do período), sem mudar o banco (a medida é `jsonb`).

## D68 — Hobbies e Sorteio
Hobbies em `hobbies`, com a página do hobby dentro da própria página pelo endereço (`?h=<id>`), como em Filmes e Livros. Fotos em `photos` (id, foto, data, legenda) na pasta `hobbies` do armazenamento; ficam em ordem de data, e a capa é a escolhida (`cover`) ou, sem ela, a foto mais nova. Diário em `journal` (dia, minutos, nota); anotar a prática de hoje (ou qualquer dia, se o hobby estava em Quero aprender) passa para Praticando, e `lastPracticed` acompanha o diário. Links em `links`: `aprender` (cursos, vídeos) e `agenda` (o id do compromisso criado em "Pôr no Calendário", para mostrar em "Na rotina"; pode repetir toda semana com `FREQ=WEEKLY`). A wishlist do hobby usa a tabela da Wishlist com a área `h:<id do hobby>` (cabe nos 40 caracteres e não precisou de coluna nova).
Sorteio: não é página, é a janelinha `DrawDialog` aberta pelo botão "✦ Sortear" (Geral na página principal; com o tipo em Filmes, Séries, Livros e Hobbies). Entram filmes e séries em Quero assistir, livros em Quero ler e hobbies em Quero aprender ou Pausado ("Só o que está em Quero", ligado no começo). Gênero: só quem tem o gênero (hobbies ficam de fora); Plataforma: só filmes e séries dela; Tempo: tira os filmes mais longos (sem duração anotada continua valendo). Cada carta tirada grava um registro em `draws`; "Bora!" muda o status (com as datas de início) e marca `accepted`. "Sortear de novo" tira a carta só da rodada (não do banco).
Metas: novo tipo `hobby` (com o hobby em `refId`), que conta os dias com prática no diário dentro do período.

## D69 — Ajustes de 04/12: etiquetas, preferências e escrita guiada
Etiquetas (`TagInput`) são o padrão para listas curtas (vibe, música, exemplos, elenco, materiais, etiquetas da Lua): Enter cria, × tira, tocar edita. Quando o banco já guardava texto, as etiquetas continuam no mesmo campo de texto (materiais separados por " · "; vírgula fica dentro do material), sem migração. Cor: `ColorField` (cores prontas + o seletor nativo do navegador), sempre `#rrggbb`.
Preferências que valem em todos os aparelhos ficam na tabela nova `preferences` (uma linha por `key`, com `data` jsonb): `moon` (cor de cada fase e etiquetas por fase/linha), `writing` (o jeito de escrever) e `reviews` (perguntas escondidas e as perguntas dela, por grupo filme/serie/livro/lugar). Signo da Lua: longitude da Lua pela fórmula curta de Meeus (erro de menos de 1°), suficiente para o signo do dia.
Avaliações: `stepsFor` tem 12 etapas e mantém todos os ids antigos de pergunta (avaliações já escritas não perdem respostas); perguntas próprias antigas (`q:<pergunta>`) que não estão nas preferências aparecem na última etapa. "Me lembra" fica em `reviews.links` (tipo, nome, `refId` quando é algo do app, link, pergunta). Lugar é `targetType = 'lugar'`; a nota concluída vai também para `places.rating` (via `onSaved`), e as anotações rápidas antigas (`places.review`) continuam na ficha. Todas as páginas de Avaliações usam o mesmo `ReviewsHub` com um `scope` (filme, serie, livro, lugar).
Calendário exato (`buildRule`): Só uma vez = sem regra; Dias da semana = `FREQ=WEEKLY;BYDAY=…` (o primeiro compromisso vai para o primeiro dia escolhido a partir da data); A cada N dias = `FREQ=DAILY;INTERVAL=N`; Todo mês = `FREQ=MONTHLY;BYMONTHDAY=d`; "até" = `UNTIL`. O diário do hobby ganhou campos opcionais dentro do `jsonb` (`learned`, `feelings`, `next`, `photo`), sem migração; a foto do dia entra também em `photos`.
Wishlist: uma tabela só (`wishlist_items`), a área diz de onde é (`casa`, `h:<id do hobby>` ou vazio = Outros; hobby apagado cai em Outros). A mini página (`WishItemDialog`) é a mesma em todo lugar; "Editar" abre o formulário e volta para ela.

## D70 — Página Música, sons novos e frequências
Uma página só (`/musica`) com abas pelo endereço (`?aba=musicas|albuns|playlists|sons|frequencias`, e `&item=<id>` abre um item, usado pelo "me lembra"). Músicas em `music_tracks` e álbuns em `music_albums` (gênero em `genre_ids`, clima em `moods`). As playlists continuam na tabela `music_links` (o que ela já tinha colado continua igual), agora com `track_ids` na ordem dela e `url` opcional. Os gêneros ganham o tipo `musica` em `applies_to` (a mesma página Gêneros).
Tocar: um player só (o iframe do Spotify/YouTube fica no botão de música, para não parar ao trocar de página nem tocar em dobro); o que está nele é `link:<id>`, `track:<id>` ou `album:<id>`. Na página, "Ver o player" abre o painel.
Sons: o mesmo processo da D65 (CC0 conferido na página de cada som, ~70 s, −23 LUFS, emenda de 3 s, MP3 96 kbps); as gravações muito baixas (relógio, teclado, coruja) passaram por um redutor de chiado leve. Os "Ambientes" são misturas (som → intensidade e volume, mais frequências), não gravações daquele lugar; os dela ficam em `preferences` (`music-mixes`). Volume por som guardado no aparelho. "+ Som seu": arquivo na pasta privada `midia` (agora aceita áudio, até 5 MB; no modo local, até 1,5 MB no navegador), lista em `preferences` (`music-sounds`), chave `u:<id>`; toca com link temporário.
Frequências: tons senoidais gerados com Web Audio; binaural = um tom em cada ouvido (diferença `beat`). Lista pronta em `frequencies.ts`; as dela e os textos trocados em `preferences` (`music-freqs`). O "para quê" vem da tradição de uso e o app diz que não é comprovado. Timer: desliga sons, frequências e o player.

## D71 — Ouvir (Música e Sons), ambientes editáveis, ícones e aparência por partes
Ouvir (`/ouvir`) é uma página-mãe com duas subpáginas: Música (`/ouvir/musica`, abas resumo, musicas, albuns, playlists) e Sons (`/ouvir/sons`, abas sons, ambientes, frequencias). O endereço antigo `/musica` redireciona (sons e frequências vão para Sons; o resto para Música, mantendo `aba` e `item`). "Tocados há pouco" fica no aparelho (zustand `recent`, até 12 itens: `mix:<id>`, `track:<id>`, `album:<id>`, `link:<id>`).
Ambientes: os prontos continuam no código (`READY_MIXES`); o que ela muda fica nas preferências `music-mixes`: `edited` (a versão dela de um pronto, com "Voltar ao original"), `hidden` (prontos tirados), `trash` (os dela excluídos, que dá para trazer de volta ou apagar de vez) e `favorites`. Sem migração: usa a tabela `preferences`.
Ícones: a biblioteca ganhou ~226 ícones do lucide com nomes em português e 12 desenhados para o VIDARI (grade de 40, traço igual ao duotom), em 9 grupos com busca. Os ícones antigos continuam com o mesmo nome, então nada do que ela escolheu muda.
Aparência: as mesmas ferramentas, agrupadas em 6 partes (Tema e paletas, Cores, Letras, Menu e blocos, Símbolos e enfeites, Página por página), abrindo sempre em Tema e paletas; barra fixa com contagem, Desfazer e "Salvar…"; paletas com busca, chips de grupo e 9 por vez.

## D72 — Sons em 13 grupos e ambientes novos
Mesmo processo da D65/D70 (CC0 conferido na página de cada som; −23 LUFS; emenda de 3 s; MP3 96 kbps), mas os sons novos têm ~60 s e quase sempre uma gravação só (a intensidade muda volume e distância), para o app não ficar pesado. Grupos novos pedidos por ela: Praia e mar, Bruxaria, Macumba e Umbanda, Pombagira, Templo e meditação, Restaurantes e lugares, Cidade e viagem, Escola e estudo. As gravações são de uso livre e de vários países: o nome diz o som (atabaque, palmas, pulseiras, taças), não que foi gravado num terreiro. O cache dos sons no aparelho subiu para 260 arquivos.

## D73 — Página principal em grade, números escolhidos e arrumações
A página principal guarda tudo na preferência `dashboard` (`DashPrefs`): arrumações (`arrangements`, cada uma com blocos `{id, w, h, collapsed, mode, tint}`, um `when` opcional de horário/dias e `phone` para o celular), `active`, `auto`, `phoneOwn`, `counters` (null = os de sempre), `fabs` (até 4 chaves de página), lado/tamanho dos botões, `doneMode` e os toggles da saudação e da Lua. Sem preferência salva, a arrumação antiga (`dashboard_layouts`) vira a "Principal" (`fromLegacy`), então nada some.
A grade tem 6 colunas (largura 1 = 2 colunas, 1½ = 3, 2 = 4, 3 = 6) e linhas de 1rem (altura 1 = 11rem). No celular são 2 colunas e todos os blocos têm a largura toda, a não ser com "Arrumação própria no celular". Mover e mudar o tamanho só com o lápis ligado; teclado: setas na alça mudam a ordem, nas bordas mudam o tamanho. Desfazer guarda até 30 passos da visita.
Blocos: os prontos (Rotina, Hábitos…) continuam; toda página que não tem bloco próprio (menos as do Sistema e a própria Dashboard) ganha o bloco `page:<chave>`, montado das mesmas coleções da página (`pageSummary`) — por isso páginas novas entram sozinhas. Os números do topo vêm da mesma conta (`useDashCounters`).
O jeito dos números é a preferência `counter-style` e vale para o `StatStrip` de todas as páginas (15 jeitos, só CSS: `.st-<jeito>`). Os botões redondos ficam no `AppShell`, acima da música (ou à esquerda), e abrem o bloco da página num Dialog.

## D74 — Blocos sem limite, check na cor do pilar e avaliações juntas
A grade da página principal passou para 12 colunas: a largura `w` continua em "terços da página" (1 = ⅓), mas anda de 0,25 em 0,25 (`span = round(w*4)`, de 2 a 12 colunas) e a altura `h` é livre (linhas de 1rem; `h = linhas/11`). As arrumações salvas continuam valendo (1, 1½, 2 e 3 dão o mesmo tamanho de antes). O conteúdo se ajusta por container queries no bloco (`.dash-cell > .card`, `container: blk`), no mini calendário e nos mini blocos dos Pilares — nada de JavaScript medindo tamanho.
Check: `.check` usa `--pc` (cor do pilar) antes de `--p`; quem pinta o item com a cor do cômodo passa também `--pc`, então o quadradinho fica sempre na cor do pilar.
Pendências: uma atrasada concluída hoje (`doneLateToday`) continua no grupo Atrasadas, riscada, até o dia seguinte — antes ela sumia porque o prazo já tinha passado.
Avaliações: a página geral inclui lugares e fica no grupo Interesses; a aba padrão é Escritas; o jeito de ver fica em `preferences` (`reviews-view`). O estilo "Folha de diário" só existe nos Hobbies (`REVIEW_STYLES`); quem tinha escolhido diário vê Conversa nas avaliações.
Ouvir: criar sons e frequências saiu da interface (os enviados antes continuam editáveis); criar, só ambientes.

## D75 — Some ao marcar, Manrope, datas, filtros ovais e menu na cor dos blocos
Página principal: a grade tem sempre `done-vanish`; nos primeiros 1,5 s também `is-fresh`, para o que já estava feito sumir sem animar. A preferência `doneMode` ficou sem uso.
Letras: o padrão de `font.display` é `spectral` (escolhida por ela em 05/12; os pesos 600–800 usam o desenho 500, em `spectral-soft.css`, para o título ficar fino). As fontes sem serifa parecem maiores, então o motor põe `--dz` (0,8 para sem serifa, 1 para as outras) e todo `font-size` com `var(--font-display)` vira `calc(X * var(--dz, 1))`.
Datas: só pelos ajudantes de `src/lib/format.ts` (`dayMonth`, `dateShort`, `dateWithWeekday`, `relativeDay`), sempre com 2 dígitos e ano sem separador de milhar. Números grandes com peso 500.
Filtros: `useSlidingPill` mede a opção ativa (`aria-checked`/`aria-selected`/`aria-pressed`) e move um `.seg-pill` atrás dela; usado no `Segmented` e no `ViewTabs`.
Música: as abas do painel são `tocando | ambientes | musicas` (store versão 3, com migração das antigas); `usePlaying` devolve a capa (a do álbum para uma faixa).
Menu: `--v-menu` não vem mais da paleta; o motor usa `menuColor(card.bg)`, a mesma cor dos blocos, então vale para todas as paletas, inclusive as já salvas e as criadas por ela. O campo "Fundo do menu" saiu da Aparência.
Janelas: o jeito novo é só CSS sobre os campos de sempre (`.dialog-content .field` vira linha em grade, `fieldIcon(label)` escolhe o símbolo pelo nome do campo, "Nome"/"Título" ganham `is-title`, a última linha de botões do form fica `sticky`), então vale para toda janela atual e futura. `MoreDetails` (details/summary) abre sozinho quando já tem algo preenchido.

## D76 — Páginas completas de cada coisa
Aprovado na prévia de 05/12 (“Extremamente perfeito”): abrir no lugar da página atual, não por cima.
Rota única `/ver/$tipo/$id` (search `data` e `aba`), com `ItemRoutePage` escolhendo o desenho pelo tipo: atividade, tarefa, habito, compromisso (CalendarItemPage), casa, meta, projeto, musica, album, playlist, lugar, desejo (Wishlist) e inspiracao. `useOpenItem()` navega; `useGoBack` volta pelo histórico e, aberta direto pelo endereço, vai para a página da lista.
Base comum em `src/features/item/ItemShell.tsx` (ItemPage com `--c`, ItemHero, ItemTabs com pílula, ItemBody com coluna `aside`, Panel, Props, Stats, HeatDots). Filmes/séries (`?t=`), livros (`?b=`) e hobbies (`?h=`) mantêm os endereços de antes e só passaram a usar a mesma base.
As janelinhas antigas (`ItemDialog`, `WishItemDialog`) viraram só um atalho que navega para a página, então todo lugar que abria a janela abre a página sem mudar quem chama.
Dias: `itemDays` usa `calendarItemsOn` dia a dia; `sinceCreated` trata como “não era dia” o que é anterior a `createdAt`.
Álbum: a avaliação fica na preferência `avaliacao:album:<id>` (frase, perguntas, sentimentos, me lembra) e a nota no próprio álbum — sem migração, porque `reviews.target_type` não aceita álbum e a avaliação dele só existe dentro da página. Notas de atividade, hábito, tarefa da casa e playlist também ficam em preferências (`notas:<tipo>:<id>`).
Não inventei números que o app não guarda (vezes ouvidas, duração das faixas), que apareciam só de exemplo na prévia.
Complementos da mesma prévia: o escritor de avaliação troca as barrinhas por uma coluna de etapas (`writer-grid`/`writer-rail`, a janela fica mais larga quando tem a coluna) com barra de progresso pelas etapas que têm alguma resposta; a franquia usa a base comum; o hábito ganhou `WeekDots` e `YearDots` (365 dias, `direction: rtl` no contêiner para rolar a partir do mês atual).
“De onde veio” da tarefa: o banco não guardava a origem. Para não precisar de migração, a preferência `origem-tarefas` guarda id da tarefa → dia em que foi organizada (OrganizeDialog e “mover vários” da Caixa de entrada). Só vale para o que for organizado daqui em diante; tarefas antigas não mostram a linha (sem inventar a origem).
O título da faixa das páginas se chama `.item-hero-title` (antes `.item-title`, que já era o nome das tarefas nos blocos e fez elas ficarem gigantes). Na página principal, o nome das coisas em todos os blocos tem o mesmo tamanho e peso da Rotina (13px, seminegrito), sem mudar com a largura do bloco.

## D77 — Atalhos das subpáginas
Pedido de 06/12 (prévia https://claude.ai/artifact/HCDf7xm7oAvC997C46VAWJ, com ajustes dela: escolher a cor e o símbolo de cada cartão, e cartões um pouco menores).
`SubpageHub` (`src/features/common/SubpageHub.tsx`) lista `childrenOf(parent)` da navegação: toda página com subpáginas usa ele, inclusive as provisórias (PlaceholderPage), então uma subpágina nova no `navigation.ts` já ganha o cartão. Os números de cada cartão vêm da página (`info`).
Cor e símbolo do cartão são os da própria subpágina (`color.page.<key>` e `icon.<key>`, os mesmos de Aparência › Símbolos e enfeites); o lápis abre `PageDecorDialog`, a mesma janela de lá. Assim não há duas escolhas diferentes para a mesma página. Sem cor escolhida, a ordem malva, azul, verde e dourado.
Os cartões brancos com “Abrir →” (Casa, Assistir, Biblioteca) e o `listen-hub` de Ouvir saíram.

## D78 — Revisão geral, Parte 1: visual geral
Escolhas dela em 06/12 nas prévias da Parte 1.
- Paleta principal: Lavanda e ameixa (`DEFAULT_TOKENS` = os tokens dela; teste garante). Paletas novas em `NEW_0612` (`presets.ts`).
- Sem dourado: `noGold()` passa em todas as paletas (`isGoldish`/`goldToBrown` em `engine.ts`; matiz 34–64°, saturação ≥ 0,3): ornamento = cor forte; principal/forte dourada vira marrom (matiz 22°). Teste garante nenhuma dourada. As luas usam `--v-moon` (fixo: #a07a36 claro, #d8b46a escuro), fora da paleta.
- Menu: token `menu.style` (`flutuante` | `fixo`, `data-menustyle`). A bolinha de encolher (`MenuEdgeToggle`) fica no `aside`, fora da rolagem do menu.
- Ordem das páginas: preferência `page-order` (`{ order: { [grupo ou página-mãe]: string[] } }`, `src/features/common/pageOrder.ts`); páginas novas vão para o fim. Menu e `SubpageHub` leem a mesma ordem. Arrastar ficou para depois: setinhas funcionam igual no toque e no mouse.
- Coisas da cor: tokens `items.style` (intensidade `clarinho|suave|media|forte` → `--ii` 16/42/68/100%, `data-items`) e `items.text` (`branca|preta`, `data-itemtext`). O CSS vale para `.item-row, .week-item, .pend-row, .h-row, .agenda-item, .month-item, .goal-item, .hd-card, .hm-card` e redefine `--v-ink/--v-muted/--v-surface…` dentro da linha (o Tailwind usa `@theme inline`, então as classes seguem). Sem cor própria (`--v-no-pillar`) usa `--v-items-neutral`: cinza (#7a7682; #8e8996 no escuro), pedido dela em 06/12.
- Hábitos › Semanal voltou à versão de bolinhas (antes de 4664f63), mantendo o calendário do mês para os mensais.
- Números: 6 jeitos novos em `COUNTER_STYLES` (anel, barrinha, linha, cheia, quadrado, compacta).
- “Como usar esta página” removido (componentes, textos e estado `help` do ui-store); o Guia segue completo.
- Atalhos das subpáginas: `flex: 1 1 12rem`, altura 6,25rem; ocupam a largura toda, divididos pelo número de cartões.

## D79 — Cartões das subpáginas em 10 estilos; blocos sem limite; Cofre em Organização
- Token `hub.style` (`data-hub`): degrade (padrão) | bolinha | pastel | cheia | faixa | pilula | contorno | vidro | numero | polaroid. O `SubpageHub` desenha todas as partes (foto, ícone, texto, número, desenho grande, seta) e o CSS de cada estilo mostra as dele. Vale por página também (Página por página).
- Número grande: `splitNumber()` tira o primeiro número do texto de informação do cartão.
- Polaroid: foto por página no token `photo.page.<chave>` (camada global, como ícone e cor), enviada pelo lápis do cartão (pasta `paginas`); a foto antiga é apagada ao trocar.
- Blocos da página principal mostram todos os itens (sem limite e sem “+ N outras”); o bloco rola por dentro.
- Cofre de acesso foi para o fim de Organização (o grupo Sistema fica para a reorganização de Configurações).

## D80 — Sistema, paginazinha e folgas
- Página `sistema` (`/sistema?aba=aparencia|configuracoes|guia|ajuda&secao=…&pagina=…`). `configuracoes`, `guia` e `ajuda` ficam com `inside: 'sistema'` (fora do menu) e as rotas antigas redirecionam (`systemRedirect`).
- Paginazinha: store `usePeek` (`src/features/item/peek.ts`) + `PeekDialog` no AppShell. `useOpenItem` abre a paginazinha; `useOpenFullItem` vai direto para `/ver/...`. Dentro dela (`useInPeek`) a página mostra só o topo (nome, fatos e ações): abas, corpo e “Voltar” ficam escondidos. Fecha sozinha quando o endereço muda.
- Folgas sem SQL: preferência `folga` = `{ weekdays, dates, removed }` (`src/domain/folga.ts`). `removed` tira a folga fixa de uma data só. B1 = 2: a folga não esconde a rotina; só a marca “Folga” no começo do dia.
- Compromisso × atividade é visual (`is-event`/`is-activity`). Tipos de compromisso (B2 = sim): coluna `events.kind` (migração 0012, `compromisso|consulta|aniversario|evento|viagem`, padrão `compromisso`); no app é opcional e cai em `compromisso`.
- Ordem nos dois lados: `useDragReorder(colecao, lista, { groupOf, outside })` + `<DragHandle>` (`src/features/common/Reorder.tsx`), com arrastar por ponteiro (mouse e dedo, `touch-action: none`) e setas no teclado. Grava só `position` (`moveItem` em `src/domain/reorder.ts`: põe o item entre os vizinhos; renumera a lista mostrada quando não há espaço). Tarefas: `sortTasksForDisplay` passou a desempatar igual à página (prioridade, horário, `position`); `taskOrderGroup` impede arrastar para fora do grupo com um aviso. Rotina: `groupOf` = horário.
- Lápis solto: classe `.pencil-btn` (20 px, área de toque maior por fora).
- Visualizações `monthlist` (Lista do mês, `?visao=lista-do-mes`) e `weekhours` (Semana em horas, `?visao=semana-em-horas`), próprias do Calendário; começam desligadas (ligar no olho). A grade de horas usa o “seu dia” da Diária.

## D81 — Rotina do dia, Evolução, tabela Notion e Catálogo
- Períodos do dia: `src/domain/day-order.ts` (`groupDay`, `slotOf`, `moveInDay`, `stepInDay`, `nowMarks`). Sem SQL: o período das coisas sem horário fica na preferência `dia-periodos` (`{ items: { "r:id" | "t:id": periodo } }`); tarefa da Casa grava o `period` da própria `house_tasks`. A ordem dentro do período usa o `position` de cada coisa (rotina e pendência misturadas; `CalendarItem.position`). Compromisso e o que tem hora não se arrastam (a hora manda).
- “Agora”: só no dia de hoje, atualiza a cada 30 s; sem fim, a coisa dura 30 min para contar como “acontecendo”.
- Evolução: `src/domain/habit-periods.ts` (`rangeOf`, `shiftPeriod`, `periodLabel`, `deltaLabel`). A diferença por hábito é em marcações feitas; o total, em pontos percentuais. Não mostra diferença quando o período de comparação não tinha nada esperado (hábito ainda não existia).
- `NotionTable` (`src/features/common/NotionTable.tsx`): colunas declaradas (`cell`, `sort`, `group`, `filter`, `footer`, `fixed`, `hiddenByDefault`); as escolhas (`NotionSettings`) ficam nas opções da visualização (`options.nt`). Nomes do Notion: Classificar, Agrupar, Filtro, Propriedades, Pesquisar, “+ Novo”. Pendências: agrupar por prazo é o padrão (`whenGroup`: Atrasadas, Hoje, Próximos 7 dias, Mais adiante, Sem prazo, Concluídas). “+ Novo” cria em Pendências (ou na única página filtrada), com prazo hoje quando o período é Hoje.
- `.pend-table` (todas as outras tabelas) passou para o mesmo visual de linhas finas; a conversão delas para `NotionTable` vem com a organização das visualizações (prévia https://claude.ai/artifact/EXSWYxZRnKzZAYn7J9bfCc, esperando resposta).
- Lista das Pendências: `options.listStyle` = `cor` (padrão) | `notion` (C1 = 3: as duas). C2 = não: sem colunas novas.
- Catálogo: bloco `.ct` na cor do cômodo; botão `role="switch"` liga e desliga a tarefa da rotina (`putOnRoutine`/`takeOffRoutine`).

## D82 — Ouvir (Parte 4) e escuta ao vivo compartilhada
- `SubpageHub` ganhou `stats` (número + rótulo + `search`): cada número vira um link para a aba certa, sem aninhar links. Quando há `stats`, ele substitui o `info`.
- Botão flutuante: `SoundTabs` (abas `soundTab` = ambientes | sons | frequencias, guardada no aparelho) + `NowPlaying`. O `MusicTabs` (com Músicas/playlists) fica só no bloco Música da página principal. O player (iframe) continua montado no botão.
- Música: `MUSIC_TABS` = Músicas (padrão, sem `aba`), Álbuns, Playlists, Avaliações, Resumo. As avaliações dos álbuns continuam na preferência `avaliacao:album:<id>` + `rating` do álbum; “escrita” = tem nota ou alguma resposta. Sem SQL.
- Sons: `SoundCard` (lista `Sons: <grupo>`) na página; no painel continua a grade compacta.
- Desempenho: `useCollection` usa `watchCollection` (`src/data/hooks.ts`), com uma escuta por coleção contada por quem usa. Ela fecha 5 s depois do último uso, junta as mudanças em 300 ms e `stopWatchingAll()` roda ao sair da conta. A fila de gravação é lida com `useShallow`, só as operações da coleção. Teste: `src/data/live.test.tsx`.
- E2 (Mapa): ela pediu para tirar a visão Mapa. E3 e E4 esperam os exemplos de cada visão.

## D83 — Busca em tudo e avaliação só ao terminar
- `src/lib/search.ts`: `fold` (sem acento), `deepText` (todo o texto de um objeto, até em listas e respostas; pula ids, `*Id(s)`, campos de sistema, cor, ícone e fotos `data:`), `matchesQuery` (cada palavra precisa aparecer) e `matchesItem(item, busca, ...extras)`. As buscas antigas usam ele; a caixa é `SearchBox` (`src/features/common/SearchBox.tsx`, mesmo visual `inspo-search`).
- `ReviewView` ganhou `notYet`: sem avaliação e sem terminar, mostra só o aviso. Já começada, continua aberta sempre.
- `DrawButton` usa o dadinho por padrão (o nome acessível continua “Sortear”).
- Pentagrama no lugar de “Espiritual” na rotina; o nome acessível continua “Espiritual”.
- `localDayOf(stamp)` (`src/lib/format.ts`): o dia de um `createdAt` em UTC no fuso do app. Usado na Evolução e nas sequências dos hábitos.

## D84 — Desempenho da rolagem e medição
- `useSlidingPill`: um `ResizeObserver` só para todas as bolinhas e um lote por quadro (lê todas, depois escreve todas). Antes, cada uma lia `offsetWidth` logo depois de outra escrever estilo (recalcular a página N vezes).
- Sem `body:has(...)`: o shell põe `data-menu="aberto"`.
- `.dash-cell` com `content-visibility: auto`; o card do bloco continua rolando por dentro, sem `overscroll-behavior: contain` (a roda passa para a página no fim). Tentamos o bloco crescer até caber tudo, mas o bloco Música ficava enorme e esticava os vizinhos; voltou.
- `.card` com `padding-bottom` maior (P9 A). Raiz com `min-h-svh` em vez de `dvh`.
- `src/lib/speedcheck.ts` + `SpeedCheck.tsx`: 30 s de longtasks, quadros, recarregamentos por coleção e pedidos por destino. Fica no `localStorage` do aparelho (`vidari:medicao`), sem conteúdo dela.

## D85 — Padrão dos botões e cores dos sons
- Escolhido = `--v-brand` + `--v-brand-ink` (chips, view-tab, segmented, nt-tool). As regras ficam no fim do `index.css` e sobrescrevem as antigas.
- `SOUND_GROUP_COLORS` (`ambient.ts`), `FREQ_COLORS` (`frequencies.ts`) e `colorOfName` (ambientes): a cor vai em `--sc` no cartão.

## D86 — Calendário único e visões coloridas
- `CATALOG.month` se chama “Calendário”; `calendar` (tarefas por prazo) saiu de `ALL_VIEW_IDS`. O `ForeignView` decide: página só de tarefas → `CalendarGridView`; senão → `MonthView`. Pendências fica com `calendar` (o `month` saiu dela).
- `allViewOptions(own, hints, labels)`: `labels` troca o nome numa página (Hábitos e Rotina da casa: `month` = “Mensal”); o grupo “Outras do app” não repete um nome que já está nas da página.
- `usePageViews`: a escolha salva `calendar` vira `month` (e vice-versa) quando a página só tem um dos dois.
- `Columns` aceita `color` por coluna (`--lane`) e `onToggle` (quadradinho no `TaskCard`). Cor de página no Por página: a escolhida para ela, senão a do pilar, senão uma fixa.
- `.rich-card` (Cards), `.name-block` (Tabela), `.mlist-it` (Lista do mês) e `ItemBlocks` (Blocos) são os desenhos novos; os antigos `.p-card`, `.mlist-ev/.mlist-act` e `foreign-card` saíram do uso.

## D87 — Visões gerais de itens (GItem)
- `catalog/ItemViews.tsx`: `GItem` (título, cor, capa, status, dados, grupo, quadradinho, abrir) e as visões Planilha, Cartão com capa, Pôster completo, Capas, Feed, Rosca, Formulário, mais Cards/Blocos/Kanban/Por pilar/Lista/Tabela genéricos.
- `catalog/adapters.ts` monta o `GItem` de filmes/séries, livros, hobbies e lugares (cor do gênero, do pilar ou do status). O `ForeignView` recebe `items` da página; sem eles, monta a partir de tarefas, eventos, hábitos e rotina.
- `newItem` no `ForeignView` deixa o Formulário criar a coisa certa da página; sem ele, cria uma pendência.

## D88 — Roda lunar, Equilíbrio e faixas
- Roda lunar: blocos por trecho de fase seguido (`MoonWheel.tsx`); com 4 fases, cada fase principal vai até a próxima (nova+crescente, quarto crescente+gibosa…). A cor vem de `phaseColor` (painel da Lua, preferência `moon`); a letra é branca ou escura por contraste (`inkOn`). A escolha 4/8 fica em `views.options.moonwheel.phases`. As classes `.wheel-day` continuam nos dias (abrem o dia).
- Equilíbrio: `pillarPlanned` conta quantas vezes os hábitos de cada pilar deveriam ser feitos (os soltos contam a meta proporcional ao período). Porcentagem = feitos/previstos (máx. 100%). Nas outras páginas, previsto = o que estava marcado na semana. Classe `.pr-ring` (não `.ring`, que é do Tailwind).
- Linha do tempo: largura mínima de 8,5rem por barra; as faixas são calculadas com esse tamanho para não encavalar.
- Corrigido um `font` inválido (`))None`) que fazia o número do Foco e a foto de personagem perderem a fonte.

## D89 — Olho na Wishlist e na Estante
- `wishItem` e `NO_DATES` em `catalog/adapters.ts`. A visão própria usa o id `board` com outro nome (Por área / Estante).
- `useItemViews(pageKey, nome, dica)` junta abas, olho e `ForeignView` (Música, Sons). Avaliações: o seletor antigo (lista/tabela/pôsteres/cartões, preferência `reviews-view`) virou as visões próprias `list/table/posters/cards`, salvas por página (`avaliacoes-<tipos>`).
- Subpáginas das Avaliações: não são páginas novas no menu (`PAGES`); o `Sidebar` desenha `REVIEW_SUBPAGES` embaixo de toda página cuja chave termina em `avaliacoes`, ligando para `?aba=`. Na Música, as avaliações de álbuns continuam como aba.

## D90 — Pílulas na paginazinha e Adiar 1 dia
- `Props`/`ItemHero` mostram os fatos como `Ingredients` (pílulas `.ing` com símbolo e cor) quando `useInPeek()`; fora da paginazinha, a lista de sempre.
- “Adiar 1 dia” (`PeekDialog`): só para tarefa sem `recurrence` e não concluída; a nova data é o maior entre a data e hoje, mais 1 dia. Tarefas que repetem não têm o botão para não bagunçar a repetição.

## D91 — Partes 5 e 6 (respostas de 07/12: 1A 2B 3B 4A 5A 6A 7A 8 só colorido)
- Respostas dela à prévia: “1A 2B quero mais bonitas no estilo dos botões as abas também, 3 B tem que ter as diferentes visualizações também, 4A 5A 6A 7A, 8 quero só colorido as cápsulas também”.
- Ligações: tabela `entity_links` (já existia) + coluna `note`. `linksOf(me, links, reviews)` em `domain/links.ts` junta as ligações dos dois lados e as “me lembra” das avaliações, sem repetir. `LinksPanel` em `features/links`. Gênero abre `/generos?g=id`; o resto abre a paginazinha.
- `ItemTabs`: pílulas `.item-tab` (a escolhida com `var(--c)`), sem a pílula deslizante.
- “Vezes que vi/li” e visitas: listas em jsonb (`watch_log`, `read_log`, `visits`) com `LogPanel` (data, com quem, comentário e, nas visitas, nota).
- Favorito: coluna `favorite` em titles, books, wishlist_items; `FavStar` (`.fav-star`) igual em tudo.
- Wishlist: categorias na preferência `wish-categories` (Casa/Hobbies/Outros fixas, as dela com `c:<id>` na `area`). Apagar categoria manda os itens para Outros.
- Explorar: categorias na preferência `place-categories` (nome, símbolo, cor) ligadas ao `kind` do lugar pelo nome; renomear troca o `kind` dos lugares; apagar deixa sem categoria.
- Gêneros: a página do gênero aparece antes das visualizações quando um gênero está escolhido (`?g=`); subgênero no endereço abre o gênero pai com o subgênero no detalhe.
- Avaliações geral (`scope.length > 2`): sem Gênero e Ano; “Quando” e “★ Favoritas” (favorito do filme/livro avaliado).

## D92 — Arrastar livre, etapas em cima, cartões iguais
- Lugar entre as com horário: preferência `dia-periodos` ganhou `after` (chave do item → "HH:MM|2" = logo depois daquela hora; "HH:MM|0" = começo do período). `sortPlaced`/`placeAt` em `domain/day-order.ts`; vale na Diária (`DayList`) e no bloco Rotina (`useDragReorder` com `onMove`). As com horário seguem o relógio e não se arrastam.
- Pendências: dentro do mesmo dia a `position` manda antes da prioridade e do horário (`byPriority`, `sortTasksForDisplay`); `taskOrderGroup` = situação + prazo. Mudar o dia continua pelo Editar/Adiar.
- Etapas: `RoutineSteps` (com contagem e `StepsBar`), `ProjectStepsBox` (pendência de projeto) e `LooseStepsBox` (tarefa da casa fora da rotina, preferência `passos:<id>`) ficam entre o “Feito” e as abas.
- `.sub-hub` em grade com `grid-auto-rows: 1fr` e altura mínima igual; informação cortada em 2 linhas. As abas Escritas/Para escrever usam os mesmos cartões (`.sub-hub-tabs`, ainda com papel de aba).
- `.fav-star`: fundo transparente, borda fina na cor da estrela; em cima de foto, fundo claro para aparecer.

## D93 — Diária em linha e listas de escolha (07/12)
- `DayView` volta a ter duas colunas (`.day-layout`, quadros em `.day-side`, embaixo abaixo de 64rem). O resumo saiu das etiquetas de cima e virou o quadro “Resumo do dia” (`region`), com o `DayWindow` dentro; os hábitos saíram do `DayList` para `DayHabits` no quadro “Hábitos de hoje”.
- Linhas da Diária: `.day-list-line` (nome + `metaOf` = “até fim · origem” + conflito na mesma linha, quebrando se precisar). `ItemChips`/`RoutineChips` saíram da Diária; continuam na Agenda, nas visões de fora e na Rotina.
- Dashboard: sem recolher (o campo `collapsed` antigo é ignorado); blocos com `scrollbar-width: none`.
- Selects: `appearance: base-select` dentro de `@supports`, com `::picker(select)` e `option::checkmark`; onde não há suporte, o select nativo continua.

## D94 — Lápis em todas as visões, Aparência A e Notion nas tabelas (07/12)
- Lápis: `EditPencil` (comum), `ItemPencil`/`TaskPencil`/`PeekPencil` (abre a paginazinha com `edit: true`). No modo editar, o `PeekDialog` fica escondido (`is-peek-hidden`), clica sozinho no botão `[data-edit]` da página e fecha junto quando a janela de editar fecha; se nenhuma janela abrir em 250 ms (ex.: “só este dia ou todos?”), a paginazinha aparece. Rótulo padrão: `Editar: <nome>`. Classes: `.pencil-over` (em cima de capa/foto), `.pencil-hover` (grades apertadas; some no toque).
- Aparência: `useAppearanceDraftState()` compara o rascunho com o salvo e grava sem perguntar (geral → `global`; Página por página → só aquela página, guardada em `draftPage`). `livePreview` sempre ligado; o editor desfaz o rascunho ao sair, a não ser em “Ver nas páginas” (`touring`), quando a `AppearanceTourBar` aparece no app. `SaveAppearanceDialog` e `AppearancePreview` saíram. Desenhos das escolhas em `ChoicePics.tsx`.
- Tabelas: `NotionTable` + `textCol()` (classifica, agrupa e filtra pelo valor). A Planilha/Tabela geral (`SheetView`, `ItemsTable`) guarda as escolhas nas opções da visão (`nt`).
- Barra das páginas: `page-toolbar` = abas das visualizações | olho + botões (`ml-auto`); filtros numa linha separada logo abaixo.

## D95 — Lista Notion e cor do menu (07/12)
- Lista: `StyledList`/`ListStyleSwitch` (`common/ListStyle.tsx`) guardam `listStyle` e `ntl` nas opções da visão Lista; a versão Notion é a mesma `NotionTable` da página com `layout="list"` (um `<ul>` com o nome e as propriedades; `isEmpty` esconde as vazias). Casa e Caixa de entrada usam `ForeignView` com `notionList`.
- Menu: token `menu.tone` (`branco` padrão | `lavanda` | `escuro` | `livre`), atributo `data-menutone`. `menuColor()` calcula `--v-menu`: Branco = cor dos blocos (pedido de 05/12 continua o padrão); Lavanda = blocos + 18% da cor principal; Escuro = quase preto com um toque da cor principal, e dentro do menu as variáveis de texto ficam claras; Livre = `menu.bg`. Mexer no “Fundo do menu” em Cor livre já escolhe “Cor livre”.
- Lombadas da Estante: o lápis só aparece ao passar o mouse (as lombadas são finas demais para um lápis fixo); no celular, tocar no livro abre a paginazinha, que tem o Editar.

## Pedidos anotados para depois
- ✔ Espiritualidade: a cor de cada fase (painel da Lua) agora também no mini calendário do Dashboard (D98).

## D96 — Melhorias de 07/12: Lua, barra padrão, colunas próprias e mini rotinas
- Lua: `lib/moon.ts` usa `astronomy-engine` (`MoonPhase`, `SearchMoonPhase`, `EclipticGeoMoon`). `phaseNameOn(iso)` decide a fase do dia pela elongação à 0h e à 0h do dia seguinte (BRT): nova/cheia só no dia em que acontecem (regra B, com nova e cheia de 1 dia, pedido dela); as outras pelos 45° de cada fase. Em cache por data.
- Painel da Lua: `MoonPrefs.rows` (ordem e nomes das categorias, as 5 antigas como padrão) e `tags: Record<string, Tag[]>`.
- Pílula: `PillGroup` (design system) usa `useSlidingPill`, que agora soma `offsetLeft/Top` pela cadeia de `offsetParent` e acha o selecionado em filhos ou netos.
- Barra: `page-toolbar` (visões | olho + botões) e, embaixo, `.filter-bar` (filtros, `FavFilter` e `SearchBox` com `margin-left: auto`). Busca por `matchesItem` (texto de tudo, sem acento).
- Música e Avaliações: subpáginas por `?aba=`; o menu mostra com `AbaSubLinks`; o cabeçalho da subpágina é a página com `label/summary/parent` trocados.
- Colunas próprias: `common/customProps.tsx`, preferência `props:<escopo>` = `{defs, values, labels, order}` (sem migração: fica nas preferências). Escopo por tipo de coisa (`livro`, `titulo`, `tarefa`, `metas`…); `NotionTable props=` liga; `GItem.props` leva para as visões gerais (`PropFacts` nos cartões; Planilha só quando todas as coisas têm o mesmo escopo); `WithItemProps` + `CustomPropsPanel` na paginazinha e na página grande. Também dá para renomear e reordenar as colunas prontas.
- Mini rotinas: `/calendario/mini-rotinas` (`MiniRoutinesPage`) e `/ver/mini/<id>` (`MiniRoutinePage`, `nova` cria). O “feito hoje” da mini rotina solta fica na preferência `mini-feito:<id>` = `{date, done}` e zera quando a data muda; os checks dentro das atividades continuam na atividade (`stepsDone`), separados. Ordem pela `position` (troca com a vizinha). A janelinha `MiniRoutinesDialog` saiu.

## D97 — Padrão dos botões, abas no lugar de subpáginas e opções editáveis (07/12)
- Música: `MusicPage` com `PillGroup` `view-tabs` (aba = `?aba=`; Músicas sem parâmetro). Saíram `MUSIC_SUBPAGES` e o Resumo; o menu não lista subpáginas da Música.
- Avaliações: `ReviewsHub withSummary` só na geral (`/avaliacoes`); o resumo usa `PartsHub` (mesmo markup do `SubpageHub`, com botão). Fora do resumo, abas “Partes das Avaliações” no alto. No menu, só a geral tem as sub-subpáginas (`AbaSubLinks`, com bolinha `--sub2-c`).
- Botões 4A: bloco final do CSS “Padrão único dos botões” sobrescreve `.chip`, `.segmented`, `.seg-btn`, `.filter-pill`, `.select-sm`, `.fav-filter`, `.views-eye` (altura `--ctl-h`). `.view-tabs` continua com a bandeja.
- 5A: `.edit-chip` de status/pilar/prioridade/atraso com `--chip-bg` cheio e letra branca. Cores de prioridade por `--v-prio-alta|media|baixa` (com padrão no CSS).
- Opções editáveis sem migração: preferência `opcoes:tarefa` (`features/options/taskOptions.tsx`) = `{labels, prioColors, customStatus, customPrio, picks}`. Nomes novos são aplicados por `TaskOptionsApplier` (no `AppShell`) direto em `STATUSES`, `PRIORITY_LABELS` e `PILLARS`, então valem no app todo. Cores de status e pilar gravam nos tokens globais da Aparência (as mesmas de Cores das coisas); as de prioridade ficam na preferência e viram variáveis no `:root`. Opção criada tem `base` (uma do app): a tarefa grava a base no banco (filtros, ordem, atraso e Kanban continuam certos) e `picks[tarefa]` guarda qual opção criada ela usa; só vale enquanto a tarefa continua na base. Excluir a opção limpa os `picks`.

## D98 — Pedidos seguintes de 07/12 (feitos direto, a pedido dela: “pode terminar todo o resto”)
- Grupos do menu: `.nav-group-name` (pílula clarinha na cor principal + bolinha); no menu Escuro, versão clara.
- Folga: `domain/folga.ts` só com `dates` (os campos antigos `weekdays`/`removed` ficam na preferência, mas são ignorados). `FolgaMenu` virou a xícara com contador e um mês para tocar nos dias (`monthGrid`, `shiftMonth`); `FolgaMark` é só o ícone (`role=img`, nome “Folga”); na Diária e na mini página do dia, a própria xícara (`FolgaToggle`) mostra se é folga.
- Caixa de entrada: o título é um botão que abre a paginazinha (`tipo: 'tarefa'`); “Organizar” é `edit-chip is-organize`, junto do `PillarChip`, como nas outras visualizações (`InboxChips`).
- Blocos da página principal: `.card-head` dos blocos fica `position: sticky` dentro do bloco que rola (o bloco perde o `padding-top`, que passa para o cabeçalho), com o fundo do bloco (ou da cor do bloco).
- Mini calendário do Dashboard: a Lua de cada dia usa `phaseColor(prefs, moon.name)` em `--c` (o anel do dia exato também). Favorito: ela pediu para esquecer (não há mais nada pendente sobre ele).
- Menu da Avaliações geral (07/12, pedido dela): `ReviewsNavItem` mostra Escritas e Para escrever como subpáginas normais (`nav-sub` + `DuoIcon`, abrir/fechar igual às outras). A bolinha (2B) era para sub-subpáginas; saiu. O link da página usa `includeSearch` para não ficar marcado junto com a subpágina.

## D99 — Revisão de 08/12 (correções diretas)
- Frequência: `describeRoutineFull` (domain/routine.ts) põe “diária/semanal/mensal” na frente do `describeRoutine`; usado só nas atividades ligadas à Casa (`houseTaskId`) no `origin` do Calendário e nos fatos/linhas do `ForeignView`. A Rotina comum continua como era. Na Casa, `FreqTag` dentro do `HouseCheckItem`.
- Ordem na Rotina da casa: `SortableHouse` usa `useDragReorder('routine_blocks')` por grupo da Diária, ordenando por `block.position` (o mesmo campo da página principal).
- Uma busca só: `SearchBox` conta quantas estão montadas (`usePageHasSearch`, `useSyncExternalStore`); o `NotionTable` não desenha a `.nt-search` enquanto houver uma. Por isso toda busca de página deve usar `SearchBox` (Música e Wishlist passaram a usar).
- Para escrever: `PendingViews` com `usePageViews('avaliacoes-<escopo>-escrever')`, separado das Escritas. `Item` ganhou `genreIds` para o filtro de gênero.
- Avaliações geral: `OTHER_HUBS` em `PartsHub` (cartões que navegam para as Avaliações de cada página). Interpretação do pedido “os blocos de subpáginas na página principal de Avaliações”: os cartões de Escritas e Para escrever já estavam lá, então entraram os das outras Avaliações.
- Álbum: músicas sem migração (`music_tracks.albumId`); `TrackPicker` exportado. `AlbumPage` aceita `?aba=avaliacao`.
- Dado: o Sorteio só sabe filmes, séries, livros e hobbies (`draws.target_type` tem check no banco). Lugares e músicas precisariam de migração; ficou para perguntar a ela.

## D100 — Lista padrão e cápsulas editáveis (08/12)
- `common/ColorRow.tsx` (`ColorRow`, `ColorList`) é a linha “Coloridas” única. `chips` aceita texto ou um nó (cápsula editável, renderizada em `.c-row-edit`). `ColorListView` (ItemViews) é a Lista colorida das visões gerais; o `ForeignView` usa ela no lugar do Feed.
- Lista Notion: sempre `NotionTable layout="list"` (barra + contagem). A Lista Notion das Pendências virou o `TableView` com `layout="list"` (guardado em `ntl`); perdeu o arrastar (o `NotionTable` não tem reordenação) — nas Coloridas o arrastar continua. CSS: `.n-list .name-block` sem fundo; `.n-list .cell-select` vira cápsula; cada `NotionTable` de página passa `rowStyle` com `--p` para o nome sair na cor.
- `--v-no-pillar` mais escuro (mistura com a tinta) para nunca sumir no fundo; tarefas da casa nas visões usam a cor do cômodo (`houseRooms` em `houseViewData`).
- Cápsulas editáveis: `GItem.edit` (ReactNode) aparece no lugar da cápsula de status em Planilha, Cartões, Rica, Colunas e Lista colorida. `catalog/StatusChips.tsx` tem `TitleStatusChip`, `BookStatusChip`, `HobbyStatusChip`, `PlaceStatusChip`, `WishStatusChip` (salvam direto); os adaptadores (`adapters.tsx`) já põem o `edit`. Tarefas/compromissos/hábitos/rotina usam `TaskChips`/`EventChips`/`HabitChips`/`RoutineChips`. O `StatusTag` de Assistir e Explorar e a etiqueta do Hobby viraram essas cápsulas. Lugar: “Planejado” só aparece como opção se já estiver planejado (vem da visita no Calendário).

## D101 — Notion de verdade, bloco branco e Casa com altura fixa (08/12)
- `.nt` (raiz do `NotionTable`) ganhou o visual de `.card`; dentro de um `.card`/diálogo fica sem bloco duplo.
- Lista Notion: o pedido “igual ao Notion real” passou na frente da prévia aprovada (que tinha faixinha colorida e nome na cor): sem faixa, nome na tinta, `edit-chip` sem borda tracejada e sem ▾ dentro de `.n-list`, cápsulas coloridas em 16% da `--chip-bg`.
- `PickChip`: o rótulo aparecia duas vezes (texto solto + `.chip-menu-opt`); ficou só o `.chip-menu-opt`.
- Casa: `.house-sum3 > .card` com 19rem e rolagem interna sem barra; o título fica grudado em cima.

## D102 — Paginazinha padrão, visões de Sons e painel das páginas principais (08/12)
- Paginazinha: `ItemHero` aceita `peekInfo` (`caps`, `facts`, `text`, `extra`); só no peek (`useInPeek`) ele troca o cabeçalho pelo layout `.ph` (capa pequena + nome + cápsulas; detalhes em `dl.ph-facts`; sinopse). Cada página monta o seu (`titlePeek` em TitlePage; Book, Hobby, Music*, Wish e Place no próprio arquivo).
- Sons: `useItemViews(pageKey, …, extra)` aceita visões próprias além de “Cartões” (`board`); as novas (`mixer`, `shelves`, `mixcovers`, `bymood`, `ruler`, `byintent`) ficam em `music/SoundViews.tsx` e no CATALOG. O clima dos ambientes (`mixMood`) é fixo nos prontos e adivinhado pelo nome/sons nos dela (padrão Relaxar).
- Painel: `common/HubPanel.tsx` (`HubPanel`, `PanelRow`, `PanelNums`, `PanelBars`, `PanelEmpty`). A arrumação fica em preferências `painel:<página>` (`order`, `hidden`, `shown` para os que começam escondidos, `sizes`, `colors`). Grade de 6 colunas (P=2, M=3, G=6; no tablet P=3), altura fixa de 17,5rem com rolagem interna e título grudado; no celular a altura é livre até 21rem.
- A Casa manteve os nomes “Hoje na casa”, “Esta semana”, “Este mês” e a lista “Tarefas da semana”; “A semana por cômodo” saiu de dentro de Esta semana e virou o bloco Cômodos. As tarefas soltas da casa saíram do Hoje e viraram “Próximas tarefas grandes”.
- Meta de leitura: preferência `meta-leitura` (`goals[ano]`). “Para hoje” do Assistir usa um número do dia (`dayIndex`) para a sugestão só mudar de um dia para o outro. Ambiente do momento: 22h–5h dormir, até 12h estudar, 12h–14h cozinhar, até 18h estudar, depois relaxar.
- Espiritualidade: `spirit/SpiritPanel.tsx` no lugar do “Em construção”. Próximas datas = as 4 fases principais da Lua + compromissos do pilar Espiritualidade nos próximos 45 dias (o Calendário espiritual ainda não existe).
- Casa: o bloco “Wishlist da casa” do painel foi tirado a pedido dela (ficava repetido com a tabela que já existia embaixo).

## D103 — Sorteio de lugares, músicas e álbuns (08/12)
- `DRAW_TARGETS` ganhou `lugar`, `musica`, `album` (migração 0016 troca a constraint de `draws.target_type`). `DRAW_GENERAL` mantém o Geral só com os 4 de antes; `DRAW_NO_WANT` (música, álbum) não tem filtro “Quero”.
- `DrawDialog`: os tipos mostrados dependem de onde abriu (`kindsFor`: Explorar só Lugar; Música só Música e Álbum). Bora! do lugar abre o `ScheduleDialog` e grava `visitEventId` + `planejado`, igual ao VisitDialog; música/álbum tocam pelo `useMusic().play`.

## D104 — Corte arredondado embaixo do título fixo (08/12)
- Ela não quis degradê: o `::after` do título fixo (`.card-head` do Dashboard e `.hub-blk-h`) desenha dois cantinhos de 12px na cor do bloco (`--cut-bg`), então a tarefa que passa por baixo aparece com os cantos redondos. Blocos com cor usam a mesma mistura do fundo.

## D105 — Painéis editáveis como a página principal e “Minha ordem” (08/12, noite)
- O HubPanel usa as classes e as medidas da grade da página principal (12 colunas, largura de ½ a 3 em quartos, altura em “andares” de 11 linhas de 1rem). Guarda `places` (largura × altura) e `titles` na preferência `painel:<página>`; o antigo `sizes` (P/M/G) vira a largura inicial (1, 1½, 3). Altura inicial 1,6 (≈ a altura fixa de antes).
- Minha ordem fica numa preferência por página (`ordem:<página>` = lista de ids), não no campo `position`: cada página tem a sua ordem padrão (status, data, nota) e a ordem arrastada passa por cima dela em todas as visões. Novos entram no começo; os filtrados guardam o lugar. As visões gerais (ItemViews, NotionTable, ItemBlocks, ColorList) ligam o ⋮⋮ sozinhas quando estão dentro de `MyOrderScope`; as grades próprias usam `OwnGrid`. Tarefas, hábitos e rotina continuam no `position` (D-anteriores).
- Ficaram de fora por enquanto: Metas (a visão usa os dados do calendário) e Cômodos.

## D106 — Tipos de compromisso livres, cor e etapas (08/12, noite)
- `events.kind` deixa de ter a lista fixa (só 1 a 40 letras). Os tipos (nome e cor) ficam na preferência `tipos-compromisso` (`saved` = mudados/novos, `removed` = excluídos) por cima dos 6 padrões (`domain/eventKinds.ts`). O AppShell lê a preferência e deixa a lista pronta para as funções do Calendário (`kindLabel`, `kindColor`).
- Cor do item do compromisso: `events.color` > pilar > cor do tipo (assim os compromissos com pilar continuam como estavam).
- Etapas em `events.steps` ({id, título}); o feito de cada etapa vai em `event_logs.steps_done` do dia (jeito 6B: quando repete, cada dia é separado). Marcar uma etapa cria o registro do dia com `done = false`.
- Letra das atividades: na letra Branca, `oklch(from …)` troca para letra escura quando a luminosidade do fundo passa de 0,66 (pedido: “gostei de como já tá, mas quero conseguir ler”).

## D107 — Minha ordem em Metas e Cômodos (08/12, noite)
- Metas usa a preferência `ordem:metas` (metas e projetos juntos, pelo id). Nos Cards, enquanto ela não arrasta, vale o prazo; depois, a ordem dela. A Linha do tempo não tem ⋮⋮ (é pelo prazo de propósito).
- Cômodos e tarefas da casa já tinham o campo `position` (que já manda na ordem do app todo), então o ⋮⋮ grava direto nele em vez de uma preferência. O arrastar dos cômodos só aparece com “Todos”.
- O arrastar passou a olhar só as linhas da própria lista (`Reorder.tsx`), porque o bloco do cômodo tem a lista de tarefas dentro.

## D108 — Ajustes de 09/12
- Letra das atividades: volta a ser sempre branca na opção Branca, nas cores originais. Tiramos a letra escura automática da D106; o escurecimento das cores claras (`min(l, .6)`) foi testado e ela achou escuro demais. O fundo continua em `--ib0` → `--ib` caso precise de um ajuste no futuro.
- Pendências: o escopo inicial é sempre `todas` (antes a Lista abria em `hoje`). O bloco da página principal ganhou `semprazo` (`!dueDate`, igual ao “Quando der” das Pendências).
- Casa: a visão `frequency` (mesmo id e nome do Catálogo) entra nas padrões; quem já tinha escolhido as visões liga no olho. `rooms` e `frequency` usam o `.room-block` do Catálogo. A Lista colorida guarda o agrupamento em `views.options.list.houseGroup` (`periodo` | `comodo`); a Lista/Tabela Notion das visões gerais ganha a coluna Cômodo quando os dados têm `houseRooms`.
- Painéis: `.hub-blk-body` com `flex: none`. Ele encolhia (min-height 0), o conteúdo vazava e a faixa do fim (`::after` sticky, que vem depois do corpo) aparecia no meio ao rolar.
- `OwnGrid` aceita `tail` (um último item fixo, fora do arrastar); o “+ livro” das Capas usa isso.
- Avaliações: a lista esconde as avaliações cujo alvo não está na coleção carregada (o alvo na Lixeira some da lista; nada é apagado, então volta se a coisa for restaurada). Na Avaliações geral (`withSummary`), Escritas e Para escrever não mostram o `PillGroup` das abas.

## D109 — Cápsulas coloridas e lista Coloridas opção A (09/12)
- `Capsule` (`src/features/common/Capsule.tsx`): a cor vem, em ordem, da escolha dela (preferência `cores-capsulas`, `{ map: { texto em minúsculas: cor } }`, vale no app todo para o mesmo texto), da cor própria da coisa (`fallback`, ex.: cor do gênero) ou da automática (nome de pilar → cor do pilar; senão uma das 12 cores por hash do texto). `CapsuleColors` lê a preferência uma vez por tabela/lista; sem ele a cápsula é só um span.
- `textCol` mostra texto em `Capsule` (número continua solto); `chipColor` passa a cor da coisa.
- Lista Notion: todas as colunas visíveis viram uma célula (as vazias ficam como espaço reservado) e, a partir de 48rem, `.n-props` é um grid de colunas de 8,5rem, para alinhar as cápsulas em fileiras. No celular continuam quebrando linha, sem os vazios.
- `ColorRow` (opção A): fundo branco com a borda esquerda e o quadradinho (inicial) na cor; os textos viram `Capsule` com o `onEdit` da linha. O checkbox usa `.c-row-check` (borda e marcado na cor).
- (09/12, depois) As cores escolhidas ficam num `CapsuleColors` só, no `AppShell`. `PickChip` com texto ganha `has-own-color` + `--c` quando ela escolheu cor, e o `CapsuleColorField` compacto (uma linha “Mudar a cor”, bolinhas de 1,15rem) no fim do menu. Nome de pilar nunca usa o mapa: a cor é `pillarVar`, e mudar ali grava o token `pillar.<key>` na aparência global (o mesmo de Configurações), para não ter duas cores para o mesmo pilar.
- Status/prioridade das tabelas (Pendências, Livros, Filmes/Séries) viraram `PickChip` (antes `<select>`), para dar a escolha de cor.

## D110 — O bloco das Inspirações em todas as páginas (09/12)
- `BlockCard`/`BlockGrid` (`src/features/common/BlockCard.tsx`): a faixa em degradê (`--p`) com etiqueta e nome em serifa (ou a foto, com a cor por cima), ações no canto (lápis, estrela, quadradinho), corpo branco com cápsulas, `children` e `meta`. O botão da faixa se chama “Abrir <nome>”.
- Usam: `ItemBlocks` (Blocos de todas as páginas), `RichCards` (Cartões das visões gerais), Cartões de Pendências/Caixa de entrada, Gêneros, Hobbies (com a foto), Explorar (com a foto e a cor da categoria), Metas, Catálogo. Os Cartões de Hábitos (`rich-card`) ganharam o mesmo desenho por CSS.
- (09/12, depois) `textCol` ganhou `pick` (opções, valor, onPick): a célula vira `PickChip` com `tint` (colorida como a cápsula). Ela pediu que tocar na cápsula de categoria troque a categoria, não só a cor. `genrePick` monta as opções de gênero (“Pai › Sub”) por tipo; `pillarPick` faz o mesmo com os pilares (Metas, Rotina, Hábitos, Compromissos).
- `ItemKanban` (`src/features/common/ItemKanban.tsx`): o Kanban das coisas com as classes do de Pendências (`kanban`, `k-col`, `k-card`), arrastar com `dataTransfer`. Livros e Filmes/Séries usam.


## D111 — Sagas de livros (09/12)
- Tabela `sagas` (migração 0018, rodada por ela com "Success"): nome, autora, sinopse, anotações e links. `books.saga_id` liga o livro à saga (a ordem continua em `series_order`); `books.links` guarda os links do livro. A avaliação da saga fica em `reviews` com o alvo `saga`.
- A migração transforma os nomes de saga já escritos (`series_name`) em sagas, um por nome (sem diferenciar maiúsculas), e liga os livros. Validada no Postgres local: duas vezes sem duplicar, e cada pessoa só vê as próprias.
- Telas (Estante, visualização Livro, página da saga e página do livro) esperando a aprovação da prévia https://claude.ai/artifact/FLi8d3GpZMbyJSWVyPgbme.

## D112 — Cada visualização com o seu jeito (09/12)
- Ela notou visualizações iguais. No código, `posters`=`gallery` (PostersGrid), `covers`=`moodboard` (CoversView) e `feed`=`agenda` (FeedView); e 6 visões de tarefa/hábito caíam na mesma lista de 30 dias nas páginas de coisas.
- Agora: `GalleryGrid` (como a galeria de Filmes), `PostersGrid` (nome por cima), `MoodView` (mural com `--tilt`/`--ar`), `FeedView` com a capa. Sem a moldura `Card` nas quatro de imagem.
- `allViewOptions(..., { things: true, form })`: páginas de coisas escondem `TASK_ONLY_VIEWS` (board, progress, chain, matrix, focus, bullet) e `agenda`; `form` só onde há `newItem` (Livros, Hobbies, Filmes/Séries, Wishlist, Músicas). O ForeignView nunca cria pendência numa página de coisas sem `newItem`.

## D113 — Estante com filtros e lombadas realistas (09/12)
A Estante mostrava só os lidos. Agora tem os filtros Todos, Lendo, Quero ler e Lidos (prévia aprovada), e abre em Todos. A escolha fica guardada nas opções da visualização (`shelfFilter`). Em Todos, a ordem é: lidos (pela data em que terminou), lendo e quero ler; abandonados entram no fim. O desenho da lombada (`spineLook().style`) sai do acabamento e da letra. Capa dura é sempre de tecido com filetes; letra em maiúsculas vira a moderna; as outras se dividem entre filetes e faixa de cor, de um jeito fixo por livro. A madeira "Média" (padrão) virou a da prévia: parede marrom e prateleira clara.

## D114 — Visualização Livro e o componente HardBook (09/12)
`HardBook` (src/features/books/HardBook.tsx) é a peça do livro de capa dura que aparece na visualização Livro e vai aparecer na página do livro e na da saga. A cor sai da capa (a mesma leitura da lombada); sem capa, usa a cor da lombada que ela escolheu, depois a cor do gênero e, por último, a cor sorteada da lombada. A fitinha aparece só no status "lendo", como ela pediu. O id da visualização é `hardbook`, com o rótulo "Livro". Ela fica ligada no padrão, mas quem já tinha guardado as próprias visualizações liga no menu, como acontece com qualquer visualização nova.

## D115 — Página do livro em faixa e avaliação pequena (09/12)
A página do livro saiu do modelo padrão (`ItemHero` com uma coluna do lado) e virou o layout da foto 4: faixa com o `HardBook`, Minha avaliação à esquerda e Sobre o livro à direita. A paginazinha continua com o `ItemHero` padrão, porque ela é estreita. A avaliação pequena (`ReviewMini`) usa `reviewDigest`. O resumo é a resposta "Em uma frase" (ou as três palavras). Os dois trechos saem de uma lista fixa de perguntas, na ordem de preferência (personagens, trecho favorito, como ficou depois, o que fica…), e as perguntas dela completam se faltar. O texto é cortado em 170 letras. A mesma peça vai servir para a saga, com as perguntas de livro falando "a saga". O campo Saga do livro procura a saga pelo nome, sem ligar para maiúsculas, e cria uma nova se não achar. `series_name` continua sendo preenchido com o nome, para as telas antigas (planilha, coluna Série). Os links do livro só aceitam http(s).

## D116 — Página da saga dentro de Livros (09/12)
A página da saga abre em `/biblioteca/livros?saga=<id>`, e `&v=<livro>` guarda o livro escolhido. É o mesmo jeito do `?b=` da página do livro: sem rota nova, e o "Voltar" do navegador funciona. Trocar o livro usa `replace`, para não encher o histórico. Sem livro escolhido, abre no que ela está lendo; sem nenhum lendo, abre no primeiro. A ordem dos livros é o número na saga, depois o ano. O progresso soma as páginas dos lidos e a página atual dos que está lendo. O gênero que aparece é o principal (sem subgênero) que mais se repete. Renomear a saga atualiza também `series_name` nos livros. A avaliação da saga (`target_type = 'saga'`) usa as perguntas e os aspectos de livro ("a saga" no lugar de "o livro"), entra nas Avaliações da Biblioteca e abre a página da saga. Excluir uma saga não foi pedido e ficou de fora.


## D117 — Ferramentas da Estante num botão só (09/12)
Ela pediu que a Estante seguisse o padrão das outras páginas. Por isso Madeira, Arrumar a estante e Enfeite saíram da barra e ficaram num popover (`ShelfTools`, ícone de chave, "Ferramentas da estante"). Ele só aparece na visualização Estante, ao lado de Visualizações e Desenhar. O popover fecha depois de cada ação. Os botões em si vão ser melhorados depois, quando ela pedir. A frase de ajuda embaixo saiu, porque o Guia já explica. Na página do livro, o Progresso foi para o topo da coluna da direita: o `HardBook` da faixa passava por cima dele. As visualizações de imagem (Pôster completo, Capas, Galeria…) do `ForeignView` não usam mais a moldura `Card`.

## D118 — Sagas como subpágina (09/12)
A página da saga saiu de `/biblioteca/livros?saga=` e foi para `/biblioteca/sagas?saga=<id>&v=<livro>` (o endereço antigo ainda abre a saga dentro de Livros, com “Voltar” para Livros). A migração 0019 deu às sagas `cover`, `total_books` (1–200) e `favorite`. O total mostrado é o maior entre `total_books` e os livros ligados (`sagaTotal`), e o que falta vira lugar tracejado. O status da saga (`sagaStatus`) é: completa quando todos os livros do total estão lidos; lendo quando há algum lido ou lendo; para começar, nos outros casos. O filtro fica guardado nas opções da visualização Coleções (`sagaFilter`). Salvar a saga reescreve `saga_id`, `series_name` e `series_order` (índice + 1) dos livros dela e limpa os que saíram. Excluir a saga limpa esses campos e manda a saga para a Lixeira. A capa dura (`HardBook`) entrou nas Avaliações (livro e saga, com `sagaAsBook`) e nas caixinhas das sagas.

## D119 — Avaliação de álbum guiada e Ouvir › Avaliações (09/12)
O álbum entrou em `reviews` com o alvo `album` (migração 0019), com 5 etapas próprias (`albumSteps`). A nota vai também para `music_albums.rating` quando a avaliação é concluída (`albumTarget`). As respostas antigas ficavam na preferência `avaliacao:album:<id>`. `useMigrateAlbumReviews` as passa uma vez para uma avaliação pronta: frase → frase, favorite → faixa_favorita, felt → como_sentiu, moment → momento, mais os sentimentos e o “me lembra”. Depois marca a preferência com `migrated: true`. Ele roda nas Avaliações e na página do álbum. A aba Avaliações da Música saiu; `?aba=avaliacoes` leva para `/ouvir/avaliacoes`. A Avaliações geral junta os 6 tipos. As chaves de visualização já guardadas continuam as mesmas (`LATER_KINDS`).

## D120 — Músicas com duração, letra e ordem no álbum (09/12)
`music_tracks` ganhou `duration_sec` (1–36000) e `lyrics` (até 20 000 letras). `parseTrackList` (src/domain/tracklist.ts) lê a lista colada: tira o número da frente e lê a duração do fim (com ou sem parênteses). Também separa “Música - Artista”; quando a primeira parte é o artista do álbum, entende “Artista - Música”. O limite é 300 linhas. A ordem do álbum é a `position` das músicas. Para mudar a ordem, as posições que elas já tinham são trocadas entre elas (`reorderPositions`), e assim o lugar delas na aba Músicas não muda. Na playlist, colar usa a música que já existe com o mesmo nome (e o mesmo artista, se os dois têm) e cria as que faltam, sem álbum. O total é a soma das durações conhecidas (`fmtTotal`). A visualização própria dos álbuns continua com o id `board`, agora com o rótulo “Discos”, para não perder o que ela já tinha ligado. As páginas de música, álbum e playlist usam a faixa da página do livro (`bk-hero`) na página completa e o `ItemHero` padrão na paginazinha.

## D121 — A Diária do Calendário com o jeito do bloco Rotina (09/12)
As linhas do `DayList` usam a classe `rt-item` (a mesma do bloco Rotina): ⋮⋮ + quadradinho + nome + horário e origem no `day-list-meta`. A coluna do horário (`day-list-time`) saiu. O que tem horário ganha uma alça que só avisa (`FixedHandle`), para que todas as linhas fiquem alinhadas. O `is-past` não apaga mais (opacidade .55 deixava a letra branca ilegível); o `is-now` usa o contorno do `rt-item` e o texto “agora”.

## D122 — Blocos a mais de cada página (13/12)
Ficam em `src/features/dashboard/extra/` (um arquivo por grupo de páginas), com a lista em `extra/index.ts` (`EXTRA_BLOCKS`: id `x:<nome>`, página `of`, tamanho padrão). O `registry.tsx` junta esses blocos ao `BLOCKS` com `extra: true`. O Personalizar mostra cada um embaixo do bloco da página (`extrasOfPage`), só com o botão Bloco (sem Número nem Botão redondo). Todos começam desligados. O que precisa ser guardado (a meta dos Marcos, o gênero em destaque) fica na preferência `dashboard-extra`. Os blocos usam as mesmas funções das páginas (nada de cálculo novo). Hábitos: o “Mapa do ano” escolhido para a página é a visualização Ano inteiro (`year`), que agora vem nas padrão. Regra: toda página nova ganha os blocos dela aqui, com a prévia antes.

## D123 — Altura dos blocos a mais, título do cartão, Casa/Beleza só de hoje (13/12)
Cada bloco a mais tem o tamanho padrão medido para o conteúdo (`extra/index.ts`). `refitExtras` (prefs.ts) troca, uma vez só (`xfit` na preferência `dashboard`), a altura dos blocos que ainda estão com o tamanho padrão antigo (`oldExtraSize`); os que ela mudou à mão ficam. `.card-head > .card-title` tem `flex: 1 1 0` para o título quebrar ao lado do símbolo. Foto que falta nos blocos a mais: `XPic` (símbolo da página). Blocos Casa e Beleza: `TaskListWidget onlyToday` (prazo = hoje) e o Casa sem as atrasadas da Rotina da casa; o número do topo usa a mesma regra. `isOwnModuleRoutine` (domain/day.ts) diz quais atividades da rotina são de Casa (`houseTaskId`) ou de Beleza (pilar Beleza sem mini rotina, confirmado por ela em 13/12; com mini rotina fica na Rotina): elas saem do bloco Rotina e do número dele. As de beleza de hoje aparecem no bloco Beleza (`widgets/BeautyToday.tsx`) e contam no número da Beleza.

## D124 — Cores do Calendário pela origem e ordem dentro do dia (13/12)
A cor escolhida no menu para cada página (`color.page.<página>`) vira a variável `--v-page-<página>` (engine.ts). `originColor(página, pilar)` (domain/pillars.ts): com pilar, `var(--v-page-<pilar>, pilar)`; sem pilar, `var(--v-page-<página>, var(--v-np))`, onde `--v-np` é a neutra (ou a neutra dos itens coloridos). `calendarItemsOn` põe essa cor em tarefas (página pela área), hábitos (`habitos`) e rotina (`rotina`; Casa: cômodo ou `casa`). Ordem dentro do dia: `CalendarOrder.tsx` (`useCalendarOrder('mes' | 'semana' | 'dia-detalhe')`, preferência `ordem:calendario-<visão>`), uma lista de chaves dos itens; `keepOrder` só mexe nos que já foram arrastados. A Diária continua com a ordem por período (D121).

## D125 — Sinopse que expande, lombada pela paleta e enfeites livres (13/12)
`ExpandText` (features/common) corta em N linhas e só mostra “Ler tudo / Recolher” quando o texto passa (ResizeObserver). Na `SagaBox`, a capa da saga é só para saga sem livros; com livros, aparecem as lombadas. A cor da lombada continua em `book.spine.color` (já sincronizada); `SpinePalette` só escolhe entre `SPINE_COLORS`, uma cor livre ou nenhuma (“Da capa”), por isso a cor não depende da ordem da estante. Enfeites: `position` passou a ser a fração da largura (0 a 1) onde o enfeite fica; `packShelves` continua decidindo entre quais livros ele entra, e `ornamentGaps` põe a margem para ele ficar no ponto escolhido quando a prateleira tem espaço sobrando (sem empurrar livros). O arrasto usa eventos na janela (o enfeite muda de prateleira no meio do arrasto), mostra um rascunho e grava uma vez ao soltar; `size` vai de 0,3 a 3. Sem migração: os campos `shelf`, `position` e `size` de `shelf_items` já existiam.

## D126 — Lixeira geral (13/12)
A exclusão continua sendo só `deleted_at` (soft delete, `useRemove`); a limpeza dos 30 dias (`purgeOldTrash`) não mudou. A Lixeira saiu de Configurações e virou a aba `lixeira` do Sistema (`?secao=lixeira` leva para ela). `features/settings/trash.ts` diz, para cada coleção, o tipo, o nome e a página de origem (tarefa pela área; título por filme/série; avaliação pelo tipo do alvo, com o nome do alvo buscado nas coleções). Ficam de fora os registros internos (marcações, ligações, preferências, layouts, histórico do sorteio). Apagar para sempre é uma linha só (`purge`); o que o banco apaga junto (`on delete cascade`: marcações, subgêneros, subpastas, rotina da tarefa da casa) é avisado na confirmação. Nenhuma cascata nova foi criada. Restaurar não restaura o “pai” sozinho (ex.: subgênero com o gênero ainda na Lixeira): cada coisa volta por conta própria.

## D127 — Sem “vibe” nos gêneros e perguntas de várias respostas (13/12)
O campo `vibe` dos gêneros saiu das telas, mas a coluna e o que já estava escrito continuam no banco (nada apagado; editar o gênero não mexe nele). Novo tipo de pergunta `multi` (review-questions): a resposta continua num texto só em `answers` (sem migração), separada por “, ”; `splitMulti` lê tanto a resposta antiga de uma opção só quanto as escritas por ela, `toggleMulti` marca/desmarca e a opção `none` (“Nada disso”) é exclusiva. Só “Chorou, riu ou arrepiou?” era de várias respostas na prática; as outras (Sim/Talvez/Não, ritmo, espera…) continuam de uma resposta, por serem excludentes.

## D128 — Cardápio, dinheiro dos lugares e itens avaliados (13/12)
Itens do cardápio e produtos são uma tabela só (`place_items`, migração 0020), com `place_id` opcional (`on delete set null`: excluir o lugar de vez não apaga os itens). A avaliação do item fica no próprio item (nota, data, quanto pagou, comentários, prós e contras, de novo, recomendaria), então ele aparece no cardápio do lugar e em Avaliações › Itens e produtos sem duplicar. Dinheiro em três partes que nunca se somam (`placeMoney`): orçamento (`places.budget` e `visit_budget`), estimativa (soma de `price` dos itens “quero”) e gasto real (soma de `visits[].spent`). `price` é sempre o do cardápio; `price_paid` é o do dia. As visitas continuam no jsonb `visits` (campos novos opcionais: hora, gasto, itens, fotos, experiência). Registrar uma visita com um item “quero” passa o item para “experimentei” com a data da visita. Fotos: `BlockCard` usava `<img src>` direto e não resolvia `midia:`; passou a usar `Photo`. `shrink` cai para JPEG quando o navegador não codifica WebP, aceita qualquer imagem que `createImageBitmap` abra, e o link assinado se renova a cada 50 min. Lugar “de comer” (`isFoodPlace`) só muda o nome da aba.

## D129 — Semanal do Calendário por largura e a grade única dos Hábitos (13/12)
A grade da semana (`.week-grid`, também na Rotina da casa) decide as colunas pela largura do próprio quadro (container query `wk`), não pela tela: 7 colunas só a partir de 62rem; de 34rem até lá, cartões de dia em `auto-fill` (mín. 15,5rem); abaixo, uma coluna. Nas 7 colunas, o item do Calendário vira grade (check, horário e lápis em cima; nome e origem embaixo com a largura toda) e o lápis aparece só ao passar o mouse; `hyphens: manual` para não picar palavras. A faixa `week-strip` (âncoras `#semana-<data>`) só aparece quando os dias não ficam lado a lado. `weekOfYear` conta semanas que começam no domingo (como `weekStartOf`). Hábitos: Semanal e Mensal usam o mesmo `HabitGrid` (só muda o número de dias, o cabeçalho e o Total); a ordem é a `position` dos hábitos (`useDragReorder('habits')`), a mesma do bloco da página principal, e não toca em outras coleções. A Diária continua mandando os feitos para o fim (o arrasto muda a `position`, que vale entre os não feitos e entre os feitos).

## D130 — Situação das tarefas do Catálogo e o que repor, sem tabela nova (13/12)
Ela escolheu não criar objetos nem manutenção agora (só o que já existe). A situação vem de `houseTaskStatus(bloco, logs, hoje)` (domain/house.ts), calculada dos checks da rotina ligada à tarefa: sem bloco = fora; as de “X vezes” olham a meta no período (`routinePeriodOf`/`routineTargetOf`); com dia hoje, feita ou para hoje; semanais/mensais com dia que passou sem check no período = atrasada (a mesma regra de `houseLate`); senão feita no período ou em dia com a próxima data (`nextDueOf`). “Para fazer” = para hoje + atrasada + falta. “Comprar ou repor” são os `wishlist_items` de área `casa` com o `room_id` do cômodo e status diferente de comprado; o `WishDialog` ganhou `roomId` para já abrir no cômodo. Moodboard: `MoodView` marca `is-text` quando não há foto; `object-position` alto; colunas por largura mínima (11rem), sem limite de 4.

## D131 — Favorito único por registro, em todas as visualizações (13/12)
Sem migração: todas as tabelas já tinham `favorite`. A ★ das visualizações genéricas (`ItemViews.tsx`) sai do próprio `GItem`: `favorite` e o `scope` (`props.scope`) dizem qual coleção atualizar (`FAV_COLLECTION`), e o `Pen` desenha a ★ junto do lápis (na linha, ou `fav-over` embaixo do lápis nas capas). Lugares, itens de lugar e hobbies têm o componente próprio (`PlaceFav`, `ItemFav`, `HobbyFav`), usado na página e nas visualizações, sempre gravando o mesmo campo. O filtro é local de cada página (`FavFilter`, não guardado), e não muda a ordem. A ♥ das músicas continua (identidade da Música), é o mesmo `favorite`. Álbuns e playlists ganham o botão nas próprias visualizações na parte da Música (3.12).

## D132 — Biblioteca de músicas e Painel de playlists como visões próprias (13/12)
Duas visões próprias novas (`library` e `panel`, em `views/types.ts` e `catalog/options.ts`), passadas como `extra` do `useItemViews` e postas primeiro no padrão. Quem já tinha escolhido as visualizações da aba (registros em `views`) não ganha a nova sozinha: ela aparece no olho para ligar (o app não liga nada por conta própria). Biblioteca (`LibraryViews.tsx`): `OwnGrid` em linha com a “Minha ordem” da aba (`ordem:musica-musicas`), uma grade de colunas que somem por container query (`mlib`), sem tabela nova; a ♥ grava o mesmo `favorite` da música. Painel: artistas e gêneros são calculados das músicas da playlist (`topOf`: os que mais aparecem, empate pela ordem); nada é guardado. Abrir a playlist continua sendo a página dela (`TrackTable` em ordem). As ★ dos cartões Discos e Playlists gravam `favorite` do álbum e da playlist (D131).

## D133 — Visões especiais calculadas, sem dados novos (13/12)
Temporadas (`watch/SeasonsView.tsx`), Ordem de leitura (`books/ReadOrderView.tsx`) e Por ano dos álbuns (`AlbumsByYear`) só leem o que já existe: `seasons` do título (o “Vi” usa `toggleEpisode`, a mesma regra da página, com a mudança de status), `sagaBooks` + `sagaTotal` (volumes faltando = total − livros na Biblioteca, até 12) e `year` do álbum. Nenhuma muda a ordem guardada: Temporadas usa a “Minha ordem” das Séries (o ⋮⋮); Por ano segue a ordem da aba dentro de cada ano. `useItemViews` ganhou `after` nas visões próprias extras, para a nova ficar depois da principal (Discos continua a primeira). Séries e Filmes têm opções diferentes agora (`SERIE_OPTIONS`); o tipo `WView` é o mesmo.

## D134 — Ordem das abas na `position` das visualizações (13/12)
A tabela `views` já tinha `position` (gravava o índice da opção). `usePageViews.enabled` passou a seguir a `position` (empate: a ordem das opções), então quem nunca mexeu vê tudo igual; `move` grava a posição de cada visualização ligada (as que ainda não estavam guardadas são criadas na posição). `ViewTabs` desenha na ordem de `enabled`. Sem migração. Isso só muda as abas: a ordem das coisas continua na “Minha ordem” (`ordem:<página>`) ou na `position` das coisas. “Minha ordem” nova: `ordem:sagas`, `ordem:generos` (só os gêneros de cima; os subgêneros seguem o gênero) e as categorias de `ordem:inspiracoes` (que já valia nas outras visões). `BlockGrid` ganhou `reorder`: dentro de uma `MyOrderScope`, põe o ⋮⋮ em cada bloco como a `ColorList`. Hábitos: `position` só é lida em Hábitos, no bloco de hábitos e no “Meu dia”; o Calendário ordena por horário e nome (e pela ordem própria dele, D124).

## D135 — Menu por pilar (14/12)
`NavGroupKey` passou a ter um grupo por pilar (`financas`, `saude`, `estudos`, `espiritualidade`, `beleza`) e `NavGroup.page` liga o grupo à página do pilar. `Sidebar` desenha esses grupos como `PillarGroup`: o nome é um `Link` (abre o painel) e a setinha (`nav-sub-toggle`) só chama `toggleGroup` (estado lembrado como antes). As páginas do grupo são `pagesInGroup(g)` (filhas da página do pilar), na ordem salva com o escopo do pilar (o mesmo de antes, então a ordem das subpáginas não muda). Nenhuma rota mudou; Mercado (`/mercado-e-cardapio`) ganhou `parent: 'financas'` sem `pillar`, para manter a cor. `isPillarGroup` substitui a comparação com `'pilares'` no Dashboard.

## D136 — Modelo das Finanças (14/12)
Migração `20261221000000_financas.sql` (aditiva): `fin_recurrences` (séries de entradas e contas fixas), `fin_incomes`, `fin_bills`, `fin_expenses`, `fin_investments`, `fin_investment_moves` (aporte, resgate, valor), `fin_reserves`, `fin_reserve_moves` (depósito, retirada, ajuste). RLS por dono, anon sem acesso, realtime, `touch_updated_at` e o gatilho `fin_same_owner` (não deixa ligar a registro de outra pessoa). Checks: paga exige data do pagamento, recebido exige data, valores ≥ 0 (o ajuste pode ser negativo). Categorias, formas de pagamento, limites, saldo inicial e data de início ficam na preferência `financas` (como as categorias da Wishlist), com padrões de ids estáveis: nada é semeado como dado dela.

## D137 — Regras do dinheiro (14/12)
Tudo calculado em `domain/finance.ts` (testado), nunca guardado: saldo disponível = saldo inicial (na data de início) + fluxos a partir dela; recebidas entram pela data em que entraram, contas pagas e gastos saem pela data do pagamento, depósitos na reserva e aportes saem do disponível e entram no recurso (retiradas e resgates voltam). Consumo = fixas pagas + variáveis; transferências nunca são consumo. “Atrasado/atrasada” é calculado pela data. O valor atual de um investimento é o último “valor” informado mais os aportes e menos os resgates posteriores (sem valor: o investido). Patrimônio = disponível + reserva + investimentos. Somas em centavos. Fechamentos de mês e ano se refazem a partir dos registros (editar o passado recalcula sem apagar); os avisos dizem o que falta em vez de estimar. Contas a prazo no cartão de crédito contam na data do gasto (fatura não é modelada).

## D138 — Séries com vencimentos independentes (14/12)
Cada vencimento é uma linha própria, criada por `useFinSync` até o fim do mês que vem, com id determinístico (`occurrenceId(série, data)`): dois aparelhos criam o mesmo registro, sem duplicar. `generatedUntil` guarda até onde já criou, então um vencimento excluído não volta. Editar “este e os próximos”: mesma regra → `applyFrom` muda a série e só os vencimentos em aberto a partir da data; regra diferente → `reschedule` termina a série antiga na véspera, remove os em aberto dela daí em diante e cria uma nova. Pagos e recebidos nunca mudam. Gráficos em SVG próprio (`finance/charts.tsx`): um eixo, cores `--fin-s1..s3` validadas para daltonismo (claro e escuro), legenda com 2+ séries, dica ao passar e “Ver em tabela”. `parseMoney` lê “6.000” como seis mil (grupos de 3 depois do ponto, sem vírgula).

## D139 — Fechamentos em cartões (14/12)
Fechamentos e Históricos de Finanças trocaram a tabela larga por cartões: o ano em resumo, o mês mais recente aberto e os outros em linhas que abrem. Nada novo é guardado; tudo vem de `monthSummary`. A tabela completa fica em “Ver em tabela” (acessível e para conferir). Componentes: `Closings.tsx` (History, MonthOpen, ClosingTable, YearCompare) e, em `shared.tsx`, `FinTile`, `YearNav`, `TableToggle` e `MonthlyHistory`.

## D140 — Menu com ícones nos pilares e Avaliações do Explorar sem abas (14/12)
O pilar no menu usa o mesmo ícone duotone das páginas (cor do pilar em `--pillar-c`) e a lista das subpáginas tem a borda na cor do pilar. Grupo com uma página só (Sistema) não mostra cabeçalho. Em Explorar › Avaliações, lugares e itens ficam na mesma página (pedido dela); links antigos com `?cat=itens` continuam abrindo a página.

## D141 — Saga em /ver/saga/<id> (14/12)
A saga virou um tipo de página como os outros (`ITEM_KINDS` ganhou `saga`): paginazinha pelo `usePeek` e página grande em `/ver/saga/<id>`. `SagaPage` mostra a versão compacta quando está dentro da paginazinha (`useInPeek`). O painel “livro escolhido do lado” saiu: tocar num livro abre a paginazinha dele, como em todo o app. `?saga=` em Sagas e em Livros redireciona para o endereço novo. As notas da saga (coluna `notes`, que já existia) se editam na aba Notas.

## D142 — Vezes no dia (14/12)
`house_tasks.times_per_day` e `routine_blocks.times_per_day` (1 a 12, padrão 1) e `routine_logs.times`. O check continua sendo o mesmo (`useToggleRoutine`): com mais de 1 vez, marcar soma 1 e `done` só fica verdadeiro na última; desmarcar uma feita tira 1. Registros antigos sem `times` contam como todas (se feitos) ou nenhuma. Regras em `domain/house.ts` (`perDayOf`, `timesDone`, `stepTimes`, `timesLabel`), testadas.

## D143 — Gênero com página própria e música separada (14/12)
`genero` entrou em `ITEM_KINDS`: paginazinha e página grande em `/ver/genero/<id>` (`GenrePage`), para gênero e subgênero. O detalhe dentro da lista saiu; `/generos?g=` redireciona. Ela pediu para separar gênero de música do de filmes, séries e livros: não criamos coluna nova, o tipo vem de `applies_to` (`isMusicGenre`: só `musica`). O Editar tem o Tipo (o subgênero herda o do principal); os de música não têm “Vale para” nem “Música que lembra”. Campos novos `genres.about` (texto longo) e `genres.links` (lista de {label, url}, até 50). O que é do gênero vem de `genreItems` (ele e os subgêneros; músicas também pelos álbuns do gênero; playlists que têm essas músicas; artistas) e os exemplos viram link por `matchExamples` (sem acento e maiúscula).


## D144 — Grupo Palavras (14/12)
`NavGroupKey` ganhou `palavras` (depois de `interesses`). `avaliacoes` mudou só de grupo (mesmo endereço e chave). O Caderno de Poemas é a página `poemas` (`/palavras/poemas`) com 6 filhas (`poemas-biblioteca`, `-fragmentos`, `-colecoes`, `-laboratorio`, `-oficina`, `-mapa`). No Dashboard, o grupo conta como Interesses.

## D145 — Modelo do Caderno de Poemas (14/12)
Migração `20261223000000_caderno_de_poemas.sql`: `poems` (texto guardado como foi escrito, até 200 mil letras; `style` e `cover` em jsonb; `refs`, `fav_lines` e `reading` em jsonb; `caret` = onde ela parou; `edited_at` muda só quando o texto muda, não quando favorita), `poem_versions` (número por poema, só criadas à mão), `poem_collections` (`poem_ids` uuid[] na ordem dela: o poema nunca é copiado; poema na Lixeira some da coleção na tela e volta se restaurado) e `poem_fragments` (`poem_id` aponta para o poema que nasceu dele). RLS por dono, realtime e o gatilho `poem_same_owner`. O padrão de aparência e o jeito de ler ficam na preferência `poemas`. Privado: nada do Caderno entra em outros módulos.

## D146 — Folha, análise e PDF do Caderno (14/12)
A folha (`PoemEditor`) guarda o texto local e grava 0,8 s depois de parar (ou ao sair), com cópia em `localStorage` (`vidari:poema-copia:<id>`) para recuperar; o poema só é criado na primeira letra e a rota troca de `novo` para o id sem remontar a folha (`bornFromBlank`). A Oficina e o Mapa usam `domain/poems.ts` (testado): sílabas poéticas aproximadas (ditongos decrescentes juntam, para na tônica), palavras sem as “vazias”, pares repetidos, diff de linhas (LCS) para as versões. Sem IA, por decisão dela. O PDF usa pdf-lib + fontkit no aparelho (carregado só quando ela pede), com as fontes .woff do fontsource embutidas em subconjunto; o que a fonte não tem vira a letra sem acento ou “?”. Música nas referências usa o embed oficial (`embedUrl`); conectar o Spotify ficou para depois. Ler em voz alta usa `speechSynthesis` do aparelho.

## D147 — Nome Poemas, título Pilares e cartões numa linha (14/12)
A página `poemas` agora se chama só “Poemas” (as rotas e chaves não mudaram). No menu, `.nav-group` usa a opção C (maiúsculas espaçadas + linha fina em `::after`), e o `nav-sep` de antes do primeiro pilar virou o título “Pilares” (chave `pilares` em `closedGroups`, que esconde todos os grupos-pilar). O `nav-sep` só ficou antes do Sistema, que não tem título. `.sub-hub` virou uma grade de uma linha (`grid-auto-flow: column`); o texto encolhe com o cartão (container queries) e no celular a linha rola de lado.

## D148 — Blocos de Poemas e Finanças (14/12)
Escolhidos na prévia: Poemas só com “Fragmentos” (P2 + P3 juntos: `QuickFragment` + até 7 fragmentos não transformados, embaralhados por dia com uma semente de data + id, trocando a cada 7 s; para ao passar o mouse ou focar e não roda sozinho com “reduzir movimento”). Finanças com os cinco, todos com as mesmas contas de `domain/finance` (sem estimar): `SaldoMes`, `ContasPagar` (pendentes do mês e atrasadas; o check grava `paga` + `paidDate` de hoje), `GastosCategoria` (`monthLimits`), `RegistrarRapido` (os mesmos diálogos de Finanças) e `ReservaInvestimentos` (`reserveProgress`).


## D149 — Modelo do Diário terapêutico (14/12)
Migração `20261224000000_diario_terapeutico.sql`: `therapy_journeys` (uma linha por jornada iniciada: situação andamento/pausada/concluída e onde ela parou), `therapy_sessions` (uma linha por capítulo e rodada; `chapter` 0 = Integração da jornada; respostas em `answers` jsonb, chave = id da pergunta, guardando também o texto da pergunta para o Arquivo e o PDF não dependerem do conteúdo mudar) e `therapy_entries` (tudo o que não é sessão, separado por `kind`: emocao, reflexao, descoberta, revisao, gatilho, padrao, estrategia, inventario; uma reflexão por dia por índice único). RLS por dono, gatilho de `updated_at` e realtime, como nas outras tabelas. “Fazer de novo” cria uma rodada nova em vez de apagar a anterior, para que Minha evolução compare.

## D150 — Conteúdo das jornadas em texto marcado e carregado sob demanda (14/12)
Cada jornada é um arquivo em `src/features/diary/content/` escrito num formato simples (uma marca por linha: `#` título, `>` preparação, `=` contexto, `?` perguntas, `!` exercício, `+` campos do exercício, `~` integração, `.` encerramento, `*` campos do encerramento), lido por `parseChapters`. Os títulos ficam em `journeys.ts` e o teste `content.test.ts` confere que todas as 20 jornadas têm 14 a 16 capítulos, os mesmos títulos e todas as etapas. Os ids das perguntas vêm da posição (`c3-inv-2`): mudar a ordem das perguntas de um capítulo já respondido trocaria as respostas de lugar; por isso o texto da pergunta também é guardado com a resposta. Os arquivos são carregados só quando a jornada abre (import dinâmico).

## D151 — Páginas e blocos do Diário carregados à parte (14/12)
Com o Diário, o arquivo principal passava de 2 MiB, o limite de cache do PWA (workbox), e o build falhava. As 8 páginas do Diário usam `lazyRouteComponent` e os validadores de endereço ficaram em `search.ts`; os blocos D1–D3 usam `React.lazy`. O principal ficou em ~2,08 MB: a folga é pequena, e as próximas páginas grandes devem nascer já carregadas à parte.

## D152 — Privacidade do Diário sem criptografia extra (14/12)
O pedido proíbe dizer que há criptografia sem implementá-la. O Diário não tem criptografia própria (o Cofre tem); a página Privacidade diz exatamente isso: RLS por conta, HTTPS, o disco criptografado do Supabase, e que quem entra na conta lê o Diário. Nada do Diário aparece em outros módulos, notificações ou na busca geral; os blocos do início não mostram respostas antigas; na Lixeira o rótulo é só “Registro do Diário”. “Apagar tudo” manda para a Lixeira (30 dias) pela fila de gravação, pedindo a palavra APAGAR.

## D153 — Modelo da Beleza (14/12)
Migração `20261225000000_beleza.sql`: `beauty_areas`, `beauty_products`, `beauty_cares` (etapas em jsonb com `productId` e quantidade; `product_ids` uuid[] para os outros produtos), `beauty_care_logs`, `beauty_packs` (uma linha por embalagem: comprada, aberta, acabou), `beauty_tasks` e `beauty_uses` (um uso = um dia, com o cuidado e o bloco da rotina de onde veio). As tarefas que repetem seguem a Casa (D60): `beauty_tasks` é o catálogo e `routine_blocks.beauty_task_id` é o único bloco que recebe o check (`routine_logs`); as funções de `domain/house.ts` ficaram genéricas (`houseTaskId` | `beautyTaskId`). Tarefa “uma vez só” mora em `tasks` (área e pilar beleza, com `beauty_area_id`, `beauty_care_id` e `minutes`), para aparecer em Pendências. Rotinas de beleza = blocos com pilar beleza sem tarefa de casa/beleza; as etapas ganharam `careId`. Nada é copiado: o cuidado guarda ids de produtos e a rotina guarda ids de cuidados.

## D154 — Contas dos produtos só com dados reais (14/12)
`productStats` (testado): usos, primeiro e último uso, média por semana (só com 2 usos ou mais), usos por embalagem (média das embalagens já acabadas; senão o “rende quantos usos” que ela digitou; senão nada), quanto falta na embalagem atual e a data prevista (o que falta ÷ usos por dia). Sem dados, a tela diz “sem previsão ainda”. “Perto de acabar” = em uso e acaba em até 14 dias ou falta 15% ou menos. O primeiro uso abre a embalagem e passa “quero comprar”/“pausado” para “em uso”.

## D155 — Pergunta do uso depois do check e Wishlist sem duplicar (14/12)
Opção 2a da prévia. `useToggleRoutine` chama `askAfterCheck` (store `beauty-ask`); o `UsePrompt` é global (montado no AppShell só quando há pergunta), então vale em qualquer lugar onde o check acontece. Pula os produtos que já têm uso naquele bloco e dia. Na Wishlist, os produtos com status `quero` aparecem numa seção própria lida de `beauty_products`, sem criar linhas em `wishes`.

## D156 — Limite do cache do PWA em 3 MiB (14/12)
Mesmo com as páginas, os blocos e a seção da Wishlist da Beleza carregados à parte, o arquivo principal chegou a ~2,10 MB, acima dos 2 MiB padrão do workbox. Subimos `maximumFileSizeToCacheInBytes` para 3 MiB em `vite.config.ts`, para o app continuar funcionando sem internet. Dividir o arquivo principal fica como melhoria futura.

## D157 — Beleza no formato da Casa: telas compartilhadas por um “Space” (14/12)
Ela pediu a Beleza igual à Casa (catálogo por área, rotina com calendário, produtos). Em vez de copiar as telas, `features/house/space.ts` define um `Space` (as palavras — cômodo/tarefa ou área/cuidado, com o gênero —, as coleções, a chave de ligação `houseTaskId`/`beautyTaskId`, as páginas, as cores, os dados e as ações). `SpaceCatalog`, `SpaceRoutine`, `RoomDialog` e `RoutinePlanner` recebem o Space; Casa e Beleza usam o mesmo código. Para isso `beauty_tasks.area_id` virou `room_id`. O cuidado agora é o próprio `beauty_task` (com `product_ids` e `steps`); `beauty_cares`/`beauty_care_logs` ficam no banco, sem uso na tela. Links antigos `/item/cuidado/…` abrem a página do cuidado novo.

## D158 — Usos pelo check, sem pergunta (14/12)
Opção 1A da prévia (substitui a pergunta da D155). `useToggleRoutine` chama `usesAfterCheck(block, date, delta)`; o `AutoUses` (carregado só quando há fila) registra 1 uso de cada produto do cuidado (os dos passos e os “que uso”, sem os finalizados/descartados) ou tira, ao desmarcar. Nas de várias vezes no dia, cada vez conta.

## D159 — Compra do produto em Finanças (14/12)
Opção 2A. Embalagem nova com preço cria `fin_expenses` (descrição = nome do produto, categoria `beleza`, data da compra) e guarda o id em `beauty_packs.expense_id`; excluir a embalagem exclui a despesa. “Para comprar” (perto de acabar + quero comprar, `toBuy`) é a lista pronta para a página Mercado quando ela existir.

## D160 — “Quantas vezes” e Montar a rotina (14/12)
`per_period` (1–31) em `house_tasks` e `beauty_tasks`: sem dias marcados, vira a meta da semana/mês do bloco da rotina (`flexTarget`); com dias, o número de dias manda. O planejador (`domain/plan.ts`, testado) trabalha num rascunho guardado na preferência `montar-casa`/`montar-beleza` (sobrevive a sair e voltar; vale entre aparelhos). “Confirmar” aplica só as mudanças: grava os dias na tarefa e cria/atualiza o bloco; sem nenhum dia, sai da rotina (fica no Catálogo); as flexíveis não encaixadas continuam como estão. Celular: tocar no item e no dia (arrastar no toque não é confiável).


## D161 — Barra padrão das páginas (15/12)
`features/common/Toolbar.tsx`: `useOwnViews` (abas + olho sobre `usePageViews`), `ToolbarTop`, `CountChips` (chips com contagem, o escolhido em roxo), `PillSelect` (select dentro de `.filter-pill`, `is-on` quando filtra) e `ToolbarRow`. Novos tipos de visualização (`byarea`, `areatabs`, `sections`, `mural`, `bytag`, `shelf`) só no código: `views.type` é texto livre, sem SQL. As páginas refeitas usam a barra; as outras migram quando forem revistas.

## D162 — Rotina em camadas e cartões por vez no Montar a rotina (15/12)
A Semanal da Casa/Beleza mostra só semanais e mensais; a Mensal, só mensais (antes repetia as de baixo). No planner do Mês, cada vez que falta (`per_period`) é um cartão próprio, para encaixar em dias diferentes.

## D163 — Catálogo: A principal, C (abas) e D (seções) como visões (15/12)
Escolha dela na prévia: o bloco A (cabeçalho claro com progresso da semana) é o padrão; Abas e Seções são visualizações a mais (ligadas por padrão), com a aba aberta no primeiro cômodo.

## D164 — Revisões do Diário na Rotina (15/12)
Preferência `diario-revisoes` guarda os ids dos `routine_blocks` criados (diária, semanal pelo dia da semana, mensal pelo dia 31 = último dia), o horário e as pendências de revisão de jornada. Concluir uma jornada cria uma `task` em Pendências (“Revisão da jornada …”, para hoje); fazer a revisão dessa jornada a conclui. Os blocos levam só o título “Revisão diária/semanal/mensal”: nada do conteúdo do Diário sai dele.

## D165 — Página Privacidade do Diário removida (15/12)
Pedido dela. “Exportar tudo” e “Apagar tudo” foram para o Arquivo pessoal (“Cuidar dos meus dados”); o texto sobre como o Diário é guardado foi para o Guia. `/palavras/diario/privacidade` redireciona para o Arquivo.

## D166 — Oficina: rimas e “Salvar como versão” (15/12)
`rhymeKey` (da vogal da sílaba forte até o fim, sem acento, com a mesma separação de `wordSyllables`) e `rhymeScheme` (letras A, B… só para finais que se repetem) em `domain/poems.ts`, testados. O rascunho ao lado nunca muda o poema: “Salvar como versão” cria uma `poem_versions` com o texto do rascunho e a nota “Rascunho da Oficina”.

## D167 — Tentativas do Laboratório (15/12)
Preferência `poemas-laboratorio` guarda, por tema, os ids do que foi salvo dali (fragmento ou poema). O ✓ conta essas tentativas; itens excluídos somem da lista sozinhos. Sem coluna nova no banco.

## D168 — Agrupar × visualização no Catálogo (15/12)
Pedido dela: “Por frequência” ao lado de “Por área”, com as mesmas 3 visualizações. O agrupamento (`by`: área ou frequência) é um botão à parte (Segmented “Agrupar o catálogo”); as abas são só o jeito de mostrar (Blocos/Abas/Seções). A antiga visualização `frequency` saiu dos IDs (registros salvos com ela são ignorados pelo `usePageViews`).

## D169 — Mercado em Finanças, Alimentação em Saúde (15/12)
A página “Mercado e cardápio” (`/mercado-e-cardapio`, planejada) virou **Mercado** em `/pilares/financas/mercado` (com redirecionamento do link antigo); o cardápio saiu. **Alimentação** entrou em `/pilares/saude/alimentacao`. As duas são páginas em construção até ela especificar.

## D170 — Identidade Visual: uma rota com partes por parâmetro (15/12)
`/pilares/beleza/identidade-visual?parte=…&aba=…&id=…` (`features/visual/search.ts`): as 8 partes, as sub-abas e o item aberto ficam no endereço (voltar do navegador funciona), sem 3 níveis de páginas no menu. Nome final escolhido por ela: “Identidade Visual”.

## D171 — Identidade Visual: dados (15/12)
10 tabelas `visual_*` (migração `20261227000000_identidade_visual.sql`, RLS por usuária, Realtime, Lixeira). A imagem fica só em `visual_refs` (bucket privado `midia:`); painéis e combinações guardam o `refId`, então tirar uma imagem de um painel ou categoria nunca apaga a original. Os elementos do painel são um `jsonb` (até 400 kB) com `x, y, w, h, rot, opacity` e os campos do tipo; versões em `visual_panel_versions`. Estilos e termos do app são marcados por uma linha em `visual_library` com `builtin_key`; os criados por ela têm `builtin_key` nulo e os dados extras em `data`.

## D172 — Hipóteses: regra fixa, nunca diagnóstico (15/12)
Cada resposta vira pistas (`features/visual/evidence.ts`); uma hipótese aparece quando um traço soma peso ≥ 3 vindo de pelo menos 2 respostas diferentes (`domain/visual.ts`, testado). Só a resposta dela é gravada (`visual_traits` com `source = hip:<traço>`: aceita, editada ou recusada); recusadas não voltam sozinhas. O app nunca diz quais cores “ficam bem”: o Atlas e as descrições de paleta só observam (temperatura, intensidade, contraste).

## D173 — Painéis: editor e exportação (15/12)
Editor em HTML (posição absoluta numa “prancha” escalada), sem biblioteca externa; salva 0,7 s depois da última mudança e ao sair. Desfazer/refazer guardam até 60 estados. O corte da imagem usa zoom + posição (`object-position` e `scale`), igual na tela e no PNG/PDF (`panelExport.ts`: canvas em 2×; PDF com pdf-lib, página do tamanho do painel). Restaurar uma versão guarda antes a de agora como versão.

## D174 — Minha evolução congelada (15/12)
“Registrar este momento” copia para `visual_snapshots.data` o perfil, atual, desejado, paletas (favoritas ou todas), estilos e termos marcados, referências e painéis favoritos e os gostos mais fortes. Mudar o resto depois não muda o registro; a comparação (`compareSnapshots`) é só entre registros.

## D175 — Blocos da página inicial completos (15/12)
Regra D122 aplicada à Identidade Visual (5 blocos, código carregado só quando o bloco aparece) e às páginas recentes que tinham menos de 5: Poemas (+4), Diário (+2, sem mostrar nenhum conteúdo escrito) e Beleza (+3). O bloco genérico da Identidade Visual conta os painéis, não as pendências da Beleza.

## D176 — Botões da Identidade Visual sempre com cor (15/12)
Regras só dentro de `.vi-wrap` (não muda os botões das outras páginas): comum = lilás (`--vi-btn`, marca 15% sobre a superfície) + borda + letra roxa; escolhido/ação principal = roxo cheio com letra branca; etapas da Jornada e passos de Sobre mim na cor da etapa (`--c`), sempre preenchidos. O Início perdeu o seletor Descoberta/Criação (ela não entendeu): as duas seções ficam empilhadas.

## D177 — Sobre mim: o app ensina, ela escolhe (15/12)
Nova parte `sobre` com hub de 6 temas e 4 passos cada. As respostas vão para `visual_answers` com `stage = 'sobre-mim'` (perguntas `coloracao-foto`, `coloracao-teste`, `coloracao-resultado`, `coloracao-pratica`, `corpo-medidas`, `corpo-formato`, `corpo-pratica`), que a Jornada e as hipóteses ignoram. As conclusões são `visual_traits` (lado perfil) com os temas novos `coloracao` e `corpo`, então aparecem também em Meu estilo. Parte 2 (Meu rosto, Escala e linhas, Provador, Meu guia pessoal com PDF) fica para a próxima entrega; os cartões mostram “Chega na próxima entrega”, sem botão falso.

## D178 — Coloração: estação como hipótese (15/12)
Muda a D172 só aqui, a pedido dela (“quero saber o que fica melhor em mim”): o teste diz uma estação provável, sempre com o aviso de que é hipótese (luz e câmera mudam; a análise profissional é mais confiável). Conta (`domain/aboutMe.ts`, testada): cada resposta soma nos eixos temperatura, intensidade e profundidade (tecido vale 2, pergunta 1; “não sei/não vejo diferença” não conta), normalizados de −1 a 1; o eixo mais forte escolhe a família e os outros dois a estação (das 12); abaixo de 0,15 em todos, “ainda não dá para dizer”. As paletas das 12 estações estão em `content/seasons.ts`. A comparação com as paletas dela usa ΔE (Lab): até 16 = continuar, acima de 25,6 = usar com cuidado; cores da estação longe de tudo que ela tem = começar a usar. A paleta salva tem só as cores que ela marcou “Me ilumina”, com a etiqueta `coloração` (que fica fora da comparação).

## D179 — Meu corpo: formato pelas proporções (15/12)
Medidas em cm (ou respostas do espelho) guardadas só na conta dela. Regras: oval se a cintura ≥ 90% do busto e do quadril; ampulheta se ombros (ou busto) e quadril diferem até 5% e a cintura ≤ 75% do menor; triângulo se quadril > ombros × 1,05; invertido se ombros > quadril × 1,05; senão retângulo. Pernas longas se entrepernas/altura > 0,47, tronco longo se < 0,44. Os exercícios não têm resposta certa: o princípio aparece depois e, se ela confirmou um formato, diz qual costuma equilibrar mais para ele.

## D180 — Guarda-roupa: uma rota com partes por parâmetro (16/12)
`/pilares/beleza/guarda-roupa?parte=…&aba=…&id=…&peca=…&dia=…` (`features/wardrobe/search.ts`), como a Identidade Visual (D170). `id` abre a ficha da peça ou o look; `peca` é a peça principal da combinação (separada de `id` para não abrir a ficha por cima).

## D181 — Guarda-roupa: dados (16/12)
5 tabelas `wardrobe_*` (migração `20261228000000_guarda_roupa.sql`, RLS por usuária, Lixeira): opções (categorias, estados, cores… e campos próprios; as do app têm `builtin_key` e podem ser escondidas, não apagadas), peças, looks, planos e usos. O uso é uma linha por peça por dia (`wardrobe_wears`); o “Usei” do calendário grava só as que faltam (`wearsToAdd`), então nunca duplica. O look guarda uma cópia da foto de cada peça, para continuar aparecendo se a peça sair do acervo; a foto só é apagada do armazenamento quando nenhum look a usa.

## D182 — Combinação explicada, sem nota mágica (16/12)
`suggest()` em `domain/wardrobe.ts` (testado): só peças em estado “disponível”; cada sugestão soma pontos por relação de cor (neutro, mesma família, análoga, complementar, pela cor de verdade em Lab), estilo, ocasião e clima em comum, e cada ponto vira uma frase (“por que combina”) e cada risco um cuidado. Peça para redescobrir = nunca usada ou sem uso há 60 dias. Leitura de cores da foto só sugere (a usuária toca para aceitar).

## D183 — Guarda-roupa: as 4 perguntas sem resposta (16/12)
Ficou o padrão proposto na prévia: (1) sem “tirar o fundo da foto” (o modelo pesa ~40 MB e a biblioteca é AGPL), e não há botão falso; (2) looks planejados aparecem só no calendário do Guarda-roupa, não no Calendário principal; (3) a paleta da Coloração não entra como critério da combinação; (4) o preço da peça fica só na ficha, sem lançar em Finanças. Qualquer um pode mudar depois, se ela pedir.

## D184 — Identidade Visual no padrão do site (16/12)
Substitui a D176 a pedido dela (“igual às outras páginas”): partes de cima (`PartsRuler`) e sub-abas (`SubTabs`) usam a régua padrão (`view-tabs` + `PillGroup`, barra branca, escolhida em roxo); botões e chips voltam ao padrão (branco com borda, escolhido em roxo); passos, etapas e o roteiro viram cartões brancos com uma faixa da cor à esquerda. O Guarda-roupa usa os mesmos componentes.

## D185 — Diário integrado ao resto do app (16/12)
Substitui a parte “nada do Diário aparece em outros módulos” da D152, a pedido dela. Continua: sem criptografia própria (dito no Guia), Lixeira só com “Registro do Diário”, notificações e blocos do início sem mostrar respostas. Novo: registros do Diário entram nas Ligações (tipo `diario`, rótulo título ou tipo + data; reflexões vazias ficam de fora), têm “Ligado a” no Arquivo e podem virar poema.

## D186 — Ligações em tudo e “Escrever no Diário” (16/12)
`entity_links` aceita tipo livre, então os tipos novos (poema, fragmento, peca, look, referencia, painel, paleta, combinacao, produto, diario, gasto) não pedem SQL. Os que têm página própria abrem nela (`PAGE_OF` em `useLinkables`); os outros abrem a paginazinha. “Escrever no Diário” grava um registro `descoberta` (o `kind` do banco só aceita os 8 tipos, e a reflexão é uma por dia) com `data.about = {type,id,label}` e a ligação `escrevi sobre`.

## D187 — Integrações C2–C8 (16/12)
Muda os itens 2 e 4 da D183. C2: o Laboratório usa `matchCombination` (peças disponíveis da mesma função e cor ΔE ≤ 40) e o painel reaproveita a mesma foto (referência com a etiqueta guarda-roupa, sem copiar arquivo; a foto não é apagada enquanto uma referência a usa); a paleta da Coloração só informa na ficha (ΔE ≤ 16), não entra na nota da combinação. C3: estado embutido `quero-comprar` (indisponível). C4: preferência `calendario:looks` (padrão ligado). C5: “Lançar como gasto” abre o `ExpenseDialog` com `seed` (categoria pelo nome: Vestuário/Roupas/Moda ou Beleza; senão Compras) e liga a coisa ao gasto (`comprei`). C6: referência sem imagem com `sourceUrl` = primeiro link, ligada à inspiração; se já existe, o botão abre a referência. C7: rascunho em Poemas com o texto do registro (etiqueta diário), ligado `veio de`. C8: `?planejar=&lugar=` no Guarda-roupa abre o Planejar look e liga look → lugar (`para ir a`).

## D188 — Mais integrações M1–M12 (16/12)
Um só lugar abre o gasto preenchido: `useExpenseAsk` (store) + `ExpenseAsk` montado no AppShell (o código de Finanças só carrega quando ela pede); liga a coisa ao gasto (`comprei`; nas visitas, nota `visita:<id>`, que marca “lançado”). M3: preferência `calendario:emocao` (padrão ligado), só a emoção e a intensidade; `emotionColor`/`strongestByDay` foram para `diary/emotion.ts` (leve). M5: `moodByHabit` (testado), maior intensidade do dia, mínimo 5 dias de cada lado, últimos 90 dias. M8/M9: a referência usa a mesma imagem (sem cópia); trocar o pôster de um filme não apaga o arquivo se uma referência o usa. M10: `?usei=` no Guarda-roupa abre o Registrar uso. M11: bloco próprio `conexoes`, fora do layout padrão (como a Caixa de entrada). M12: até 16 em volta; o resto fica na lista. M4 não foi feito: não existe busca geral no app (a busca do “+ Ligar” já acha o Diário); perguntar a ela se quer uma busca geral.

## D189 — Saúde: cor, dados e uma fonte só (17/12)
Saúde é amarela (`#d9a21b`), com letra escura sobre o amarelo (`--saude-ink`). 7 tabelas novas (`health_specialties`, `health_pros`, `health_items`, `fit_exercises`, `fit_sessions`, `fit_logs`, `body_checkins`). Especialidades: as 4 de fábrica vivem no código (`BUILTIN_SPECIALTIES`); editar ou esconder uma delas grava uma linha com `builtin_key` por cima. Situações: 7, agrupadas em A fazer (pesquisar, pesquisando, agendar), Agendados (agendado, aguardando retorno) e Realizados (realizado, cancelado). Valor pago → `offerExpense` (categoria saúde); nunca lança sozinho.

## D190 — Treinos: plano da semana, demonstração própria e hábito (17/12)
O plano da semana é `fit_sessions.weekdays` + `plan_order` por dia (não existe tabela de plano): escolher a série de um dia liga o dia na série. Modalidades principais fixas na Semana (Musculação, Yoga, Alongamento, Postura) e as outras aparecem quando usadas; o foco do dia é `focus`, e o nome padrão é “Modalidade · Foco”. Demonstração só com arquivo dela (`uploadFile`, até 20 MB, bucket `midia`); sem arquivo, “Sem demonstração” (S1). O histórico guarda a foto do treino em `fit_logs.entries` (mudar a série depois não altera o passado). Hábito: a marca é gravada uma vez com `source = 'treino'` e `source_id` = id do treino feito; apagar o treino desmarca só se a marca veio dele; marcar o hábito à mão tira a origem. Fechar o “Iniciar treino” no X guarda o treino (localStorage) sem reabrir sozinho; recarregar no meio do treino reabre.

## D191 — Progresso sem julgamento (17/12)
Registro de sábado com tudo opcional; medidas próprias com chave `x:Nome` (preferência `saude:medidas`); fotos por ângulo (frente, lado, costas, outro). Gráficos só com o que ela registrou, sem metas, faixas “ideais” ou comentários.

## D192 — Busca geral (17/12)
Lupa ao lado do “Salvo” e Ctrl/⌘+K; a janela só carrega quando abre. Procura no aparelho (`searchAll`, testado): páginas, tudo de `useLinkables`, o texto do Diário, dos Poemas e dos Fragmentos, tarefas, compromissos, hábitos, tarefas da casa e da beleza, contas e entradas. Sem acento e sem maiúsculas; todas as palavras precisam aparecer; resultados por grupo, com o trecho quando achou dentro do texto. Fecha a M4 da D188.

## D193 — Janela lateral rola no computador (17/12)
No computador a janela lateral (`Dialog side`) tinha `overflow: hidden` e só rolava quando tinha a área `.cz-body`. Regra única no CSS: sem `.cz-body`, a própria janela rola (`overflow-y: auto`, `overscroll-behavior: contain`). Vale para todas as janelas laterais do app; e2e confere a rolagem com a roda do mouse.

## D194 — Séries e exercícios (17/12)
O formulário da série ficou curto e não mexe mais nos exercícios: eles são geridos na página da série (`series.tsx`: `ExercisesPickerDialog` com seleção múltipla e criação na hora, sem janela dentro de janela; `ItemRxDialog`; `DayChips` grava `weekdays` direto). Ao criar, abre a página grande. A aba Séries agrupa por modalidade e mostra qual série cai em cada dia. “Fazer só este agora” usa uma sessão virtual (`ex:<id>`) no treino guiado; o registro fica no Histórico sem série ligada. O treino guiado espera a biblioteca de exercícios carregar antes de montar.

## D195 — Visualizações de Médicos (17/12)
`usePageViews('saude-medicos')` com 5 visões, todas ligadas por padrão (pedido dela): Lista (a de antes, com as abas), Cartões, Tabela, Quadro e Calendário. Quadro e Calendário mostram todas as situações (não seguem a aba); no Calendário o item vai pela data ou, sem data, pelo prazo. Mudar para Realizado em qualquer visão segue o mesmo caminho da lista (data de hoje, oferecer gasto e repetição).

## D196 — Treinos na Rotina do dia (17/12)
Sem SQL: as séries do dia entram como itens virtuais `workout` (`workoutItemsOn`) só na visão Dia, pelo dia da semana, com horário e duração se tiver. Feito = existe registro do treino naquela data. O check cria um registro rápido (`entries: []`, concluído) e marca o hábito ligado; desmarcar apaga só registros rápidos. Se o treino foi feito pelo “Iniciar”, desmarcar avisa para apagar pelo Histórico. “Iniciar” aparece só no dia de hoje.

## D197 — Treinos em duas réguas (17/12)
Pedido dela: Hoje, Semana e Evolução (o dia a dia) numa régua; Séries e Exercícios (o que ela monta) em outra, ao lado (`.tabs-pair`, duas `ViewTabs` com o mesmo valor; a bolinha só aparece na régua da aba escolhida). Hoje sem os botões de treinar outra série ou criar série (Iniciar uma série de outro dia: pela aba Séries). Histórico embaixo da Evolução (B2).

## D198 — Progresso geral da Saúde (17/12)
`health-progress.ts` (testado): período até o fim do mês ou do ano (para pegar o registro deste sábado), planejados só até hoje; check-up por especialidade visível = último Realizado + “repetir a cada X meses” (em dia, vence logo em 60 dias, atrasado, agendado se houver um agendado futuro, sem “repetir”, sem registro); semanas seguidas com treino (a atual só conta se já tiver treino). Só números do que ela registrou, sem metas nem julgamentos. Alimentação aparece como “em construção” até a especificação dela. Sem SQL.

## D199 — Estudos: modelo de dados (20/12)
4 tabelas: `study_groups` (idioma, nível/categoria, área, continente; `parent_id`), `study_topics` (status, 3 marcadores, favorito, datas, `parent_id` para subtópicos, `info` para os países), `study_notes` (um caderno por tópico, `topic_id` único, blocos em JSON + `plain` para a busca) e `study_materials`. As sessões de estudo são `events` com `kind 'estudo'`, `pillar 'estudos'` e `study_topic_id`/`study_group_id`; o check de feita usa `event_logs`, igual ao Calendário (aparecem no Calendário geral sem copiar nada).

## D200 — Estrutura inicial sem duplicar (20/12)
A estrutura (idiomas por nível, 11 categorias pessoais, curiosidades, 193 países) é criada na primeira visita com ids fixos (`stableId(dono|estudos|chave)`) e `insertMissing` (só insere o que falta). A preferência `estudos-estrutura` guarda a versão; outro aparelho que abrir ao mesmo tempo não duplica. Informações dos países começam vazias (E2). Tópicos repetidos entre níveis foram juntados (E5).

## D201 — Caderno, Fichário e Biblioteca (20/12)
O Fichário não guarda cópias: lê os cadernos (`study_notes`) e monta divisórias pela área e pelos grupos. A nota é criada no primeiro texto, com id fixo por tópico (`note|topicId`), e salva sozinha (700 ms). A Biblioteca de Estudos são ligações (`entity_links`, relação `estudo`) entre um livro/filme/série/música/álbum/playlist e um tópico (`estudo`) ou área (`estudo_grupo`); nada é duplicado (E1). Novos tipos de ligação não precisam de SQL.

## D202 — Menu com seções de Estudos e Espiritualidade (20/12)
Pedido dela: Estudos e Espiritualidade continuam em Pilares (com a setinha e as subpáginas) e também viram seções próprias depois de Pilares (`MENU_SECTIONS`). O nome da seção leva à página principal; a setinha esconde (`secao-<grupo>` em `closedGroups`). A ordem das partes do menu fica na preferência `page-order` no escopo `__menu` (`sortKeys`, testado), mudada em “Mudar a ordem”; o Sistema fica sempre no fim. Com o menu recolhido, as seções não repetem (os pilares já aparecem).

## D203 — Navegação sem piscar (20/12)
Causa: a primeira vez que uma página abria, as coleções dela ainda não estavam no cache (`useCollection` sem dados), então a página aparecia vazia e depois se preenchia; nas páginas sob demanda, o arquivo ainda chegava e a página anterior ficava na tela. Correção: `warmCollections` (src/data/warm.ts) lê, com o aparelho parado, 3 coleções por vez as que ainda não estão no cache (só leitura, só memória); os componentes sob demanda do roteador são pré-carregados 3 s depois de abrir; `defaultPendingComponent` mostra o cabeçalho da página nova (o mesmo `PageHeader`) e uma linha de carregando se a troca passar de 120 ms.

## D204 — Agrupar em todas as tabelas (20/12)
Um padrão só: `NotionTable` (qualquer coluna com `group` ou `filter` agrupa) e, nas tabelas próprias, `useTableGroups` + `GroupByMenu` + `GroupedBodies` (src/features/common/TableGroups.tsx, testado). A escolha fica no aparelho (`vidari:agrupar:<tabela>`). Tabelas de resumo (gráficos, fechamentos, evolução) não agrupam: são contas, não registros.

## D205 — Filtro combinado no Catálogo (20/12)
Terceiro modo “Cômodo e frequência” (`by = 'ambos'`): as cápsulas de cômodo/área e uma linha de frequência valem juntas; os outros dois modos ficam como eram.

## D206 — Registro ao concluir (20/12)
Uma tabela só, `check_records` (item_kind + item_id + date + campos opcionais), para todo check (hábito, tarefa, atividade da rotina, compromisso); vários por dia, nunca sobrescreve. O que perguntar fica na preferência `registro:<dono>:<id>` (`RecordSpec`); o dono do cuidado de Beleza e da tarefa da Casa é o próprio cuidado/tarefa (`specOwnerOf`), então vale para a atividade da rotina deles e pode ser escolhido ao criar. Os hooks de check (`useToggleHabit`, `useToggleTask`, `useToggleTaskOn`, `useToggleEvent`, `useToggleRoutine`) chamam `askRecord`; o `RecordPrompt` global só abre se o item tiver modelo, então nenhum check fica mais lento sem registro. Ligar o registro a uma coisa cria a `entity_link` (relation “registro”) se ainda não existir. Hábito, tarefa, atividade e compromisso viraram tipos das Ligações (abrem a página grande).

## D207 — Início de Idiomas e cores suaves (20/12)
A cor do idioma (`color` ou a primeira de `meta.colors`) vira só a variável `--c`: faixa de 4 px, fundo levemente tingido e o nível. Nada de gradiente cheio (ela não gostou). O início usa os mesmos `StatStrip` e `HubPanel` do início de Estudos, filtrados para Idiomas (`pageKey` `estudos-idiomas`); sessões de idioma = sessões cujo tópico ou grupo é da área Idiomas.

## D208 — Seções nas notas sem mudar o banco (20/12)
As notas de texto livre continuam um texto só; cada seção começa com uma linha `## Título` (`splitSections`/`joinSections` em `src/domain/sections.ts`). O texto antes da primeira seção é a “Geral”, então as notas antigas aparecem como a primeira seção sem migração. `SectionedNote` (em `features/common`) substitui o `TextNote` e as notas da página grande e da saga, e mostra uma seção por vez (chips). No caderno em blocos dos Estudos, as seções são os blocos h1/h2, como já era nos países; agora a barra vale para todos os tópicos e há tela cheia (CSS `position: fixed`, Esc fecha).


## D209 — Terceiro nível do menu e cadastro rápido nas Ligações (20/12)
O terceiro nível vem dos dados (`study_groups` de primeiro nível, não escondidos), não de páginas fixas: cada item é a página da área com `?g=<id>`, que as páginas já entendiam. Estado aberto: começa igual a “estou nesta página” e a setinha passa a mandar (estado local, sem preferência salva). O cadastro rápido das Ligações monta o registro com o `schema.parse` do tipo (para vir com as listas vazias e os padrões) e usa o `useInsert` de sempre; tipos com campos obrigatórios além do nome (tarefa, gasto, consulta…) ficam fora e continuam sendo criados nas páginas deles.

## D210 — Acompanhamento dos estudos e notas de livro/filme/hobby (20/12)
Horas = sessões de estudo (compromissos com `studyTopicId`/`studyGroupId`) marcadas como feitas em `event_logs`; a duração é fim − início (60 min se não houver horário). Semana de domingo a sábado, como no resto do app. A meta de horas fica na preferência `estudos-meta:<escopo>`. “Para revisar” = tópico concluído e não marcado como revisado (não há repetição espaçada). Livro, filme/série e hobby não têm coluna de notas: as notas com seções ficam na preferência `notas:<tipo>:<id>` (sem migração), como já era nas notas de hábito e atividade.

## D211 — Quadros do dia sem sair da página (20/12)
“Usei/Desfazer” usam o mesmo `confirmPlan`/`undoPlan` do Guarda-roupa (registros de uso por peça, sem repetir). “Trocar” só muda o `lookId` do plano (volta a planejado). Sortear evita looks planejados nos 14 dias anteriores; se todos foram, sorteia entre todos. A emoção rápida cria o mesmo `therapy_entries` (kind emocao) do Diário, com a mesma escala de intensidade (1 a 10); num dia que não é hoje, a hora fica 12:00.

## D212 — Ciclos da Jornada sem tabela nova (20/12)
Os ciclos, as etapas criadas por ela e as descobertas ficam na preferência `visual-ciclos` (`{ cycles, stages, discoveries }`, em `features/visual/journeyCycles.ts`). Sem ciclos guardados, o ciclo 1 começa no dia da primeira resposta. Concluir um ciclo cria um `visual_snapshots` (o mesmo retrato de Minha evolução) com `data.cycle` e `data.answers` (pergunta → frase curta da resposta); a comparação usa essas frases contra as de agora. Etapa revisitada = alguma resposta criada ou mudada desde o começo do ciclo. As etapas próprias viram `Stage` com perguntas de texto (`stage = 'minha:<id>'`, pergunta `minha:<id>:<q>`); como não estão no conteúdo fixo, não entram nas hipóteses. O histórico de cada resposta fica em `data.hist` (até 12), gravado só quando a resposta muda em outro dia (as correções do mesmo dia não contam).

## D213 — Filtros do acervo numa linha (20/12)
A linha de filtros tem só Mostrar, “Filtros” (abre um painel com os filtros de opção) e Ordem; com o painel fechado, cada filtro escolhido aparece como chip com × na mesma linha. O resto do Guarda-roupa já usava a régua, os cartões e as fontes padrão.

## D214 — Topo no padrão do livro para os Interesses (20/12)
`ShelfHero` (`features/item/ShelfHero.tsx`) é a faixa da página do livro generalizada: cor do item (`--bc`), capa (pôster em pé ou quadrada com `wide`), tipo, nome, dados, um espaço `extra` (estrelas, chips, `HeroProgress`) e os botões `bk-btn`. Na paginazinha volta para o `ItemHero` padrão com o `peekInfo` de antes, por isso Status e nota continuam na coluna Detalhes só na paginazinha (no grande ficam no topo, e um `getByLabel('Status')` acha um só). Usado em música, álbum, playlist, filme, série, hobby e inspiração.

## D215 — Página do lugar: abas no endereço, cardápio de folhear e tipo dos itens (20/12)
A aba do lugar vai para `?aba=` com `replace` (só na página grande; na paginazinha fica local). `avaliacao` → `visitas` e `planejamento` → `dinheiro` para os links antigos. O cardápio continua em `places.menu_photos` (até 12); mudar a ordem troca vizinhos (botões, que funcionam no celular e no teclado), zoom de 1× a 3× com rolagem, tela cheia com `position: fixed`. Itens: `place_items.kind` (comida, bebida, produto, experiencia) e `url`; sem `kind`, `itemKindOf` escolhe pelo lugar (comida, ou bebida pela categoria, nos lugares de comer; produto nos outros). “Virar avaliação” abre o `PlaceItemDialog` do mesmo item com o status já em “Já experimentei”: a avaliação fica no próprio registro, como já era.

## D216 — Ligações automáticas sem tabela e o gasto com uma fonte só (21/12)
As ligações automáticas são calculadas na hora (`useAutoLinks`: álbum da música, gêneros, peça do look, gasto da visita, remédio do episódio…) e somem sozinhas quando o outro lado vai para a Lixeira (`useShownLinks` só mostra o que existe). Elas não podem ser desligadas no cartão: o lugar delas é o cadastro de origem. O gasto mora em `fin_expenses`; quem gera guarda só o id (`place_visits[].expenseId`, `health_episodes.meds[].expenseId`), e `useDirectExpense.sync` cria, atualiza ou manda para a Lixeira o mesmo gasto. Nada é lançado sozinho para o que já existia antes (as visitas antigas pedem “Lançar em Finanças”, uma a uma), para não duplicar o que ela lançou à mão; os lançamentos antigos por ligação com nota `visita:<id>` continuam valendo.

## D217 — Compras planejadas e Planejamentos (21/12)
“Quero comprar em” e “Planejar compra” são uma data (1º dia do mês) em `wishlist_items.planned_for` e `place_items.planned_for`. `plannedPurchases` pega o mês pedido e, no mês de hoje, o que ficou para trás sem comprar (marcado como atrasado); comprado ou experimentado sai do previsto. O bloco Planejamentos não tem orçamento de hobby (não existe esse campo) e mostra só o que existe: lugares com orçamento, compras planejadas e metas de dinheiro (medida por reserva, investimento ou unidade R$). A sobra prevista é o saldo disponível de hoje menos as compras previstas (só no mês de hoje ou futuro).

## D218 — Diário de leitura em entradas e Lidos por ano (21/12)
Cada atualização é uma linha de `reading_entries` (nunca sobrescreve). O `readingLog` antigo continua sendo o “Estou na página” (usado no ritmo de páginas por dia); no diário aparece só a anotação antiga que não tem entrada no mesmo dia e página. Salvar uma entrada que é a mais recente atualiza `currentPage` (e, se for de hoje, o `readingLog` do dia, pelo `logPage`). Os trechos das entradas aparecem na aba Frases sem cópia (só leitura ali). “Lidos por ano” substitui a antiga visualização “Por ano” de Livros (`finishedReads`/`readsYear`): conta a data de conclusão do livro e as datas de “Vezes que li”; a primeira leitura de cada livro é a leitura, as outras são releituras. A playlist antiga do livro (`spine.playlist`) passa para `playlist_url` quando ela edita.

## D219 — Paleta à mão e Ocorrências (21/12)
A paleta à mão guarda as mesmas 14 chaves das outras (`PALETTE_KEYS`); pilares e status continuam fora das paletas. “Salvar e usar” grava direto na aparência geral (ou na página em edição) com `useSaveAppearance` e limpa o rascunho; o editor antigo por abas (`EditingPaletteBar`) ficou sem uso porque Editar agora abre o editor. Ocorrências é uma subpágina da Saúde (`saude-ocorrencias`). As duas situações iniciais entram uma vez só (preferência `saude:ocorrencias.seeded`; se ela apagar, não voltam) e só com nome e campos, sem datas nem detalhes. Os campos próprios de cada situação ficam em `health_situations.fields` e os valores em `health_episodes.extra`. O resumo para o médico usa o mesmo gerador de PDF do Diário (feito no aparelho). Os sinais de alerta só mostram o aviso para procurar atendimento: o app não dá diagnóstico.

## D220 — Páginas do caderno sem tabela nova, dois estilos e a tabela em blocos (21/12)
Cada tópico continua com uma nota só (`study_notes`); as páginas são blocos marcadores `type: 'sheet'` dentro dela (`splitPages`/`joinPages` em `domain/studies.ts`); sem marcador, tudo é a página 1. A tabela é um bloco `type: 'table'` com `rows` (a linha 0 é o cabeçalho) e `cols` (tipo de cada coluna), até 30 colunas e 200 linhas. O estilo do caderno é uma preferência geral (`caderno`, `{ estilo: 'a' | 'c' }`, padrão `c`), vale para todos os tópicos; o estilo B (caderno com espiral e letra de mão) foi tirado a pedido dela, e a fonte Caveat não entrou. O texto das tabelas entra na busca e no Fichário pelo `blocksToPlain`.

## D221 — Ordem por arrastar, acompanhamento por partes e ícone do hobby (21/12)
Categorias, tópicos, subtópicos e os tópicos do mapa usam o mesmo `useDragReorder` (ponteiro e setas do teclado), gravando `position`. O Acompanhamento por partes (`ProgressRows`) conta pelo status: verde = concluído ou revisado, amarelo = concluído a revisar, lilás = em andamento; a tabela antiga continua em “Ver em tabela”. O ícone do hobby fica em `hobbies.icon` (referência de mídia ou link, até 2000) e `hobbies.icon_bg` (#rrggbb); GIF e PNG vão sem compressão para manter a animação e a transparência. Ligações e busca usam o ícone e, sem ele, a capa. As janelas novas usam `FormSection`/`FormMore`/`FormHead` (design system); as outras janelas vão passando para esse padrão aos poucos, sem mudar os nomes dos campos.

## D222 — Página no meio do texto e página que vira subtópico (21/12)
O bloco `page` ganhou um segundo tipo de `ref`: `pg:<id do marcador>` aponta para uma página do mesmo caderno (o uuid de tópico continua valendo para os subtópicos antigos). O `setPage` do `Notebook` detecta `pg:` novos e cria a página (bloco `sheet`) logo depois da atual na mesma gravação, para não haver duas gravações concorrentes. “Virar subtópico” cria o tópico filho e a nota dele (`noteIdOf`) com os blocos da página, tira a página e troca os `pg:` que apontavam para ela pelo id do subtópico; Desfazer devolve os blocos antigos e manda o subtópico para a Lixeira.

## D223 — Países por continente e seções como páginas (21/12)
A lista de países abre em cartões de continente (`ContinentCards`, arrastáveis) e, ao escolher um continente, em blocos (`CountryTiles`). Com busca ou status, mostra os blocos direto. O modelo do país passou a ser uma página (`sheet`) por seção; `sectionsToPages` converte uma vez, ao abrir, os cadernos antigos com títulos `h2` (o que vinha antes do primeiro título vai para “Geral”); se já tem páginas ou não tem títulos, nada muda.

## D224 — Fichário em pasta e páginas próprias de Materiais e Fichário (21/12)
O Fichário é um componente só (`Binder`), usado apenas na página Fichário Geral; as abas internas Materiais e Fichário das áreas saíram. Os botões das áreas são links para `/pilares/estudos/materiais` e `/pilares/estudos/fichario` com `?a=<área>&g=<grupo>`; o grupo vira a divisória inicial (com pai: `d1` = pai e `d2` = grupo). A página Materiais (`estudos-materiais`) é nova e usa o mesmo `MaterialsOverview`. A ficha aberta lê os blocos sem editar (`ReadBlocks`); imagens enviadas (mídia) e blocos de página não aparecem na leitura, só no caderno. As pilhas saíram (a opção B aprovada não tem pilhas); “Para revisar N” faz o papel delas.

## D225 — Fichário e Materiais de uma parte só e blocos do lado leves (21/12)
As páginas de uma parte são as mesmas rotas (`/pilares/estudos/fichario` e `/materiais`) com `?a=&g=`: com eles, o título vira “Fichário de X”/“Materiais de X”, aparece “Voltar para X” (para a área, com `?g=`) e o `Binder` recebe `scope`, que corta as fichas e as divisórias de fora (sem `a`, é o Fichário Geral de sempre). Os blocos do lado usam `Panel` com `className="is-light"`, `count` e `action` (o “+”); `count`/`action` são opcionais, então os outros painéis do app não mudam. Os botões “+ Subtópico” e “+ Material” de baixo viraram o “+” do título (“Novo subtópico”, “Novo material”).

## D226 — Baixar cadernos e fichas sem biblioteca nova (21/12)
O PDF usa o mesmo pdf-lib e as fontes do Diário (Spectral e Lato, `safeText`/`wrap` dos Poemas). O Word é um .docx montado à mão (`exportNotes.ts`): `document.xml` + `styles.xml` num zip sem compressão (CRC32 próprio), para não trazer uma biblioteca grande; listas viram parágrafos com recuo e marcador, tabelas viram tabela de verdade. Tudo é carregado só quando ela pede o arquivo. Imagens enviadas e os blocos de página ficam de fora (o arquivo leva o texto); emoji que a fonte do PDF não tem vira texto simples. Na ficha única o título não se repete.

## D227 — Atalhos Materiais e Fichário em pílulas (21/12)
Ela escolheu a opção 8B: pílulas brancas com borda fina, ícone num círculo colorido (rosa = Materiais, azul = Fichário) e só o número ao lado; a frase completa (“8 materiais”) fica na dica ao passar o mouse. Continuam ao lado das abas, para não ocupar uma linha a mais.

## D228 — Menu de Estudos no lugar do menu principal, dentro de Estudos (21/12)
Ela pediu que o menu lateral, em Estudos, seja o “menu principal de Estudos”, no mesmo estilo do menu do site: área como parte (título com linha e setinha), idioma/categoria/continente como página, tópicos e subtópicos como subpáginas, em vários níveis. Isso substituiu a ideia do quadro 6 (o menu lateral virar só as divisórias do Fichário): as divisórias continuam dentro do Fichário. O menu é trocado dentro do próprio `Sidebar` (então vale no computador, no tablet expandido e no menu do celular); recolhido (só ícones) continua o trilho de sempre. O que ela abre e fecha fica guardado no aparelho; o caminho do tópico aberto abre sozinho. A escolha “Menu geral” também fica guardada. Nos idiomas, o nível (A1…C2) é um degrau entre o idioma e os tópicos, para a lista não ficar enorme.

## D229 — Caderno em página inteira e páginas dentro de páginas (21/12)
Quadro 7 aprovado. A página inteira é uma rota própria (`/pilares/estudos/caderno/$id?p=`), carregada sob demanda, que reaproveita o mesmo caderno do tópico (`TopicNotebook`, agora com `layout="page"`): nada de dado novo, nem SQL. O aninhamento fica no marcador da página (campo `indent`, 0 a 3) dentro do próprio caderno, como uma lista em ordem com profundidade (igual a uma árvore achatada). As regras (subárvore, mover, pôr dentro, normalizar profundidades) ficam em `domain/studies.ts`, com testes. Mover ou apagar uma página nunca perde as de dentro: elas vão junto ou sobem um nível. O “Tela cheia” saiu, porque a página inteira faz o mesmo papel com mais espaço.

## D230 — Modo leitura (21/12)
Quadro 7B aprovado. O modo leitura é uma camada por cima da tela (portal no `body`), só leitura, que usa o mesmo `ReadBlocks` do resto do app; a folha tem fundo de papel e letra maior. Abre na página onde a pessoa está e, ao fechar, volta para ela. Teclas: ← → e PageUp/PageDown mudam de página, Esc fecha; no celular, arrastar para o lado (mais de 60 px). O foco vai para “Sair da leitura” ao abrir.

## D231 — Sobre mim, parte 2 (21/12)
Prévia aprovada em 15/12 (quadro 4). Mesmo desenho da parte 1 (D177): respostas em `visual_answers` com `stage = 'sobre-mim'` (`rosto-teste`, `rosto-formato`, `rosto-pratica`, `escala-teste`, `escala-resultado`, `escala-pratica`) e conclusões em `visual_traits` com os temas novos `rosto` e `escala`. Regras em `domain/aboutMe.ts`, testadas: rosto pelo comprimento × largura, maxilar e onde é mais largo (queixo fino → coração ou diamante; bem mais comprido → longo; maxilar marcado → quadrado; senão redondo ou oval); escala pela soma de altura (até 1,58 m baixa, 1,70 m alta), pulso e traços (−2 ou menos delicada, +2 ou mais marcante); linhas pelo rosto, e os ombros confirmam ou viram “mistas”. O contorno sobre a foto é só para olhar (nada é medido na foto). O Provador guarda cada decisão como uma resposta própria (`provador:<id>`), com nome, foto, respostas e decisão; a decisão é dela, o app só conta. O Meu guia pessoal usa o mesmo gerador de PDF/Word dos cadernos de Estudos (carregado só ao baixar); as cores não vão para o arquivo, só os nomes e as dicas.


## D232 — Menu sem as seções de Estudos e Espiritualidade; guiazinho (21/12)
A pedido dela, as seções próprias de Estudos e Espiritualidade depois de Pilares (D202) saíram: os dois pilares ficam só dentro de Pilares. O botão de abrir o menu de Estudos saiu do menu principal e foi para o cabeçalho das páginas de Estudos (`StudyMenuButton`, em `PageHeader` e na página do tópico); some quando o menu de Estudos já está à vista. O guiazinho (`crumbsOf` em `PageHeader`) é calculado pela lista única de páginas (`config/navigation.ts`): Início, depois a página do pilar (se o grupo tem página) ou o nome do grupo, depois as páginas-mãe pelo `parent`; a página atual é o próprio título. As páginas de item (livro, meta, tópico…) mantêm o “Voltar” e o caminho próprio que já tinham.

## D233 — Fichário, Materiais e Biblioteca como página geral + páginas de cada parte (21/12)
Pedido dela: página geral e subpáginas por área, com subcategorias e setinhas; no Fichário, todos os tópicos (até vazios) e subtópicos na árvore; o Fichário no estilo da página inteira, mais largo e com largura de arrastar. As três usam `StudyShell` (`features/studies/StudyShell.tsx`): árvore do lado (`buildStudyTree`, a mesma estrutura do menu de Estudos: nos idiomas, o nível é um degrau) e a parte escolhida no endereço (`?a=&g=&l=&t=`, validado no roteador), então cada parte é uma “subpágina” com link próprio. `topicIn` decide se um tópico está na parte (grupo e os de dentro, nível do tópico de cima, tópico e subtópicos). O `Binder` antigo (divisórias em abas, lista e ficha lado a lado) saiu; a ficha agora é uma página larga com o caderno editável. A Biblioteca filtra pelas origens das ligações (tópico ou grupo). A largura de arrastar é o `useStoredSize`/`ResizeHandle` (`features/common/Resize.tsx`), guardado no aparelho em `vidari:largura:<chave>`; vai servir para o resto do site (etapa 7). O Fichário não ganhou o `PageHeader` grande: o título e o caminho ficam dentro da página, para ela ocupar a tela.

## D234 — Caderno novo: cores no texto por “espelho”, colunas, cápsulas, Aparência por caderno, Folhear (21/12)
Prévia aprovada com ajustes dela (tabela filtra e agrupa; largura discreta; arrastar entre menu e página; círculo de qualquer cor; lápis pequeno nas cápsulas). O editor continua com `textarea` por bloco (simples e confiável no celular); as cores no texto são guardadas no bloco como `marks` (`{s, e, c, h, b, i, u, x}`) e desenhadas num espelho atrás do campo (o texto do campo fica transparente, só o cursor e a seleção aparecem). Por isso só estilos que não mudam a largura das letras: cor, marca-texto, negrito “desenhado” (sombra), itálico sintetizado, sublinhado e riscado; e as letras do caderno são as que não têm itálico próprio carregado. `shiftMarks` acompanha o que é digitado (o texto novo herda o estilo da letra de antes), `splitMarks`/`joinMarks` seguem o Enter e o Backspace (testes em `studies-marks.test.ts`). Colunas são um bloco `columns` com `kids` (um caderno por coluna, sem colunas dentro de colunas) e `ratios`; `flatBlocks` põe as colunas uma depois da outra para o texto do Fichário, a busca e o PDF/Word. A tabela guarda as opções das cápsulas em `copts` (por coluna; as que já estavam escritas ganham a cor de sempre) e o filtro/grupos em `tview`. A Aparência fica na preferência `caderno-aparencia` (`def` + `by[id do tópico]`); a largura da página inteira também (Estreita, Larga, Inteira ou a arrastada). O modo leitura saiu (ela não gostou) e o Folhear usa o próprio editor, então dá para escrever folheando. O menu ganhou a alça de largura (`useStoredSize('menu')`, guardada no aparelho). Nada disso precisou de SQL: tudo vai no JSON dos blocos e nas preferências.

## D235 — Ícones de Estudos sem migração; contornos dos continentes gerados (21/12)
O emoji de cada tópico fica em `info.icon` (o `info` já é jsonb de textos), então não precisou de SQL. A bandeira do país vem do código do país; os contornos dos continentes são caminhos SVG gerados uma vez a partir do Natural Earth (world-atlas 110m/50m, d3-geo) e guardados em `src/domain/continent-shapes.ts`, sem baixar nada no app.

## D236 — Calendário de Estudos = Calendário geral filtrado (21/12)
O Calendário virou o componente `CalendarBoard`, que recebe um `scope` (filtro dos dados, chave das visualizações, endereço, botão de criar, como abrir um compromisso e o que vai em cima). O de Estudos usa `studyOnly`: sessões de estudo, tarefas de Estudos e compromissos, rotina e hábitos do pilar Estudos. Assim as duas páginas têm sempre as mesmas visualizações, e cada uma guarda as suas escolhas no olho.

## D237 — Larguras de arrastar pelo site (21/12)
Página: uma alça na beirada direita do conteúdo das páginas com a largura padrão (1240px), guardada por página no aparelho (`vidari:largura:pagina:<chave>`); só no computador. Quadros do dia (Calendário › Diária): alça entre o dia e os quadros. Tabelas (NotionTable): beirada do título de cada coluna, guardada com as escolhas da tabela (`widths`). Dois cliques voltam ao tamanho de sempre; no teclado, setas.

## D238 — Bandeiras com fonte própria (21/12)
Windows não desenha as bandeiras em emoji. Em vez de trocar cada bandeira por imagem, o app traz a fonte Twemoji Country Flags (só bandeiras, 78 KB, CC-BY 4.0, de `country-flag-emoji-polyfill`), servida pelo próprio site com `unicode-range` (só baixa se aparecer uma bandeira) e posta logo depois da fonte escolhida em todas as pilhas de fonte.

## D239 — Materiais e Biblioteca só até a categoria (21/12)
Ela pediu que Materiais e Biblioteca não fossem como o caderno: a árvore das divisórias vai só até as categorias (idioma, nível, categoria, continente); os tópicos ficam no Fichário.

## D240 — Cofre: criptografia no aparelho, duas chaves, guardado fora das coleções (21/12)
- **Algoritmos** (Web Crypto do navegador, nada inventado): PBKDF2-SHA256 com 600 mil rodadas e sal aleatório deriva, da senha, a chave que tranca; AES-GCM 256 (criptografia autenticada) cifra tudo; a chave de recuperação (160 bits aleatórios) passa por HKDF-SHA256. Cada texto cifrado é amarrado ao id do acesso (dado adicional do GCM), então não dá para trocar linhas.
- **Duas chaves aleatórias**: a de dados (nome, link, login, observações, categorias) e a de senhas. Abrir o cofre deixa só a de dados na memória. Mostrar, copiar ou gravar uma senha pede a senha de novo: o Supabase confere a senha da conta (login de verdade) **e** a chave de senhas só é destrancada com ela; fica 2 minutos na memória e some ao fechar.
- **Senha**: a da conta do VIDARI (ela escolheu). Limite conhecido: o Supabase recebe essa senha no login (guarda só o hash). Se a senha mudar pelo “esqueci a senha”, o cofre abre com a chave de recuperação e é trancado de novo com a senha nova. Sem a senha antiga nem a chave, ninguém abre (nem o servidor).
- **Onde fica**: tabelas `vault_keys` e `vault_items` (RLS só da dona, só texto cifrado), acessadas por `features/vault/store.ts`, fora das coleções do app: não passa pela fila de gravação, busca, Lixeira, blocos ou notificações; excluir é definitivo. No modo local, fica cifrado no navegador e usa uma senha só do cofre.
- **Na tela**: senha escondida por padrão; mostrada some em 20 s; copiar não mostra e limpa a área de cópia em 30 s; fecha ao sair da página, ao esconder a aba e com 5 minutos parado; 5 erros seguidos = esperar 30 s. Ícone da plataforma: a inicial colorida ou um emoji escolhido (buscar o ícone do site num serviço de fora revelaria a lista de sites).
- **Lugar**: aba Cofre de Sistema (o endereço /cofre leva para lá); saiu do menu de Organização e da busca.

## D241 — Materiais e Biblioteca de Estudos como páginas comuns (21/12)
Ela não quis Materiais e Biblioteca iguais ao Fichário: viraram páginas comuns (cabeçalho, barra de filtros) com o seletor “Parte” (todas, área, idioma/categoria/continente, nível, subcategoria). O endereço continua o mesmo (?a=…&g=…&l=…), então os atalhos das áreas e do menu continuam funcionando. O Fichário segue com as divisórias.

## D242 — Sistema em subpáginas; preferências de horário e semana centrais (21/12)
- Ela pediu subpáginas, não abas: Aparência, Configurações, Lixeira, Guia e Cofre ganharam rota própria com `parent: 'sistema'` (o mesmo padrão de Casa e dos pilares). O Cofre leva `hidden: true` (não aparece no menu lateral, só nos cartões de Sistema), seguindo o pedido original do Cofre. Ajuda virou parte do Guia (a prévia aprovada dizia isso).
- Idioma, fuso e moeda ficam fixos (o app todo depende de pt-BR, Brasília e Real; mudar arriscaria Finanças e horários). As três escolhas editáveis moram em `src/lib/format.ts` (`regionPrefs`, `formatHM`, `startOfWeekISO`, `weekLead`, `inWeekOrder`): uma cópia no navegador para a primeira tela e a preferência `regiao` na conta; ao mudar, o AppShell redesenha a página (chave no Outlet). `weekStartOf` (habits) passa a seguir a escolha, então semanas de rotina, hábitos e metas seguem junto.
- Várias páginas na Aparência: o rascunho guarda a primeira página escolhida como base da prévia (`draftPage`) e as outras em `draftExtra`; o Salvar usa `planSave` com todas.
- Migração do Cofre: toda tabela nova precisa do `grant … to authenticated` além das políticas (este projeto não dá a permissão automaticamente). Fica de regra para as próximas.

## D243 — Continente com caderno, tipos de material e galeria de ícones (22/12)
- O estudo do continente é um tópico comum (área Países, grupo do continente) marcado com `info.continente = '1'` e título “Sobre o continente”: reaproveita caderno, status, marcadores, materiais, página inteira e Fichário sem tabela nova. `countryTopics()` tira ele das contagens e cartões de países. Ele só é criado quando ela toca em “Começar o caderno” (criar sozinho ao abrir arriscaria duplicar).
- Tipos de material: `ebook` entrou na regra do banco; os outros mantêm o valor (só os nomes mudaram: “Link de vídeo”, “Link de playlist”, “Outros”).
- Galeria de ícones sem tabela nova: a lista fica na preferência `galeria-icones` ({ id, ref, hidden? }) e um ícone aponta para a imagem com `img:<id>` (12 letras; cabe nos campos de ícone de 40). O `Icon` do design system desenha esse valor como imagem, então páginas, categorias e Finanças funcionam sem mudar cada lugar. Hobbies continuam guardando a ref da imagem (coluna própria) e o arquivo enviado não é mais apagado ao trocar o ícone (agora pertence à galeria). Tirar da galeria só esconde (`hidden`), para não quebrar o que já usa a imagem.

## D244 — Sistema como categoria, sem Guia, busca na linha de cima (22/12)
- Sistema não tem mais página própria: as quatro páginas são do grupo `sistema` sem `parent`, e o menu desenha o grupo com título no fim (dobrável e com “Mudar a ordem”). O Cofre entrou no menu (sem a página de cartões ele ficaria sem caminho). `/sistema` redireciona (Configurações por padrão; as abas antigas `?aba=` continuam valendo).
- O Guia saiu a pedido dela. Pasta `features/guide` apagada; a regra do CLAUDE.md de atualizar o Guia foi tirada.
- Busca na linha de cima: o `SearchBox` com a classe `tb-search` vai antes do olho e aparece sempre (antes, em várias páginas, sumia sem itens — por isso ela achou que Explorar, Filmes, Séries e Livros estavam sem busca). No celular ela ocupa a linha inteira.
- Hábitos: a busca entra na linha da data por um contexto (`NavSearch`) só nas visões com a data no topo (Diária, Semanal, Mensal); nas outras, fica na linha própria.
- Estudos: o seletor de parte usa a árvore com tópicos; Categoria = áreas/grupos/níveis, Tópico = os primeiros tópicos dentro da categoria, Subtópico = os filhos do tópico.
- O caderno do continente passa a ter o título do continente; `CONTINENT_TOPIC_TITLE` fica só para renomear os antigos.

## D245 — Ocorrências: o dia a dia no centro (22/12)
- O registro do dia continua dentro de `evolution` (jsonb), com campos opcionais novos: `trend` (melhor/igual/pior), `change` (comecei/troquei/parei/outro) e `changeWhat`. Sem migração.
- Um registro por data: o painel carrega o do dia escolhido e salvar substitui. A comparação usa a intensidade no mesmo dia do episódio (a do dia ou a última antes dele; o dia 1 usa a intensidade do episódio) e só fala quando as duas existem; diferença de até 1 ponto é “parecido”.
- “Está acontecendo de novo” cria o episódio vazio (sem copiar remédios): os remédios da última vez aparecem só como sugestão ao marcar uma mudança — nada é anotado por ela sem ela escolher.
- Caderno em página inteira: o Voltar usa o histórico (`useGoBack`), com a página do tópico como plano B.

## D246 — Abrir para ver: episódio com paginazinha e página grande; painel do mês nas Despesas (22/12)
- Episódio de ocorrência virou um tipo de página (`/ver/episodio/<id>`, `EpisodePage`), com a paginazinha do sistema. O link antigo `?ep=` abre a paginazinha. Editar continua sendo a janela de sempre, aberta por botão.
- Comparar: cor de cada episódio presa a ele (pela posição na lista inteira), para que tirar um da comparação não repinte os outros. A marquinha “melhor” só aparece quando um só ganha.
- Painel do mês: visualização nova `panel`, primeira em Variáveis e Fixas. Para quem já tinha as visualizações guardadas, ela é ligada uma vez e posta na frente (`useIntroduceView`, preferência `visao-nova:<página>`); se ela desligar depois, não volta.
- “Ainda posso gastar”: usa o limite geral do mês; sem ele, a soma dos limites das categorias; sem nenhum, mostra só o gasto. “Anotar um gasto” grava para hoje.
- Paletas de Aparência: favoritas e escondidas na preferência `paletas-marcas` (as suas como `minha:<id>`). Paleta pronta nunca é apagada, só escondida.
- Gêneros: as subpáginas (`/generos/filmes-series-e-livros`, `/generos/musicas`) usam a mesma lista de antes filtrada pelo tipo, e as visualizações e a “Minha ordem” continuam guardadas como `generos` (vale nas duas). `/generos?g=` continua levando à página do gênero.

## D247 — Abrir como (paginazinha/lateral/grande), janelas de cadastrar e Montar a rotina geral (22/12)
- O jeito de abrir é resolvido dentro da paginazinha (`PeekDialog`), pela preferência `abrir-como` (por endereço). Assim todos os lugares que já abriam a paginazinha seguem a escolha, sem mexer em cada um. Na página grande, Editar continua sendo a janela.
- Com a lateral aberta, as janelas de editar abrem também de lado (marca global `useSidePeekOpen`).
- Peça, look, paleta, referência e painel viraram tipos de página (`/ver/<tipo>/<id>`). O Editar leva à tela de edição que já existia (no Guarda-roupa e na Identidade Visual), sem copiar formulários.
- A faixa de cima das janelas pega a página pelo endereço (prefixo mais longo). “+ outro depois” fica no `Dialog` (remonta o conteúdo); “Criar e abrir” usa a paginazinha do tipo criado (`useCreateFlow`). Onde o cadastro já abria a coisa nova (livro, filme, hobby), só entrou o “+ outro depois”.
- Rotina de estudos sem migração: cada tópico vira uma sessão de estudo que se repete (o compromisso “Estudo” que já existia, ligado ao tópico), não uma atividade da Rotina (a Rotina não tem ligação com tópico). Mudar os dias termina a sessão antiga ontem (UNTIL) e começa outra hoje, para não perder o histórico de “feita”.
- Montar a rotina geral: cada página é uma “fonte” com o seu rascunho (Casa e Beleza usam o mesmo rascunho do Montar a rotina delas). Só entra o que é de toda semana e de todo dia; as de todo mês continuam no Montar a rotina da Casa e da Beleza.

## D248 — Painéis de Finanças, itens financeiros com página e lateral proporcional (22/12)
- Os painéis novos (Visão geral, Entradas, Investimentos, Reserva) reaproveitam `Tile`/`Bar` de `MonthPanels` e as contas de `@/domain/finance` (nada de cálculo novo no banco). “Ainda posso gastar” na Visão geral usa o mesmo limite das Despesas variáveis (limite do mês ou a soma dos limites das categorias).
- A meta da reserva em “meses dos seus gastos” usa a média do que saiu (consumo) nos 3 meses completos anteriores e só aparece se os 3 tiverem registro — nunca estimado com menos.
- Entrada, conta fixa, gasto e investimento viraram tipos de página (`entrada`, `conta`, `gasto`, `investimento`, em `finance/FinItemPages.tsx`). O Editar abre a mesma janela de antes, dentro da própria página (não duplica formulário).
- Wishlist: categoria num menu e não em chips com lápis (o lápis por chip some); editar categoria é um modo do menu. O “Comprei” virou botão (o lançamento como gasto continua igual). Tocar no cartão já abria a paginazinha do desejo.
- Ficam como estão, por serem edição de um campo e não abrir uma coisa: o chip de Progresso em Estudos, as linhas de resumo da página do tópico e “Editar os seus:” em Sons (escrito assim de propósito).
- Cartões das subpáginas: o padrão é o `SubpageHub` com os números em cápsulas (`stats`), como em Ouvir; texto (`info`) só para o que não é número (ex.: “em construção”).
- Página lateral: regras só dentro de `.item-sidepeek` (36rem), para cada desenho de topo (`item-hero`, `gn-hero`, `bk-hero`, `sg-hero-in`, `mu-hero-in`, `es-*-hero`, `pm-hero`, `vi-hero`); a página grande não muda.

## D249 — Diário pessoal e Diário de leitura (22/12)
- Diário pessoal em duas tabelas: `journal_days` (um por data, criado só quando ela escreve; respostas em `answers` jsonb guardando também o texto da pergunta e a categoria, para a resposta sobreviver se a pergunta mudar) e `journal_pages` (páginas extras com os blocos do editor de Estudos). As perguntas ficam na preferência `diario-pessoal`.
- Completo = pelo menos uma resposta em cada categoria de agora; parcial = alguma coisa escrita com categoria faltando (decisão dela na prévia).
- Meu emocional não tem tabela: são os `therapy_entries` de tipo `emocao` do dia (a mesma fonte do Diário emocional). Várias emoções: a primeira é a principal; `data.intensity` continua sendo a da principal (para os gráficos de antes) e `data.levels` guarda a de cada uma.
- Rotinas: blocos de rotina comuns (títulos “Preencher Diário” e “Preencher Diário terapêutico”), começam sem horário; ligar de novo reaproveita o bloco com o mesmo título (sem duplicar). O “Abrir” da Rotina do dia é reconhecido pelo título.
- Diário de leitura reaproveita tudo da Biblioteca: `reading_entries` ganhou `page_from`, `minutes` e `topic` (impressão = registro com assunto e sem página). Frase nova vai para `books.quotes` (com `entryId` e `date`); os trechos antigos dos registros continuam e aparecem junto. Releitura usa “Vezes que li” (`readLog`), sem livro novo: a leitura de uma data é 1 + leituras terminadas antes dela.
- Páginas lidas: até − da página; sem “da página”, até − a maior página anterior da mesma leitura.
- A página é uma só em `/palavras/diario-de-leitura` e `/biblioteca/diario-de-leitura` (chave antiga `biblioteca-avaliacoes` mantida para os blocos e a Lixeira); `/biblioteca/avaliacoes` redireciona para `?parte=avaliacoes`. As abas usam `usePageViews` com chave fixa (`diario-leitura` e `diario-leitura-livro`), então a ordem vale nos dois lugares.
- Período (meses × anos independentes) é um componente comum (`PeriodPicker`) usado no Arquivo, na Retrospectiva, nas Estatísticas e na Estante (guardado nas opções da Estante).

## D250 — Categoria Corpo no menu (22/12)
- Nova categoria **Corpo** (antes dos Pilares) com Alimentação e Treinos, que saíram de dentro da Saúde. Endereços novos `/corpo/alimentacao` e `/corpo/treinos`; os antigos redirecionam (com a busca).
- As páginas continuam com `pillar: 'saude'` (cor, filtros) e `linkedTo: 'saude'`: aparecem também nos cartões da página da Saúde.
- `NavGroup.linked`: a categoria mostra o nome do pilar ao lado do título no menu (Corpo → Saúde, Palavras → Estudos). As páginas de Palavras não mudaram de cor.
- Treinos fica sem subpáginas no menu por enquanto (a página vai ser refeita).

## D251 — Diário de leitura como o caderno dela (22/12)
- Duas subpáginas: **Lendo agora** (capas de capa dura dos livros “lendo”, com Registro) e **Meu diário** (só os terminados; Capas ou Folhear na régua, período por ano e mês, busca).
- A página de cada livro é um livro aberto: folha 1 = capa, dados e estrelinhas; folhas seguintes = a avaliação completa (as mesmas perguntas da Avaliação), continuando nas próximas folhas se for longa (setas).
- Dados ao lado da capa e estrelinhas são escolhidos por ela (preferências `diario-leitura-dados` e `diario-leitura-criterios`; dados próprios por livro em `diario-leitura-livro:<id>`). Estrelinha “Geral” = nota do livro; as outras = notas por aspecto da avaliação, e aparecem também dentro da parte da avaliação com o mesmo nome.
- Embaixo: Registros | Frases (página, quem disse, comentário) | Releituras, reordenáveis. Saíram Impressões (aqui) e Notas (na Biblioteca). Botões “Diário de leitura ›” e “Na Biblioteca ›”.
- A página principal mantém Linha do tempo, Estatísticas e Avaliações na régua (nada se perdeu). Capas abrem em paginazinha/lateral/grande (tipo `leitura`).
- Capas/Folhear ficaram como abas da régua (não subpáginas): é o mesmo conjunto de livros, só muda o jeito de ver.

## D252 — Modelos de página do Diário montados (22/12)
- Os modelos prontos das páginas extras agora vêm com a página montada (colunas, fichas em tabela, destaques, espaço de foto e galeria), não só títulos.
- “Salvar como modelo” no menu ⋯ de qualquer página cria um modelo dela (preferência `diario-modelos`); aparecem em “Meus modelos” na Nova página, com opção de apagar. “Em branco” continua.
- Folha do Diário sem pauta e sem amarelo (cor da superfície do tema).

## D253 — Páginas laterais num padrão só (22/12)
- Na página lateral, o topo é sempre o mesmo bloco da paginazinha: faixa de cor do item, capa/foto/ícone à esquerda, tipo, título, pílulas (status etc.), linha de botões e os dados em quadradinhos (3 por linha; 2 no celular). Depois vêm as abas e o resto da página.
- Vale para tudo que usa ItemHero/ShelfHero (lugares, filmes, séries, hobbies, peças, finanças, estudos…) e também para Livro, Saga e Gênero, que tinham topo próprio escuro (`useInSide`).
- Na lateral, o corpo do livro vira uma coluna só.

## D254 — Estudos: Folhear em livro aberto, Folhear no Fichário, largura nas páginas (22/12)
- Folhear mostra duas folhas lado a lado com a dobra no meio (uma no celular); escreve na folha escolhida, a outra mostra o texto e vira editável ao tocar. Setas passam de duas em duas.
- No Fichário, Folhear abre no lugar do caderno (não por cima), com o menu das páginas do lado, botão “Tela cheia” e “Voltar ao caderno”.
- Botão de largura (Estreita, Larga, Inteira) nas páginas de tópico, subtópico e categoria; uma escolha só para todas (`estudos-largura`). Larga é a de antes.

## D255 — Alimentação e Compras com um Mercado só (22/12)
- Banco: `food_items` (Biblioteca inteira: ingredientes, preparos, montagens e produtos de casa, com estoque), `food_meals` (horários do dia), `stock_moves` (entradas e saídas; o histórico de preço é a soma das compras com preço), `shop_lists` e `shop_items` (Mercado e Compras gerais). Migração `20270108000000_alimentacao_e_compras.sql` (ela rodou: Success).
- Um Mercado só: Alimentação › Mercado mostra só a comida; Compras › Mercado mostra tudo (limpeza, banheiro, lavanderia, casa) e o estoque da casa e da comida. As listas e os itens são os mesmos nas duas portas.
- Lavanderia não tem página: virou categoria do Mercado (grupo casa).
- Wishlist e Beleza (“Para comprar”) aparecem em Compras gerais lendo os próprios registros. Só viram um `shop_item` (com origem e id) quando ela mexe no item; nunca duplicam.
- Estoque nunca sai sozinho: marcar a refeição feita abre a confirmação, quantidade por quantidade. Comprar soma ao estoque só se ela deixar marcado.
- Finanças: lançar a despesa é sempre uma escolha dela (na compra solta ou ao concluir a lista). Uma lista ou item com `expense_id` não lança de novo.
- Gerar lista: junta os ingredientes (receitas e montagens, com as porções escolhidas), soma os repetidos, desconta o que tem e completa até o mínimo; ela ajusta tudo antes de criar.
- Média de preço só de compras registradas com preço; sem compra, aparece “—”.
- A Biblioteca começa vazia; o botão “Adicionar os nomes” põe só os nomes que ela listou (sem receitas inventadas).
- Finanças › Mercado virou Compras (`/pilares/financas/compras`); o endereço antigo leva ao Mercado novo.

## D256 — Tabela de cápsulas no resto do site (22/12)
- A tabela estilo Notion do site ganhou o desenho da prévia: bloco branco arredondado, cabeçalho cinza, divisórias finas, cápsulas com cor clara e texto escuro.
- Finanças (Entradas, Despesas fixas e Despesas variáveis, visão Tabela): o mesmo desenho, com a categoria em cápsula colorida. Os totais e o agrupar continuam iguais.
- Estudos: os cadernos e o Fichário já têm o bloco Tabela (o mesmo componente), então ficam com o desenho novo também.

## D257 — Refeições no início, página do prato e do produto, integrações (22/12)
- Bloco próprio `refeicoes` (metade, como a Rotina; Hoje/Amanhã). Check = feita; **nunca** dá baixa no estoque (a baixa segue na página de Refeições, com confirmação). Entra visível para quem já tem o layout salvo (regra dos blocos novos).
- Estado vazio desenhado: `EmptyState` volta a mostrar o ornamento num círculo suave; some com Ornamentos = nenhum.
- Página do prato/item em formato produto: foto grande, coração (= `favorite`), faixa de fatos (tempo, porções, “feito X vezes · última em…” pelos `uses`, custo só quando todos os ingredientes têm preço de compra registrado), ingredientes em pílulas com foto (o que falta fica em vermelho) e “Pôr numa refeição”. kcal não entrou: não existe o campo (pediria SQL).
- Montar prato: tipo em pílulas, selo tem/acabou/falta em cada cartão (pelo estoque).
- Compras gerais: galeria com foto inteira em fundo claro, coração (= prioridade alta, não existe favorito na compra), preço e + (= Selecionar para o mês). Tocar abre a página do produto (abas Detalhes, Como usar, Histórico de preço só de compras registradas, Ligações; − 1 +; Selecionar para o mês; Comprei). Wishlist: coração no lugar da estrela e foto inteira.
- Integrações feitas: refeições no dia do Calendário (tipo `meal`, por período, check = feita, abre Refeições); Progresso da Saúde › Alimentação com dados reais; busca geral acha comida e compras. Já existiam: Beleza acabando → Compras, Wishlist/Hobbies → Compras, Lavanderia → Compras.

## D258 — As outras integrações e o Modo Hoje (22/12)
- Listas de compras abertas com data entram no Calendário (tipo `shop`, sem check; abrem a lista). `isLinkedKind`/`linkedRoute` cuidam dos tipos que moram em outra página (refeição e lista).
- Casa: aviso “Acabando em casa” (limpeza, banheiro, lavanderia, produtos para casa e a categoria nova do Mercado **Gatos (ração e areia)**), com “Pôr no Mercado” só ao toque. A categoria Gatos só aparece sozinha para quem não personalizou as categorias do Mercado.
- Treino ↔ refeição: o bloco Refeições avisa “Dia de treino” quando o plano tem treino no dia.
- Hábito das refeições (opt-in, preferência `alimentacao-habito`): escolhido no início da Alimentação; quando todas as refeições planejadas do dia estão feitas, marca o hábito (`source: refeicoes`); desmarcar uma refeição desmarca só o que ela marcou. Vale para o bloco e para a página de Refeições (o check pelo Calendário não marca o hábito).
- Inspiração → receita: “Virar receita” cria uma receita com nome, descrição e links (nota `inspiração:<id>` evita duplicar; depois vira “Abrir a receita”).
- Presentes ↔ aniversários: o início de Compras mostra os aniversários dos próximos 30 dias com “+ presente” (item de Compras, categoria Presentes, data do aniversário, origem `aniversario`).
- Planejamentos: compras gerais “selecionadas” entram nas compras planejadas (mês da data; sem data, mês em que foram criadas; as da Wishlist contam pelo desejo).
- Diário › Meu dia: uma linha “Neste dia: …” com refeições, treino, rotina, hábitos, pendências e compras do dia (só mostra; nada é salvo no Diário).
- Modo Hoje: Tudo | Hoje embaixo dos atalhos das subpáginas em Casa, Beleza, Saúde, Alimentação, Compras, Finanças e Estudos (preferência `modo-hoje`, por página). Em Hoje, aparecem só os itens do dia com check e o resto da página some.

## D259 — Clima com o Open-Meteo (22/12)
- Gratuito e sem chave. A CSP libera só `api.open-meteo.com` e `geocoding-api.open-meteo.com`. Vão para lá apenas a busca digitada e as coordenadas da cidade escolhida.
- Cidade na preferência `clima`; o clima dos dias escritos na `clima-diario`; a última resposta em `localStorage` (`vidari-clima`). Sem SQL novo. O clima nunca muda nada sozinho: avisa e sugere.
- A cidade dela é dado pessoal: não entra em código, testes nem documentos.

## D260 — Janelas de criar e editar (22/12)
- Um padrão só em `Dialog` + `Field`: faixa na cor da coisa, ícone grande, nome em serifa, cápsulas para pilar, status e frequência, dados em quadradinhos, “Mais detalhes” fechado. No computador abre do lado; no celular sobe de baixo.

## D261 — Montar a rotina é subpágina do Calendário (22/12)
- `/calendario/montar-a-rotina`; `/calendario/mini-rotinas` redireciona. Casa, Beleza e Estudos continuam com o Montar a rotina próprio (botão na página).

## D262 — Hábitos: linhas e calendários juntos (22/12)
- Mensal mostra as duas formas com os mesmos registros. O desenho anterior continua como “Clássico”, no olho.

## D264 — A vela fica com os botões redondos (22/12)
- Escolha dela entre 3 lugares (opção B). No início aparece sempre (apagada ou acesa); nas outras páginas, pequena, só depois de acesa.

## D263 — Versão nova só ao abrir (22/12)
- O app não recarrega mais no meio do uso; a versão nova entra na próxima abertura.

## D265 — Ajustes da primeira leva (22/12)
- Criar e editar abrem sempre no centro, mesmo a partir da página lateral (muda a D260).
- A imagem do topo fica em `dashboard` (`sky` e `skyPhoto`); o padrão é a Lua da fase de hoje.
- Montar a rotina com várias páginas tem desenho próprio em `WeekPlanner`; com uma página só (Estudos) continua o de antes.

## D266 — Um só desenho para Montar a rotina (22/12)
- `WeekPlanner` com mais de uma fonte serve o geral, a Casa e a Beleza (`filter` troca os filtros por Semana/Mês; `byItem` usa a cor do cômodo). As classes são `.rw-*` (`.pw-*` é dos produtos de Lugares).
- A mini rotina é criada e editada em `MiniDialog` (no AppShell, aberta por `useMiniDialog`); `/ver/mini/nova` abre a janela.

## D267 — Lugares, itens e leitura de avaliações (22/12)
- O que ela pediu em cada visita fica em `places.visits[].items` (`{id, qty, price, rating}`), dentro do jsonb que já existia: sem migração. Visitas antigas, só com `itemIds`, continuam valendo e mostram “sem valor”.
- `/ver/item/<id>` é a página do item. `/ver/avaliacao/<id>` é a leitura (`ReviewDiary`); a de um item usa `item-<id>`.
- As Avaliações do Explorar têm um desenho só (`PlaceReviews`), sem as visualizações Lista, Tabela etc., com filtros por parte, nota, época e favoritas.
- “Marcar visita” também vale para lugar já visitado, e a situação continua Visitado.

## D268 — Páginas no mesmo molde (22/12)
- `ItemHero` desenha a pequena e a lateral; `BigHero` a grande. O painel “Detalhes” sobe para baixo da faixa só na grande.
- As janelas de criar são sempre `<form>` dentro de `Dialog` (o desenho vem do CSS por `form`), e `useCreateFlow` precisa ser chamado dentro da janela, não no componente que a desenha.

## D269 — Estudos no Montar a rotina e o tempo nos dias (23/12)
- `studyPlanOps` aceita um grupo inteiro (idioma, país, categoria): o id vai como `g:<id>` e a sessão grava `studyGroupId`. O que ela escolheu e ainda não tem dia fica em `montar-estudos.draft.extra`.
- `Space.paths.plan` diz se o Montar a rotina é página própria (Casa) ou botão na Rotina (Beleza).
- A previsão pede 16 dias (o máximo do serviço). Além disso não há previsão, e o dia fica sem símbolo: nada é inventado.
- A cor de reserva do cômodo é só do desenho do Catálogo; nada é gravado no cômodo.

## D270 — Largura de cada página e o desenho novo de Inspirações, Explorar e Metas (23/12)
- Toda página tem duas alças invisíveis (esquerda e direita) que aparecem ao passar o mouse; puxar uma abre ou fecha os dois lados. A largura fica no aparelho, por página (`vidari:largura:pagina:<chave>`); dois cliques voltam ao normal. No celular não se aplica. `--page-w` vale também para `/ver/...`, Montar a rotina e Fichário.
- Escolha dela: Inspirações A, Explorar A (primeiro disse B e corrigiu), Metas e projetos A.
- Inspirações: o mural (`.im`) usa a cor do pilar; quando a mesma cor se repete, a segunda e a terceira categoria ganham outro tom. O desenho do canto sai do nome da categoria (`artOf`), sem campo novo no banco. Favorita ocupa mais espaço.
- Explorar: a próxima visita sai do painel e vira destaque; as demais visitas marcadas continuam no painel. As categorias viram botões com ícone que filtram (saíram do painel). Lugar sem foto usa a cor e o ícone da categoria.
- Metas: o destaque é só para meta aberta com prazo. Projeto fica em cartão largo com as etapas. "Cards" passa a ser a primeira aba para quem nunca mudou a ordem das abas.

## D271 — Ordem do Explorar e o lado de dentro das Inspirações (23/12)
- Os contadores do Explorar voltam ao `StatStrip`, como no resto do app (os sublinhados da prévia saíram a pedido dela).
- `CategoryMenu` ganhou `manage`: só edita e cria, para páginas em que as categorias já são botões.
- A categoria aberta mostra os próprios links na capa (não vira mais um bloco repetido embaixo).

## D272 — Topo das páginas e canto dos blocos (23/12)
- `header.style` é uma escolha da Aparência como as outras (`data-topo`): faixa (padrão), simbolo ou centro. Vale também por página, em “Página por página”.
- `HeaderFrame` desenha a moldura; o nível vem de quantas páginas existem no caminho (`levelOf`). O Fichário usa a mesma moldura.
- A cor é a da página; numa subpágina, a mesma do cartão dela na página-mãe. O amarelo da Saúde fica (ela confirmou em 23/12).
- `--block-r` é o canto dos blocos (o mesmo dos cartões); bloco novo usa essa medida, não `--v-radius`.

## D273 — Um só jeito para as Avaliações (23/12)
- `ReviewFeature` e `ReviewSmall` são os cartões dos lugares para qualquer tipo; a visualização `feature` vem sempre primeiro, mesmo para quem já tinha escolhido outras.
- A avaliação de uma música é a nota e a anotação dela (`/ver/avaliacao/musica-<id>`). Sons ainda não têm nota: precisa de campo novo no banco (SQL para ela rodar).

## D274 — Interesses no desenho aprovado em 23/12
- `HubPanel`: um bloco pode ter `fit` (altura do conteúdo), `w` (largura própria) e `bare` (sem caixa; `'hero'` deixa o título só para leitor de tela). As páginas que usam `fit` guardam ordem e tamanhos novos (`order2`, `places2`): recomeçam no desenho aprovado, e os blocos escondidos, as cores e os nomes dela continuam.
- Na Biblioteca, o livro da vez é o `HardBook` da página de cada livro.
- As cores automáticas dos gêneros e das capas sem imagem não caem mais em mostarda ou oliva; as cores que ela escolheu ficam.
- As lombadas não usam dourado: letras e frisos em creme.
- Uma frequência por intenção no Ouvir: a que está tocando ou, sem nenhuma, a primeira da categoria.

## D275 — Por dentro de Assistir e Ouvir, notas dos sons e coração (23/12)
- Favorito é sempre coração (`--fav`); a estrela é só nota.
- Filmes e Séries abrem em Pôsteres (`TitleShelves`): vendo agora, quero ver, já vi e franquias. Playlists, Sons, Ambientes e Frequências abrem na visão nova; as outras visões continuam nas abas.
- A nota de som, ambiente e frequência (`ratings`) fica nas preferências (`music-sounds`, `music-mixes`, `music-freqs`), sem SQL. Tocar de novo na mesma estrela tira a nota.
- Voltou o botão de criar frequência na página (antes só dava para criar ambiente), também em cada grupo, já com o grupo escolhido.
- O desenho do ambiente (`art.tsx`) vem do ambiente pronto ou, nos dela, do som que mais combina.
- Com o menu flutuante, a faixa do topo passa por baixo dele, em vez de começar cortada na borda.
- Blocos compactos: conferir a altura no computador e no celular antes de publicar.

## D276 — Escolhas 1B, 2A e 3B e a vela em todas as páginas (24/12)
- “Últimos que vi”: o último em destaque e quatro ao lado. “O seu ano”: os cartazes de cada mês (até 3, o resto vira “+ N”). Livros lidos: uma pilha por mês (até 7) e a barra da meta.
- Filmes e Séries › Pôsteres: “Vendo agora” usa o mesmo cartaz das outras prateleiras, com o botão do próximo episódio ou “Terminei”. Marcar episódio por episódio fica na visão Temporadas.
- A vela aparece em todas as páginas, apagada ou acesa (muda a regra de 22/12). Na página principal continua a opção de esconder.
- As abas de Sons › Sons recomeçaram (`sons-v3`): quem já tinha mudado a ordem continuava abrindo na visão antiga. A “Minha ordem” não se perde.

## D277 — Caixa de entrada: uma coisa de cada vez (24/12, opção A)
- A anotação da vez aparece grande, com os lugares do lado; as outras ficam na fila e um toque põe na frente. Começa pela mais nova.
- Pendências, Casa e os pilares: um toque já move, com Desfazer. “Projeto” e “Calendário” abrem a janela no ponto certo, porque falta escolher qual projeto ou que dia. “Com prazo e detalhes” abre a janela completa.
- Busca, filtros, seleção de vários e as outras visualizações continuam.

## D278 — Desenho novo abre primeiro, mesmo com abas salvas (24/12)
- Caixa de entrada, Sons, Ambientes, Frequências, Playlists e Séries ganharam chave nova de visualizações. `usePageViews(..., oldKey)`: a visão nova abre primeiro e as que ela já tinha ligado continuam depois, com os ajustes. Ao redesenhar a visão principal de uma página, usar isto.
- Caixa de entrada: nas outras visualizações, tocar abre a paginazinha; só o lápis edita.
- Vela igual à da página principal em todas (sem cartão branco). Biblioteca: “Citações guardadas” com título e a capa do livro.

## D279 — Barra das Avaliações (24/12)
- Primeira linha: a régua dos tipos à esquerda; a busca e o olho à direita. Segunda linha, à esquerda: coração, Nota, Quando e os outros filtros. Vale em todas as páginas de Avaliações, inclusive Para escrever e Explorar.

## D280 — Palavras e Avaliações no estilo novo (23/12)
- `ReviewParts` (duas partes), `ReviewMini` e `ReviewWait` em `reviews/ReviewFeature.tsx` valem para todas as páginas de Avaliações. No Explorar, um lugar visitado sem avaliação pronta conta só em “para escrever”; os itens dele continuam nas escritas, com o nome do lugar em cima.
- Página redesenhada usa chave de visualização nova (`poemas-biblioteca-2`, `diario-jornadas-2`, `diario-arquivo-2`, `diario-leitura-meu-2`…) com `oldKey`, para o desenho novo abrir primeiro sem perder o que ela tinha ligado.
- As frases do livro entram no caderno só para leitura; a fonte continua sendo `book.quotes` e os registros. Folha do caderno do livro: `LEAF = 1500` caracteres, 48rem de altura.
- Na página inicial do Diário terapêutico saíram os números e a lista das 20 jornadas (estão em Jornadas e nas subpáginas), como na prévia aprovada.
- `common/tones.ts` guarda as cinco cores usadas em folhas, bilhetes e jornadas; sem dourado.

## D281 — Hobbies em Ateliê e cápsula flutuante (23/12)
- Hobbies usa a chave de visualização `hobbies-2` (com `oldKey: 'hobbies'`). O destaque só sai da lista quando não há filtro. Trocar o status de quem está Praticando é na Tabela, no lápis ou na página do hobby. Os desenhos ficam em `hobbies/art.tsx`, escolhidos pelo nome e pela categoria.
- A cápsula é só CSS: `.music-pill::before` desenha o fundo dos dois botões e `.fab` (Captura rápida) fica por cima, transparente. Mudar a altura de um pede mudar `.music-dock`, `.page-fabs` e o `::before` juntos.
- `NowPlaying` com `panel` é a versão da janelinha, sem título nem “Parar tudo” (os dois estão no cabeçalho dela).
- Testes: a pedido dela, em cada entrega rodam só os das partes que mudaram.

## D282 — Ajustes de 23/12: nada na cor do fundo, livro em três páginas (23/12)
- Blocos, calendários e listas soltas ganham fundo (`--v-surface` ou a cor da parte). `.pm-plain` passou a ser um cartão branco em todas as páginas que usam.
- Favorito é só o coração: o `CountChips` troca sozinho qualquer opção chamada “Favoritos/Favoritas” pelo ícone, e os outros filtros usam o `FavFilter`. A palavra fica só no nome para leitor de tela e nos títulos de seção.
- Livro no Diário de leitura: `BookDiaryPage` tem a faixa de cor (`--cb`, da capa) fixa e três páginas (avaliação, frases, diário). Quem está lendo abre no diário; terminado, na avaliação. No Meu diário o `pager` emenda a terceira página com o próximo livro. No celular, a faixa encurta nas páginas 2 e 3.
- Comentário da frase: `note` também nas frases antigas guardadas dentro do registro (JSON, sem migração).
- Diário: ontem à esquerda, hoje à direita; as setas voltam de dois em dois dias escritos. No celular, hoje vem primeiro.
- Modelo de página extra: “Criar um modelo” abre uma página em branco e “Salvar como modelo”, no topo, guarda (mesmo nome = atualiza).
- Saiu do Arquivo pessoal o bloco “Cuidar dos meus dados” (PDF e apagar tudo), a pedido dela. O PDF continua em cima.

## D283 — Lateral para criar e editar; Treinos em páginas (23/12)
- No computador e no tablet, toda janela com formulário abre à direita (regra única no CSS, `.dialog-content:has(form)`); janela sem `<form>` usa `side`. Os botões do fim ficam colados embaixo.
- Treinos: `saude-treinos` é a principal; `treinos-rotina`, `treinos-catalogo`, `treinos-exercicios` e `treinos-montar` são filhas dela. As tabelas são as mesmas. A cor de um treino é a escolhida ou uma por ordem (`colorOf`).
- Rio das emoções: conta quantas vezes cada emoção foi registrada em cada um dos últimos 6 meses (as 5 mais frequentes), sem interpretação.
- O desenho do hábito vem do nome (`HabitIcon`); sem palavra conhecida, o símbolo do pilar. O jeito “Clássico” continua no olho.
- Contadores claros (jeitos Mistura e Cores) ficaram brancos, para não parecerem da cor do fundo.

## D284 — Alimentação, Casa e Diário redesenhados (23/12)
- Receita = `food_items` do tipo preparo com categoria `receitas` ou `receitas:<tipo>`; o vídeo é um link em `links` e cada avaliação é um item de `uses`. Nada de SQL novo. `foodPath` decide se o item abre em Receitas ou na Biblioteca.
- Mercado: “no carrinho” = `status: 'selecionado'` com `boughtQty`; só vira `comprado` (e entra no estoque) em “Terminar compra”. Em g e ml conta por embalagem (a quantidade pedida).
- “O que posso fazer” só sugere o que tem quantidade de tudo no estoque; unidades diferentes não são adivinhadas (g↔kg e ml↔L são convertidas).
- Casa: as semanais ficam só em “Esta semana” (menos as atrasadas, que também aparecem em Hoje). O check da semana marca hoje; se hoje já foi, o último dia da semana ainda sem check.
- Diário: `AutoText` ajusta a altura ao texto; `Book` tem as setas na própria página. A folha da esquerda, em Hoje, é a do dia anterior, só para ler.

## D285 — Padrão das páginas inteiras, Mercado por listas, Caderno do Diário e Oficina (23/12)
- **Páginas de item:** sem espaço vazio entre a faixa e o conteúdo; o bloco da esquerda some quando não tem nada, e sem ficha à direita ele ocupa a largura toda. Toda seção fica em bloco branco.
- **Treinos:** os dias da semana ficam só em `fit_sessions.weekdays` e mudam por `useFitDays` (o hábito ligado acompanha). A montagem não guarda mais rascunho para treinos: vale na hora. No Calendário o treino entra também na semana e no mês.
- **Mercado:** a página mostra as listas em cartões (Para comprar | Histórico); a lista abre a nota. Itens sem lista viram um cartão próprio. A lista nova já aceita itens. Terminar a compra leva ao Histórico.
- **Diário:** Hoje e Caderno são uma página só (`/palavras/meu-diario/dia`; `/caderno` redireciona). Faixa com o que há para preencher, folha com emocional, perguntas e escrita livre; a página seguinte é a das páginas extras. Em dias passados, as perguntas sem resposta ficam escondidas. Modelos dela têm nome e desenho próprios.
- **Oficina:** modelo A da prévia com o círculo colorido do B; reescrever acontece embaixo do verso. Escrever usa só o que é dela (poemas, fragmentos) e uma lista curta de palavras comuns para as rimas, sem IA.
- O olho fica onde há jeitos de ver a mesma coisa. Abas que são partes de uma página (ex.: Rotina de treinos, Minha evolução) seguem sem ele.

## D286 — Estoque nas duas portas e compra que sempre entra no estoque (23/12)
- `/casa/estoque` é a mesma página de `/corpo/alimentacao/estoque` (`StockView`, escopo tudo); os três botões filtram pelo grupo da categoria de mercado.
- Ao terminar a compra, item sem cadastro usa o produto de mesmo nome ou cria um (`stockItemOf`). Sem categoria, palavras de limpeza e higiene vão para o geral; o resto, para alimentos.
- Os dois Diários entram na Rotina uma vez, ao abrir o Diário (`diario-rotinas.auto`). Se ela tirar, não voltam.
- `DayPicker` (common) substitui o calendário do navegador onde ele aparecia quadrado.
- Revisto no mesmo dia: dois botões grandes (`rv-two`, os das Avaliações) no lugar dos três; sem categoria, o nome indica Limpeza, Higiene, Lavanderia… (`homeCatOf`), sempre no geral da casa. As categorias se editam no ícone do Estoque.
- A avaliação do livro se escreve só no Diário de leitura (`?escrever=true`); a página do livro ficou com o botão Diário de leitura. O “me lembra” busca em tudo o que dá para ligar no app (`useLinkables`) e guarda `refType` para abrir a página certa.
- Página do livro: a “Avaliação completa” é a mesma folha do Diário de leitura (`BookDiaryPage` com `onWriteOut`), agora com as etiquetas do “me lembra”; Sinopse e Onde ler e ouvir em cartão branco.

## D287 — Uma tabela só e compra reconhecida (27/12)
- `NotionTable` + `TableGroups` valem para todas as páginas com planilha; Fechamentos segue com a `.fin-table` própria.
- Nas Compras gerais só entra sozinho o desejo de prioridade alta; o resto ela escolhe em “Item › Escolher da Wishlist”. Tirar das Compras não apaga na origem.
- `usePurchase` decide para onde a compra vai: vínculo já existente, nome igual, nome parecido (`sameProduct`: todas as palavras do nome menor, no mínimo duas). Ela pode trocar em “Onde guardar”.
- Comprar um produto de beleza cria a embalagem em `beauty_packs`, com o gasto ligado; a anterior só termina se ela marcar “Já comecei a usar”.

## D288 — Início, prateleiras e fichário de leitura (27/12)
- Início: `HOME_BLOCKS` (12 blocos `x:*`) é a arrumação padrão até ela mexer; arrumações salvas antes ficam na lista e não trocam sozinhas. Os blocos dispensados por ela saíram do código. Altura 0 = do conteúdo.
- `common/Shelf.tsx` (`Shelf`, `ShelfItem`, `ShelfRow`, `Vessel`) é a peça única do Estoque e dos Produtos de beleza. O nível do estoque vem de quantidade ÷ ideal (ou 2× o mínimo); o do produto de beleza, dos usos da embalagem aberta. Sem dado, a barra fica vazia e o desenho, cheio.
- Diário de leitura: `/lendo-agora` e `/meu-diario` levam para `/palavras/diario-de-leitura`. `Folder` passa as páginas (Dia a dia, Avaliação, Frases, O livro) e segue para o próximo livro. “Para avaliar” (com as sagas) fica no olho, desligado, e abre pelo endereço antigo das avaliações.

## D289 — Fichário como o Notion, principal de Estudos e filtro do Calendário (27/12)
- **Uma página do Fichário é o caderno do tópico.** Capa, largura e propriedades ficam em `study_notes.page` (SQL `20270109000000`); o ícone, o status e o “Revisado” são os do próprio tópico, então mudam em Estudos também. Sem capa escolhida, cada página já vem com um degradê, sempre o mesmo.
- **A principal do Fichário mostra só o que foi escrito.** Os tópicos vazios ficam na coluna do lado (e aparecem na busca, para abrir e escrever). “Abertas há pouco” é do aparelho.
- **O caderno ganhou** Título 1 a 4, títulos que encolhem, 2 a 5 colunas com linha vertical, mover a linha para outra página, e a tabela que vira quadro ou galeria (é a mesma tabela, com os mesmos dados). “Folhear” saiu.
- **Tipos de coluna e de propriedade são os mesmos:** texto, número, cápsulas, várias cápsulas, status, data, arquivo, caixinha e link.
- **O Calendário tem um botão pequeno** (`Settings2`) no lugar da segunda régua: só o mensal, mensal e semanal, ou os três. Guardado em cada visão.
- **Coleções de filmes são as antigas “franquias”** (mesma tabela `franchises`), com página própria em Assistir. A coleção escolhe e ordena os filmes já cadastrados. “Parei em __ min” fica na preferência `onde-parei` e aparece em Assistir e no Início.

## D290 — Wishlist “a caminho”, categorias de Compras e Finanças (27/12)
- **“A caminho” é um status do desejo** (`caminho`, com `arrivesOn`). Produto de beleza e peça de roupa guardam isso na preferência `a-caminho`. O gasto entra em Finanças na hora da compra, não na chegada.
- **Avaliação de compra** usa a tabela `reviews` com os alvos `desejo` e `compra`.
- **Categorias:** as do Mercado ganharam `gerais` (as compras dela vão para Compras gerais; no Estoque ela continua). O que vem da Wishlist e de Beleza aparece sempre nas Compras gerais.
- **“Ainda posso gastar”:** com limite das variáveis, é o que falta do limite; sem limite, o que entrou menos as contas fixas do mês e os gastos.
- **Investimentos:** a aba Tudo só junta os números das outras duas; as contas não mudaram.

## D291 — Saúde: semana, especialidades e anéis (27/12)
- **Semana:** não guarda nada novo; lê treinos feitos e marcados, refeições, consultas e registro do corpo.
- **Especialidade** abre no mesmo endereço (sem lembrar a última); os blocos antigos da principal ficam em Personalizar.
- **Anel do Registro de sábado:** conta os sábados do período até esta semana; registro em qualquer dia da semana vale.

## D292 — Beleza em armário, penteadeira e quadro de estilo (27/12)
- A visão geral e o acervo do Guarda-roupa viram uma parte só, o Armário; `?parte=acervo` continua abrindo direto nos cartões.
- O estilo “até agora” sai dos traços aceitos no perfil; sem eles, das hipóteses; sem nada, “Ainda em descoberta”. Nada é inventado.
- O gasto do estoque numa tarefa da casa fica na tarefa (`stock_uses`), e o movimento guarda de qual tarefa veio, para desmarcar devolver o mesmo tanto.

## D293 — Aparência em lista e página, Configurações com informações técnicas (27/12)
- Criar ou editar paleta é `/sistema/aparencia?paleta=nova` (ou o id). A Aparência continua montada por baixo, para não perder o que estava sendo mudado.
- A cópia de tudo é um JSON com todas as coleções; o Cofre sai como está guardado, embaralhado. As fotos não entram.
- “Limpar temporários” apaga só letras e sons guardados para abrir rápido.
- O cartão “Avisos” da prévia não entrou: o app não manda notificações, e a prévia dizia que ele só viria se ela pedisse.

## D294 — Exercícios em movimento (27/12)
- O boneco é desenhado em SVG por `domain/movement/figure.ts` e as poses ficam em `domain/movement/library.ts` (cada etapa: pose, tempo, texto). Nada vem de fora do app.
- `fit_exercises.movement`: vazio = reconhecido pelo nome; um id = escolhido por ela; `nenhum` = sem animação. Os textos do movimento não são copiados para o exercício reconhecido: aparecem onde ela não escreveu.
- Quando o nome não é reconhecido, o app não inventa um movimento: oferece parecidos.
- Só anima o que está na tela; com “menos movimento” no aparelho, começa parado.

## D295 — Agrupar nos cartões próprios e o mês da casa e da beleza (27/12)
- `catalog/GroupList.tsx` põe a barra Agrupar/Filtrar/Ordenar (a mesma da `NotionTable`, `layout="cards"`) em cima do desenho próprio de cada página; a escolha fica em `agrupar:<página>`.
- Kanban, Estante, Cabideiros, Prateleiras, Linha do tempo e Calendário não têm o botão: já são um agrupamento.
- Muda a regra de 04/12: as semanais de Casa e Beleza (blocos com `houseTaskId`/`beautyTaskId`) entram no mês nos dias marcados. As semanais da Rotina comum continuam fora do mês. Sem dia marcado, a tarefa só aparece na Diária até ser feita.

## D296 — Rotina nas três visões, atrasadas e o quanto posso gastar (28/12)
- Muda a D295: `routineViews()` devolve sempre as três visões. Bloco de Casa/Beleza sem dia marcado não entra em dia nenhum (fica em “Ainda sem dia”).
- Atrasada: `routineLate` (`domain/house.ts`) vale para qualquer rotina. `dailyCatchUp` (`domain/day.ts`): na diária, o check de hoje grava também o de ontem que ficou aberto.
- `common/LateToggle.tsx` guarda a escolha por lugar (preferência `atrasadas`): na página inicial começam escondidas, nas páginas começam à mostra.
- “Ainda posso gastar” = saldo disponível − contas a pagar do mês e atrasadas; o limite entra só se for menor. Limite por soma de categorias conta só os gastos dessas categorias.
- Largura: o botão do topo usa a mesma medida da beirada que se arrasta (por página, no aparelho). O Fichário já ocupa a tela toda.

## D297 — Um editor de categorias, medidas de compra e exercícios animados sozinhos (28/12)
- `common/CatsEditor` é o único editor de categorias das páginas (o `CategoryDialog` saiu). Tirar uma categoria nunca apaga os itens.
- `UnitSelect` e `UNITS` valem para listas, compras e estoque; `intoStock` converte só entre medidas compatíveis (kg/g, L/ml).
- `composeMovement` monta a animação do exercício que não é reconhecido, a partir de um gesto e dos músculos da região; o que ela escolher à mão ganha.
- Materiais do hobby nas Compras são o mesmo item por `entity_links`: o gasto só entra em Finanças ao marcar comprado.

## D298 — A boneca é desenhada, não 3D (28/12)
- Ela rejeitou as versões 3D e escolheu a evolução do desenho de perfil. `domain/movement/figure.js` (tipos em `figure.d.ts`) desenha tudo em SVG a partir das mesmas poses; `animate` cuida do peso (molas), da respiração, do piscar e do passo contínuo.
- `useOneDock` guarda qual painel do canto está aberto; os painéis não travam a página, para dar para clicar no botão ao lado.
- As páginas de rotina que existem (geral, casa, beleza, estudos e treinos) seguem um padrão só.
- `routine/RoutineDay.tsx` (`DayHead` e `DayBox`) é o desenho do dia de todas as rotinas; a de Espiritualidade nasce com ele. Dentro dos blocos a linha é branca e a cor fica no quadradinho, então a cor dos itens de Aparência não pinta essas linhas.

## D299. Blocos com um desenho só (28/12)
`common/Blocks.tsx` tem o bloco (`Block`), a linha (`Line`) e o desenho e a cor de cada bloco (`blockLook`, pelo nome interno). O `HubPanel` usa o mesmo mapa. As categorias de receita ficam na preferência `receitas-categorias`; `useFood` avisa o domínio (`applyRecipeCats`) e `recipeTypeOf` passa a devolver o nome e a cor dela em qualquer página. As prontas mudam de nome, cor e ordem, mas não saem.

## D300. Médicos em subpáginas (28/12)
`saude-especialidades` (com `?esp=`) e `saude-profissionais` são filhas de `saude-medicos`. As outras especialidades de um profissional ficam na preferência `medicos-outras-especialidades` ({proId: [chaves]}), sem mudar o banco.

## D301. Exercícios: um catálogo só (28/12)
`domain/exercises.ts` junta `fit_exercises` com `MOVEMENTS` (`catalogRows`): o pronto que ela já guardou não aparece repetido, e o que ela ainda não usou não vai para o banco. `readyRecord`/`useKeepReady` guardam um pronto. A modalidade que ela escreveu manda no filtro; sem ela, vale a do movimento. Os músculos do filtro ficam na preferência `treinos-musculos`.

## D302. Treino e Evolução (28/12)
A Evolução (`treinos-evolucao`) usa os mesmos `body_checkins` do Progresso, então o que ela registra num lugar aparece no outro. As medidas e os exercícios da lista ficam na preferência `treinos-evolucao` (null = todos com registro). O resumo do fim é `runSummary`: só séries marcadas, vezes × carga, e a maior alta em relação ao último treino com carga. `CropButton` é o “Enquadrar” de qualquer foto enviada; GIF e link de fora não têm o botão.

## D303. O filtro das visões é por nível, não por visão (28/12)
`CalLevel` (mensal, semanal, diario) em `calendar-rules.ts`; `itemLevel` diz o nível de cada coisa e `calendarItemsAt(data, dia, níveis)` filtra. A escolha fica em `options.levels` da visão (a antiga `level` ainda vale). No Calendário o mês começa só com o mensal e a semana com mensal e semanal; na Casa e na Beleza, com tudo. `routineViews` (D296) continua valendo para a regra das visões, mas o filtro manda.

## D304. Página inicial: cada coisa num bloco só (28/12)
`hasOwnBlock`/`inBeautyBlock`/`inSpiritBlock` (`domain/day.ts`) decidem o bloco. Muda a D de 13/12: a rotina matinal de beleza com mini rotina fica só no bloco Beleza. `useHoldOrder` arrasta o próprio cartão do número; o toque simples continua abrindo a página.

## D305. Blocos de rotina da página inicial (28/12)
`AreaRoutine` (`dashboard/widgets/RoutineWidget.tsx`) serve Rotina, Casa, Beleza, Espiritualidade e Treinos; muda só a área. O filtro fica em `views` (`dashboard-<área>`). Semanal e Mensal usam os níveis da D303 (`WEEK_LEVELS`, `MONTH_LEVELS`), uma linha por dia em que a coisa cai; as “X vezes” entram uma vez só. Os treinos são por dia da semana, então o Mensal deles fica vazio.

## D306. Personalizar divisórias e cadernos (28/12)
Tópico: ícone e cor em `info` (sem SQL). Categoria: `icon`/`color` (idioma: `meta.flag`). Áreas e níveis, que não são de tabela nenhuma: preferência `estudos-divisorias`. O menu encolhido fica na preferência `fichario-menu`, só no computador (no tablet e no celular ele já é uma gaveta).

## D307. Respostas dela (28/12)
Sem cartão “Avisos” nas Configurações. Citações guardadas no Diário de leitura (`reading/SavedQuotes.tsx`). Sem avaliação escrita para sons, ambientes e frequências. Boneca dos exercícios aprovada.

## D308. Paisagem viva (28/12)
`dashboard/sky-paint.ts` pinta num canvas: as partes paradas uma vez por hora, tempo e estação; a cada quadro só o que se mexe (até 30 por segundo; descansa fora da tela e com “reduzir movimento”). Tema: chalé de bruxa na floresta, natural e realista, nada caricato; vale como referência para a página Espiritualidade. `scenePhase` não mostra as Luas fininhas na paisagem; no resto do app a fase é a de verdade.

## D309. Ida ao mercado (28/12)
É um compromisso `kind: 'mercado'` ligado à lista por `entity_links` (relação `mercado`), sem tabela nova. A lista ligada não aparece duas vezes no dia.

## D310. Ícones do dia (28/12)
`domain/day-marks.ts` calcula na hora, a partir do que cada página já guarda; nada é copiado. Muda a D183: os looks planejados aparecem também no Calendário principal, como ícone. O terapêutico nunca leva conteúdo. Consultas com data entram como tipo `care`.

## D311. Resumo por tipo (28/12)
Cada página passa `peekInfo` com o que importa nela; a mini mostra até 6 informações, a lateral todas. Boneca dos exercícios: fica a que já estava.

## D312. O céu de agora (28/12)
Um serviço só errava. `agreeNow` (`domain/weather.ts`) decide por maioria entre os modelos europeu, americano e alemão do Open-Meteo; se eles falham, vale o principal. A correção dela fica na preferência `clima-agora` e vence depois de 3 horas.

## D313. Atrasadas (28/12)
`LateToggle` aparece mesmo com zero. Escondidas, também somem da semana e do mês os dias que passaram sem fazer. Casa e Beleza têm uma escolha cada; o Catálogo tem a dele, para nada sumir de lá por causa da Rotina.

## D314. Espiritualidade em três tabelas (28/12)
`spirit_nodes` guarda tudo o que é página (`book` separa as tradições), `spirit_records` tudo o que tem data e `spirit_versions` as versões. As relações usam `entity_links` com os tipos `espirito` e `espirito_registro`. `/ver/espirito/<id>` leva ao registro original. A estrutura inicial nasce uma vez, com ids fixos (preferência `espiritualidade-estrutura`): o que ela apagar não volta.

## D315. Nada de conteúdo espiritual pronto (28/12)
O app cria só nomes de capítulos, cartas, celebrações e campos. Significados, práticas e fundamentos são dela. Cada campo da ficha pode dizer de onde vem: conhecimento documentado, tradição, interpretação ou observação pessoal.

## D316. Dia e Lua juntos (28/12)
`routine_blocks.moon_phases`: a atividade só acontece quando o dia da semana e a fase coincidem. “Lua crescente” do pedido são as três fases crescentes do app; “Lua cheia” e “Lua nova” são o dia exato. As fases mudam na janela da atividade.

## D317. Datas da Rota do Ano (28/12)
Yule, Ostara, Litha e Mabon seguem solstícios e equinócios (astronomy-engine). Lughnasadh 02/02, Samhain 30/04, Imbolc 01/08 e Beltane 31/10. Cada Esbá é a primeira Lua cheia do seu mês, na ordem do pedido, de janeiro a dezembro. Toda data pode ser trocada por ano, dentro da celebração.

## D318. Favoritos do Mês liga, não copia (28/12)
Cada favorito guarda o tipo e o id do registro (`ref_type`, `ref_id`) e só um resumo pequeno, usado se o original sumir. Imagem, nome e nota vêm sempre do original; motivo, frase, respostas e nota do mês ficam no favorito. O mesmo id diz que é o mesmo item em meses diferentes; dois manuais de mesmo nome só viram o mesmo quando ela confirma.

## D319. A tarefa do mês é a própria edição (28/12)
O Calendário calcula “Favoritos de <mês>” a partir da edição (último dia do mês, ou o dia escolhido). Não existe cópia em Pendências. Concluir no Calendário ou na página é a mesma coisa.

## D320. Preparado para a página de organização (28/12)
`useMonthFavorites()` e `<MonthEdition embedded month=… />` (em `src/features/monthfav`) mostram e preenchem a mesma edição em qualquer página.

## D321. O planejamento guarda só o andamento (28/12)
`plan_cycles` tem um registro por mês ou semana de destino (id fixo, sem duplicar): etapas vistas e puladas, anotações, prioridades, escolhidos e o retrato das semanas. As linhas de cada etapa (`planning-rows.ts`) são lidas na hora das coleções das páginas, e as ações mexem no registro original.

## D322. O registro das etapas nasce do menu (28/12)
`planning-stages.ts` lê `config/navigation.ts`: toda página `ready` vira etapa, com as subpáginas dela; `STAGE_EXTRAS` só acrescenta explicação, área e partes, e `STAGE_ROWS` o que mostrar. Um teste falha se alguma página pronta ficar de fora. Ao concluir, o mês guarda a lista de etapas daquele dia: página nova não reabre mês antigo.

## D323. As tarefas do Calendário são o próprio planejamento (28/12)
Nada é gravado por dia: `planDueOn` calcula. A do mês aparece da antecedência escolhida até o último dia (o padrão é 3 dias antes: 28 a 31, 27 a 30, 25 a 28 ou 26 a 29 em fevereiro), sempre a mesma tarefa. A da semana aponta para a próxima semana conforme o início de semana escolhido. Adiar guarda só `task_date`.

## D324. Diários no planejamento só contam (28/12)
A etapa Diários mostra quantos capítulos, páginas e leituras estão em andamento, nunca título nem texto. Podcasts não têm cadastro e medicamentos só existem dentro das ocorrências de Saúde, então não têm linhas próprias.

## D325. A Lua tem 8 fases, com as gibosas (28/12)
Nova, crescente, quarto crescente, gibosa crescente, cheia, gibosa minguante, quarto minguante e minguante. O desenho segue a iluminação real do dia.

## D326. Clima: previsão pelas horas, céu pela estação (28/12)
A previsão do dia soma as horas de quatro modelos em vez de usar o código diário, que marca chuva por uma garoa curta. O céu de agora vem do METAR do aeroporto mais perto, pela função `api/ceu.ts`; sem resposta, valem os modelos.

## D327. Continuar e Neste dia no lugar de quatro blocos (28/12)
`home28` em `dashboard/prefs.ts`: `join28` só junta Lendo, Série, Filme e Poema quando os quatro estão na página. Quem mudou a página não perde nada.

## D328. O que nasce sozinho pode ser desfeito e usa o que já existe (28/12)
Hábito automático grava `habit_logs.source`; “Juntar para comprar” e “Quero fazer em casa” usam `entity_links`; o que tocou no dia usa `preferences` (`tocou:AAAA-MM`). Nenhuma migração.

## D329. Fechar o dia só pergunta o que falta (28/12)
`useMissing` olha o dia inteiro (como está, hábitos, refeições do cardápio, páginas, gastos e compras de 21 dias). Pular vale até o dia seguinte.

## D330. Fotos do mês não mostram corpo nem saúde (28/12)
A parede da retrospectiva junta visitas, o que ela provou, leituras, hobbies e espiritualidade. Fotos do corpo e de saúde nunca entram.

## D331. Desenho no cabeçalho só em Espiritualidade (28/12)
Pedido dela. As outras páginas ficam com o ornamento de antes.

## D332. As quatro páginas novas ficam fora do menu (28/12)
Ela gosta do menu como está. Pessoas, Viagens, Documentos e Linha da vida abrem pela página-mãe (`inHub`) e pela busca. "Dia corrido" e "Carta para o futuro" foram recusados.

## D333. Foto de documento só no Cofre (28/12)
`documents` guarda nome, prazo e lugar. A foto vai para `vault_files`, cifrada com a chave do Cofre, que só existe com a janela aberta. O PDF é feito no aparelho.

## D334. Gasto de viagem é gasto de Finanças (28/12)
Um registro só (`fin_expenses.trip_id` e `trip_cat`). Durante a viagem, o gasto anotado em qualquer lugar já vem com ela escolhida, e dá para tirar.

## D335. Textos íntimos na busca (28/12)
Diário, Diário terapêutico, registros espirituais e Livros das Sombras só contam até ela ligar a chave, que desliga ao fechar. O Cofre nunca entra.

## D336. Avisos: o app calcula, o servidor só entrega (28/12)
O aparelho monta a fila de 30 dias (`push_replace`); a função `avisos` só envia o vencido. Diário, Espiritualidade e Saúde não mostram o assunto. O par de chaves de envio nasce no Supabase e fica em `push_keys`, sem acesso pelo app.

## D337. "Trazer de volta" nunca troca nem apaga (28/12)
Usa `insertMissing`: o que existe ou está na Lixeira fica como está. Cofre com outra chave fica de fora.

## D338. Artistas se juntam às músicas pelo nome (28/12)
`music_artists` não guarda ids de músicas: o campo "Artista" das músicas e dos álbuns é comparado sem acento nem maiúscula, também nas participações ("A feat. B"). Os nomes ainda não cadastrados viram sugestões de um toque. Em Artistas, o padrão de "Ao tocar, abrir" é a página lateral.

## D339. Menu próprio e menu escondido (28/12)
Espiritualidade e Bruxaria seguem Estudos (`SpiritMenu`). No Fichário e nos livros (`useMenuAway`) o menu fica fora da tela e mostra, na beirada, o que estava aberto. Abre pelo movimento da seta, não pela entrada, para não abrir sozinho ao carregar. No celular nada muda.

## D340. Reloginho das atrasadas (28/12)
O botão mostra só o símbolo e o número; o texto continua no nome acessível e ao parar a seta. Na inicial, as atrasadas à mostra ocupam o lugar do estado vazio.

## D341. Menus próprios encolhidos (28/12)
`MenuRail` é o trilho de ícones comum aos menus de Espiritualidade, Bruxaria e Estudos. O botão do cabeçalho só aparece quando o menu geral está no lugar; ele troca o menu sem alargar.

## D342. Roda do Ano em folhas (28/12)
As cenas são SVG prontos em `public/cenas` e respeitam “movimento reduzido”. O significado mora em `meta.significado` da celebração; o plano, o ritual e o relato moram em `data` do registro do ano, sem tabela nova. `Binder` e `SheetBlocks` são a folha comum, para reutilizar nas cartas e nas propriedades. `spiritFixes` corrige a semente uma vez só, sem tocar no que ela mudou.

## D343. Estudos e símbolos (28/12)
`StudyBoard` serve aos livros e aos baralhos. O símbolo de fábrica vem do nome (`symbolFor`) e não é gravado; só a escolha dela vai para `icon`. “Precisa revisar” continua aparecendo onde já estava marcado, mas não é mais oferecido.

## D344. Cartas, sonhos, propriedades e conexão (28/12)
As imagens do Tarô ficam em `public/cartas` (edição de 1909, domínio público); o Baralho Cigano usa símbolo até ela enviar imagens. Sonho, propriedade e momento guardam o que é novo em `data`/`meta`/`extraNotes`, sem SQL. `useMenuNarrow` (menuPlace) encolhe o menu só enquanto a página pede, sem mexer na escolha dela.

## D345. Práticas, tradições e turnos (28/12)
Prática espiritual é uma atividade da Rotina (`routine_blocks`, `spiritual`), com a tradição, os tipos e as Luas que já existiam: o Catálogo, os calendários e o Montar a rotina leem a mesma coisa (`domain/practices.ts`). As páginas de cada tradição nascem de `traditionPages`. O turno por dia fica na preferência `montar-turnos` (nada muda no banco); com horário marcado, o turno vem do horário. Em Espiritualidade todas as páginas têm a faixa colorida.

## D346. Espaço no fim da página no celular (28/12)
`main` tem `pb-72` no celular para o último item poder subir acima da coluna de botões flutuantes.

## D347. Autores (29/12)
Tabela `book_authors`, no molde de `music_artists`. Livros, lidos, nota média, gênero (quando ela não escolhe) e frases são calculados pelo nome escrito em `books.author` (`domain/authors.ts`), nada é copiado. "Parecidos" fica em `similar_ids` de um lado e aparece nos dois. O tipo `autor` entra na busca, nas Ligações, na Lixeira e nos Favoritos do Mês.

## D348. Menu geral escondido em todas as páginas (29/12)
O jeito que era só do Fichário e dos livros (D341) virou o padrão. `useUI.menuPinned` (por aparelho, começa desligado) é o alfinete: ligado, o menu volta a ficar aberto ao lado, com a seta de encolher; nas páginas com menu próprio ele continua escondido. Nos testes, `playwright.config.ts` liga o alfinete; o jeito de fábrica é testado em `livros-2912`.

## D349. Grimórios e Livros das Sombras como páginas do Notion (29/12)
Um padrão só para os quatro livros, sem SQL novo: `BookCover.tsx` (capa dura, as classes `hc` da Biblioteca) e `BookSheet.tsx` (capa, ícone, divisórias em `Pastas`, galeria e lista). A aparência de cada folha fica em `spirit_nodes.look`: `cover` (foto, link, `g0`–`g5`, `s:<cena>`, `null` = sem capa), `y`, `card` e `cardY` (a capa da galeria, quando é outra); a cor em `color`, o ícone em `icon`. Sem `cover`, vale a foto que a folha já tinha em `image`. Sem faixa lateral nas folhas, a pedido dela.
Cores: Bruxaria roxa e Pombagira vermelha, Grimório mais claro com o pentagrama e Livro das Sombras mais escuro com as três luas; Tarô azul-noite e Baralho Cigano esmeralda. Quem trocou o símbolo ou a cor da capa continua com a escolha.
Saíram Caderno de dúvidas, Fontes e bibliografia e Histórico de alterações; o que já estava escrito não foi apagado: aparece na busca do livro e na folha a que está ligado. As versões anteriores de cada folha ficam nos três pontinhos.
`uploadPhoto` manda o GIF inteiro (reduzir tirava o movimento), em qualquer campo de foto.

## D350. Propriedades em cima e folha na página toda, nos livros (29/12)
A folha dos Grimórios e dos Livros das Sombras segue a página do Fichário: `PropList` (saiu de `PageProps.tsx`) serve os dois. `SheetProps.tsx` mostra no alto o status, o que é da prática (tipo, dias, Lua, Sabás, materiais), as propriedades mágicas, os campos do modelo e as propriedades que ela criar (`meta.props`; “Revisado” em `meta.reviewed`), sem SQL.
Saiu o bloco “Campos, propriedades e ligações”. Ligações e mudar os campos ficam nos três pontinhos. Realizações, “Aparece em”, anotações do estudo e links só aparecem se já têm algo: nada escrito foi apagado.
A folha ocupa a página inteira, sem margem nem cantos, e as divisórias vêm antes do texto.

## D351. Sabás, Esbás e propriedades com folha própria nos livros (29/12)
Dentro dos livros de Bruxaria, tocar num Sabá, Esbá ou propriedade abria a página de fora (Roda do Ano ou Propriedades). Agora cada um tem a sua folha no Grimório e, os Sabás e Esbás, outra no Livro das Sombras (`bookLeaves`, estrutura versão 4, `meta.of` = o original). A Roda do Ano continua sendo o lugar de planejar, e os botõezinhos levam de um para o outro (`OriginLinks`, `leafOf`). Quem já usava recebe só as folhas que faltam: a que ela já fez com o mesmo nome fica como está, e o que está na Lixeira não volta. Tarô e Baralho Cigano continuam abrindo as cartas originais.

## D352. Altar de hoje, a vela com uma folha e a ordem dos botões (29/12)
A paisagem da página inicial virou uma floresta com o altar e o caldeirão (`sky-paint.ts`; `close` mostra a mesma cena de perto no alto do Altar). De dia só o Sol, de noite só a Lua, com todas as fases. O Altar e a janela da vela são globais (`useAltar`, `AltarHost`) e só baixam quando abrem. A vela aceita uma folha dos Livros das Sombras (vira um registro `realizacao`, que aparece no histórico da folha) ou um momento de conexão; “Mais detalhes” mantém o formulário completo. “Boas para hoje” usa a Lua e os dias que ela marca em cada folha (`meta.phases`, `meta.weekdays`, agora também em páginas e fichas): nada é recomendado pelo aplicativo. Tiragem também acende a vela.
A coluna do canto tem ordem escolhida (`botoes-canto`, `dock-order.ts`): as posições vão em variáveis `--dk-*`; a vela fica solta nas pontas e entra na cápsula no meio. Abre no pontinho de baixo, segurando um botão ou com o botão direito.

## D353. Espiritualidade, segunda leva (29/12)
Estoque próprio com prateleiras, subpáginas do Tarô e do Baralho Cigano, Grimório e Livro das Sombras de cada baralho, lanternas da Conexão da semana, Lua de hoje e “Para comprar” ligado à Wishlist (anda para o lado com o dedo ou o mouse, `useDragScroll`). No estoque só a tábua é de madeira: o fundo é o mesmo dos outros, para dar para ler. A tabela e a lista com desenho e agrupadas valem também em Produtos de beleza. O desenho da Roda do Ano é a roda de oito raios, com um símbolo para cada Sabá.
No Livro das Sombras de um baralho, `useBook` filtra o que é listado, mas o índice `byId` tem tudo: tipos de tiragem e cartas ligadas moram no Grimório.

## D354. Cabeçalho dos blocos e contagens (29/12)
O fundo do bloco e o do cabeçalho grudado usam a mesma variável (`--hb-bg`): `background: inherit` falha quando há um elemento sem fundo no meio. Em `useFood`, `toBuy` e `planned` são as únicas fontes dos números de Mercado e Cardápio.

## D355. Caderno, produtos e Montar prato (29/12)
Sem SQL novo. O Caderno (`SpiritLog`, dentro de Conexão espiritual, sem página própria a pedido dela) só lê `spirit_records` e `spiritual_connections`; nada é copiado. Os ícones das tarefas ficam na preferência `casa-icones` ({id da tarefa: ícone}).
Produto (`isProduct`) é o que não é receita nem tem ingredientes, partes ou etapas, mesmo cadastrado antes como preparo; ao salvar vira `ingrediente`. As porções por unidade ficam em `yieldText` (“8 porções por kg”, `portionsPer`); sem esse número, o que é por peso ou volume não é adivinhado nas contas.
Em Montar prato, a receita entra na parte pelo tipo (`recipeRole`); “Outra receita” deixa pôr qualquer uma em qualquer parte.
Receitas com um produto (`madeWith`): segue os ingredientes de receita em receita. Preparo é o que vira parte de prato ou entra em outra receita; o resto é receita completa.
Na lista de compras, o que vem de Beleza, Wishlist e Compras gerais continua ligado ao registro original (`putPicks`).

## D356. Preço inicial e jeito de preparar (29/12)
`unitPrice`: a média das compras ou, antes da primeira, o `priceEst` do cadastro (preço de 1 unidade de compra). Custo de receita e estimativa do Mercado usam o mesmo.
Em Montar prato, o jeito escolhido troca o produto pela receita dele no prato (não entram os dois); a receita completa muda o tipo para Prato inteiro.

## D357. Quando uma página não abre (29/12)
`ErrorScreen`: para um pedaço do app que não carregou, apaga só o pré-cache e recarrega (no máximo uma vez a cada 2 minutos); não toca em dados, entrada nem fila de envio. `/assets/` fica fora do redirecionamento da Vercel e sem `immutable`; o service worker já guarda esses arquivos.

## D358. Páginas principais no mesmo padrão (29/12)
- Toda página principal de um pilar: atalhos das subpáginas em cima e blocos embaixo. Quem tem rotina mostra a rotina (`AreaRoutine bare`, dentro do painel); todas mostram as **Pendências** da página (`common/PageBlocks.tsx`), com os mesmos filtros do bloco do Início, o check, o + (já marcado para a página) e o “Ver tudo”, que abre Pendências filtrada (`/pendencias?pagina=beleza`).
- Alimentação virou uma página possível para as pendências (`area: 'alimentacao'`, texto livre no banco, sem SQL).
- Os botões “Tudo | Hoje” saíram.
- Beleza e Saúde ganharam a barra de cima (`common/PageFind.tsx`): visões (Resumo, Lista, Calendário e as outras pelo olho), a busca, que procura em todas as subpáginas, o olho, a engrenagem e o lápis.
- Beleza: rotina, pendências, perto de acabar, look de hoje e Identidade Visual. Saúde: treinos, pendências, médicos, cardápio de hoje e de amanhã, semana e progresso. Casa: rotina, pendências e acabando; “Esta semana”, “Atrasadas” e “Este mês” começam escondidos (engrenagem). Alimentação: seis blocos iguais, e o Mercado mostra a lista aberta mais recente que ainda tem o que comprar. Estudos: últimas páginas no fim, na largura toda.
- Espiritualidade: Sabá e Esbá um pouco menores, sem o último sonho, com pendências e acabando. A Conexão da semana são sete velas palito realistas (imagens próprias em `public/cenas/velas`, sem foto de terceiros), acesas nos dias com conexão. Sem livro terminado no ano, a estante fica pequena, para a grade fechar.

## D359. Botão “+ Jeito de preparar” (29/12)
O jeito de preparar (frango em cubos) continua sendo uma receita ligada ao produto pelos ingredientes, sem campo novo no banco. Agora dá para criar pelo botão na página do produto e no Montar prato (já fica escolhido), e a receita tem o campo “É um jeito de preparar de”, que põe o produto nos ingredientes e acerta o tipo (`prepCategory`).

## D360. Montar a rotina geral com o peso dos dias (29/12)
Prévia aprovada. Só o geral muda (`WideWeek.tsx`, dentro do `WeekPlanner` quando há mais de uma área, na visão Semana); as páginas de uma área só e a visão Mês continuam iguais.
- De um lado, “Para encaixar” por área, com busca, parado na tela; do outro, os 7 dias com as tarefas em linhas finas. Tocar no dia mostra tudo dele embaixo, com o tempo e o X.
- Peso (`domain/week-load.ts`): soma dos minutos, 15 para o que não tem tempo; até 1h leve, até 2h médio, acima pesado. O que é de todo dia e o que entra pela Lua não somam.
- “Sugerir os dias mais leves” põe o que falta no rascunho e tem desfazer próprio. Casa, Beleza, Rotina, Estudos e Espiritual só valem ao confirmar; Treinos vale na hora, como já era.
- No celular, a semana mostra só o peso; ao escolher uma tarefa, cada dia abre Manhã, Tarde e Noite.

## D361. Quero pesquisar (29/12)
Aba de Estudos › Curiosidades (`?v=pesquisar&t=<id>`), sem SQL: cada assunto é um tópico de Curiosidades com `info.pesquisa = '1'`, e o assunto, o link e os nomes ficam no `info`; o que ela descobre vai para o caderno do tópico. Não conta no progresso dos Estudos.
Para não ficar esquecido (pedido dela): bloco em Estudos e na página inicial, com o que espera há mais tempo na frente e “guardado há N dias”. Na Principal que ela já tinha, o bloco entra uma vez só (`pesq29`); se ela tirar, não volta.

## D362. O app aprende quanto cada produto rende, e a compra em embalagem fechada (30/12)
Pedido dela, sem SQL. Tudo fica no `yieldText` do produto (“10 porções por kg (pelo uso) · saco de 5 kg”); as funções estão em `domain/food.ts`.
- Embalagem: “Compro por” saco, pacote, caixa, lata ou garrafa pergunta quanto vem dentro. O estoque, o preço e as porções contam pelo que vem dentro; a compra e a lista falam em embalagens inteiras (`itemQty`, `buyAs`). Trocar a medida de um produto leva junto o estoque, o mínimo, o ideal e o histórico (`unitFactor`, `rescaleMoves`).
- Rendimento: ao dar baixa (Fiz, refeição, prato ou o botão Usei do produto) ela diz quantas porções deu. A conta é porções ÷ quantidade de todas essas baixas; as porções ficam no fim do `ref` do movimento (`|p4`). O número escrito por ela no cadastro sempre vale mais.
- Medida que não dá para converter (1 xícara de um produto em kg) não sai mais como se fosse 1 kg: o campo fica em branco, com o que a receita pede ao lado.

## D363. Montar prato por horário: comer e beber no café e no lanche (30/12)
Prévia aprovada (“tá perfeito”, e o almoço e o jantar no mesmo estilo). Sem SQL.
- `domain/meal-build.ts`: as partes de cada tipo, as sugestões pelo começo do nome, a medida de começar (2 fatias, 200 ml) e o nome automático. `Builder.tsx` só desenha.
- Cada parte da montagem guarda `qty` e `unit` para as porções dela (campos novos e opcionais no JSON de `parts`; montagens antigas continuam iguais). `porção` usa o rendimento do produto. Medida que não vira a do estoque (fatia, colher) não vira número inventado: fica em branco na baixa e só conta como falta quando acabou (`lacks`).
- Comida e bebida viram duas montagens na mesma refeição, com `role` comer e beber. Uma coisa “Já pronta” sozinha vai ela mesma. A bebida ganha a categoria dela, para aparecer em “+ beber”.
- “Onde aparece” (preferência `alimentacao-onde`): marcado no cadastro do produto ou ao escolher por “+ Outro” numa parte. Sem marcar, vale a sugestão.
- “Compro por” ganhou bandeja e pote. O botão “montar” também fica em cada refeição do planejamento.

## D364. Temperos (30/12)
Pedido: cadastrar alho, cebola e tomate como tempero e acompanhamento, e na receita entrarem como tempero. Sem SQL.
- Categoria nova “Temperos” na Biblioteca (`withSpices` põe uma vez nas categorias que ela já editou; se já existe uma “Tempero(s)”, vale a dela). Também é uma parte opcional do Montar prato no almoço e no jantar.
- Um produto pode ter mais de uma categoria: a principal continua em `category`; as outras ficam na preferência `alimentacao-tambem` (“Também é”). Filtros, contagens e cartões olham todas.
- Na receita, “Temperos” aparece separado dos ingredientes. Vale o cadastro do produto; o botão “tempero” da linha muda só naquela receita (`spice` no ingrediente). Estoque e mercado não mudam.

## D365. Biblioteca, receitas e prato (30/12)
Biblioteca é o que ela compra; Receitas, o que ela prepara; Montar prato, o que vai comer. As categorias novas entram uma vez na lista dela (`cozinha: true` na preferência `alimentacao-categorias`), sem mover nem apagar nada; as antigas de coisa preparada só aparecem com item. “Só tem ou acabou” fica no começo de `yieldText`; “Feito em casa” é uma receita `receitas:caseiro` que usa `unit`, `servings` (quanto rende) e `stock`. Sem nenhum pronto, a conta pede os ingredientes dele. Sem SQL. Almoço e jantar continuam sem bebida, a pedido dela. Os cafés prontos entram só quando ela toca em Criar, sem quantidade inventada.
Os pratos montados (kind `montagem`) aparecem em Receitas › Pratos montados, e `foodPath` leva para lá.

## D366 — Musculação completa e boneca de frente (30/12)
`domain/movement/strength.ts` guarda os exercícios da lista dela; `pose.ts`, as poses que se repetem; `front.js`, a boneca de frente/costas (mesma pose, `look` no movimento). `flip` espelha o desenho para o lado esquerdo; `flow` tira a parada entre as etapas. Prancha, Ponte e Superman passaram de Postura para Musculação. Nada vai para o banco até ela pôr num treino (D301). O alongamento ela vai listar depois.

## D367. Revisão geral, usando o app como ela (30/12)
- `routineLate` começa a contar na criação da atividade (`createdAt`), como `dailyCatchUp` já fazia.
- `calendarAppointments` (domain/health) só lê os compromissos do tipo Consulta: não copia para `health_items`, então não há duas fichas da mesma consulta.
- No Estoque, comida é `kind: ingrediente` e o resto é `produto`; `homeCatOf` decide pelo nome até ela escolher. O que já estava salvo sem categoria e com nome de limpeza some só da lista da Biblioteca (continua no Estoque).
- O amarelo da Saúde continua (confirmado por ela em 23/12).

## D368. Consertos do diagnóstico (31/12)
- Pedido dela sobre o diagnóstico: os vários diários ficam (cada um é sobre uma coisa); Fechar o dia, Espiritualidade e Planejamento podem ser longos; Identidade Visual continua separada do Guarda-roupa; sonho não é cobrado todo dia.
- **Dados:** cada coleção vem inteira uma vez e fica copiada no aparelho (IndexedDB, `data/local-copy.ts`); depois só vêm as linhas mexidas (`data/sync.ts`), com conferência inteira a cada três dias ou versão nova. Sem internet o app abre com a cópia. A mesma coisa mudada em dois aparelhos se junta (`data/merge.ts`); a mesma marcação do dia não dá erro. Sair da conta apaga a cópia.
- **Diário ↔ Diário terapêutico:** seis perguntas iguais com outras palavras (`domain/diary-mirror.ts`). Respondeu em um, o outro vem preenchido; o que ela escreveu diferente lá nunca é trocado. A emoção já era o mesmo registro. “Fazer agora” na revisão diária abre a de hoje, sem criar outra.
- **Contas:** os próximos vencimentos nascem em qualquer página (`FinSync`). Avisos na véspera, no dia, no dia seguinte e quatro dias depois, só enquanto não paga. Rotina e treinos com horário: opção nova em Avisos, desligada. Gasto com data futura só entra no mês quando a data chega.
- **Hábito automático:** vale para hoje e os últimos sete dias (registrar hoje a leitura de ontem marca ontem), nunca antes de o hábito existir.
- **Saúde:** com “Repetir a cada” ou “Retorno em”, marcar como realizado já cria o próximo em “Preciso agendar”, com Desfazer; se já existe um esperando, não cria outro.
- **Refeições:** marcar pelo Início, Calendário ou Fechar o dia pergunta da baixa no estoque como na página (`MealDone`). Cada horário do dia tem id fixo por conta, para dois aparelhos não criarem dois almoços.
- **Estudos:** revisão com data: uma semana, um mês e três meses (`domain/study-review.ts`, guardada em `info`). O que já estava revisado não volta.
- **Nomes:** mudar o nome de autor ou artista muda também nos livros, sagas, músicas e álbuns dele.
- **Boneca dos exercícios:** a mão gira em volta do ombro pela frente do corpo (antes ia em linha reta e atravessava o ombro e o rosto); braço e perna quase esticados esticam de vez; o cotovelo não troca de lado; mãos e pés dentro do alcance em todos os 106. Boca de incêndio vista de trás e Torção deitada vista de cima. O teste recusa mão no ar, cotovelo do avesso e braço pelo ombro.

## D369. Tudo que escrevi e vínculo da Conexão com o livro (31/12)
- **Tudo que escrevi** (`/palavras/meu-diario/tudo`, cartão dentro do Diário, fora do menu): caderno para folhear pelos dias com texto e calendário com bolinhas por origem. Prévia aprovada por ela, com Diário de leitura e Avaliações a pedido. `journal/writings.ts` só lê; nada é copiado, e “Abrir” leva à origem. Cada texto fica no dia que ela marcou; avaliação, poema, folha dos livros e caderno de estudo, que não têm dia próprio, ficam no dia em que foram criados. As folhas que já vêm com o app não contam.
- **Conexão espiritual e Livro das Sombras:** ela não quis que a Conexão abrisse folha no livro. Ela vincula, só se quiser, um momento a uma página que já existe (`spirit/PageLinks.tsx`), de qualquer um dos lados. Usa as Ligações (`entity_links`, tipo novo `conexao`), sem SQL. Desvincular não apaga nada.

## D370. Cartão de crédito (31/12)
- Página `/pilares/financas/cartoes` (no fim do hub, fora do menu), igual à prévia aprovada. Só apelido, cor e os dias de fechar e vencer; **o número nunca é guardado**.
- Cada parcela é uma despesa (`fin_expenses` com `card_id`, `purchase_id`, `parcel`, `parcels`, `invoice`) no mês dela: categorias e limites contam aí. O dinheiro sai do saldo só quando a fatura é paga.
- A fatura é uma conta (`fin_bills` com `card_id` e `invoice`) criada e somada sozinha (`FinSync`, `domain/credit-card.ts`, id fixo por cartão e mês): aparece em Para pagar e no Calendário e não conta de novo como gasto. Fatura que já tinha vencido quando a compra foi anotada entra como paga no vencimento.

## D371. Remédios e vacinas (31/12)
- Página `/pilares/saude/remedios` (no fim do hub, fora do menu). Tudo é escrito por ela: **o app não sugere remédio, dose nem vacina**.
- Um registro por dose, com id fixo (`doseId`): marcar em dois aparelhos não conta duas vezes. A caixa é contada a partir da última vez que ela pôs o número.
- O aviso toca na hora, mesmo no silêncio, só dos escolhidos. Os botões “Tomei” e “Daqui a pouco” (15 min) abrem o app, que é quem marca. Dá para esconder o nome na tela bloqueada.
- A próxima dose da vacina aparece no dia dela no Calendário (marca “Vacina”).

## D372. Consulta única entre Calendário e Médicos (31/12)
- `health_items.event_id` liga a ficha ao compromisso; `ApptSync` (`domain/appointments.ts`) mantém os dois iguais: nome, data, hora, local e situação. As já marcadas são ligadas sozinhas, sem apagar nem duplicar.
- Realizado = feito; Cancelado sai do dia; excluir um lado vale nos dois, e Desfazer traz os dois. A que se repete tem uma ficha só, na próxima vez; ao ser feita, a daquele dia fica guardada como realizada.
- **Muda o D368:** o Retorno com data já entra em Agendados e no Calendário (antes nascia em “Preciso agendar”). “Repetir a cada” continua em “Preciso agendar”.

## D373. Botão de adicionar (31/12)
- No celular a coluna do canto virou um **+** só: caixa de escrever, vela, música, gasto e Caixa de entrada dentro. No computador e no tablet a coluna continua igual.
- “Escreva do seu jeito” entende também Pendência, Rotina (“toda segunda”), hábito novo (“todo dia”) e “em 3x” no cartão. Nada é guardado sem confirmar; o que não reconhece segue para a Caixa de entrada.

## D374. Receita: ingrediente e tempero separados; revisão da Biblioteca e das Receitas (31/12)
- **+ Ingrediente** mostra tudo o que não é só tempero e abre na Biblioteca; **+ Tempero** mostra só os temperos. Cada coisa entra onde ela escolheu, e o que já estava na receita troca de lugar. Manteiga, margarina e azeite aparecem nos dois.
- Sem escolha guardada, só é tempero o que está **só** em Temperos e cujo nome não indica outra categoria (tomate, cebola e azeite viram ingrediente).
- Tempero comprado em saco ou pote entra na receita em **colher**, e “a gosto” não mostra medida.
- A receita diz sempre “para 5 pessoas” (copos nas bebidas, unidades nos bolos), nunca “porções” numa tela e “pessoas” na outra.
- Mesmo nome para a mesma coisa: “Montar prato” (era também “Criar prato”), “Prato principal” (era também “Prato completo”), “Mercado”. Plural nas embalagens (3 sacos). O mesmo desenho nos cartões, na tabela e na ficha.

## D375. Tudo que escrevi é página de Palavras (31/12)
- **Muda o D369:** `/palavras/tudo-que-escrevi`, no menu de Palavras. O endereço antigo leva a ela.

## D376. Página inicial: nunca mostrar nem gravar o padrão antes de ler o dela (31/12)
- Enquanto a preferência não chega, a inicial diz “Buscando os seus blocos…” e não grava nada.
- Na fila de gravação, a base da junção inclui o que ainda está sendo enviado: desfazer logo depois não se perde.

## D377. Modalidades cadastráveis (31/12)
- Preferência `treinos-modalidades` (`domain/modalities.ts`); vazia, valem as cinco de fábrica. O `id` não muda com o nome: é ele que liga os exercícios prontos. Trocar o nome atualiza exercícios, treinos e histórico.
- Tipos só no Yoga de fábrica (a pedido dela); Pilates, Postura, Alongamento e Musculação só por músculo. Os tipos marcados à mão ficam em `treinos-tipos`.
- Excluir: só modalidade criada por ela e vazia. Modalidade escrita num item e sem cadastro aparece como cartão e pode ser editada.
- Cor da modalidade é uma só no app inteiro, inclusive o fundo do desenho.

## D378. Exercícios prontos por pose nomeada (31/12)
- `domain/movement/kit.ts` guarda as poses; cada modalidade tem o seu arquivo. O nome exato vale antes do reconhecimento por palavra.
- Postura que o yoga usa e mora em outra modalidade (gato e vaca, perdigueiro…) aparece nas duas.

## D379. Posturas dos treinos de yoga dela (31/12)
- `domain/movement/flows.ts` e `useFillFlows`: preenche pelo nome, só treino vazio, uma vez (`treinos-yoga-posturas`), depois de ler do servidor. Ids fixos, para dois aparelhos não duplicarem. Se ela esvaziar, fica vazio.
- Uma série só não escreve mais “1 ×” na frente.
- Catálogo de exercícios sem o filtro “Para”, a pedido dela (31/12); o coração de favoritos foi para o topo.

## D380. Presente → Wishlist, viagem → Pendências, desejo da casa → Estoque (01/01)
- Presente: a ideia guarda o id do desejo (`gifts[].wish`) e o desejo fica ligado à pessoa. Vai para a categoria de presentes dela, se houver; senão, Outros.
- Viagem: “Antes de viajar” são tarefas ligadas por `entity_links` (“antes da viagem”, “mala da viagem”), com prazo na véspera; mudou a data, o prazo que estava na véspera acompanha. Mala completa marca a pendência da mala.
- Estoque: cada desejo entra uma vez (`stock_moves.ref = desejo:<id>`), no produto de mesmo nome ou num novo. No “Comprei” dá para desmarcar. Se está a caminho, entra quando chega.

## D381. Yoga em fluxo (01/01, prévia aprovada)
- Só para Yoga (`FlowRunner.tsx`); as outras modalidades seguem com séries. `flowSteps` (testado) tira da prescrição quanto ficar e os lados. Mesmo `RunState`: fechar guarda a postura e o relógio só conta com o fluxo tocando.
- Conta como feita a postura em que ela ficou 3 segundos ou mais (ou no “Eu passo”). A tela não apaga, e a página de trás deixa de ser desenhada enquanto o fluxo está aberto.

## D382. Hábito ligado a várias coisas (01/01)
- Muda o D de 28/12: preferência `habitos-vinculos` (`de[hábito] = [chaves]`, como `treino:Yoga`, `serie:<id>`, `estudo:<grupo>`); a escolha única antiga continua valendo. `autoDone` diz o que foi feito no dia. Só desmarca o que o app marcou, e só com todas as listas carregadas.

## D383. Treinos de postura prontos e página nova no menu (01/01)
- `ready-sets.ts`: entram uma vez (preferência `treinos-postura-prontos`), só na conta com os treinos de yoga dela, sem dia marcado; apagados, não voltam. São mobilidade e fortalecimento, não tratamento.
- `PageDef.first`: página que entra no começo do grupo mesmo com a ordem do menu já arrumada; depois vale a ordem dela.
