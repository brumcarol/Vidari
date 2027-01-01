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

## Página 1 — Dashboard ✔ (aprovado em 03/12/2026)
- Fase da Lua de hoje (nome e % iluminada), com detalhes e próximas fases; cálculo mais preciso e desenho do hemisfério sul.
- Resumo do dia com 7 indicadores clicáveis, calculados dos dados reais.
- Registro de conexão espiritual (tipos fixos + tipos próprios).
- Captura rápida (botão flutuante) para a Caixa de entrada.
- Blocos reorganizados: rotina com filtro Espiritual e conclusão do dia, hábitos, agenda com compromissos recorrentes, pendências com filtros, casa, beleza, metas com próximas etapas, mini calendário com fases da Lua e mini página do dia.
- Coleção de ornamentos para estados vazios.
- 13 novas paletas claras (17 no total) e paletas próprias (criar, editar, duplicar, excluir).
- Migração `20261204000000_dashboard.sql`.
- Testes: 65 unitários + 18 de Dashboard e 12 de fundação em 3 tamanhos de tela.
- Ajustes pedidos na avaliação: tamanho individual de cada bloco (P, M, G, Inteiro); captura rápida em formato de chat; paleta a partir de foto (cores lidas no aparelho, ajustadas para tema claro legível).
- Segunda rodada: estilo de blocos "Etéreo" (escolhido entre 5 opções) como padrão — fundo com degradê suave da cor principal, cantos mais redondos, sombra leve, ícone em círculo e título em serifa, filtros em pílula, linhas suaves e indicadores no mesmo estilo; os estilos antigos continuam em Personalizar › Cards. Bloco "Próximos acontecimentos" removido.
- Terceira rodada: fase da Lua em todos os dias do mini calendário (fases principais com anel de destaque; clicar abre os detalhes); bloco "Pilares da vida" (atalhos para as páginas dos pilares) de volta ao fim do Dashboard; correção do desenho das fases minguantes (a parte iluminada saía invertida e a lua cheia aparecia vazia).
- Quarta rodada: blocos da mesma linha com a mesma altura; "Pilares da vida" ao lado do mini calendário, em lista de atalhos que acompanha a altura do calendário.
- Testes: 72 unitários + 24 de Dashboard e 12 de fundação em 3 tamanhos de tela.


## Página 2 — Caixa de entrada ✔ (aprovada em 03/12/2026)
- Lista do que foi capturado (mais recentes primeiro), com data e hora do registro, busca sem acentos e filtros Todos, Hoje, Esta semana e Parados há mais de 7 dias.
- Campo de captura no topo, igual ao chat da captura rápida.
- Organizar: vira tarefa de uma página (Pendências, Casa, Beleza, Saúde, Estudos, Finanças, Espiritualidade ou um projeto), com prazo, horário e pilar opcionais, ou compromisso no Calendário (data, dia inteiro ou horário, local, pilar). Tudo com Desfazer.
- Resolvido, Editar e Excluir (Lixeira de 30 dias) em cada item; seleção de vários itens para mover, resolver ou excluir de uma vez.
- Ao virar compromisso, escolha em qual visão do Calendário ele aparece: Mensal, Semanal, Diária ou nas 3 (padrão). A Agenda de hoje e a mini página do dia seguem a visão diária; o mini calendário, a mensal. Migração `20261205000000_eventos_visoes.sql`.
- Contador de itens esperando ao lado de "Caixa de entrada" no menu.
- Estado vazio com ornamento; ornamento no cabeçalho da página.
- Guia: seção da Caixa de entrada; textos do Dashboard atualizados (Lua em todos os dias, atalhos dos pilares).
- Testes: 81 unitários + 9 de Caixa de entrada, 24 de Dashboard e 12 de fundação em 3 tamanhos de tela.

## Páginas 3, 4 e 5 — Calendário, Pendências e Hábitos ✔ (aprovadas em 03/12/2026)
- Calendário: visões Mensal, Semanal e Diária; junta compromissos, tarefas de todas as páginas, rotina e hábitos de dias fixos. Visão diária hora a hora com alerta de conflito, horários livres (início e fim do dia escolhidos e salvos) e criação de compromisso ao tocar num horário vazio. Criar, editar e excluir compromissos.
- Lua: as 8 fases; o 1º dia de cada fase tem marca discreta (anel fino e nome em letra pequena). Dica sobre a Lua com o dia da fase e o horário exato das fases principais, também no mini calendário do Dashboard (que agora marca o 1º dia de cada fase).
- Pendências: lista do dia (atrasadas primeiro), períodos, filtros por página e pilar, prioridade Alta/Média/Baixa, repetição (diária, semanal em dias escolhidos, mensal) e visões do Calendário por tarefa. Visualizações Lista, Tabela editável, Kanban, Board, Cards, Calendário, Galeria, Moodboard e Pôsteres.
- Hábitos: diários, semanais (X vezes ou dias fixos) e mensais; visões Diária, Semanal, Mensal e Evolução.
- Botão "Visualizações" em cada página para escolher quais visões aparecem como abas.
- Tarefas que se repetem guardam a conclusão de cada dia em `task_logs` e não ficam atrasadas.
- Migração `20261206000000_calendario_pendencias_habitos.sql`.
- Guia: seções de Calendário, Pendências e Hábitos.
- Testes: 95 unitários + 3 novos ponta a ponta (Calendário, Pendências, Hábitos); 54 ponta a ponta em 3 tamanhos de tela.

## Melhorias — Parte 1 e Parte 2 (aprovadas em 03/12/2026)
- Calendário: tocar num compromisso, tarefa ou atividade da rotina abre a mini página do item (detalhes, conflitos, check "Feito", Editar, Ver o dia, Excluir). Nos itens que se repetem, Editar e Excluir perguntam "Só este dia" ou "Todos". Check também na visão Mensal. Compromissos ganham check do dia.
- Lua: anel dourado, nome e horário no dia exato das 4 fases principais; o 1º dia de cada fase fica só na dica.
- Pendências: "Sem prazo" no diálogo, filtro "Sem prazo" e grupo "Quando der".
- Hábitos: anel do dia, barras da Evolução e legendas na cor do pilar de cada hábito.
- Rotina: página nova (menu Organização, depois do Calendário) com abas Diária, Semanal e Mensal, check de cada vez, filtro Espiritual e "Nova atividade" (diária, semanal em dias fixos ou X vezes, mensal em dias do mês ou X vezes). A rotina mensal aparece também na visão Mensal do Calendário. O bloco e o indicador de Rotina do Dashboard levam para a página.
- Migração `20261207000000_rotina_excecoes.sql` (datas puladas, frequência da rotina, `event_logs`).
- Guia: seção Rotina; Calendário, Pendências e Hábitos atualizados.
- Testes: 102 unitários + 3 novos ponta a ponta (Rotina, mini página do item, sem prazo); 63 ponta a ponta em 3 tamanhos de tela.

## Parte 4 — Paletas e fontes ✔ (aprovada em 03/12/2026)
- 16 paletas claras novas (Pêssego e sálvia, Lavanda e creme, Céu da manhã, Terracota suave, Chá verde, Areia e ouro, Quartzo rosa, Nuvem, Lilás e prata, Coral e creme, Menta e lavanda, Baunilha, Ameixa clara, Azul porcelana, Oliva e linho, Pôr do sol). "Terracota suave" já existia e passou a usar as cores aprovadas.
- 10 paletas escuras (Noite de lua, Ametista profunda, Vinho e ouro, Floresta noturna, Oceano à meia-noite, Grafite e rosa, Céu estrelado, Chocolate e cobre, Musgo e ouro, Berinjela).
- Modo escuro: qualquer paleta de fundo escuro (inclusive as dela) liga o modo escuro; pilares e status ficam mais claros para dar leitura; textos sobre cor sólida ficam escuros.
- Automático: paleta clara de dia (6h–18h) e escura à noite, horário de Brasília, com as duas paletas escolhidas por ela.
- Paletas separadas em Claras e Escuras.
- 13 fontes de título novas e 13 de texto; listas separadas para títulos e para textos.
- Guia: Aparência atualizada.
- Testes: 135 unitários + 1 ponta a ponta novo (paleta escura e Automático); 66 ponta a ponta em 3 tamanhos de tela.

## Parte 3 — Visual ✔ (aprovada em 03/12/2026)
- Botões estilo B: principal em pílula com brilho de joia, secundário em pílula clara, discreto, pequeno, só ícone, perigo e perigo principal (confirmações). Abas em caixa com a ativa em branco; filtros em chips de raio 12. Tudo segue as cores da paleta.
- Menu A: fundo em degradê suave, item ativo em pílula, grupos que recolhem na setinha (estado salvo no aparelho), Sistema virou grupo. Espiritualidade com as subpáginas Bruxaria, Pombagira, Calendário espiritual e Conexão espiritual (em construção, com rota própria). Menu recolhido mostra só ícones e as subpáginas aparecem ao lado. No celular, o mesmo menu numa gaveta.
- Ícones duotom em todas as páginas (menu, cabeçalhos, prévia), na cor do pilar ou na cor principal. Personalizar › Ícones troca o ícone de qualquer página (biblioteca com ~100 ícones).
- Dashboard: saudação, relógio grande no horário de Brasília (pode ser escondido em Componentes), faixa fina da Lua com a próxima fase principal e vela acesa animada que abre o registro da conexão espiritual.
- Ornamentos: 11 novos em linha dourada (Lua e estrelas, Olho místico, Lavanda, Vela, Cristais, Mariposa, Lótus, Sol e Lua, Carta de tarô, Constelação, Rosa dos ventos). Personalizar › Ornamentos escolhe o do cabeçalho e o da página vazia de cada página, e "Adicionar o seu" (PNG/SVG até 400 KB).
- Migração `20261208000000_ornamentos.sql` (tabela `custom_ornaments`).
- Guia: Dashboard, Navegação e Aparência atualizados.
- Testes: 140 unitários + 3 ponta a ponta novos (menu, ícone e ornamento, relógio); 75 ponta a ponta em 3 tamanhos de tela.

## Parte 5 — Catálogo de visualizações ✔ (aprovada em 03/12/2026)
- 12 visualizações novas, no mesmo catálogo das que já existiam (mesmo nome e ícone em todas as páginas): Linha do tempo, Agenda corrida, Roda lunar, Ano inteiro, Matriz importante × urgente, Foco do dia, Diário de bolinhas, Por pilar, Mapa de calor do ano, Corrente, Equilíbrio dos pilares e Contagem regressiva.
- Calendário: Mensal, Semanal, Diária, Linha do tempo, Agenda corrida, Ano inteiro, Roda lunar, Contagem regressiva, Lista e Tabela (dos compromissos). A visão escolhida vai no endereço (ex.: `?visao=roda`).
- Pendências: as 9 de antes + Mensal, Semanal, Diária, Linha do tempo, Agenda corrida, Ano inteiro, Matriz, Foco do dia, Diário de bolinhas, Por pilar e Contagem regressiva.
- Hábitos: Diária, Semanal, Mensal, Evolução, Mapa de calor, Corrente, Ano inteiro, Equilíbrio dos pilares, Tabela e Cards.
- Rotina: Diária, Semanal, Mensal, Linha do tempo, Lista, Tabela e Corrente.
- O que ela escolhe na Matriz, no Foco do dia e na Contagem regressiva fica guardado na própria visualização (sincroniza entre aparelhos, sem migração nova).
- O menu "Visualizações" agora rola quando a lista é grande; cada opção tem uma dica curta.
- Testes: 151 unitários/integração + 93 ponta a ponta nos 3 tamanhos (novo `e2e/catalogo.spec.ts`).

## Melhorias ✔ (aprovadas em 03/12/2026)
Prévia aprovada: https://claude.ai/artifact/3ZGM1rKev7gKhCGEuvLgXL
- Visual: botões menores e mais leves; blocos no estilo B (Suave: cantos maiores, sombra leve); abas e chips menores; botão de encolher o menu com duas setinhas discretas.
- Cores: cor de cada página escolhida por ela (Personalizar › Ícones e cores) e cor dos ornamentos com amostras (Dourado, Preto, Prata, Vinho, Malva, Lilás, Verde-musgo ou outra).
- Lua no menu: as 8 fases em ordem com a de hoje marcada (era a decoração com fases erradas); dá para trocar por só a Lua de hoje, um ornamento, um seu ou nada. Enfeite padrão do topo das páginas escolhido por ela (a constelação saiu). Onde aparecia "Um seu" agora há um "+" que envia e já escolhe a imagem.
- Página principal: relógio e saudação menores; Agenda com Hoje / Semana / Mês e check em tudo; Pilares da vida em mini blocos com descrição (editável) e o resumo de cada pilar; tocar no nome de uma tarefa, atividade ou hábito abre a mini página; a conexão espiritual ficou só na vela (o "+" do número saiu).
- Mini página (janela) mais leve: cantos arredondados, faixa fina na cor do pilar, alça para arrastar e fechar no celular.
- Rotina dentro do Calendário (abas Agenda / Rotina); saiu do menu e o endereço antigo leva para lá. No Calendário, o bloco "Fases da Lua no mês / Cores dos pilares" saiu.
- Rotina diária com horário, duração e passos. Mini rotinas (ex.: skincare) com passos, produto e minutos, que entram dentro de qualquer atividade (até 2 níveis de mini rotina dentro de mini rotina), com check em cada passo.
- Todas as visualizações do app em todas as páginas: o botão "Visualizações" mostra primeiro as que combinam com a página e depois "Outras do app", que mostram os dados da página do jeito delas (quando não combinam, aparece um aviso e a lista dos próximos 30 dias).
- Caixa de entrada: visualizações (Lista, Cards, Tabela, Kanban e todas as outras); filtro Todas / Hoje / Esta semana / Parados há mais de 7 dias.
- Kanban sem a coluna Pausado: as pausadas ficam em Pendente com a etiqueta "pausada".
- 40 paletas temáticas em 5 grupos (Místicos, Natureza, Roda do Ano, Whimsical, Estéticas), com busca e filtro Claras/Escuras. "Algodão-doce" da prancha virou "Algodão-doce encantado" porque já existia uma paleta com esse nome.
- 28 fontes novas: 16 de título (Cinzel Decorative, Italiana, Forum, Uncial Antiqua, IM Fell English, Pinyon Script, Great Vibes, Cormorant Upright, Philosopher, Yeseva One, Almendra, Alice, Tangerine, Marcellus SC, Rozha One, Sorts Mill Goudy) e 12 de texto (Quicksand, Raleway, Poppins, Josefin Sans, Comfortaa, Lato, Montserrat, Sora, Urbanist, Albert Sans, Cabin, Alegreya Sans). As de caligrafia valem só nos títulos grandes.
- Migração `20261209000000_mini_rotinas.sql` (tabela `mini_routines`, passos da rotina e passos feitos em cada dia).
- Guia atualizado.
- Testes: 198 unitários/integração + 111 ponta a ponta nos 3 tamanhos (novo `e2e/melhorias.spec.ts`).

## Melhorias 2 ✔ (aprovadas em 03/12/2026)
Prévia aprovada: https://claude.ai/artifact/VHqbdegz7WaaYGrnm7jrvX
- Vela da prática espiritual: começa o dia apagada (pavio e fio de fumaça); acende quando há conexão espiritual registrada ou atividade espiritual da rotina feita no dia, fica acesa com a chama mexendo até a meia-noite e apaga no dia seguinte.
- Bloco Agenda da página principal: só o dia de hoje, com a escolha Semanal (padrão: o que tem data hoje + o que se repete neste dia da semana) ou Mensal (só o que tem data hoje). Check em tudo; o nome abre a mini página. Saiu o Hoje / Semana / Mês de vários dias.
- Calendário tudo junto, sem as abas Agenda e Rotina. Regra automática: Mensal = o que tem data; Semanal = Mensal + o que é de um dia da semana; Diária = tudo, com a rotina do dia (passos e mini rotinas abrem ali) e os hábitos de todo dia. "+ Novo" (Compromisso, Tarefa, Atividade da rotina), "Mini rotinas" e filtros Tudo / Compromissos / Rotina / Espiritual. A Diária ganhou "O dia em lista" (no celular, antes da grade de horas). As atividades e hábitos "X vezes por semana/no mês" aparecem na Diária enquanto falta para a meta. `/rotina` abre a Diária.
- "Aparece no Calendário": Automático por padrão (segue a regra), com a opção de escolher à mão Mensal, Semanal e/ou Diária. A mini página mostra "(automático)".
- Editar direto em todas as visualizações: etiquetas tracejadas que abrem uma listinha (ou o calendário pequeno). Tarefas: pilar, status, prioridade, prazo e página. Compromissos: pilar, data, horário e repetição. Rotina: pilar, horário, frequência, meta e espiritual. Hábitos: pilar, frequência e meta. Caixa de entrada: Organizar e pilar. No Kanban, a lista de status do card virou a etiqueta de status. Nas grades pequenas (mês e semana do Calendário, linha do tempo) o nome abre a mini página.
- Hábitos: Semanal em grade como a Mensal (Diários e Semanais, quadradinhos de 30 px na cor do pilar e Total); os mensais ganham um calendário do mês para marcar, com barra. Diária em mini blocos: quadradão do check, sequência, a semana em quadradinhos (diários) ou a barra "1 de 2" (os de X vezes), anel "x/y feitos hoje", feitos no fim riscados e "+ Novo hábito".
- Sem migração nova.
- Guia atualizado (Dashboard, Calendário, Rotina, Pendências, Hábitos).
- Testes: 202 unitários/integração + 117 ponta a ponta nos 3 tamanhos.

## Melhorias 2 — ajustes do Calendário ✔ (aprovados em 03/12/2026)
Prévia aprovada (Jeito A): https://claude.ai/artifact/RaJgUGHxis4MAYShkpn88B
- Saíram os filtros Tudo / Compromissos / Rotina / Espiritual. Ficam Mensal, Semanal e Diária, mais Visualizações, Mini rotinas e "+ Novo".
- Visão Diária refeita como lista por período: sem a grade de horas, tudo numa lista só dividida em Manhã (até 12h), Tarde (12h–18h), Noite (18h em diante) e Sem horário (no fim). Em cima, etiquetas "x de y feitos", "N conflitos" e "livre Xh"; o item em conflito ganha a etiqueta "conflito". Rotina com passos abre e fecha ali mesmo; as etiquetas tracejadas e o check continuam. Os hábitos do dia vêm no fim, como pílulas com check. O início e o fim do seu dia (para o tempo livre) ficam numa linha no fim do card.
- O que não tem horário aparece nas duas: na Semanal, no dia certo; na Diária, no grupo "Sem horário".
- Saiu "toque num horário vazio para criar" (não há mais grade); para criar, use "+ Novo".
- Títulos das páginas do mesmo tamanho da saudação da página principal, com o cabeçalho mais baixo e o resumo em letra menor (vale para todas as páginas, inclusive as novas).
- Cor do pilar: na página principal, os itens dos blocos Rotina de hoje, Hábitos de hoje, Agenda, Pendências, Casa, Beleza e Metas e projetos ficam com o fundo na cor do pilar (itens sem pilar ficam em cinza claro). Na Diária, o item em conflito mantém a cor do pilar (o conflito fica na etiqueta e numa borda fina).
- Sem migração nova.

## Próximas páginas — Parte 1: Casa ✔ (aprovada em 03/12/2026)
Prévia aprovada: https://claude.ai/artifact/AFiKys3f7mXatiYcrmUHpQ (com os ajustes pedidos).
- Migração `20261210000000_novas_paginas.sql` (rodada no Supabase em 04/12/2026): tabelas de todas as páginas novas (Casa, Wishlist, Metas, Explorar, Inspirações, Gêneros, Filmes e Séries, Biblioteca, Avaliações, Hobbies, Sorteio) e a pasta privada de fotos "midia". Só adiciona; nada existente muda.
- Menu: Catálogo de cômodos e Rotina da casa aparecem dentro da Casa.
- Casa (principal): atalhos para as 2 subpáginas, números (feitas hoje, feitas na semana, atrasadas, itens na wishlist da casa), Hoje na casa (com check e as atrasadas), outras tarefas da área Casa, a semana por cômodo, Este mês e a Wishlist da casa em tabela (cômodo, prioridade e status trocam ali mesmo; preço; link de onde comprar).
- Catálogo de cômodos: primeiro uso escolhendo os cômodos; criar, editar (nome e ícone) e excluir cômodos; tarefas em Todo dia, Toda semana e Todo mês; cada tarefa tem descrição, passo a passo, produtos, tempo, esforço, cuidados e dicas. O "quando" se edita: todo dia = horário ou período (manhã, tarde, noite); toda semana = o dia da semana; todo mês = o dia do mês. "+ pôr na rotina" em cada tarefa.
- Rotina da casa: Mensal, Semanal e Diária com check; a Diária agrupa por cômodo ou por período e mostra as atrasadas; "+ Do catálogo" põe várias tarefas na rotina de uma vez.
- Calendário: as tarefas da Rotina da casa aparecem com a origem "Casa", pela regra de sempre; as de período (sem horário) entram em Manhã, Tarde ou Noite na Diária. Editar uma delas pelo Calendário muda o Catálogo também.
- Dashboard: o bloco Casa e o número Casa contam a Rotina da casa de hoje (e as atrasadas) além das tarefas soltas da área Casa.
- Exemplos do modo local ganharam cômodos, tarefas e um desejo da casa, marcados "(exemplo)".
- Conferido com testes que a Casa segue a regra do Calendário principal: toda semana (ex.: toda quinta) → Semanal e Diária, só naquele dia; todo mês → Mensal, Semanal e Diária, no dia do mês; todo dia → só na Diária.
- Testes: 212 unitários/integração + 126 ponta a ponta nos 3 tamanhos.

## Próximas páginas — Parte 2: Metas e projetos ✔ (sugestão aprovada em 04/12/2026)
- Meta com "Como mede": conta sozinha (dias de um hábito feito, vezes de uma atividade da rotina, pendências concluídas de uma página ou de todas, tarefas da Rotina da casa) ou valor manual. Período: até o prazo, por semana ou por mês. Número da meta, unidade, valor atual, por que é importante, início, prazo, marcos e reflexões.
- Projeto com etapas: cada etapa é uma pendência de verdade (área Metas e projetos), aparece em Pendências e, com prazo, no Calendário. Projeto pode ser ligado a uma meta.
- Página: números (metas ativas, projetos em andamento, progresso médio, etapas atrasadas), visualizações Por pilar, Cards, Linha do tempo e Tabela, filtro Em andamento / Este ano / Concluídas / Todas, "+1" e "−1" nas metas de valor manual, ritmo ("faltam 10 dias · faltam 6 livros").
- Hábitos e Rotina: dentro do hábito / da atividade aparece "Conta para a meta …".
- Dashboard: o bloco Metas e projetos usa o mesmo progresso da página ("2 de 20 dias neste mês", "1 de 3 etapas").
- Exemplos do modo local: a meta da reserva ganhou valor (2.100 de 6.000 reais) e há uma meta ligada ao hábito de água.
- Livros, filmes, séries e lugares entram em "O que conta" quando essas páginas ficarem prontas.
- Testes: 219 unitários/integração + 129 ponta a ponta nos 3 tamanhos.
- Ajuste pedido por ela: o filtro Em andamento / Este ano / Concluídas / Todas virou pílulas, iguais às de Pendências (antes era uma caixa de seleção).

## Próximas páginas — Parte 3: Explorar e Inspirações ✔ (prévia aprovada: https://claude.ai/artifact/1eQDvYjFRyPvm5iRZU6qqp)
- Explorar: contadores Quero conhecer (todos os não visitados), Planejados, Visitados e Todos, que também filtram; visualizações Cards, Por cidade e Tabela; filtro de Tipo em pílulas.
- Cada lugar: fotos (a primeira é a principal), tipo, cidade, endereço com "abrir no mapa", link do mapa, funcionamento, preço, melhor época, com quem, etiquetas, links e notas. Depois de ir: data, nota em estrelas, o que mais gostei, voltaria? e como foi.
- "Agendar visita" cria um compromisso no Calendário (Mensal, Semanal e Diária) e o lugar vira Planejado. Marcar a visita como feita no Calendário faz o lugar virar Visitado e aparece "Avaliar". Visita que passou sem check: "Fui!" ou "Remarcar". Desmarcar apaga o compromisso e o lugar volta para Quero conhecer.
- Fotos: no Supabase vão para a pasta privada "midia" (só você vê; links temporários de 1 hora); no modo local ficam no navegador. A foto é reduzida no aparelho antes de enviar.
- Inspirações: filtro Todos, ★ Favoritos e um por pilar (e Casa/Outros); busca sem acento; categorias ao lado (no celular, em cima) e os blocos das subcategorias; cada bloco tem Instagram, TikTok, Pinterest, YouTube (cada um com nome opcional) e quantos "outros" links quiser; estrela para favoritar categoria ou subcategoria.
- Exemplos do modo local ganharam lugares e inspirações marcados "(exemplo)".
- Ficaram de fora da prévia (a combinar com ela): filtro por Distância e Lembrete da visita.
- Testes: 228 unitários/integração + 135 ponta a ponta nos 3 tamanhos.
- Ajuste pedido por ela: Explorar ficou sem o filtro de Cidade (continua o de Tipo e a visualização Por cidade).
- Ajuste pedido por ela (escolheu "C com as bolinhas do A" na prévia https://claude.ai/artifact/DqC8un9RcZprsPFaL4Z3nS): Inspirações com título novo (pilar pequeno na cor dele, nome grande, linha com quantas subcategorias e links) e blocos com capa na cor do pilar; os links viram bolinhas coloridas (as que faltam ficam apagadas e servem para pôr o link) e os nomes dos links ficam embaixo.

## Visualizações em todas as páginas novas ✔ (prévia: https://claude.ai/artifact/Ewg1teWtbQsKNwc25bVhTT)
- Casa, Catálogo de cômodos, Rotina da casa, Metas e projetos, Explorar e Inspirações ganharam o botão "Visualizações", igual às outras páginas: dá para ligar e desligar qualquer visualização (as que combinam com a página primeiro e todas as "Outras do app"); a escolha fica salva.
- Casa: Resumo (o de antes), Por cômodo (um cartão por cômodo com a semana e o que é de hoje) e Lista (hoje, outras tarefas e o mês numa lista só). A Wishlist da casa continua embaixo.
- Catálogo de cômodos: Por frequência (o de antes), Por cômodo, Tabela e Cards.
- Rotina da casa: Diária, Semanal e Mensal, mais Corrente e Lista para ligar. Abre na Diária.
- Metas e projetos: Por pilar, Cards, Linha do tempo e Tabela; nas visualizações do app (Kanban, Calendário…) aparecem as etapas dos projetos.
- Explorar: Cards, Por cidade e Tabela, mais Galeria (fotos em destaque), Moodboard (mural de fotos) e Lista compacta; nas visualizações do app aparecem as visitas agendadas.
- Inspirações (jeito B, escolhido por ela): a página abre com as categorias em cartões (capa na cor do pilar, quantas subcategorias e links, e os nomes das primeiras); tocar entra na categoria e "‹ Todas as categorias" volta. Categoria nova já abre por dentro. Visualizações Blocos, Lista (com as bolinhas) e Tabela. O painel de categorias ao lado saiu.

## Melhorias 3 ✔ (prévia: https://claude.ai/artifact/5MsDtE56JKByRptdfaq1Ti)
- Menu lateral: barra de rolagem fininha e discreta (só aparece ao passar o mouse).
- Música: botão redondo no canto de baixo (em todas as páginas) e bloco "Música" na página principal. 12 sons de ambiente feitos pelo próprio app, sem internet (chuva, tempestade, mar, rio, vento, lareira, floresta, noite com grilos, cafeteria e ruídos branco, rosa e marrom), que podem tocar juntos, com volume. "Minhas músicas": cole o link de uma playlist, álbum ou vídeo do Spotify ou do YouTube e ele toca dentro do app; fechar o painel ou trocar de página não para a música. Na página principal o botão fica acima do botão de pena.
- Catálogo de cômodos: cada cômodo tem uma cor (10 opções ou sem cor). As tarefas da casa aparecem nessa cor no Calendário, na Rotina da casa, no bloco Casa e na página Casa.
- Visões semanais (Calendário e Rotina da casa): o número do dia ficou pequeno, na mesma linha do nome do dia; hoje ganha uma pílula na cor principal.
- "Como usar": as páginas prontas têm uma caixa explicando o que vai em cada lugar (ex.: as 3 visões do Calendário, a diferença entre meta e projeto). "Entendi" fecha; o botão "Como usar" ao lado do título abre de novo. A escolha fica guardada no aparelho.
- Casa: a Wishlist da casa é separada por cômodo, com quantos itens e quanto falta comprar em cada um.
- Contadores no estilo C em todas as páginas que tinham (página principal, Casa, Metas, Explorar e Evolução dos Hábitos): um cartão só, com nome pequeno, número e barrinha quando faz sentido. Na página principal, cada número continua abrindo a página dele; no Explorar, continuam filtrando.
- Metas e projetos: filtros Pendentes, Em progresso (padrão), Concluídas e Todas.
- Ornamentos do canto do topo das páginas e dos blocos vazios saíram (a Espiritualidade mantém o fundo dela). As opções deles saíram de Personalizar › Ornamentos.
- Página principal: a faixa da Lua mostra só a fase de hoje e quanto está iluminada (sem a próxima fase). O bloco Agenda saiu; o bloco Rotina ganhou Diária, Semanal (a semana em quadradinhos, com check) e Mensal (o mês, cada dia mais forte quanto mais foi feito; tocar abre o dia), e lembra a escolha.
- Explorar: a visualização Por cidade saiu. Distância e lembrete de visita não entram (decisão dela).
- Banco: migração `20261211000000_cores_e_musicas.sql` (cor do cômodo e tabela das músicas).
- Testes: 232 unitários/integração + 159 ponta a ponta nos 3 tamanhos.

## Ajustes depois das Melhorias 3 ✔ (prévias: sons https://claude.ai/artifact/1UL89xnr8ZWQ662xDttheZ · ajuda https://claude.ai/artifact/F3ZdV71B3hXsj5c9HoYYRB)
- Sons de ambiente com gravações reais (Freesound, licença CC0), no lugar dos sons gerados: 33 gravações de ~1 minuto com emenda suave (repetem sem corte), volume igualado. Sons novos: Escrevendo (caneta no papel), Páginas virando, Livros e Biblioteca. Os ruídos branco, rosa e marrom continuam gerados pelo app.
- Intensidade em todos os sons (jeito B, escolhido por ela): a lista "Tocando agora" mostra cada som ligado com 3 intensidades (ex.: chuva fraca/média/forte, biblioteca e cafeteria vazia/média/cheia, escrita devagar/média/rápida) e o X para desligar. Na maioria dos sons cada intensidade é uma gravação diferente. A intensidade de cada som fica lembrada.
- Os sons só baixam quando ela liga, e depois ficam guardados no aparelho (tocam sem internet).
- Ajuda "Como usar" mais leve (jeito A, escolhido por ela): uma linha discreta embaixo do título que abre e encolhe; "Não mostrar" fecha e o ⓘ ao lado do título traz de volta. Cada página lembra como ficou.
- Botões flutuantes em todas as páginas: captura rápida (pena, vai para a Caixa de entrada) embaixo e música logo acima. As páginas ganharam espaço no fim para os botões não cobrirem nada.

## Próximas páginas — Parte 4: Gêneros e Assistir ✔ (prévia aprovada: https://claude.ai/artifact/1eQDvYjFRyPvm5iRZU6qqp)
- Gêneros: cartões coloridos com subgêneros e quantos filmes, séries e livros estão ligados; tocar abre os subgêneros e o detalhe (descrição, vibe, exemplos de títulos, referências visuais em fotos, quanto ela já consumiu, nota média e os pôsteres ligados). Favoritos, filtros (Filmes, Séries, Livros, ★ Favoritos) e as visualizações Cards, Lista (em árvore) e Tabela. "Começar com a lista pronta" cria os gêneros mais comuns (só os nomes).
- Assistir com 3 subpáginas no menu: Filmes, Séries e Avaliações. O resumo tem atalhos, "Continuar assistindo" (com "+1 episódio") e o seu ano (filmes vistos, séries finalizadas, nota média e gêneros mais vistos).
- Filmes e Séries: contadores que filtram (Todos, Quero assistir, Assistindo, Finalizados), visualizações Pôsteres (com ano, gênero, subgênero e onde assistir), Tabela, Kanban por status e Galeria, filtros de Gênero e Plataforma.
- Página do título: status, nota com meia estrela, sinopse, datas, com quem viu, e as abas Review, Temporadas e episódios (séries), Personagens (com foto), Trilha sonora (com link), Favoritos (cenas, frases, momentos) e Criação/Direção e elenco. Pôster enviado ou por link.
- Séries: temporadas e episódios com check e data; o primeiro episódio passa a série para Assistindo e o último para Finalizada. Review da série, de cada temporada e de cada episódio.
- Franquias (séries de filmes): cada filme tem a sua review e a franquia tem a página dela, com os filmes na ordem e a review geral.
- Avaliações: escrita guiada em 5 passos (Primeira impressão, História, Personagens, Detalhes, Nota com notas por aspecto), que salva sozinha e aceita perguntas criadas por ela. "Para escrever" junta o que terminou e não foi avaliado; "Escritas" tem filtros de tipo, nota, ano e gênero e busca dentro do texto. A página principal mostra "Avaliações: N para escrever" quando há algo pendente.
- Menu: a página aberta continua marcada mesmo com informações no endereço (ex.: a página de uma série).
- Banco: nenhuma migração nova (as tabelas foram criadas na D59).
- Testes: 251 unitários/integração + 168 ponta a ponta nos 3 tamanhos.

## Próximas páginas — Parte 5: Biblioteca ✔ (prévia aprovada: https://claude.ai/artifact/1eQDvYjFRyPvm5iRZU6qqp)
- Biblioteca com 3 subpáginas no menu: Livros, Estante e Avaliações. O resumo tem atalhos, "Lendo agora" (anotar a página e "Terminei") e o seu ano (livros lidos, páginas, nota média e gêneros mais lidos).
- Livro novo com busca automática pelo ISBN ou pelo título (Google Livros e, se não achar, Open Library): nome, autora, editora, ano, páginas, idioma, sinopse e capa se preenchem. Tamanho de verdade (bolso, padrão, grande ou medidas) e brochura ou capa dura, para a Estante.
- Livros: contadores que filtram (Todos, Quero ler, Lendo, Lidos), visualizações Capas (estilo livraria, com nota ou andamento), Tabela (com colunas que liga e desliga: editora, ano, tipo, idioma, série, onde comprei, datas, páginas por dia, emprestado para), Lista, Kanban e Por ano; filtros de Gênero e Tipo (físico, e-book, áudio).
- Página do livro: status, nota com meia estrela, "Estou na página" com a barrinha (vira Lendo sozinho), datas, dias e páginas por dia; abas Review (escrita guiada de livro), Diário de leitura (um dia por linha, com páginas lidas e notinha), Citações (trecho e página) e Na estante (posição, cor da lombada e das letras, 8 letras de título, foto da lombada de verdade e link da playlist do livro).
- Estante realista: os lidos na ordem da leitura, no tamanho de verdade (altura pelo formato, grossura pelas páginas e pela capa), lombada desenhada com a cor da capa, título e autora na vertical, marca da editora, filetes dourados e letras douradas na capa dura, luz arredondada, textura de papel, sombra e madeira com veios. Em pé, inclinado (→ ou ←, abre o espaço certo apoiado no vizinho) ou deitado em pilha (escolhe em cima de quem), sem sobrepor. Passar o mouse mostra o nome; tocar abre o livro. Madeira clara, média, escura ou branca. Enfeites: vaso de flores, vela (com chama que balança), cristais, plantinha ou foto dela, com prateleira, lugar e tamanho.
- Avaliações da Biblioteca: "Para escrever" (lidos sem avaliação e as começadas) e "Escritas" com filtros de nota, ano e gênero e busca. A página principal mostra "Livros: N para avaliar".
- Metas: agora contam sozinhas livros lidos, filmes finalizados, séries finalizadas e lugares visitados (como a página de Metas já prometia).
- Gêneros: os livros ligados aparecem no detalhe do gênero.
- Correção no site publicado: as fotos guardadas no Supabase e as imagens por link eram bloqueadas pela regra de segurança do site (só mostrava imagens do próprio site). Agora as imagens https aparecem, e a busca de livros pode falar com o Google Livros e o Open Library.
- Banco: nenhuma migração nova (as tabelas `books` e `shelf_items` foram criadas na D59).
- Testes: 262 unitários/integração + 177 ponta a ponta nos 3 tamanhos.

## Próximas páginas — Parte 6: Hobbies + botão de Sorteio ✔ (prévia aprovada: https://claude.ai/artifact/1eQDvYjFRyPvm5iRZU6qqp)
- Hobbies (no menu, em Interesses e descobertas): contadores que filtram (Todos, Quero aprender, Praticando, Pausados), visualizações Cards (foto de capa, categoria, status, última vez, fotos e horas do mês), Tabela (status muda ali mesmo) e Galeria de fotos (todas as fotos juntas), filtro de Categoria e as outras visualizações do app.
- Página do hobby: status, pilar, descrição, "desde", última vez, horas do mês; Diário (dia, minutos e nota; anotar passa para Praticando), Materiais, Wishlist do hobby (com check de comprado; vai também para a Wishlist), Aprender (links), Na rotina ("Pôr no Calendário", com repetir toda semana) e Fotos do que você fez (data e legenda, em ordem, uma vira a capa).
- Sorteio: botão "✦ Sortear" na página principal (abre em Geral) e pequenininho em Filmes, Séries, Livros e Hobbies (já com o tipo). Janelinha com baralho de cartas: escolher entre Geral, Filme, Série, Livro ou Hobby; filtros "Só o que está em Quero", Gênero, Tempo do filme e Plataforma. "Bora!" passa para Assistindo, Lendo ou Praticando; "Pôr no Calendário"; "Abrir a página"; "Sortear de novo" tira a carta da rodada. Os últimos sorteios ficam guardados.
- Metas: novo "Dias praticando um hobby", que conta sozinho pelo diário do hobby; a meta aparece na página do hobby.
- Banco: nenhuma migração nova (as tabelas `hobbies` e `draws` foram criadas na D59).
- Testes: 270 unitários/integração + 186 ponta a ponta nos 3 tamanhos.

## Ajustes de 04/12 ✔ (prévia aprovada: https://claude.ai/artifact/NxHig6xbLQ8qsdRNPEVMMG, com as 2 respostas dela)
- Estilo: blocos "papel macio" no site todo; botões, abas, chips e seletores em pílula; barra de rolagem do menu mais fina; escolher cor com as prontas ou o círculo para qualquer cor (páginas, cômodos, gêneros, fases da Lua, etiquetas); o enfeite do menu agora é só a Lua (as fases, a de hoje ou nada). Chips escolhidos sempre destacados.
- Página principal: "Personalizar" num botão só, com as abas Organizar blocos e Aparência; o Sorteio virou um dadinho; a Lua sem a %, na cor da fase. Painel da Lua: fase, signo da Lua de hoje e, para cada fase, Energia, Correspondências, Feitiços, Rituais e Banhos em etiquetas (editar, excluir e escolher a cor), e uma cor para cada fase.
- Vela: acesa, acompanha todas as páginas no castiçal pequeno, em cima do botão de música, sem cobrir nada.
- Rotina e página principal: as tarefas da casa na cor do cômodo. Inspirações: as categorias não têm links, só as subcategorias (as que já tinham continuam editáveis, com um aviso).
- Gêneros: cor, "Vale para", identidade visual e vibe, música que lembra e exemplos de títulos em etiquetas; 9 perguntas guiadas para descrever o gênero; títulos ligados que abrem a página deles. Filtro Gênero › Subgênero em 2 passos em Filmes, Séries, Livros e Avaliações; Hobbies com Categoria › Subcategoria.
- Filmes e Séries: Direção e roteiro (ou Criação), Elenco principal e Vi com em etiquetas, com sugestão dos nomes já usados, editáveis direto na página; cartão do pôster mais leve.
- Avaliações: escrita guiada em 12 etapas (muitas perguntas), os 3 jeitos de escrever (Folha de diário, Conversa, Cartão com etiqueta) com o botãozinho para trocar, esconder perguntas, criar as suas ("+ minha pergunta") e "me lembra" em cada pergunta (música, álbum, playlist, filme, série, livro, lugar, hobby ou outro, com link). Abas "Para escrever" e "Escritas" no topo, com chips de tipo, Gênero › Subgênero, Nota, Ano e busca. Nova página Avaliações no fim de Organização (filmes, séries e livros juntos).
- Explorar: "Fui!" e "Avaliar" abrem a avaliação guiada do lugar (12 etapas próprias), com a nota indo para o cartão; nova subpágina Explorar › Avaliações.
- Hobbies: "Pôr no Calendário" com Só uma vez, Dias da semana, A cada N dias e Todo mês, horário e "até"; materiais em etiquetas na própria página; diário guiado (o que fez, o que aprendeu, como se sentiu, tempo, próxima coisa, foto) nos 3 jeitos de escrever.
- Wishlist virou página (Interesses e descobertas): Casa, cada Hobby e Outros, contadores, total a comprar e busca. Mini página do item (status em chips, preço e loja, link, de onde é, editar, excluir), a mesma na Casa, nos Hobbies e na Wishlist.
- Caixas de escrever com o visual novo (sem o quadrado rosa): avaliações, franquias, favoritos, citações e diário do hobby.
- Banco: migração 0010 (`20261212000000_ajustes.sql`): cor, respostas e músicas dos gêneros; avaliação de lugar e links "me lembra"; tabela `preferences` (Lua, jeito de escrever, perguntas escondidas e próprias).

## Música ✔ (prévia aprovada: https://claude.ai/artifact/8wYXzvEhS2rAJ1xvzwxaBs, com as respostas dela)
- Música virou página em Interesses e descobertas (só "Música" no menu), com as abas Resumo, Músicas, Álbuns, Playlists, Sons e Frequências.
- Resumo: atalhos com a contagem de cada parte, Ambientes, seus gêneros e artistas mais frequentes, favoritas e "Tocando agora".
- Músicas: nome, artista ou banda, álbum, Gênero › Subgênero (os gêneros agora valem também para Músicas), clima em etiquetas, nota, favorita, notinha e link do Spotify ou YouTube (toca dentro do app). Filtros Todas/Favoritas, Gênero › Subgênero, Artista/banda, Clima e busca.
- Álbuns: capas (estante de discos), artista, ano, gênero, clima, link e as músicas do álbum. Playlists: capa, descrição, clima, link opcional e as músicas dela na ordem escolhida (arrastar ou ↑ ↓).
- Sons: 19 sons reais novos (CC0, Freesound), 35 no total, em grupos: chuva no telhado, chuva na barraca, cachoeira, sapos, sinos de vento, mata à noite, floresta sombria, coruja, lobo uivando, tambores, guizos, tigela tibetana, ressonância sagrada, fogueira, relógio, gatinho ronronando, cidade à noite (com carros passando e rua com chuva), trem e teclado. "+ Som seu": enviar um áudio (até 5 MB) para a pasta privada.
- Ambientes prontos (misturas de gravações reais, com um toque): Acampamento, Estudo, Ler à noite, Chuva na cabana, Floresta encantada, Floresta mística à noite, Bruxas em ritual na floresta, Lua cheia, Pombagira, Ritual à noite, Carros passando à noite, Viagem de trem, Dormir com gatinho, Banho de cachoeira e Meditar. "Salvar ambiente" guarda a mistura dela.
- Frequências: 35 geradas pelo app (binaurais, solfeggio, 432 Hz, planetas e outras para coisas específicas), em grupos, com o "para quê" editável e "+ Frequência sua".
- Botão de música mais completo: abas Sons, Frequências e Playlists; "Tocando agora" com o volume de cada som e de cada frequência, volume geral, timer (15, 30, 60 ou os minutos dela) e "Salvar ambiente".
- Gêneros: filtro "Músicas" e a contagem de músicas e álbuns em cada gênero; lista pronta com gêneros de música. "Me lembra" das avaliações liga também músicas e álbuns da página Música (tocar abre a música).
- Banco: migração 0011 (`20261213000000_musica.sql`): tabelas `music_tracks` e `music_albums`; as playlists (`music_links`) ganham descrição, capa, clima, favorita e a lista de músicas, e o link passou a ser opcional; gêneros valem para músicas; a pasta privada aceita áudio.


## Melhorias 4 (parte 1) ✔ (prévia: https://claude.ai/artifact/JaH6phVU7PJm72GFtR66Hs)
- Ouvir: Música virou Ouvir, com as subpáginas Música (Resumo, Músicas, Álbuns, Playlists) e Sons (Sons, Ambientes, Frequências). A página Ouvir tem atalhos com a contagem, Favoritos ★ e "Tocados há pouco". Os endereços antigos de Música continuam funcionando.
- Ambientes: ★ favoritar, Editar (nome, símbolo, cada som com volume e intensidade, frequências, nota; "Voltar ao original" nos prontos), "+ Ambiente" do zero e Excluir com confirmação; "Ambientes tirados" traz de volta ou apaga de vez. Filtros Todos, Favoritos, Meus e Prontos.
- Sons: 98 sons em 13 grupos (novos: Praia e mar, Bruxaria, Macumba e Umbanda, Pombagira, Templo e meditação, Restaurantes e lugares, Cidade e viagem, Escola e estudo), com chips para ver um grupo só. 63 sons novos, gravados de verdade (CC0).
- Ambientes prontos novos: Praia de manhã, Praia tropical, Fundo do mar, Gira de Umbanda, Roda com berimbau, Maracatu, Pombagira na encruzilhada, Bruxa no caldeirão, Noite de Samhain, Cabana da bruxa, Templo budista, Banho de som, Dia de aula, Hora do recreio, Jantar no restaurante, Cantina italiana com chuva, Cozinhando em casa, Feira de domingo, Cidade com chuva, Esperando o voo, Chuva no carro, Manhã na fazenda, Tarde de verão e Caverna secreta. O Pombagira ganhou pulseiras e taças.
- Ícones: mais de 300, com busca e grupos, e 12 desenhados para o VIDARI (lua tripla, pentagrama, ankh, espiral, bola de cristal, tarô, olho místico, cálice, vassoura, triquetra, cristal, hamsá).
- Aparência: 6 partes (Tema e paletas, Cores, Letras, Menu e blocos, Símbolos e enfeites, Página por página), barra fixa com contagem, Desfazer e "Salvar…"; paletas com busca, grupos e "Ver mais".
- Página principal nova (prévia v3 aprovada: https://claude.ai/artifact/4hAQCxDSNwUmmau3bDCuga): grade de 3 colunas com largura 1, 1½, 2 ou 3 e altura 1 a 3; botão redondo dividido com a engrenagem (Personalizar) e o lápis (Editar página: alça para mover, bordas para o tamanho, ⋯ com Lista/Só o número, cor do fundo, recolher, botão redondo e tirar, Desfazer); setinha para recolher cada bloco.
- Blocos de qualquer página (e das que forem criadas depois), com as coisas da página em linhas coloridas e o quadradinho nas tarefas. As feitas somem ou ficam riscadas até amanhã (ela escolhe).
- Números do topo: ela escolhe quais (de qualquer página) e a ordem; cada um com o símbolo e a cor da página; 15 jeitos com miniatura (Pílulas na largura toda, Cartões, Cores das páginas, Com a semana, Mistura sem gráfico, Barra, Bolinhas, Selos, Etiquetas, Lista com pontinhos, Degradê, Faixa, Contorno, Símbolo grande, Meia-lua), valendo para o app todo.
- Até 4 botões redondos de páginas, em todas as páginas, abrindo a mini página; ordem, lado e tamanho à escolha.
- Arrumações salvas (Manhã, Tarde, Noite, Domingo ou com nome e horário/dias), troca sozinha pelo horário, arrumação própria no celular e "Voltar à arrumação inicial".
- Personalizar em painel do lado (folha de baixo no celular) com 5 abas: Blocos, Números, Botões, Layouts e Aparência (saudação, relógio, Lua e vela).
- Barra de rolagem fina (4 px) em todo o app.
- Banco: nenhuma migração nova (tudo em `preferences`: `dashboard` e `counter-style`). A arrumação antiga vira a "Principal" sozinha.

## Ajustes 5 (parte direta) ✔
- Página principal: blocos sem limite de tamanho (largura de ¼ em ¼, de ½ até a página toda; altura livre); a grade agora tem 12 colunas. O conteúdo se ajusta ao tamanho do bloco (letras e espaços menores em blocos estreitos; mini calendário e Pilares se espalham nos grandes).
- Sem os links "Abrir"/"Ver rotina" nos blocos: o nome do bloco abre a página. Nomes curtos: "Hábitos" e "Rotina", com o número de feitas ao lado.
- Rotina (Diária) em cartõezinhos como os da Casa, com horário, cômodo e a cor do cômodo/pilar.
- Hábitos: a semana toda (domingo a sábado), um quadradinho por dia.
- O quadradinho de marcar fica na cor do pilar em todas as páginas e blocos (mesmo quando o item tem a cor do cômodo).
- Pendências atrasadas marcadas hoje não somem: ficam riscadas no grupo das atrasadas até amanhã.
- Avaliações: a página geral também tem lugares e foi para o grupo Interesses do menu; "Escritas" vem antes de "Para escrever"; jeitos de ver Lista, Tabela, Pôsteres e Cartões.
- A "Folha de diário" saiu das avaliações (ficam Conversa e Cartão); os Hobbies continuam com ela.
- Ouvir: só dá para criar ambientes (sem "+ Som seu" e "+ Frequência sua"; os sons já enviados continuam em "Editar os seus").
- Barra de rolagem um pouco mais grossa (7 px).
- Correção: meta criada depois das 21h (horário de Brasília) não contava o que foi feito naquele mesmo dia.

## Ajustes 6 (parte 1) ✔
- Página principal: tudo o que é marcado como feito some na hora (a opção de deixar riscado saiu).
- Barra de rolagem bem fina (3 px).
- Letra Manrope também nos títulos (a Cormorant continua como opção em Aparência › Letras).
- Números sem negrito; datas como 03/12 e "qui 03/12", ano sem ponto (2048) e só quando não é o ano atual.
- Metas: "Marco" virou "Ponto de checagem".
- Catálogo de cômodos abre só com Por cômodo e Por frequência, em blocos com a cor no topo; Tabela e Cards ficam em Visualizações.
- Filtros e abas ovais, com a cor deslizando entre as opções.
- Hábitos: a faixa "Hoje" com um botão por hábito no lugar do anel.
- Ouvir: pílula no canto com a capa girando como disco, nome, barrinhas e parar; painel com Tocando, Ambientes e Músicas; a página Ouvir com cartões para Música e Sons; a coluna "Tocando agora" saiu das páginas.
- Paletas: o menu tem sempre a mesma cor dos blocos; o fundo da página fica com a cor própria.
- Janelas de criar e editar no jeito novo (todas): nome grande sem caixa, linhas com símbolo, botões fixos embaixo; na pendência, “+ mais detalhes” guarda status, prioridade, Calendário e observações.
- Títulos na letra Spectral (escolhida por ela), mais fina; o texto continua na Manrope.
- Menu exatamente da cor dos blocos.
- Metas: pontos de checagem como bandeirinhas na barra e “Próximo ponto”.
- Músicas com a capa do álbum e o ▶ por cima.

## Páginas completas de cada coisa ✔
- Atividade, tarefa, hábito, compromisso, tarefa da casa, meta, projeto, música, álbum, playlist, lugar, item da Wishlist e inspiração abrem uma página completa no lugar da página atual, com “← Voltar” e endereço próprio (`/ver/<tipo>/<id>`).
- Faixa na cor da coisa com nome grande, fatos e ações; abas; coluna de detalhes; bolinhas dos últimos 30 dias.
- Filmes, séries, livros e hobbies no mesmo visual (o hobby ganhou abas).
- Álbum com a aba Avaliação (nota, frase, perguntas, sentimentos, “me lembra”).
- Avaliação pronta no jeito revista; na página Avaliações, a pronta abre a página da coisa.
- Os dias antes de uma coisa existir não contam mais como “não feito”.
- Escrever a avaliação: as etapas ficam numa coluna do lado (no celular, em cima), com nome, número, ✓ nas respondidas e uma barra de quanto já foi respondido.
- Franquia no mesmo visual das outras páginas (faixa, ordem dos filmes, review geral e Detalhes).
- Hábito: “Esta semana” (os 7 dias) e “O ano” (mapa de bolinhas dos últimos 12 meses; no celular abre no mês atual).
- Tarefa: os Detalhes mostram “Veio de: Caixa de entrada · dia” quando ela foi organizada a partir da Caixa de entrada (vale a partir de agora).
- Correção: na página principal, os nomes das tarefas em Pendências, Casa e Beleza tinham ficado gigantes (com a letra do título das páginas novas). Agora todos os blocos usam o mesmo tamanho da Rotina.
- O botão de música que acompanha as páginas ficou só com a nota musical (sem a palavra “Ouvir”) quando nada está tocando.
- Atalhos das subpáginas: os cartões coloridos de Ouvir viraram o padrão (um pouco menores) em Casa, Explorar, Assistir, Biblioteca, Ouvir e Espiritualidade, e nas próximas páginas com subpáginas. O lápis do cartão troca a cor e o símbolo.

## Cartões das subpáginas e ajustes (06/12/2026) ✔
- Cartões das subpáginas em 10 estilos para escolher (Aparência › Menu e blocos › Cartões das subpáginas): Degradê, Branco com bolinha, Pastel com desenho, Cor cheia, Faixa em cima, Pílula, Contorno, Vidro, Número grande e Polaroid (com foto escolhida no lápis do cartão).
- Blocos da página principal mostram tudo (sem “+1 outra”); rolam por dentro.
- Coisas sem pilar ficam cinza (antes: a cor principal).
- Cofre de acesso no fim de Organização.
- Lápis dos cartões bem menor.
- Menu: a página aberta não fica mais branca quando o mouse está em cima dela (o destaque de passar o mouse não vale para a página ativa).

## Rotina, Evolução, Pendências e Catálogo (Parte 3, primeira entrega) ✔ (prévia: https://claude.ai/artifact/YJTjyXy6MqYhuEDiJj3TLX)
- **Rotina do dia** (Calendário › Diária): barra de progresso, linha do “agora”, o que está acontecendo com um anel e o que já passou mais apagado. O que não tem horário (rotina, pendência, tarefa da casa) se segura pelo ⋮⋮ e vai para Manhã, Tarde, Noite ou Sem horário, ou muda de lugar no período (setas ↑ ↓ também). Na Casa, muda o “quando” da própria tarefa do catálogo.
- Calendário › Semanal: cada dia com a contagem de feitas (ex.: 2/4).
- **Hábitos › Evolução**: Dia, Semana, Mês e Ano; setas ‹ › para andar no tempo; comparar com o período anterior, com outro à escolha ou sem comparar; barra de antes ao lado de cada hábito, diferença (+2 ▲, −1 ▼, =) e o total em pontos.
- **Pendências no jeito Notion**: a Tabela ganhou Classificar, Agrupar (começa agrupada pelo prazo: atrasadas antes de hoje), Filtro, Propriedades (mostrar e esconder colunas), Pesquisar, a conta no rodapé e “+ Novo” na última linha (escreve e aperta Enter). A Lista tem dois jeitos: linhas coloridas ou jeito Notion. As escolhas ficam guardadas.
- As tabelas de todas as páginas ficaram com linhas finas, no jeito Notion, com o risquinho da cor da coisa.
- **Catálogo de cômodos**: cada tarefa num bloco da cor do cômodo, com o “quando” numa etiqueta cheia, o tempo, os produtos e um botão de ligar e desligar “na rotina”. Tocar abre a paginazinha; o lápis edita.
- Correção: “todo domingo” e “todo sábado” (antes saía “toda domingo”).

## Sistema, paginazinha e Calendário (Parte 2, primeira entrega) ✔ (prévia: https://claude.ai/artifact/YJTjyXy6MqYhuEDiJj3TLX)
- Página **Sistema** no menu, com 4 abas: Aparência, Configurações (Idioma e região, Dados e conta, Lixeira, Sobre), Guia e Ajuda. Configurações, Guia e Ajuda saíram do menu; os endereços antigos levam para a aba certa.
- Menu lateral sem a barra de rolagem.
- **Paginazinha**: tocar numa coisa (tarefa, atividade, hábito, compromisso, meta, projeto, música, filme, série, livro, hobby…) abre um resumo por cima da página; “Abrir página ›” leva para a página completa. No celular, sobe de baixo.
- **Tipos de compromisso** (migração 0012, rodada no Supabase): Compromisso, Consulta, Aniversário, Evento e Viagem.
- Pendências: “Todas” é o primeiro filtro; as páginas viraram um botão só, “Páginas ▾”, com caixinhas.
- **A ordem vale nos dois lados**: segurar e arrastar pelo ⋮⋮ (ou setas ↑ ↓ no teclado) muda a ordem dos hábitos, das pendências e da rotina, tanto na página quanto no bloco da página principal. As pendências seguem o prazo, a prioridade e o horário; a rotina segue o horário. O arrastar muda a ordem entre as que têm esses iguais.
- Lápis de editar bem pequeno (20 px) nos lugares com lápis solto. As favoritas de Música e o “me lembra” das avaliações também abrem a paginazinha.
- Calendário: compromisso em cartão cheio, atividade leve; **folgas** (dias fixos da semana no botão “Folgas” e “Marcar folga” em um dia), sem esconder nada; visualizações novas **Lista do mês** e **Semana em horas**.

## Revisão geral · Parte 1 (visual geral) ✔ (prévias: https://claude.ai/artifact/EpAXcB1GAwoa7VdXvsVUq3 e https://claude.ai/artifact/JC2A3AJMh4kgbNJA7LcTHn)
- Paletas novas: Lavanda e ameixa (a principal), Sálvia e floresta, Noite de vinho (escura), Linho e vinho, Cacau, Névoa e rosa.
- Sem dourado nem amarelo: as paletas usam a cor forte nos detalhes; principais douradas viraram marrom (Areia e cacau, Vinho, Vinho profundo, Musgo); Saúde passou a azul-petróleo; prioridade Média em terracota. O dourado ficou só nas luas.
- Menu flutuante (padrão) ou fixo (Aparência › Menu e blocos › Tipo de menu), mais estreito; bolinha na borda para encolher (só ícones) e expandir.
- “Mudar a ordem” no fim do menu: setinhas para subir e descer páginas e subpáginas; a mesma ordem vale nos cartões das subpáginas (que também mudam de posição pelo lápis).
- Atividades, hábitos e tarefas inteiros na cor delas em todas as páginas e blocos (sem cor própria: a cor principal); intensidade (Clarinha, Suave, Média, Forte) e letra (branca ou preta) para escolher.
- Hábitos › Semanal: voltou a de bolinhas com a letra do dia, separada em Diários e Semanais, com a barra da semana.
- 6 jeitos novos para os números: Com anel, Com barrinha, Com linha da semana, Cor cheia, Com símbolo e Pílulas compactas (21 ao todo).
- Visualizações: o botão virou só o olho.
- Aviso de nova versão: pílula pequena no topo, no meio.
- Atalhos das subpáginas mais baixos, sempre na largura toda da página.
- Botões flutuantes da captura rápida e da música pequenos e do mesmo tamanho.
- Blocos da página principal rolam por dentro, com sombrinha quando tem mais conteúdo.
- Tons clarinhos (números e blocos tingidos) ganharam borda fina da própria cor, para não se confundirem com o fundo.
- Saiu o “Como usar esta página” de todas as páginas (o Guia continua com tudo).

## Ouvir (Parte 4) e app mais leve ✔ (prévia: https://claude.ai/artifact/YJTjyXy6MqYhuEDiJj3TLX)
- Ouvir: saiu a fileira de 6 atalhos. Os números entram nos cartões de Música e de Sons, e cada número abre a aba certa.
- “Tocados há pouco” e Favoritos viraram cartões com o símbolo, o nome e o tipo.
- Botão flutuante só de sons, com as abas Ambientes, Sons e Frequências. Embaixo ficam o que está tocando (intensidade e volume de cada som), o timer, Salvar ambiente, Parar tudo e “Abrir Sons ›”. O tempo do timer aparece no topo do painel. Parado, o botão mostra as ondinhas. As músicas ficam na página Música; o player da música que você pôr para tocar continua no botão.
- Música abre em Músicas (D2 = 2). Nova aba Avaliações, com os álbuns avaliados (nota e frase) e os que faltam escrever. Capas dos álbuns maiores.
- Sons: cada som num cartão com o símbolo. Tocando, o cartão ganha borda e o volume dele. Os grupos continuam em pílulas.
- Travamento: cada parte da tela abria a sua própria conexão ao vivo com o banco, às vezes centenas numa página. Agora há uma conexão só por tipo de dado, e mudanças que chegam juntas viram um recarregamento só. Cada parte da tela só se redesenha quando muda o dado dela.

## Pedidos diretos: dadinho, pentagrama, busca em tudo, avaliação ao terminar ✔
- O botão de sortear virou o dadinho em todas as páginas.
- Rotina (bloco da página principal, etiquetas e tabela): a palavra “Espiritual” virou o símbolo do pentagrama.
- Busca: acha qualquer coisa escrita (título, notas, direção, elenco, personagens, endereço, cidade, loja, respostas das avaliações, nome do gênero e da franquia), sem acento e com várias palavras em qualquer ordem. Vale em Pendências, Caixa de entrada, Inspirações, Wishlist, Música, Rotina da casa e Avaliações.
- Busca nova em Filmes, Séries, Livros, Hobbies e Explorar.
- Avaliar só quando terminar: filme e série “Finalizado”, livro “Lido”, lugar visitado, temporada com todos os episódios vistos, episódio visto e franquia com todos os filmes vistos. Antes disso, a aba da avaliação explica o que falta. As avaliações já começadas continuam abertas.
- Correção: hábito criado à noite (depois das 21h) contava como criado no dia seguinte na Evolução.

## Travamento: primeira rodada ✔
- Os filtros com bolinha deslizante eram medidos um por um, e cada medida fazia o navegador recalcular a página inteira. Agora são medidos todos juntos, de uma vez (na página principal, o tempo de abrir caiu pela metade no teste).
- Uma regra de estilo (`body:has(...)`) que obrigava a rever a página toda a cada mudança foi trocada por uma marca simples.
- Blocos da página principal: a roda do mouse não fica mais presa no bloco; quando ele chega ao fim, a página continua descendo. Blocos fora da tela não são desenhados até chegar perto.
- A vela acesa e as animações da música ficam numa camada própria (não repintam a página a cada quadro); a altura da página não muda mais quando a barra do navegador do celular aparece e some.
- Todos os blocos ganharam um espaço no fim (P9, opção A).
- Novo: Sistema › Configurações › Dados e conta › **Medir lentidão** (30 segundos, só números e nomes de páginas), para achar o resto do travamento com os dados reais.
- Blocos da página principal: a faixa de baixo fica sempre à mostra enquanto o bloco rola, e o corte segue o formato arredondado das tarefas; no fim, sobra o espaço.
- A medição dela no computador (30 s): 1 travadinha de 75 ms e 2 quadros lentos em 3.556. A rolagem ficou lisa.

## Visões v2/v3 · parte A: botões, menu e sons ✔ (prévias: https://claude.ai/artifact/CwYKiqEbjjmaZqbUTQw1iV e https://claude.ai/artifact/QCT4sJk8cAMUS6MjWxsZB2)
- Botão escolhido (filtros, abas, segmentos) na cor de destaque (a cor principal), em todo o app.
- Olho das Visualizações só com o desenho (sem círculo); lápis com o círculo, pequeno (22 px).
- Filtro, Classificar, Agrupar e Propriedades em pílulas, iguais aos outros filtros; a busca da tabela é a pílula “Buscar”.
- Botão discreto com contorno fino (opção B).
- Sortear: os 2 dadinhos dentro de uma pílula. Pentagrama da Rotina numa pílula menor.
- Menu: a página aberta fica cheia na cor dela também no menu fixo (opção A).
- Sons, ambientes e frequências coloridos: cada grupo na sua cor; tocando, o cartão fica cheio na cor. Cartões de sons um pouco mais estreitos.

## Visões v2/v3 · parte B: calendário, listas, cards e blocos ✔
- “Mensal” e “Calendário” viraram um só: **Calendário**. Numa página só de tarefas, mostra as tarefas pelo prazo; nas outras, o mês com tudo. Em Hábitos e na Rotina da casa continua “Mensal” (lá é outra coisa). A escolha antiga continua valendo.
- Calendário mais bonito: dias em quadrinhos macios, fim de semana mais clarinho, hoje com contorno na cor principal.
- Semanal: cada dia num cartão com cabeçalho (nome e número grande); hoje na cor principal. As setas de passar a semana ficam no topo, como no mês.
- Lista do mês: cada coisa por fora na cor do pilar (com o pilar e o horário) e por dentro na mesma cor clarinha, com o quadradinho.
- Tabela: o nome num bloco na cor da coisa, com o quadradinho dentro.
- Lista colorida: data e horário à direita só quando a coisa tem dia e hora marcados. Lista jeito Notion: o nome na cor da coisa.
- Kanban, Por pilar e Por página (o antigo “Board”) com o quadradinho em cada cartão; Por pilar e Por página com cada coluna clarinha na cor dela.
- Cards encorpados (Pendências, Hábitos e as outras páginas): faixa colorida com o pilar, a página e o nome grande, a barrinha de andamento e as etiquetas para editar.
- Visão nova **Blocos** em todas as páginas: bloco clarinho na cor da coisa, com o símbolo do pilar, o quadradinho e o pilar embaixo.


## Visões v2/v3 · parte C: Planilha, Cartão com capa, Pôsteres, Capas, Feed, Rosca e Formulário ✔
- 7 visões novas que servem em qualquer página: Planilha (linhas na cor, com status e dados), Cartão com capa, Pôster completo, Capas, Feed, Rosca (quanto tem de cada pilar ou gênero, em %) e Formulário (criar direto na visão).
- Filmes, Séries, Livros, Hobbies, Explorar, Inspirações e Gêneros mostram as próprias coisas em todas as visões do app (antes algumas ficavam só com um aviso).
- Filmes e Séries: “Pôster completo” e “Planilha”; Livros: “Planilha”; Hobbies: “Cartão com capa”.

## Visões v2/v3 · parte D: Roda lunar, Contagem, Equilíbrio, Foco, Bolinhas, Semana em horas e em faixas ✔
- Roda lunar refeita: o mês em blocos, um por fase da Lua, na cor que você escolhe para cada fase no painel da Lua. Dentro, os dias da fase e o que está marcado, com o quadradinho. Botão para ver 4 fases ou todas as 8 (fica salvo).
- Contagem regressiva em cor: cada contagem num bloco da cor da coisa; as fases da Lua na cor delas.
- Equilíbrio dos pilares refeito: um anel por pilar, na cor dele, com a porcentagem do que estava previsto na semana e foi feito, e “mais cuidado / menos”.
- Foco do dia: o primeiro do foco fica na cor da coisa. Diário de bolinhas: cada linha clarinha na cor da coisa, com a bolinha cheia.
- Semana em horas: quadradinho também nos compromissos e nomes sem quebrar no meio da palavra.
- Linha do tempo (semana em faixas): cada barra com o horário, o nome inteiro e o quadradinho; as curtas ficam do tamanho do nome.

## Visões em mais páginas: Wishlist e Estante ✔
- Wishlist e Estante ganharam o botão do olho: além da visão própria (Por área, Estante), todas as visões gerais (Planilha, Cartão com capa, Capas, Feed, Rosca, Formulário…). Na Wishlist o quadradinho marca como comprado.
- Música (Músicas, Álbuns, Playlists), Sons e as 4 páginas de Avaliações (Escritas) também ganharam o olho, com a visão própria de cada uma e todas as visões gerais.
- Avaliações (Assistir, Biblioteca, Explorar e a geral): “Escritas” e “Para escrever” viraram 2 subpáginas no menu, com endereço próprio (`?aba=escritas` / `?aba=escrever`).

## Paginazinha com pílulas e Adiar ✔
- Na paginazinha, as informações (pilar, data, repetição, prioridade, status…) viraram pílulas coloridas com símbolo, como ingredientes. Na página completa continuam em lista.
- Tarefas sem repetição ganharam o botão “Adiar 1 dia” na paginazinha (passa para o dia seguinte; se estiver atrasada, para amanhã).

## Partes 5 e 6: Ligações, páginas de filme e livro, Gêneros, Avaliações, Wishlist, Explorar e Inspirações ✔
- Ligações em todas as páginas de coisa (filme, série, livro, música, álbum, playlist, lugar, hobby, desejo, inspiração e gênero), nos dois lados, com o porquê (me lembrou, parecido, mesmo clima, veio de ou o seu) e um comentário. As “me lembra” das avaliações entram junto.
- Abas das páginas completas viraram botões (pílulas; a escolhida na cor da coisa).
- Filme e série: abas Resumo (abre nele), Minha avaliação, Ligações, Vezes que vi, Frases e as de antes. Livro: Resumo, Minha avaliação, Ligações, Vezes que li, Diário, Frases e Estante.
- ★ favorito igual em Filmes, Séries, Livros (na página e no pôster/capa), Wishlist e Avaliações (filtro “★ Favoritas”).
- Gêneros: cartões com subgêneros, barrinha de vistos e nota média, sem a árvore do lado; tocar abre a página do gênero com os subgêneros em cápsulas coloridas, detalhe e Ligações. As visualizações continuam no olho.
- Avaliações geral: sem os filtros de Gênero e Ano; com Tipo, Nota, ★ Favoritas e Quando (Este mês / Este ano).
- Wishlist dentro de Finanças, sem contadores; categorias dela (começa com Casa, Hobbies e Outros) com nome e cor, criar/editar/apagar; cartões com foto, valor, loja, link e ★; janela de editar nova com foto; página do item com “Abrir na loja” e as etapas.
- Explorar: categorias editáveis com símbolo e cor; página do lugar com Visitas (data, com quem, nota e comentário) e Ligações.
- Inspirações: o cartão da categoria mostra a descrição e as subcategorias em cápsulas coloridas; dentro da categoria, as cápsulas abrem a subcategoria.
- Migração 0013 (`20261215000000_partes_5_6.sql`): favorito, vezes que vi/li, visitas e comentário nas ligações (só adiciona colunas).

## Melhorias antes das páginas novas (prévia https://claude.ai/artifact/W8Y7RHmN6fdDSKVcLoZx4g) ✔
- Cartões das subpáginas todos da mesma altura; dentro das Avaliações, Escritas e Para escrever viraram cartões iguais.
- “Jeito Notion” virou só “Notion”.
- Etapas com caixinha e barrinha logo em cima da paginazinha e da página grande: passos da atividade, passo a passo da tarefa da casa, etapas do projeto numa pendência que faz parte dele.
- Arrastar mais livre: pendências do mesmo dia em qualquer ordem; o que não tem horário pode ficar entre as coisas com horário (Diária do Calendário e bloco Rotina); ⋮⋮ também no Notion das Pendências e nos blocos de pilar da página principal.
- Favorito: só a estrela com um círculo fino em volta.

## Ajustes de 07/12: Diária, blocos e listas de escolha (prévia aprovada “1 ok”, “7 a”) ✔
- Diária do Calendário no estilo da Rotina da casa: uma linha por coisa (horário, nome em negrito e “até HH:MM · de onde veio” ao lado), letra maior, sem as etiquetas de editar na linha (edita tocando no nome).
- Voltaram os quadros do lado: Resumo do dia (feitos, livres, conflitos, com e sem horário, e o “seu dia”) e Hábitos de hoje. No celular, eles vão para baixo.
- Blocos da página principal sem a setinha de recolher e sem barra de rolagem.
- Fase da Lua menor na página principal.
- Pilares da vida: só o lapisinho no lugar de “Editar descrições”.
- Listas de escolha (modelo A): caixa limpa, cantos redondos e ✓ na opção escolhida (nos navegadores que permitem; no iPhone continua a lista do sistema).

## Lápis em todas as visões, Aparência nova (opção A), barra no mesmo lugar e Notion em todas as tabelas ✔
- Lápis de editar em todas as visualizações de todas as páginas (listas, tabelas, cartões, pôsteres, capas, feed, blocos, calendário, contagem, corrente, Filmes/Séries, Livros, Biblioteca, Hobbies, Música, Avaliações, Casa, Metas, Explorar, Inspirações, Wishlist). Tocar no nome abre a paginazinha (com “Abrir página ›”); o lápis abre direto a janela de editar. Nas grades apertadas do calendário o lápis aparece ao passar o mouse; no celular, edita-se pela paginazinha.
- Aparência (opção A aprovada): abas em cima (Paleta, Menu, Blocos e cartões, Cores das coisas, Letras, Símbolos, Página por página), uma coluna só, cada escolha com um desenhinho, códigos de cor guardados em “Cor livre”. O próprio app é a prévia: tudo aparece na hora na tela toda e só fica salvo no Salvar, que não faz perguntas (vale para o app todo; em Página por página, só para aquela página). “Ver nas páginas ›” passeia pelo app ainda na prévia, com uma barrinha para voltar, desfazer ou salvar. Sair sem salvar volta tudo como era.
- Todas as páginas com a mesma barra: visualizações à esquerda; o olho e os botões à direita; filtros na linha de baixo (Gêneros ajustada).
- Notion em todas as tabelas: Classificar, Agrupar, Filtro, Propriedades (mostrar e esconder colunas), busca e a conta no rodapé, na Planilha e na Tabela de todas as páginas e nas tabelas próprias de Filmes, Séries, Livros, Hobbies, Metas, Casa (Wishlist por cômodo), Catálogo, Explorar, Inspirações, Gêneros, Avaliações, Compromissos, Hábitos e Rotina. Em Livros, as colunas extras ficam em Propriedades.

## Acabamentos: Lista Notion em todas as páginas, cor do menu, lápis na Estante e nos Gêneros ✔
- Visualização Lista de todas as páginas (Livros, Explorar, Inspirações, Gêneros, Calendário, Casa, Caixa de entrada, Avaliações e as que usam a Lista geral): “Linhas: Coloridas | Notion”. A Notion tem Classificar, Agrupar, Filtro e Propriedades, esconde as propriedades vazias e guarda as escolhas.
- Aparência › Menu › Cor do menu (prévia aprovada): Branco (padrão, a cor dos blocos), Lavanda, Escuro (letras claras) e Cor livre (o “Fundo do menu”), com desenho de cada um.
- Lápis nas lombadas e nas pilhas da Estante (ao passar o mouse), nos filmes/séries/livros ligados dentro de Gêneros, nos cartões e na lista de Gêneros e na Galeria de Filmes e Séries.
- Conferidas com dados de teste (só no navegador do teste) as páginas sem exemplos: Filmes, Séries, Livros, Estante, Hobbies, Gêneros, Avaliações e Caixa de entrada, no computador e no celular.
- Teste automático novo: lápis → janela de editar (paginazinha escondida) → fechar fecha tudo; troca Coloridas/Notion guardada; cor do menu.
- Conferidas com avaliações e fotos de teste (só no navegador do teste) as Avaliações (Assistir, Biblioteca e a geral: Lista Coloridas/Notion, Tabela, Pôsteres, Cartões) e a Galeria de fotos dos Hobbies, no computador e no celular.
- Corrigido: nos Cartões e na Lista colorida das Avaliações (e em todo lugar onde as estrelas ficavam numa coluna), a nota aparecia sempre com 5 estrelas cheias; agora mostra a nota certa, com meia estrela.

## Melhorias de 07/12 (prévia https://claude.ai/artifact/XZVXCGv6x8xyZXfrhV9rvu, aprovada) ✔
- Lua com o cálculo certo (astronomia de verdade, horário de Brasília): a fase é a do dia inteiro; Lua nova e Lua cheia duram só o dia em que acontecem, e as outras fases ocupam os dias entre elas. Horários exatos das fases conferidos.
- Painel da Lua: a cor da fase é escolhida uma vez e vira uma bolinha (tocar abre as cores); categorias editáveis (mudar o nome, subir, descer, excluir com Desfazer, “+ Categoria”); o signo da Lua ficou pequeno.
- Busca em todas as páginas, sempre na linha dos filtros, à direita (Metas, Pendências, Catálogo, Rotina da casa, Calendário, Hábitos, Estante, Gêneros, Caixa de entrada e as que já tinham).
- Filtros sempre embaixo das visualizações; o favorito virou só a estrela (Música, Avaliações, Wishlist, Inspirações, Gêneros, Sons).
- Todos os grupos de botões de escolha (abas, filtros, tamanhos, tipos…) com a pílula que desliza até a opção escolhida.
- Música: o Resumo é a página principal, com cartões para as subpáginas Músicas, Álbuns, Playlists e Avaliações (também no menu).
- Avaliações (geral, Assistir, Biblioteca e Explorar): a página principal é o resumo, com Escritas e Para escrever como subpáginas (cartões, menu e as últimas de cada uma); dentro delas, a barra padrão.
- Colunas próprias nas tabelas Notion: em Propriedades › “+ Nova propriedade” (texto, número, data, escolha, caixinha ou link), com mudar o nome, ordem e excluir. Aparecem também na Lista Notion, nos cartões (se ligar ▦), na paginazinha e na página grande (“Suas propriedades”).
- Mini rotinas com página própria (Calendário › Mini rotinas): cartões na cor do pilar, marcar o que já fez hoje, mudar a ordem, criar e editar numa página completa (Fazer hoje, Editar, Onde é usada).
- Testes: Lua (dezembro de 2026), colunas próprias, página das mini rotinas; e2e ajustados para a estrela, a busca e as subpáginas.

## Padrão dos botões e opções editáveis (07/12, prévia https://claude.ai/artifact/YFfum99u62YesnzFGrYSRz, aprovada) ✔
- Música igual a Sons: Músicas, Álbuns, Playlists e Avaliações em abas no alto, com quantos tem em cada; sem Resumo e sem subpáginas no menu.
- Avaliações geral continua com o resumo e as 2 subpáginas; no menu ficaram mais bonitas, com uma bolinha de cor (2B), e dentro delas Escritas e Para escrever são abas no alto. As Avaliações de Assistir, Biblioteca e Explorar dividem a página em abas no alto, como Sons.
- Cartões das subpáginas iguais em todo lugar (3A), inclusive os do resumo das Avaliações.
- Botões padrão (4A): pílula com contorno em todas as páginas (filtros, escolhas, selects pequenos, favorito, olho); só as visualizações ficam na bandeja.
- Botões dentro dos cartões (5A): pilar, status e prioridade com fundo todo da cor e letra branca; data atrasada em vermelho. “Editar opções…” no fim da listinha: muda nome e cor, cria e exclui opções de Status e Prioridade; as do app e os 5 pilares só mudam nome e cor.

## Pedidos seguintes de 07/12 ✔
- Menu: nomes dos grupos na cor principal, num destaque clarinho com uma bolinha. “Interesses e descobertas” virou “Interesses”.
- Botão flutuante da música voltou a ser a nota musical.
- Caixa de entrada: tocar no nome abre a paginazinha do item (como em todo o app); “Organizar” e o pilar viraram botões do padrão novo, embaixo do nome; ✓, lápis e lixeira continuam no canto.
- Folga: só a xícara (sem a palavra). Sem dias fixos: na xícara da barra do Calendário abre o mês e ela toca nos dias de folga de cada mês (o número na xícara mostra quantas no mês). No dia, a xícara marca ou tira a folga.
- Blocos da página principal: ao rolar, o cabeçalho do bloco fica parado e só o conteúdo rola.
- Mini calendário da página principal: a Lua de cada dia aparece na cor escolhida para a fase no painel da Lua.
- Menu: Escritas e Para escrever (da Avaliações geral) aparecem como as outras subpáginas, com símbolo e setinha, sem a bolinha. Com uma delas aberta, só ela fica marcada.

## Revisão de 08/12 (correções diretas) ✔
- Casa: etiqueta diária/semanal/mensal em cada tarefa (Resumo, Por cômodo, Lista, Rotina da casa) e “Casa · semanal · ter” no Calendário e nas outras visualizações.
- Casa › Resumo em 3 blocos lado a lado: Hoje, Esta semana (as semanais com quantas vezes já foram feitas e a semana por cômodo) e Este mês.
- Rotina da casa: arrastar pelo ⋮⋮ na Diária para mudar a ordem. Na Mensal, as semanais viraram linhas clarinhas no dia (antes era um texto miúdo por cima), e embaixo ficam “Do mês” e “Da semana”.
- Avaliações › Para escrever: o olho e as visualizações (Lista colorida/Notion, Tabela, Pôsteres, Cartões e as do app) e os filtros (tipo, Gênero, Estado, Ano, Terminou), em todas as páginas de avaliações.
- Avaliações geral: cartões das Avaliações de Assistir, Biblioteca e Explorar.
- Uma busca só por página: com a busca da página na tela, as tabelas/listas Notion escondem a delas. Música e Wishlist passaram a usar a busca padrão. A busca da Casa também acha na Wishlist da casa.
- Lista Notion: propriedades de texto em pílulas clarinhas (não ficam grudadas; era o estranho das Inspirações).
- Hobbies: tabela no padrão (status em botão colorido, barra de filtros igual às outras).
- Álbuns: “Nova música” e “Escolher das minhas músicas” na página do álbum; botão “Avaliar” no álbum e embaixo de cada capa.
- Dadinho do Sorteio também em Assistir, Biblioteca e Estante.

## Lista padrão e editar pela cápsula (08/12) ✔
- Lista “Coloridas” igual em todas as páginas (prévia aprovada): bloquinho na cor da coisa, quadradinho/capa/bolinha, nome, etiquetas embaixo (a primeira em branco) e o lápis. Vale para Inspirações, Avaliações (Escritas e Para escrever), Livros, Gêneros, Músicas e a Lista geral de todas as páginas.
- Lista “Notion” igual em todas as páginas: linha branca com faixinha colorida, nome na cor da coisa, propriedades em pílulas e sempre a barra Classificar/Agrupar/Filtro/Propriedades com a contagem no pé. As Pendências passaram a usar a mesma lista (na Notion não tem mais o ⋮⋮ de arrastar; nas Coloridas continua). Na Casa, o nome não fica mais num bloco cheio.
- Cores iguais ao fundo: “sem pilar” ficou mais escuro e as tarefas da casa usam a cor do cômodo nas visualizações.
- Editar pela cápsula: status, pilar, prioridade, prazo e repetição mudam com um toque na cápsula, nas visões de todas as páginas (Filmes, Séries, Livros, Hobbies, Explorar, Wishlist e as visões gerais com tarefas, compromissos, hábitos e rotina).

## Ajustes seguintes (08/12) ✔
- Tabelas e listas Notion sempre num bloco branco (não ficam mais no fundo da página).
- Lista Notion igual ao Notion de verdade: linhas brancas lisas, nome em preto, propriedades em etiquetas clarinhas sem borda, status/pilar/prioridade em tons claros da cor, lápis só ao passar o mouse.
- Menus das cápsulas sem o nome repetido (“Assistindo Assistindo”).
- Casa › Resumo: Hoje, Esta semana e Este mês com a mesma altura; o que passar rola por dentro, como na página principal.

## Paginazinha, Sons e páginas principais em painel (08/12) ✔
Prévia aprovada (https://claude.ai/artifact/5dpXsyczP2kA3dqtxNV7J2).
- Paginazinha padrão (filme, série, livro, hobby, música, álbum, playlist, lugar e desejo): capa pequena ao lado do nome, cápsulas embaixo (status, nota, plataforma, formato…) que se editam com um toque, os detalhes em duas colunas e a sinopse/notas. Na série, a barrinha dos episódios com “Vi o T1 E3 ✓”; no livro, a página em que você está.
- Sons: Mesa de som (botões redondos por grupo, com o volume), Prateleiras e Cartões. Ambientes: Capas (com ▶, ★ e o lápis com Editar e Excluir), Por clima (Dormir, Estudar e ler, Relaxar e meditar, Ritual, Cozinhar e casa, Cidade e viagem, Animado) e Cartões. Frequências: Régua (ondas e tons na escala certa, toque num ponto para ver e tocar), Por intenção e Cartões. Todas com a régua deslizante e o olho, como as outras páginas.
- Assistir, Biblioteca, Ouvir, Casa, Explorar e Espiritualidade viraram um painel: os cartões das subpáginas em cima e blocos embaixo, todos da mesma altura e com rolagem por dentro. “Personalizar” escolhe quais blocos aparecem, a ordem (setinhas), o tamanho (Pequeno, Médio, Largura toda) e a cor; “Voltar ao padrão” desfaz.
  - Assistir: Continuar assistindo, O seu ano (com os meses), Gêneros mais vistos, Para hoje (uma ideia da lista Quero ver, que muda todo dia, e o Sortear), Avaliações esperando, Últimos que vi, Favoritos.
  - Biblioteca: Lendo agora, Meta do ano (você escolhe o número), Estante (as lombadas dos últimos lidos), Últimos lidos, Citações guardadas, Para avaliar. “O seu ano” ficou escondido (ligue em Personalizar).
  - Ouvir: Tocar de novo, Favoritos, Ambiente do momento (pela hora), Playlists, Frequências por intenção.
  - Casa (no Resumo): Hoje, Esta semana, Este mês, Cômodos (a barrinha da semana), Próximas tarefas grandes (as tarefas soltas da casa). A Wishlist da casa fica só na tabela de baixo (sem bloco repetido no painel).
  - Explorar: Próximas visitas, Últimos visitados (com a nota), Quero conhecer (por cidade), Para avaliar, Categorias.
  - Espiritualidade: Lua de hoje (abre o painel da Lua), Próximas datas (fases da Lua e compromissos do pilar), Práticas da semana, Atalhos para as subpáginas.

## Sorteio no Explorar e na Música (08/12) ✔
- Migração 0016 (rodada por ela no Supabase): o Sorteio aceita lugar, música e álbum.
- Dadinho no Explorar (só lugares; “Só onde ainda não fui”), em Música › Músicas e Álbuns e no painel do Ouvir (Música ou Álbum, com filtro de gênero). O Geral continua com filmes, séries, livros e hobbies.
- Bora!: no lugar, marca a visita no Calendário (o lugar fica Planejado); na música e no álbum, toca (sem link, abre a paginazinha). “Abrir a página” abre a paginazinha do lugar, da música ou do álbum.

## Rolagem no formato da tarefa (08/12) ✔
- Nos blocos da página principal e dos painéis, o que passa por baixo do título fixo some com os cantos arredondados (igual ao fim do bloco), em vez da faixa cortada reta.

## Blocos editáveis nos painéis e Minha ordem (08/12, noite) ✔
- Painéis (Assistir, Biblioteca, Ouvir, Casa, Explorar, Espiritualidade): os blocos ficam na mesma grade da página principal. Os botões viraram dois redondos sem palavras: a engrenagem (Personalizar: mostrar, ordem, nome e cor) e o lápis (Editar página: arrastar a alça para mover, puxar a borda direita para a largura e a de baixo para a altura, com a medida aparecendo). O tamanho saiu do Personalizar, porque agora é pelo lápis.
- Minha ordem: o ⋮⋮ em Filmes, Séries, Livros, Hobbies, Lugares, Wishlist, Músicas, Álbuns, Playlists, Ambientes e Inspirações, nas listas (Coloridas e Notion), na Planilha, nos cartões, pôsteres, capas, feed e blocos. A ordem arrastada fica guardada por página e vale em todas as visualizações; some quando a tabela está em “Classificar”.

## Compromissos com cor, tipos próprios e etapas; rotina legível (08/12, noite) ✔
- Migração 0017 (rodada por ela no Supabase): o compromisso tem cor própria e etapas; o tipo aceita os que ela cria; cada dia guarda as etapas feitas.
- Tipos de compromisso: Compromisso, Consulta, Aniversário, Evento, Viagem e o novo Encontro, cada um com a sua cor. Na janela do compromisso, a engrenagem ao lado dos tipos abre a edição: mudar nome e cor, excluir e criar tipo novo.
- Cor deste compromisso: escolha uma cor só para ele. A ordem é: a cor própria; se não tiver, a do pilar; se não tiver pilar, a do tipo.
- Etapas (opcional, em “+ Etapas”): aparecem na paginazinha com a caixinha e a barrinha. Quando o compromisso repete, cada dia começa com as caixinhas vazias.
- Rotina e atividades: na letra Branca, quando a cor é clara demais para ler, a letra fica escura sozinha; o nome das atividades da rotina ficou um pouco maior.

## Minha ordem em Metas e no Catálogo de cômodos (08/12, noite) ✔
- Metas e projetos: o ⋮⋮ nos cartões (Por pilar e Cards) e na Tabela. Os Cards seguem o prazo até ela arrastar a primeira vez; a Linha do tempo continua pelo prazo.
- Catálogo de cômodos: o ⋮⋮ no topo de cada cômodo (Por cômodo, com “Todos” escolhido) muda a ordem dos cômodos no app todo (chips, Casa, Rotina da casa, Wishlist). As tarefas têm o ⋮⋮ dentro de cada cômodo, em Por frequência e em Cards.

## Ajustes de 09/12 ✔
- Letra branca de volta nas atividades, tarefas e hábitos (blocos e páginas), nas cores de antes (o escurecimento das cores claras foi testado e ela preferiu sem).
- Pendências abre em Todas (com as sem prazo).
- Página principal: o bloco Pendências ganhou o filtro Sem prazo.
- Casa: Por cômodo no jeito do Catálogo (cada cômodo com a cor no topo, a barrinha da semana e o de hoje) e a volta da visão Por frequência (Todo dia, Toda semana, Todo mês, com o check de hoje). A Lista agrupa Por período ou Por cômodo (Coloridas) e a Notion ganhou a coluna Cômodo para agrupar e filtrar.
- Painéis (Ouvir, Assistir, Biblioteca, Casa, Explorar, Espiritualidade): ao rolar dentro do bloco, não aparece mais a faixa branca cortando os itens no meio.
- Livros › Capas: o “+ livro” virou a última capa da grade (antes ocupava a largura toda).
- Avaliações: a de uma coisa excluída (livro, filme, série, lugar) some junto com ela; na Avaliações geral, Escritas e Para escrever não têm mais as abas deslizantes.
- Tabela e Lista Notion mais macias (prévia aprovada): linhas em pílula branca, cantos redondos, bolinha da cor ao lado do nome, títulos das colunas pequenos.
- Cápsulas coloridas em todas as tabelas e listas: cada resposta numa cápsula com cor (o gênero na cor do gênero, o pilar na cor do pilar, o resto com uma cor fixa por resposta). Tocar na cápsula escolhe a cor, que vale no app todo.
- Lista Notion: as cápsulas ficam alinhadas em fileiras (cada coluna sempre no mesmo lugar, mesmo quando uma linha não tem a resposta).
- Lista Coloridas na opção A: linha branca com a cor no quadradinho da frente (a inicial), na capa ou no quadradinho de marcar; as respostas em cápsulas coloridas, com “Editar” no menu.
- Cor das etiquetas de status, prioridade, página… em todas as visualizações e na página de cada coisa: no fim do menu da etiqueta, “Mudar a cor” (uma linha; as bolinhas pequenas aparecem ao tocar). Vale no app todo para aquela resposta.
- Tabelas de Pendências, Livros, Filmes e Séries: status e prioridade viraram etiquetas (tocar troca e muda a cor), no lugar das caixinhas de escolha.
- Nome de pilar (Finanças, Estudos…) usa sempre a cor do pilar; “Mudar a cor do pilar” ali muda a mesma cor de Configurações › Aparência.
- Blocos e Cartões iguais ao bloco das Inspirações em Gêneros, Hobbies, Explorar, Metas, Catálogo, Pendências, Caixa de entrada e nas visões gerais (faixa na cor com a etiqueta e o nome, lápis e estrela no canto, cápsulas e informação embaixo).
- Tabelas: tocar na cápsula de categoria troca a resposta ali mesmo (Gênero em Livros, Filmes e Séries; Tipo em Explorar; Categoria em Hobbies; Cômodo no Catálogo; Página em Pendências; Pilar em Metas, Rotina, Hábitos e Compromissos); “Mudar a cor” fica pequeno no fim do menu.
- Kanban de Livros, Filmes e Séries igual ao de Pendências: status na cápsula colorida em cima da coluna, cartões com a faixa da cor, a capa pequena e as etiquetas; arrastar entre colunas muda o status.
- Menu de status, prioridade e categoria menor: sem o título comprido em cima, só as opções, com metade do tamanho.
- Galeria e Pôsteres com a mesma grade, o mesmo arredondado e o nome embaixo em todas as páginas.

## Biblioteca nova e visualizações sem repetição (09/12)
Prévia aprovada: https://claude.ai/artifact/FLi8d3GpZMbyJSWVyPgbme
- Visualizações que eram iguais agora têm cada uma o seu jeito, em todas as páginas de coisas: Galeria igual à de Filmes (capa, nome e uma linha, sem moldura; Inspirações também); Pôsteres maiores com o nome por cima; Moodboard virou mural, com tamanhos diferentes e um pouco tortas; Feed com a capa ao lado. Capas continua só as capas juntinhas.
- Nas páginas de coisas (Livros, Filmes, Séries, Inspirações, Gêneros, Hobbies, Explorar, Wishlist, Estante, Avaliações, Música, Sons) saíram do menu Por página, Evolução, Corrente, Matriz, Foco do dia, Diário de bolinhas e Agenda corrida, que ali mostravam todas a mesma lista.
- Formulário: em Livros cria um livro e em Hobbies um hobby (antes criava uma pendência por engano); onde a página não tem como criar por ali, ele não aparece.
- Estante nova: parede marrom escura, prateleiras de madeira clara com filete dourado e filtros em cima (Todos, Lendo, Quero ler, Lidos, com a contagem; abre em Todos e lembra o último). Lombadas mais realistas: de tecido com filetes dourados, modernas de letra grossa com a autora em cima, ou com faixa de cor; curva, textura e a marca da editora embaixo. A foto da lombada continua valendo quando existe.
- Visualização nova em Livros: **Livro**. Cada livro aparece de capa dura, com a lombada inteira do lado, as folhas e a capa de trás embaixo. Sem a foto da capa, aparece a cor do gênero com o nome e a autora. A fitinha dourada sai só dos livros que você está lendo. Se ela não aparecer nas abas, é só ligar no menu Visualizações.
- Página do livro nova (como a foto 4): faixa em cima nas cores da capa com o livro de capa dura, nome, autora, estrelas e botões (status, Escrever avaliação, Editar, favorito). À esquerda, Minha avaliação em pequeno (nota, resumo, dois trechos do que ela escreveu e os sentimentos, com “Ver completa ›”). À direita, Sobre o livro em quadradinhos, a sinopse e os links. O diário, as frases e o resto continuam nas abas embaixo; a paginazinha (o painel que abre por cima) continua igual.
- No Editar do livro: o campo Saga (escolhe uma que já existe ou cria uma nova pelo nome) com o Número na saga, e Links (nome e endereço).
- Página da saga (versão 1 da prévia): o nome, as informações, o progresso da saga (livros e páginas) e a sinopse, com o livro escolhido grande de capa dura; a avaliação da saga em pequeno; os livros da saga de capa dura (tocar troca o livro); do lado, o livro escolhido com as páginas lidas, a avaliação pequena, as informações em quadradinhos, a sinopse e os links. Abre pelo botão “Ver a saga” na página do livro. “Editar a saga” muda o nome (e nos livros), a autora, a sinopse e os links. A avaliação da saga usa as perguntas de livro e aparece nas Avaliações.

### Correções e revisão do site (09/12)
- Página do livro: o quadro “Estou na página” saiu de baixo do livro e foi para o começo da coluna “Sobre o livro”, sem nada por cima.
- Pôster completo (Filmes e Séries) e Capas, Galeria, Pôsteres, Moodboard, Cartões e Feed das outras páginas: sem o bloco branco grande atrás.
- Estrela de favorito: mais fina e centralizada no círculo.
- Estante: as abas de visualização, a busca e os botões ficam na mesma linha e no mesmo padrão das outras páginas. Madeira, Arrumar a estante e Enfeite viraram um botão só, a ferramentinha 🔧: ao tocar, abre para escolher a madeira, arrumar a estante ou pôr um enfeite.
- Revisão do site inteiro (todas as páginas, no computador, tablet e celular): o bloco Estante da página principal da Biblioteca aparecia como um retângulo quebrado e agora mostra as lombadas; no bloco Últimos lidos, o nome não aparece mais quebrado por cima da capinha. No resto não apareceu erro, nem tela que passa da largura.


## Sagas, Avaliações e Ouvir (09/12)
Prévia aprovada: “Prévia: Sagas e Ouvir” (8 telas). Mudança no banco (migração 0019) rodada por ela com “Success”.
- Biblioteca › **Sagas** (subpágina nova): cada saga como uma caixinha com as lombadas, com os livros que faltam tracejados; filtros Todas, Lendo, Completas e Para começar; visualizações Coleções, Lista e Planilha; busca e “+ Nova saga”.
- Editar a saga por completo: capa, quantos livros ela tem, a lista de livros em ordem (arrastar ou ↑ ↓), tirar um livro, pôr um livro da Biblioteca e excluir a saga (os livros ficam).
- Página da saga nova: faixa nas cores da capa (como a do livro) com os livros de capa dura, o progresso, as estrelas e os botões (Continuar o próximo livro, avaliação, Editar, links e ★). Abas: Livros, Avaliação da saga, Citações e Linha do tempo. A avaliação da saga abre quando todos os livros estão lidos.
- Avaliações da Biblioteca com Tudo, Livros e Sagas; livros e sagas de capa dura nas Avaliações. A Avaliações geral ganhou o cartão do Ouvir.
- Ouvir › **Avaliações** (3ª subpágina): igual às outras, com Escritas e Para escrever. A avaliação do álbum virou guiada (5 etapas) e as que você tinha escrito passaram sozinhas para o formato novo.
- Música: as abas ficam Músicas, Álbuns e Playlists; os botões do alto seguem o padrão do site (busca, olho, dadinho e “+ Novo álbum”/“+ Nova música”/“+ Nova playlist”).
- Álbuns em **Discos**: a capa com o vinil saindo e a lista de músicas com a duração (até 6, todas; com mais, 5 e “+ N músicas”). Playlists com o mosaico das capas, a duração total, Tocar e todas as músicas.
- Página do álbum nova: faixa com o disco (que gira enquanto toca), a lista inteira como num encarte (♥, duração, tocar, “+ playlist”, mudar a ordem, tirar), “Colar a lista de músicas”, a avaliação em pequeno, Sobre o álbum e Nas playlists.
- Página da playlist e da música com a mesma faixa colorida. A música ganhou a duração e a letra (aba Letra e notas) e mostra as outras músicas do álbum.

## Rotina igual no Calendário e na página principal (09/12)
- Diária do Calendário: as linhas ficam iguais às do bloco Rotina: ⋮⋮, quadradinho, nome e, ao lado, o horário e de onde veio. Sem o “—” nas que não têm horário; as com horário ganham o ⋮⋮ também (ele explica que seguem o relógio), então tudo fica alinhado.
- O que já passou não fica mais apagado (a letra branca sumia no fundo claro). O de agora ganha o contorno e a palavra “agora”, como no bloco.

## Blocos a mais da página principal (13/12)
- 45 blocos novos, escolhidos por ela na prévia (“5 opções por página”), em 14 páginas: Calendário, Hábitos, Metas, Pendências, Casa, Assistir, Biblioteca, Avaliações, Ouvir, Explorar, Hobbies, Inspirações, Wishlist e Gêneros. Os blocos que já existiam continuam iguais.
- Em Personalizar › Blocos, os blocos a mais aparecem embaixo da página deles e começam desligados.
- Hábitos: o Ano inteiro (mapa do ano) agora vem ligado na página. Quem já tinha escolhido as visualizações liga no botão do olho.
- Explorar: o botão Sortear continua na página, e o bloco “Sortear um passeio” leva o sorteio para a página principal.
- Regra nova: toda página nova ganha os blocos dela para a página principal.

## Ajustes dos blocos a mais e Casa/Beleza só de hoje (13/12)
- Blocos a mais com a altura do que mostram (antes todos tinham altura 2 e sobrava espaço embaixo). Quem já tinha ligado algum com a altura antiga ganha a nova uma vez; os que ela mudou à mão ficam como estão.
- O título de todos os cartões fica ao lado do símbolo (quebra a linha dentro dele, nunca embaixo do símbolo).
- Lugares, desejos e hobbies sem foto mostram o símbolo da página num fundo da cor dela, no lugar de uma letra.
- Mini estante: os livros lidos apareciam enormes por cima do bloco; agora ficam na prateleira. “Quero ver”: o nome do filme sem pôster não quebra mais letra por letra.
- Página principal: os blocos **Casa** e **Beleza** mostram só o que é de hoje (prazo hoje e a Rotina da casa de hoje): nada atrasado de outros dias, nada futuro, nada concluído. O número do topo conta o mesmo. O atrasado continua na página Casa.
- O bloco **Rotina** (Diária, Semanal e Mensal) e o número dele não mostram mais a Rotina da casa nem as atividades com o pilar Beleza (as que têm mini rotina, como a Rotina matinal, continuam na Rotina): elas ficam só nos blocos Casa e Beleza (sem repetir). O bloco Beleza mostra as atividades de beleza de hoje, com check.
- Calendário: as cores seguem a origem. O que tem pilar usa a cor escolhida no menu para a página do pilar (Beleza, Saúde…) ou, sem escolha, a do pilar; o que não tem pilar usa a cor da página de onde veio (Casa, Pendências, Hábitos, Rotina) quando ela escolheu uma no menu. Compromissos continuam com a cor própria ou a do tipo; a Rotina da casa, com a cor do cômodo.
- Calendário: o ⋮⋮ muda a ordem das coisas dentro do dia na Mensal, na Semanal e na mini página do dia (a Diária já tinha). Cada visão guarda a sua ordem, em todos os aparelhos; o que se repete fica no mesmo lugar todos os dias.
- Semanal: os nomes quebram entre sílabas nas colunas estreitas (antes quebravam em qualquer letra).

## Biblioteca, Sagas e Estante (13/12)
- Sinopse longa (página da saga e livro no painel do lado): mostra algumas linhas e o “Ler tudo” abre o resto; “Recolher” fecha. O botão só aparece quando o texto não cabe.
- Sagas: a caixinha de cada saga mostra as lombadas dos livros dela; a capa da saga só aparece quando ela ainda não tem nenhum livro.
- Biblioteca: o lápis (editar) e o ⋮⋮ (mudar a ordem) ficam lado a lado, sem um cobrir o outro, no computador e no celular (no celular, maiores para o dedo).
- Cor da lombada por livro numa paleta (as cores de livro, uma cor livre e “Da capa”), na página do livro (aba Na estante) e em “Arrumar a estante” (o quadradinho colorido de cada livro). A cor fica guardada no livro, então continua a mesma quando a estante é rearrumada ou muda de filtro.
- Enfeites da estante: segure e arraste para qualquer prateleira e qualquer ponto dela; o cantinho de baixo muda o tamanho; no teclado, setas movem e + e − mudam o tamanho. Fica guardado (em todos os aparelhos). Tocar sem arrastar abre as opções, como antes.

## Lixeira geral (13/12)
- A Lixeira virou uma aba própria do Sistema (Aparência, Configurações, **Lixeira**, Guia, Ajuda). O endereço antigo (Configurações › Lixeira) abre a aba nova.
- Mostra tudo o que foi excluído em todas as páginas (antes faltavam cômodos, tarefas da casa, desejos, lugares, pastas de inspiração e sagas): nome, tipo, página de origem, dia e hora em que foi excluído e quando some sozinho. Avaliações aparecem com o nome do que foi avaliado.
- Busca (sem precisar de acento) e filtros por página e por tipo.
- Restaurar põe de volta na página de origem. Excluir para sempre (de um em um) e “Esvaziar a lixeira”, os dois com confirmação; a confirmação diz o que vai junto pelas regras do banco.

## Gêneros e perguntas de várias respostas (13/12)
- Gêneros: sem o campo “Identidade visual e vibe” (no editar, na página do gênero, nas visualizações e no bloco “Gênero em destaque”). “Exemplos de títulos da vibe” virou “Exemplos de títulos”. Os outros campos ficam como estavam.
- Avaliação guiada: “Chorou, riu ou arrepiou?” passou a aceitar várias respostas, cada uma num botãozinho que marca e desmarca; “Nada disso” desmarca as outras; “+ outra” guarda uma resposta sua. A resposta que já estava escrita (uma só) continua marcada.
- Perguntas de uma resposta só: se a resposta guardada não é uma das opções (escrita antes), ela aparece marcada e não some.

## Explorar: cardápio, planejamento, visitas e Avaliações em duas categorias (13/12)
- Fotos: os cartões (Explorar, Hobbies, Wishlist) mostravam a foto direto, sem o link da pasta privada do Supabase, então as fotos enviadas não apareciam lá; agora usam o mesmo componente das outras telas. Envio aceita qualquer foto que o aparelho abra (inclusive HEIC do iPhone), vai em JPG quando o navegador não salva WebP (Safari), e o link da foto se renova antes de vencer. Foto quebrada mostra o símbolo no lugar.
- Página do lugar em abas: Informações (descrição nova, fotos, observações, links), Cardápio e desejos, Planejamento, Visitas, Avaliação e Ligações.
- Cardápio pessoal: itens com nome, descrição, categoria, fotos, preço, observações e status (quero experimentar, já experimentei, sem interesse), com a avaliação de cada um. Fotos do cardápio.
- Planejamento financeiro com orçamento (total e por visita), gastos reais (só das visitas: gasto, saldo, média) e estimativa dos desejos (nunca conta como gasto).
- Visitas com horário, gasto, o que pediu (os itens pedidos passam para “Já experimentei”), fotos, como foi e a nota. A nota do lugar pelas experiências é a média das visitas.
- Cartão do lugar com visitas, média, gasto, desejos e orçamento.
- Explorar › Avaliações: categorias Lugares e Itens e produtos (o mesmo registro do cardápio, sem duplicar; produtos sem lugar também).
- Banco: migração 0020 (tabela place_items; descrição, fotos do cardápio e orçamentos nos lugares; ★ favorito em lugares, hobbies e franquias, para o item de Favoritos).

## Rotina semanal e Hábitos (13/12)
- Calendário › Semanal: os 7 dias lado a lado só quando cabem (computador grande); no tablet, os dias viram cartões em grade, e no celular um embaixo do outro. Nas colunas, o check, o horário e o lápis ficam numa linha e o nome desce com a largura toda (sem quebrar palavras). Dias que já passaram ficam com o cabeçalho mais suave.
- Navegação: número da semana no ano, “Esta semana”, calendariozinho para ir à semana de qualquer dia e, no tablet e no celular, uma faixa com os 7 dias (com quantas feitas) que leva direto ao dia.
- Rotina da casa › Semanal: o mesmo arranjo do nome nas colunas lado a lado.
- Hábitos › Semanal: usa a grade da Mensal (legenda, quadradinhos, grupos Diários/Semanais/Mensais e Total), com os 7 dias. Saíram as bolinhas e o calendário do mês separado dos mensais.
- Hábitos: ⋮⋮ para mudar a ordem também na Diária (no cartão) e na Mensal (ao lado do nome). A ordem é a mesma das três visões e do bloco da página principal, e fica guardada.

## Catálogo de cômodos e Moodboard (13/12)
- Catálogo: cada tarefa mostra a situação (para hoje, atrasada, feita, quanto falta na semana/no mês, ou a próxima data). As feitas ficam riscadas. Filtro Todas / Para fazer / Feitas.
- Cada cômodo mostra embaixo do nome o resumo: para fazer (e atrasadas), feitas, fora da rotina e para comprar.
- “Comprar ou repor” no fim de cada cômodo: os desejos da Casa ligados a ele (o mesmo registro da Wishlist), com “+ item” já no cômodo. Sem tabela nova (escolha dela: só o que já existe).
- Os cômodos continuam mudando de ordem pelo ⋮⋮ no topo de cada um.
- Moodboard (todas as páginas): quadros menores e mais por linha (com poucos itens, não ficam enormes); o que não tem foto vira um cartão com o nome grande no meio; a foto é puxada para o alto (o título do pôster não corta); o quadradinho de concluir aparece no quadro, onde a coisa tem check.
- Moodboard das Pendências: o quadradinho de concluir (antes não tinha), e o nome e o lápis na mesma linha; colunas um pouco mais largas, sem cortar palavras.

## Favoritos (13/12)
- A ★ de favorito agora aparece em todas as visualizações de cada página (Pôsteres, Capas, Moodboard, Cartões, Tabela, Lista…), ao lado do lápis, e é o mesmo registro da página da coisa: marcou num lugar, marca em todos.
- Ganharam ★: lugares (cartão, tabela, lista, galeria, moodboard e página do lugar), itens do cardápio e produtos, hobbies (lista, cartões e página), franquias e sagas.
- Novo filtro ★ “só os favoritos” em Livros, Sagas, Filmes e Séries, Hobbies, Explorar e Itens e produtos (onde já havia, continua igual: Wishlist, Inspirações, Gêneros, Música).
- Filmes e Séries: com o filtro ligado, as franquias também mostram só as favoritas.

## Música: Biblioteca e Painel das playlists (13/12)
- Músicas › Biblioteca (nova, a primeira): uma música por linha com número, capa (▶ em cima), nome, artista, álbum, gênero, duração, ♥ e lápis, e o total embaixo. No celular, só capa, nome com artista e duração. A Lista continua.
- Playlists › Painel (novo, o primeiro): capa grande, nome, quantas músicas, duração total, descrição, artistas e gêneros que mais aparecem, clima, Tocar, “Ver as músicas” e ★. A visualização Playlists continua.
- Álbuns › Discos continua; a ★ virou botão (antes só mostrava).
- Playlists: filtro ★ “Só as playlists favoritas”.
- A ordem (⋮⋮) é a mesma em todas as visualizações de cada aba e não muda a ordem do álbum nem da playlist.

## Visualizações especiais: Séries, Sagas e Álbuns (13/12)
- Séries › Temporadas (nova, a primeira): uma barra por temporada (vistos/episódios), o total com %, “A seguir: T2 E5” e o botão “Vi” (o mesmo check da página da série). ★ e lápis no canto.
- Sagas › Ordem de leitura (nova): os livros de cada saga em fila, na ordem, com o lido (✓), o que está lendo ou o próximo (contorno) e os volumes que faltam (tracejados).
- Álbuns › Por ano (nova, depois de Discos): os álbuns agrupados por ano, com o disco e a ★.
- Filmes e Séries › Galeria: a ★ apareceu embaixo do lápis.
- Já tinham duas ou mais visualizações próprias: Livros (Capas, Livro, Por ano), Estante, Filmes (Pôster completo, Galeria, Kanban), Músicas (Biblioteca, Lista), Playlists (Painel, Playlists), Sons, Explorar (Cartões, Galeria, Moodboard), Casa (Resumo, Por cômodo, Por frequência), Catálogo de cômodos e Hobbies (Cartão com capa, Galeria de fotos). Beleza ainda não tem página (está na lista do que falta).

## Ordem em todo lugar (13/12)
- Olho das visualizações: “Ordem das abas”, com ⋮⋮ (arrastar ou ↑ ↓). A primeira aba é a que abre. Cada página guarda a sua; a ordem das coisas dentro das abas não muda.
- Visualização ligada depois entra no fim das abas.
- “Minha ordem” (⋮⋮) chegou às Sagas (Coleções, Lista, Planilha e outras), aos Gêneros (Cartões, Lista, Planilha e outras) e às categorias das Inspirações (Blocos, Lista, Tabela).
- Conferido: a ordem dos hábitos vale só nos Hábitos e no bloco de hábitos; o Calendário e a Rotina não usam a ordem deles.

## Menu por pilar e Finanças (14/12)
- Menu: o grupo “Pilares” saiu. Ordem nova: Organização, Interesses, Finanças, Saúde, Estudos, Espiritualidade, Beleza, Sistema. O nome do pilar abre o painel dele; a setinha só mostra ou esconde as páginas. Rotas, cores, ordem das subpáginas, visualizações e registros preservados. Mercado foi para Finanças (mesmo endereço).
- Finanças › Visão geral: saldo disponível, entradas recebidas e previstas, fixas pagas e pendentes, variáveis, consumo, guardado, reserva, investido e valor atual; resumo do mês comparado com o anterior; avisos de informação incompleta; atalhos; 7 gráficos com “Ver em tabela”; Fechamentos por mês e ano.
- Entradas: com repetição, Recebi, status previsto/recebido/atrasado, categorias próprias, Lista, Tabela, Calendário e Histórico.
- Despesas fixas: séries com vencimentos independentes, pagar com data, “só este” ou “este e os próximos em aberto”, próximos vencimentos, pausar/excluir série, Calendário e Histórico.
- Despesas variáveis: vários por dia, “Salvar e registrar outro”, comprovante, Hoje/Semana/Mês, por dia com abrir e fechar, maiores gastos, limites geral e por categoria (só avisam).
- Investimentos e reservas: duas abas. Investimentos com aportes, resgates e valor informado, ganho/perda, Carteira, Tabela e Histórico. Reserva com meta manual ou em meses de despesas essenciais, depósitos, retiradas, ajustes, progresso e gráficos.
- Ajustes: saldo inicial, data de início, limite do mês e formas de pagamento. Categorias com cor, ícone, ordem, subcategorias e limite.
- Banco: migração `20261221000000_financas.sql` (8 tabelas com RLS). Lixeira cobre todas.
- Valores no jeito brasileiro: “6.000” é seis mil.

## Fechamentos novos, menu mais bonito e Avaliações sem filtro (14/12)
- Menu: os pilares viraram linhas com o ícone de cada um (o mesmo das outras páginas), separados por uma linha fina; as subpáginas ficam presas a uma linha na cor do pilar. Sistema aparece como um item só, sem cabeçalho.
- Finanças › Fechamentos: o ano em cartões (Entrou, Consumo, Guardado, Sobrou no ano, Patrimônio com a mudança no ano) e o gráfico mês a mês; o mês mais recente vem aberto, com o status (Em andamento, Fechado ou informação incompleta), os avisos, os 4 números grandes com barra, “Sobrou no mês” e os detalhes (o que saiu, o que foi guardado, como terminou). Os outros meses são linhas que abrem com um toque. A tabela antiga continua em “Ver em tabela”.
- Históricos de Entradas, Despesas fixas e Despesas variáveis no mesmo jeito: cartões do ano com total e média por mês, gráfico e as linhas dos meses com a diferença para o mês anterior; “Ver em tabela” mostra a tabela.
- Explorar › Avaliações: o filtro “Lugares / Itens e produtos” saiu. Agora aparecem juntos: Seus lugares, Itens e produtos e as avaliações escritas.

## Sagas e Gêneros com página grande e tarefa da casa várias vezes no dia (14/12)
- Sagas (prévia aprovada): tocar numa saga abre a paginazinha; “Abrir página ›” leva para a página grande em /ver/saga/<id>, como livros e filmes. Ela mostra “Sobre a saga” (autora, gêneros, livros, páginas, anos, datas, formato e sinopse), a nota, Continuar, e as abas Livros (cartões; tocar abre a paginazinha do livro), Avaliação completa, Citações, Linha do tempo, Ligações e Notas. Os endereços antigos (?saga=) levam para a página nova.
- Conserto: o selo do cartão da saga dizia “Para começar” com livros já lidos; agora diz “Lendo · próximo: nº 3”.
- Casa: “Vezes no dia” na tarefa (ex.: lavar a louça 3 vezes). Cada check conta uma vez e ela só fica feita na última; desmarcar tira uma. Bolinhas e “1/3” na Casa e na Rotina da casa; “1 de 3 vezes” no Calendário.
- Gêneros (prévia aprovada, com o pedido de separar música): a lista tem duas partes, “Filmes, séries e livros” e “Música”, cada uma com o seu botão de criar. Tocar num gênero abre a paginazinha; “Abrir página” leva à página grande em /ver/genero/<id>, também para cada subgênero. A página tem topo com números e mosaico de fotos e capas, subgêneros, Sobre, Exemplos (os que já estão no app viram link), Referências (links) e abas com o que é do gênero (filmes, séries, livros e sagas; ou músicas, álbuns, playlists e artistas), Fotos e Ligações. No Editar: Tipo, “Sobre” e “Referências”. Ligações, Sagas e o painel abrem a página nova; o endereço antigo (?g=) leva para ela.
- Banco: migração `20261222000000_casa_vezes_e_generos.sql` (vezes no dia na tarefa, na atividade da rotina e no registro do dia; e os campos “Sobre” e “Referências” dos gêneros, para a página nova dos gêneros).


## Grupo Palavras e Caderno de Poemas (14/12)
- Menu: grupo novo “Palavras”, depois de Interesses. Avaliações (a geral) foi para ele, com o mesmo endereço.
- Caderno de Poemas (prévia aprovada): Poemas (saudação, escrever na hora, guardar fragmento, continuar escrevendo, atalhos, recentes, favoritos e rascunhos), Biblioteca, Fragmentos, Coleções, Laboratório, Oficina e Mapa da escrita.
- Folha: começa a escrever sem título; salva sozinha com “Salvando…/Salvo/Sem conexão”; cópia no aparelho para recuperar; volta no ponto onde parou; Tab faz recuo; espaços, linhas e estrofes ficam como foram escritos; “Tela limpa”.
- Aparência do poema (fonte, tamanho, cor, papel, largura, alinhamento, espaço entre versos e estrofes) com “Usar como padrão nos novos”; capa opcional (cor ou foto, títulos, fontes, cores, posição, ramo, moldura, filete ou estrelas); referências com o player oficial do Spotify/YouTube quando o link é deles.
- Página do poema: versos favoritos, Minha leitura (respostas à parte), versões manuais com comparação e restauração (guarda o texto de agora antes), modo leitura (controles que somem, fonte/tamanho/fundo, anterior/próximo, capa), ouvir em voz alta (voz do aparelho), duplicar, arquivar, excluir.
- Biblioteca: grade ou lista, busca no texto inteiro, filtros (data, categoria, etiqueta, coleção, favoritos, arquivados), ordem, seleção de vários (coleções, etiquetas, categoria, duplicar, arquivar, excluir).
- Coleções: nome, descrição, cor, capa, situação, datas, ordem dos poemas com setas, sem copiar o poema.
- Fragmentos: captura rápida, editar, etiquetas, favoritos, busca, situação (Guardado, Em desenvolvimento, Transformado) e “Transformar em poema” (o fragmento não muda).
- Laboratório: 13 técnicas com texto e exemplos originais, 8 exercícios, sorteio (tema, palavras, imagem, sentimento) e 5 lições de aprimorar; tudo salva como fragmento ou poema. O app não escreve poemas.
- Oficina: sílabas por verso, repetições marcadas, versos que começam igual, estrofes, vocabulário e “Reconstruir o verso” num rascunho à parte. Sem IA; o original nunca muda.
- Mapa da escrita: números por período, poemas por mês (com tabela), temas, palavras e expressões, versos favoritos, coleções, versões e histórico.
- PDF de verdade (feito no aparelho): poema e coleção, A5, Livro 14×21 ou A4, com capa, fontes embutidas, texto selecionável; a coleção tem folha de rosto ou capa, dedicatória, abertura, sumário, números de página e encerramento.
- Banco: migração `20261223000000_caderno_de_poemas.sql` (4 tabelas com RLS). Lixeira cobre poemas, versões, coleções e fragmentos.

## Poemas, menu com título Pilares e blocos de Poemas e Finanças (14/12)
- “Caderno de Poemas” passou a se chamar **Poemas** (menu, cabeçalhos, PDF e Guia).
- Menu: os títulos dos grupos ficaram em maiúsculas bem espaçadas com uma linha fina ao lado (opção C da prévia); a linha já separa um grupo do outro. Os pilares ganharam o título **Pilares**, que recolhe ou mostra todos eles.
- Cartões das partes em **Finanças** (Entradas, Despesas fixas, Despesas variáveis, Investimentos e reservas, Wishlist e Mercado, com os números do mês) e em **Poemas** (Biblioteca, Fragmentos, Coleções, Laboratório, Oficina e Mapa da escrita). Os atalhos pequenos do meio da página de Poemas saíram.
- Os cartões das partes, em todas as páginas, ficam sempre numa linha só: o tamanho se ajusta à quantidade; no celular a linha corre para o lado.
- Poemas: no lugar do “Boa tarde”, um convite do dia para escrever, com “Outro convite”.
- Blocos novos na página inicial: Poemas › **Fragmentos** (guardar um fragmento na hora e, embaixo, até 7 fragmentos seus sorteados para o dia, passando um de cada vez, com pausa) e Finanças › **Saldo e o mês**, **Contas a pagar** (com check), **Gastos do mês** (limites), **Registrar em Finanças** e **Reserva e investimentos**.


## Diário terapêutico (14/12)
- Página nova no grupo Palavras, com 7 partes em cartões numa linha: Jornadas, Diário emocional, Ferramentas, Minha evolução, Revisões, Arquivo pessoal e Privacidade.
- **20 jornadas** guiadas (Quem sou eu? com 16 capítulos; as outras 19 com 14), todas com o texto completo. Cada capítulo tem 6 etapas: Preparação, Contextualização, Investigação (perguntas uma de cada vez ou todas juntas), Exercício, Integração e Encerramento. No fim de cada jornada vem a Integração da jornada (síntese pessoal).
- Sessão: salva sozinha; dá para pular, voltar, pausar a jornada, “Salvar e sair”, rever e editar um capítulo concluído e fazer de novo (a rodada antiga fica guardada e aparece em Minha evolução). “Guardar um trecho como descoberta” a partir de qualquer resposta.
- Diário emocional: emoções (18, mais as suas), intensidade de 1 a 10, situação, pensamentos, reações, necessidades e observações, com data e hora. A reflexão diária tem 12 temas, uma pergunta por dia e “Outra pergunta”. Histórico com filtros, gráficos simples (com “ver em tabela”), editar e excluir.
- Ferramentas: Gatilhos, Padrões, Caixa de ferramentas emocionais, Inventário pessoal (9 categorias, com ordem) e Descobertas.
- Minha evolução: linha do tempo com filtros e “antes e agora” (rodadas de um capítulo ou reflexões do mesmo tema lado a lado).
- Revisões (todas opcionais): do dia, da semana, do mês e de cada jornada.
- Arquivo pessoal: busca em tudo o que foi escrito, filtros (tipo, período, dia, favoritos), leitura de cada registro e PDF feito no aparelho com os registros escolhidos.
- Privacidade: explica com honestidade como os registros são protegidos; “Exportar tudo em PDF” e “Apagar tudo” (pede para digitar APAGAR; vai para a Lixeira por 30 dias).
- Blocos na página inicial: **Um momento para você** (a pergunta do dia, sem mostrar respostas), **Continuar minha jornada** (só o nome, o capítulo e a etapa) e **Como estou agora** (check-in rápido que vira um registro do Diário emocional).
- Sem IA, sem diagnóstico, sem pontuação; nenhum dado de exemplo.
- Banco: migração `20261224000000_diario_terapeutico.sql` (3 tabelas com RLS). Na Lixeira, os itens do Diário aparecem só como “Registro do Diário”.

## Pilar Beleza (14/12)
- Beleza saiu de “em construção” e virou uma página com 5 partes em cartões numa linha: Áreas, Tarefas, Rotinas, Catálogo de cuidados e Produtos. A Visão geral mostra os cuidados de hoje, os próximos dias, os produtos perto de acabar, as áreas e os usos recentes.
- **Áreas** funcionam como os cômodos da Casa: criar (com sugestões quando não há nenhuma), editar, excluir (pergunta para qual área levar o que era dela) e mudar a ordem. Cada área tem a sua página com cuidados, tarefas e produtos.
- **Tarefas**: nome, área, cuidado (opcional), descrição, frequência, dias, horários (várias vezes no dia), duração, prioridade e observações. As que repetem usam o mesmo motor da Casa: a tarefa fica no catálogo e um único bloco na Rotina guarda o check, então aparecem no Calendário, na Rotina e no Dashboard sem duplicar. “Uma vez só” vira uma pendência (aparece em Pendências).
- **Rotinas de beleza**: sequências em ordem; cada etapa é um cuidado do catálogo (com os produtos dele) ou um passo solto, marcadas uma a uma. As atividades da Rotina com o pilar Beleza e as mini rotinas aparecem aqui como estão.
- **Catálogo de cuidados**: passo a passo com o produto de cada etapa escolhido da lista de Produtos (nunca digitado de novo) e a quantidade, outros produtos usados, tempo, fotos, anotações e Histórico e resultados. “Pôr numa rotina” e “Virar tarefa” usam o mesmo cuidado, sem copiar.
- **Produtos**: nome, marca, categoria, área, foto, preço, compra, loja, link, tamanho, status (quero comprar, em uso, pausado, finalizado, descartado), quantos usos rende, avaliação e observações. Página do produto com os usos, a média por semana, quanto dura uma embalagem, quando deve acabar (com “Como a conta é feita”), as embalagens (reposição guarda as anteriores), os últimos usos e onde ele é usado. Nada é estimado sem dados: sem usos suficientes aparece “sem previsão ainda”.
- Depois de marcar um cuidado (na Rotina, no Calendário, no início…), o app pergunta “Registrar o uso destes produtos?” com os produtos já marcados.
- Wishlist: os produtos “Quero comprar” aparecem numa seção Beleza, sem virar outro item; “Comprei” passa para Em uso e cria a embalagem.
- Blocos na página inicial: **Cuidados de hoje** e **Perto de acabar**.
- Banco: migração `20261225000000_beleza.sql` (7 tabelas com RLS, `routine_blocks.beauty_task_id` e 3 colunas em `tasks`).

## Beleza no formato da Casa e Montar a rotina (14/12)
- A Beleza foi refeita no mesmo jeito da Casa, com 3 partes: **Catálogo de áreas**, **Rotina de beleza** e **Produtos**. Saíram as partes separadas Áreas, Tarefas, Rotinas e Catálogo de cuidados.
- **Catálogo de áreas** (igual ao Catálogo de cômodos): áreas sugeridas (cabelo, rosto, corpo, unhas, maquiagem, sobrancelhas), Por área e Por frequência, situação de cada cuidado, Todos / Para fazer / Feitos. Cada cuidado tem área, prioridade, frequência, **quantas vezes na semana ou no mês**, horário ou período, dias, vezes no dia, tempo, os **produtos que uso** (escolhidos de Produtos) e o **passo a passo** (com o produto e a quantidade de cada passo). No fim de cada área, o que comprar ou repor dela.
- **Rotina de beleza** (igual à Rotina da casa): Diária, Semanal e Mensal com check, atrasados, e o Calendário.
- **Cada check conta um uso** dos produtos do cuidado, sozinho, sem pergunta; desmarcar tira o uso.
- **Produtos**: filtros por status, **Para comprar** (os perto de acabar e os “Quero comprar”: é a lista que a página Mercado vai usar), filtro por área, **Lista** ou **Por área**, busca e ordem. O link de onde comprar abre na página do produto.
- **Nova embalagem com preço** lança a compra em Finanças › Despesas variáveis (categoria Beleza). Excluir a embalagem tira a despesa também.
- **Montar a rotina** (Casa e Beleza): nova visualização na Rotina da casa e na Rotina de beleza. Semana (domingo a sábado) ou Mês (dias 1 a 31): arraste cada tarefa/cuidado para os dias (no celular: toque nele e depois em “+ pôr aqui”). O número diz quantas faltam; o × tira. Fica como rascunho até “Confirmar rotina”; “Desfazer mudanças” volta ao confirmado. As de todo dia têm uma chave para entrar ou sair da rotina. A rotina da casa que já existia aparece já encaixada.
- Casa: a tarefa ganhou “Quantas vezes na semana/no mês”.
- Blocos da página inicial: Cuidados de hoje (com os produtos de cada cuidado) e Perto de acabar.
- Banco: migração `20261226000000_beleza_como_casa.sql` (per_period em house_tasks e beauty_tasks; produtos e passos no cuidado; `beauty_tasks.area_id` → `room_id`; `beauty_packs.expense_id`).


## Revisão geral: barra padrão, Casa/Beleza, Diário e Poemas (15/12)
- **Barra padrão** nas páginas refeitas: abas de visualização com ícone + olho + botão principal roxo; botões de filtro com contagem + busca; filtros em pílula (`features/common/Toolbar.tsx`).
- **Casa e Beleza — rotina em camadas**: a Diária mostra o de todo dia; a Semanal, só semanais e mensais; a Mensal, só mensais. Em Montar a rotina › Mês, uma tarefa de N vezes no mês vira N cartões (“1 de 2”, “2 de 2”); encaixada toda, fica com ✓.
- **Calendário e Rotina principal**: as tarefas da Casa e os cuidados da Beleza ganham a etiqueta “Casa”/“Beleza”.
- **Catálogo de cômodos/áreas**: Por cômodo (A) com cabeçalho claro, ícone redondo, “N tarefas · N para hoje”, “+ tarefa” e a barrinha da semana; novas visões **Abas** (C) e **Seções** (D).
- **Produtos (Beleza)**: Cartões (foto, preço, loja/link, usos, barrinha até acabar), Lista, Por área e Tabela; status com contagem; Área e Ordem em pílula.
- **Diário**: Jornadas mais largas, “Continuar” e cartões coloridos (5 por linha) ou lista; Diário emocional com emoções coloridas, campos que abrem com “+”, mês em quadradinhos coloridos e filtros em pílula; Ferramentas em cartões e formulários em passos; Revisões em 4 cartões com chave “na Rotina” (diária 21:00, semanal domingo 20:00, mensal último dia 20:00) que cria a atividade na Rotina/Calendário; jornada concluída cria a pendência “Revisão da jornada …”; Minha evolução com linha do tempo por mês; Arquivo pessoal com Lista/Cartões/Linha do tempo e “Cuidar dos meus dados” (Exportar tudo e Apagar tudo).
- **Privacidade do Diário removida** (o link antigo leva ao Arquivo pessoal; o texto foi para o Guia).
- **Poemas**: Biblioteca com Capas, Lista, Tabela, Kanban (rascunho/pronto), Linha do tempo e Por etiqueta; Fragmentos em Mural de post-its, Lista, Kanban e Por etiqueta, com ✎ ☆ × em ícones; Coleções com Estante (livros em pé), Cartões, Lista e Tabela; Laboratório com temas na lateral (✓ por tentativa), exemplo ao lado de Repare/Dica e “Minhas tentativas deste tema”; Oficina com 4 números, marcas Repetições/Sílabas/**Rimas no fim do verso**, “Abrir rascunho ao lado” e **Salvar como versão**; Mapa da escrita com os 5 números ocupando a linha toda.
- Sem mudança no banco.

## Catálogo por frequência com 3 visualizações; Mercado e Alimentação (15/12)
- Catálogo de cômodos e de áreas: “Por cômodo/área” e “Por frequência” viraram botões de agrupar, lado a lado; os dois usam as 3 visualizações (Blocos, Abas, Seções). Tabela e Cards continuam no olho.
- Finanças ganhou a subpágina **Mercado** (em construção); Saúde ganhou **Alimentação** (em construção). “Mercado e cardápio” saiu (o link antigo abre o Mercado).

## Identidade Visual (15/12)
- Nova subpágina **Beleza › Identidade Visual** (`/pilares/beleza/identidade-visual`), com 8 partes numa barra em cima: Meu universo visual (Descoberta/Criação e busca geral), Jornada, Biblioteca estética, Laboratório, Meu estilo, Arquivo visual, Painéis e Minha evolução.
- **Jornada com 14 etapas** (pedido dela: mais de 7), com aprendizado antes, perguntas adaptativas, Não sei / Nenhuma dessas / escrever, Voltar / Pular / Próxima e respostas editáveis. Hipóteses sempre com Faz sentido / Editar / Não é.
- **Biblioteca**: 24 estilos, 43 termos, **estilos e termos novos criados por ela** (editar, arquivar, excluir), Atlas de cores com 10 lições e roda interativa, paletas com editor completo, comparação e PNG.
- **Laboratório** (combinações com variações, comparação e envio ao painel; 12 testes visuais), **Meu estilo** (Perfil, Atual, Desejado e comparação), **Arquivo visual** (importação, 5 visualizações, categorias ilimitadas, imagem guardada uma vez só, cores tiradas da imagem).
- **Painéis**: 6 modelos e 4 tamanhos; editor livre com mover, redimensionar, cortar, fundo, camadas, travar, duplicar, excluir, desfazer/refazer, zoom, seleção múltipla, alinhar e distribuir; versões com restaurar; status; PNG e PDF.
- **Minha evolução**: registros congelados de cada momento e comparação entre dois.
- **Blocos da página inicial**: Identidade Visual (Minha paleta, Referência do dia, Jornada visual, Uma hipótese sobre você, Meu painel); e as páginas recentes completas com 5 cada: Poemas (+ Verso do dia, Continuar escrevendo, Poema do dia, Minhas coleções), Diário (+ Minhas jornadas, Meu mês no Diário) e Beleza (+ Semana de beleza, Produtos favoritos, Quero comprar).
- Banco: migração `20261227000000_identidade_visual.sql` (10 tabelas `visual_*`, todas com RLS).

## Identidade Visual: botões, Início e Sobre mim, parte 1 (15/12)
- **Botões com cor** em toda a Identidade Visual: o comum é lilás com borda e letra roxa; o escolhido e as ações principais são roxo cheio com letra branca; as etapas da Jornada têm sempre a cor da etapa. Nenhum botão fica da cor do fundo.
- **Início sem o seletor Descoberta/Criação**: as duas partes aparecem uma embaixo da outra, “Descobrir do que eu gosto” e “Criar”.
- **Nova parte “Sobre mim”** (aprender a escolher), com 6 temas em 4 passos (Aprender, Testar, Praticar, Minhas conclusões). Nesta entrega funcionam **Minha coloração** e **Meu corpo**; Meu rosto, Escala e linhas, Provador e Meu guia pessoal aparecem como “Chega na próxima entrega”.
- **Minha coloração**: lição (temperatura, intensidade, profundidade, contraste e as 12 estações), foto do rosto, 5 perguntas rápidas, 6 testes de tecido com a foto dela no meio da cor, estação provável como hipótese (Faz sentido / Não é / Refazer), barras dos 3 eixos, paleta da estação (melhores cores, neutros, metais, maquiagem e cabelo), comparação com as paletas dela (continuar, começar, usar com cuidado), praticar cada cor com a foto e salvar como paleta só as que ela marcou, e conclusões escritas por ela.
- **Meu corpo**: lição dos 5 formatos com desenhos e de tronco/pernas, cintura, equilíbrio e 1/3–2/3; medidas com fita ou respostas olhando no espelho (fica só na conta dela); barras de proporção; formato como hipótese (Faz sentido / Mais ou menos / Não); 4 exercícios “qual equilibra mais e por quê” com o princípio revelado depois; conclusões.
- Sem SQL: tudo usa as tabelas `visual_answers`, `visual_traits` e `visual_palettes`.

## Meu Guarda-roupa; Identidade Visual no padrão do site (16/12)
- Nova subpágina **Beleza › Guarda-roupa** (`/pilares/beleza/guarda-roupa`), com 7 partes na régua de cima: Visão geral, Meu acervo, Looks, Calendário, Favoritos, Estatísticas e Organizar.
- **Acervo**: Grade e Lista, busca, contagem por categoria, filtros (mostrar, categoria, subcategoria, estado, cor, estilo, ocasião, estação, clima, etiqueta, material, onde fica) e ordem. Fotos pela câmera ou do aparelho, várias por peça: principal, ordem, cortar, girar, luz e contraste, trocar e excluir a foto sem excluir a peça.
- **Cadastrar**: Rápido (foto + categoria), Guiado (todos os campos; as cores são lidas do centro da foto e aparecem como sugestões para tocar) e Em lote (juntar fotos da mesma peça, aplicar campos às selecionadas ou a todas, salvar tudo com progresso; o que falhar fica na fila). Ficha completa com tudo opcional, histórico de uso, ajustes, campos próprios, looks da peça, duplicar e excluir.
- **Looks**: combinar a partir de uma peça, com sugestões por parte do look e o porquê (cor, estilo, ocasião, clima) e cuidados; editor livre (mover, tamanho, girar, frente/atrás, trocar peça), variações, planejar e registrar uso.
- **Calendário**: Mês, Semana e Dia; planejar, “Usei” (registra cada peça, sem duplicar), desfazer, repetir em outro dia e registrar uso à mão.
- **Favoritos**, **Estatísticas** (período, por categoria, cor e estado, mais e menos usadas, nunca usadas, looks mais usados, peças versáteis, descobertas) e **Organizar** (categorias, estados, cores, estampas, estilos, ocasiões, climas, etiquetas, materiais, estações, lugares e campos próprios; excluir pergunta para onde vão as peças).
- Blocos da página inicial: Look de hoje, Na lavanderia, Peça para redescobrir, Looks favoritos e Resumo do acervo.
- **Identidade Visual no padrão do site**: as partes de cima e os passos viraram a régua branca das outras páginas (a escolhida em roxo); os botões e chips seguem o padrão (branco com borda, escolhido em roxo); os blocos de Sobre mim, da Jornada e do roteiro agora são cartões brancos.
- Banco: migração `20261228000000_guarda_roupa.sql` (5 tabelas `wardrobe_*`, todas com RLS).


## Tudo mais conectado: Ligações em todo lugar, Diário integrado, Criar em blocos (16/12)
- **Identidade Visual › Criar** virou 6 blocos grandes e coloridos: Nova paleta, Novo painel, Nova combinação, Importar imagens, Registrar este momento e Escrever no Diário. O Guarda-roupa ganhou os mesmos blocos nos atalhos.
- **Pilares da vida** (página inicial): o lápis solto saiu; no lugar, o botão “✎ Editar descrições” no topo do bloco.
- **Ligações** em todas as páginas novas: referências, painéis, paletas e combinações da Identidade Visual, peças e looks do Guarda-roupa, poemas, produtos de beleza e registros do Diário (“Ligado a”). Dá para ligar a fragmentos e gastos também.
- **Diário integrado** (sai a regra de nada do Diário aparecer no resto): “Escrever no Diário” ao lado do “+ Ligar” em qualquer coisa (o registro fica “sobre” ela e ligado); as Descobertas mostram “Sobre: …”; tema novo de reflexão **Minha imagem** (13 temas); a Evolução da Identidade Visual mostra “Do Diário”; um registro pode **Virar poema**.
- **Guarda-roupa ↔ Identidade Visual**: o Laboratório sugere peças dela para cada parte da combinação e cria o look no Guarda-roupa; o look vira painel (“Mandar para um painel”); a ficha da peça diz se as cores estão na paleta da Coloração.
- **Guarda-roupa ↔ Wishlist**: estado novo “Quero comprar”; essas peças aparecem na Wishlist com “Comprei”.
- **Looks no Calendário principal**: quadro “Look do dia” na visão Dia e o look na Agenda de hoje, com a caixinha para desligar (lá ou no Calendário do Guarda-roupa).
- **Lançar como gasto**: na peça (aba Compra) e no produto de beleza, abre o gasto já preenchido em Finanças; ela confere e registra. Nunca é automático.
- **Inspiração → Arquivo visual**: “Mandar para o Arquivo visual” cria uma referência com o nome e o link (as inspirações têm links, não fotos; a imagem pode ser posta depois).
- **Explorar → Escolher o look**: num lugar com visita marcada, abre o Planejar look do Guarda-roupa no dia da visita; o look fica ligado ao lugar.
- Sem SQL.

## Mais integrações (16/12, parte 2)
- **M1** “Comprei” num desejo com preço (Wishlist, hobby, peça “Quero comprar”) oferece “Lançar como gasto”; a página do desejo comprado tem o botão.
- **M2** Visita com gasto: “Lançar como gasto”; depois mostra “lançado em Finanças”.
- **M3** Calendário (visão Dia): quadro “Como você estava” com a cor e o nome da emoção do dia (sem texto), com “Mostrar aqui” e caixinha no Diário emocional.
- **M4** Não feito: o app não tem busca geral (ver D188).
- **M5** Diário › Minha evolução: “Hábitos e emoções” (últimos 90 dias, sem interpretação).
- **M6/M7** “Escrever um poema sobre isto” nas Ligações e “Escrever a partir disto” nas inspirações.
- **M8/M9** Capa, pôster ou imagem → Arquivo visual; fotos de um lugar (e das visitas) → Arquivo visual.
- **M10** Depois do “Fui!”, “Que look você usou?” abre o Registrar uso no dia.
- **M11** Bloco “Conexões” na página inicial (começa desligado).
- **M12** Ligações em “Teia”.
- Sem SQL.

## Pilar Saúde e busca geral (17/12)
- Saúde pronta e amarela: visão geral, **Médicos**, **Treinos** e **Progresso** (Alimentação continua em construção; Mercado fica em Finanças).
- **Médicos**: 4 especialidades prontas + as suas (ícone e cor, editar, esconder); profissionais e clínicas com contato, WhatsApp, convênio, valor, nota e arquivos; consultas, exames, procedimentos e retornos com 7 situações, prazo, preparo, motivo, resultado, retorno, “repetir a cada X meses”, valores e arquivos; abas A fazer / Agendados / Realizados / Profissionais; mudar a situação na própria linha; “Lançar como gasto” ao realizar com valor pago.
- **Treinos**: Hoje, Semana (domingo a sábado, uma linha por modalidade: escolher a série de musculação, yoga, alongamento e postura de cada dia, com o foco), Séries, Exercícios (biblioteca com demonstração própria em GIF, vídeo ou foto, passo a passo, cuidados, adaptações e prescrição; “Sem demonstração” quando não há arquivo), Histórico e Evolução. Página grande e paginazinha para série e exercício.
- **Iniciar treino**: tela cheia com cronômetro, séries com repetições e carga, descanso automático com aviso sonoro, “Como fazer”, pular/voltar, resumo final; guarda o treino em andamento; marca o hábito ligado (uma vez só) e desmarca ao apagar.
- **Progresso**: registro de sábado (peso, medidas próprias, fotos por ângulo), comparar fotos lado a lado ou deslizando, gráficos por semana ou mês e a evolução dos treinos.
- Integrações: quadro “Saúde do dia” no Calendário (visão Dia); blocos da inicial Próximas consultas, Treinos de hoje e Progresso da semana; profissionais, consultas, treinos e exercícios nas Ligações.
- **Busca geral**: lupa no topo e Ctrl+K; procura em todo o app, inclusive no texto do Diário e dos Poemas, sem ligar para acentos.
- Correção: criar um exercício pela aba Exercícios não salvava (o mesmo jeito de escrever foi deixado seguro em Hobbies e Cômodos, que não tinham o problema na prática).
- Migração `20261229000000_saude.sql` (7 tabelas, coluna de origem nas marcas de hábito e o espaço de arquivos aceitando GIF, vídeo e PDF até 20 MB).

## Ajustes da Saúde (17/12)
- Visão geral da Saúde: os blocos agora ocupam a largura toda da página.
- Correção: no computador, as janelas laterais (ex.: “Novo exercício”) não rolavam com a roda do mouse quando o conteúdo passava da tela. Agora rolam em todo o app.
- **Séries**: criar uma série pede só nome, modalidade, foco e dias (o resto fica em “Mais detalhes”) e já abre a página dela. Na página: os dias em que repete no alto, os exercícios em primeiro plano, “Adicionar exercícios” com busca, filtros por modalidade e região, vários de uma vez e “Criar” na hora; séries × repetições, carga, tempo e descanso por exercício; subir, descer e tirar.
- Aba **Séries** por modalidade (Musculação A, B…, Yoga, Alongamento, Postura): cartões com os exercícios, os dias da semana para marcar e a linha “qual série em cada dia”.
- **Exercício**: “Pôr numa série”, “Fazer só este agora” (treino guiado de um exercício só) e o gráfico da evolução (carga máxima ou repetições por treino), além do histórico.
- **Médicos**: o olho das visualizações com Lista, Cartões, Tabela, Quadro (arrastar entre as situações) e Calendário.
- **Treinos na Rotina do dia** (Calendário › Dia): cada série do dia aparece com check e o botão “Iniciar”; marcar o check sem fazer o treino guiado já conta como feito (e marca o hábito ligado). O quadro “Saúde do dia” mostra só as consultas e treinos extras, para não repetir.
- Correção: o treino guiado aberto pelo Calendário às vezes começava antes de carregar os exercícios.

## Treinos e Progresso da Saúde (17/12)
- **Treinos** com duas réguas: à esquerda Hoje, Semana e Evolução; à direita Séries e Exercícios. A aba Hoje mostra só os treinos do dia (saíram “Treinar outra série hoje” e “Nova série para…”). O Histórico agora fica embaixo da Evolução.
- **Progresso** virou o geral da Saúde, também com duas réguas: Geral, Médicos, Alimentação e Treinos à esquerda; Registros, Fotos e Medidas (o registro de sábado) à direita; período Este mês, Últimos 3 meses ou Este ano.
- Geral: resumo de Médicos (feitos, a fazer, agendados, retornos perto e quanto foi pago), Alimentação (em construção), Treinos (feitos × planejados e semanas seguidas treinando) e Corpo (diferença de peso no período); “Check-ups em dia” por especialidade (pelo último realizado e o “repetir a cada X meses”); e a linha do tempo do que você fez.
- Médicos no Progresso: feitos por mês, gasto com saúde por mês, por especialidade e os check-ups.
- Correção: os gráficos da Evolução dos Treinos agora ficam lado a lado no computador.

## Pilar Estudos e menu com seções (20/12)
- **Estudos** pronto, com 7 páginas: Idiomas, Estudos Pessoais, Curiosidades, Países, Biblioteca, Fichário Geral e Calendário de Estudos. A visão geral mostra o que você está estudando agora, as sessões de hoje, as anotações recentes e o progresso de cada parte.
- Estrutura inicial criada sozinha na primeira visita (uma vez só, sem duplicar): Inglês, Espanhol, Italiano e Francês com o mapa de A1 a C2 (phrasal verbs só no Inglês; nos outros, “Verbos pronominais e locuções verbais”); as 11 categorias dos Estudos Pessoais; Curiosidades; os 193 países por continente, com as informações vazias para você preencher. Tópicos repetidos foram juntados.
- **Cada tópico é um caderno**: título, descrição, objetivo, caderno em blocos (texto, títulos, listas, checklist, citação, destaque, alternador, código, imagem, link e divisória; “/” escolhe o bloco, arrastar muda a ordem, “Nova página” cria um subtópico), materiais (links, arquivos, livros, vídeos…), status (Não iniciei, Já iniciei, Em andamento, Concluído, Revisado), os marcadores Estudei, Fiz exercícios e Revisei, datas, subtópicos com ordem e ligações.
- **Fichário**: o Fichário Geral junta as anotações de todos os cadernos (sem cópias), com divisórias, busca, filtros, ordem, Recentes e Favoritas. Idiomas, Pessoais, Curiosidades e Países têm o Fichário só deles na régua de cima.
- **Biblioteca de Estudos**: mostra os livros, filmes, séries e músicas ligados a um tópico; é a mesma Biblioteca de sempre, sem duplicar nada.
- **Calendário de Estudos**: mês, semana e dia; sessões de estudo com horário, duração, repetição e o check de feita. As sessões também aparecem no Calendário geral (tipo Estudo).
- O texto dos cadernos entra na busca geral; tópicos e áreas entram nas Ligações; o que for excluído vai para a Lixeira.
- **Menu**: Estudos e Espiritualidade continuam dentro de Pilares (com a setinha e as subpáginas) e agora também aparecem como seções próprias depois de Pilares. O nome da seção abre a página principal; a setinha esconde ou mostra. Em “Mudar a ordem” dá para mudar a ordem das partes do menu (Organização, Interesses, Palavras, Pilares, Estudos e Espiritualidade); o Sistema fica sempre no fim.
- Migração `20261230000000_estudos.sql` (4 tabelas e 2 colunas nos compromissos).

## Revisão geral — Etapa 1: navegação, busca, tabelas e filtros (20/12)
- **Páginas sem piscar**: os dados de todas as páginas vão sendo carregados com o aparelho parado, então abrir uma página não mostra mais o “vazio” antes do conteúdo. As páginas que carregam sob demanda (Diário, Beleza, Saúde, Estudos…) já ficam baixadas. Se uma página ainda estiver chegando, aparece logo o cabeçalho dela com uma linha fina de carregando, em vez da página anterior.
- **Busca geral**: o botão no topo virou uma barrinha discreta “Buscar · Ctrl K” (no celular, só a lupa), sempre à mão. Os resultados vêm por módulo (Páginas, Assistir, Biblioteca, Ouvir, Explorar, Saúde, Estudos, Beleza…), com botões para ver só um módulo, a quantidade de cada um e o tipo de cada resultado.
- **Agrupar nas tabelas**: o mesmo botão “Agrupar” em todas as tabelas de registros: as tabelas Notion (agora qualquer coluna com filtro também agrupa) e as tabelas de Finanças (gastos, entradas, despesas fixas), Poemas, Médicos, Produtos de beleza e Estudos. Grupos com a quantidade, setinha para abrir e recolher e “Recolher todos”. Filtros, busca e ordem continuam valendo.
- **Catálogo de cômodos e de Beleza**: além de “Por cômodo/área” e “Por frequência”, o novo “Cômodo e frequência” filtra pelos dois ao mesmo tempo.
- Correções rápidas da revisão: **Álbuns** entram no sorteio da página inicial (como opção própria e no Geral); a página de filme e série mostra a **sinopse só uma vez**; em Avaliações do Explorar, a parte **Itens e produtos** usa a mesma barra de busca de baixo (saiu a barra repetida).

## Revisão geral — Etapa 2, parte B: registro ao concluir (20/12)
- **Busca geral fixa**: a barrinha “Buscar · Ctrl K” agora fica parada no topo da tela, mesmo rolando a página.
- **Registro ao concluir**: ao criar ou editar um hábito, tarefa, atividade da rotina, cuidado de Beleza ou tarefa da Casa, ela escolhe o que quer guardar quando marcar como feito: comentário, uma coisa do app (o livro lido, o produto usado, o tópico estudado…), foto, cor (com o nome, ex.: o esmalte) e número (páginas, minutos…). O app sugere pelo nome (ex.: “Ler 1 capítulo” → livro, número de páginas e comentário; “Fazer a unha” → foto, cor e comentário).
- Ao marcar como feito, em qualquer lugar (página inicial, Hábitos, Pendências, Calendário, Beleza, Casa, página do item), abre “Feito! Quer registrar?”, com a coisa de sempre já escolhida (ou a do último registro). “Pular” marca sem registrar. Cada registro é independente: vários no mesmo dia, nada é sobrescrito.
- **Histórico de registros** na página grande (aba Registros): Dia (linha do tempo com fotos, cor, coisa ligada e comentário), Semana (7 colunas) e Mês (calendário com as fotos e as cores de cada dia); resumo com quantos registros, em quantos dias, o total do número, as cores usadas e as coisas ligadas (ex.: os livros lidos, com quantas vezes). “+ Registro” acrescenta um registro à mão; cada um edita e exclui.
- **Ligações de verdade**: hábitos, tarefas, atividades e compromissos entram nas Ligações (nos dois lados). Ligar um registro a um livro cria a ligação, e o hábito aparece na página do livro.
- Banco: tabela nova `check_records` (migração `20261231000000_registros.sql`).

## Revisão geral — Etapa 2, parte F1: início de Idiomas (20/12)
- **Idiomas** ganhou uma página inicial de verdade: resumo (estudando agora, concluídos, para revisar, sessões de hoje), “Seus idiomas” e um painel com “Continuar de onde parei”, “Sessões de hoje”, “Para revisar” (concluídos ainda não revisados) e “Anotações recentes”. O painel se personaliza como os outros (mostrar, esconder, ordem, tamanho).
- **Cartões dos idiomas** mais suaves: fundo claro com uma faixa fina na cor do idioma, o nível atual em destaque, os números (iniciados, concluídos, revisados) e o último estudo. O topo da página de cada idioma também ficou claro, com a faixa de cor.

## Revisão geral — Etapa 2, partes F2 e G: cadernos com seções (20/12)
- **Caderno dos Estudos**: a barra de seções (os chips que levam até cada título e o “+ Seção”) agora aparece em todos os tópicos, não só nos países. Botão **Tela cheia** deixa o caderno ocupando a tela toda, para escrever com calma (Esc ou “Sair da tela cheia” volta).
- **Notas com seções em todo o site**: as notas das páginas grandes (hábito, tarefa, atividade, compromisso, metas e projetos, tarefa da Casa, música, álbum, playlist) e as notas da saga ganharam seções, como os cadernos dos países: chips para trocar de seção, “+ Seção”, nome editável e lixeirinha. O texto que já existia vira a seção “Geral”; nada se perde e nada muda no banco.


## Revisão geral — Etapa 2, partes F3 e F4: menu com terceiro nível e “Ligar ou cadastrar” (20/12)
- **Menu**: Idiomas mostra os idiomas (com a bandeira), Estudos Pessoais e Curiosidades mostram as categorias e Países mostra os continentes. Começa fechado e abre sozinho quando você está na página; tocar abre direto o idioma, a categoria ou o continente. Espiritualidade ainda não tem conteúdo dentro das subpáginas (estão em construção); o terceiro nível entra quando elas tiverem.
- **Ligar**: a janela ganhou os chips de tipo com a quantidade (Tudo, Tópico de estudo, Livro…) e o **“+ Cadastrar novo”**: cria livro, filme, série, música, lugar, hobby, desejo ou inspiração com o nome buscado, já ligado, e abre a paginazinha para completar.

## Revisão geral — Etapa 2, partes F5, F6, F7 e G (notas): Estudos completos (20/12)
- **Biblioteca de Estudos**: os cartões mostram o status e o progresso (páginas lidas, episódios vistos) do item original; “Ligar ou cadastrar” cadastra na hora (livro, filme, série, música) quando o item ainda não existe.
- **Fichário em pilhas**: uma pilha por idioma, categoria ou continente, com o número de fichas e “Revisar” (concluídos ainda não revisados). Filtro “Para revisar”.
- **Acompanhamento**: horas desta semana, sequência de dias, média, concluídos, meta de horas por semana e gráfico das últimas 8 semanas (sessões feitas).
- **Materiais** em cartões.
- **Calendário de Estudos**: resumo do período (feitas, planejadas, horas), legenda das cores e as fichas para revisar.
- **Notas com seções** também em livro, filme, série e hobby (aba Notas nova).

## Revisão geral — Etapa 2, parte A: Look de hoje e Como você está (20/12)
- **Look de hoje** (Calendário, visão Dia): o look em destaque com “Usei” e “Trocar” ali mesmo; sem look, “Escolher um look” ou “Sortear um look”.
- **Como você está hoje?**: chips de emoção na cor de cada uma; tocar abre a janelinha já preenchida (intensidade 1 a 10) para confirmar; vai para o Diário emocional. Faixa com a emoção mais forte de cada dia da semana.
- O “Mostrar no Calendário” dos dois quadros foi para o menu ⋯.

## Revisão geral — Etapa 2, parte D: Jornada em ciclos e filtros do Guarda-roupa (20/12)
- Identidade Visual › Jornada: em cima, os ciclos. O ciclo em andamento mostra quantas etapas foram feitas (ciclo 1) ou revisitadas (ciclos seguintes) e as descobertas; “Concluir o ciclo” guarda um registro com as respostas, o perfil, os estilos e as paletas (aparece também em Minha evolução); “+ Começar novo ciclo” abre o próximo.
- “O que mudou desde o ciclo N”: as respostas guardadas naquele ciclo e as de agora, lado a lado, por etapa, mais as descobertas feitas depois.
- Descobertas: frases curtas com data, de cada ciclo.
- Etapas suas: “Criar uma etapa minha” na lateral (nome e perguntas, uma por linha); dá para editar ou tirar. As respostas ficam guardadas mesmo se a etapa sair.
- Cada resposta mudada em outro dia guarda a anterior com a data (“Mudou 1 vez” em Respostas anteriores).
- Guarda-roupa › Meu acervo: os filtros ficam numa linha só (Mostrar, Filtros, Ordem); “Filtros” abre os outros (estado, cor, estampa…), e os escolhidos aparecem como chips com × na linha.

## Revisão geral — Etapa 2, parte E: Interesses no padrão do livro (20/12)
- Filmes e séries: o topo da página grande agora é igual ao do livro (pôster grande, ano, temporadas ou duração, onde assistir, estrelas, Status, “Vi o T1 E2 ✓” com a barra dos episódios, Minha avaliação, Franquia, Editar e a estrela). Status e nota saíram da coluna “Detalhes” (continuam na paginazinha).
- Hobbies: o mesmo topo, com a última vez, o tempo do mês, desde quando, as fotos, o Status e “Registrar o que fiz”.
- Inspirações: o mesmo topo, com “Abrir” o primeiro link, e abas Links, Subcategorias, Notas (com seções) e Ligações.
- Músicas, álbuns e playlists já tinham esse topo; agora ele é um componente só (`ShelfHero`).

## Revisão geral — Etapa 2, parte C: página do lugar em abas (20/12)
- Abas Resumo, Cardápio, Itens desejados, Visitas e avaliações, Planejamento e Ligações; a aba fica no endereço (voltar e recarregar continuam nela). Os links antigos (`aba=avaliacao`) abrem Visitas e avaliações.
- Cardápio de folhear: setas, miniaturas, ampliar, mudar a ordem, trocar, tirar, + fotos e tela cheia.
- Itens desejados por tipo (comida, bebida, produto, experiência), com link; “Virar avaliação” abre o mesmo item como “Já experimentei”, sem cópia.
- Migração `20270101000000_itens_do_lugar.sql`: colunas `kind` e `url` em `place_items`.

## Revisão geral — Etapas 3, 4 e 5: ligações, leitura, paletas e Ocorrências (21/12)
- **Ligações em seções**: um cartão por tipo (música com capa e ▶, livro em pé, lugar com foto, poema com o começo, gasto com valor), filtro por tipo, ligações automáticas com etiqueta verde, ligar várias de uma vez, editar o motivo e o comentário. Faixas com nome no Resumo (“Trilha que lembra”, “Para ouvir junto”, “Vi, li ou ouvi lá”) e “Gastei aqui”.
- **Gêneros ↔ Ouvir**: “Música que lembra” com músicas e álbuns de verdade; os nomes antigos viram ligação sozinhos; os outros, “Cadastrar no Ouvir”. Música e álbum mostram os gêneros.
- **Visita → Finanças**: o gasto da visita vai direto para Finanças e o lugar lê de lá; aviso para as visitas antigas com gasto fora de Finanças.
- **Planejamentos** na Visão geral de Finanças: orçamento dos lugares × realizado, compras planejadas do mês (Wishlist “Quero comprar em” e itens de lugar “Planejar compra”), metas de dinheiro e a sobra prevista.
- **Metas** medidas por uma reserva ou um investimento.
- **Livros**: Onde ler e ouvir (versões, Kindle, audiobook, PDF, playlist), botões no topo, filtro “Tenho”; Diário de leitura em entradas separadas (sentimentos, gostei/não gostei, reflexões, trechos, fotos), com linha do tempo e cartões; “Lidos por ano” com as barras dos meses e “Sem data”.
- **Paleta à mão**: editor cor por cor com prévia, Antes/Depois/Lado a lado, aviso de contraste, Salvar e Salvar e usar.
- **Saúde › Ocorrências** (subpágina nova): situações com campos próprios, episódios com remédios (tempo, efeito, troca e gasto em Finanças), evolução, consultas e exames, Comparar, “Da última vez”, Resumo para o médico (PDF) e aviso de sinais de alerta.
- Migração `20270102000000_ligacoes_leitura_ocorrencias.sql`: colunas novas em `books`, `wishlist_items.planned_for`, `place_items.planned_for` e as tabelas `reading_entries`, `health_situations` e `health_episodes`.

## Estudos por dentro, caderno com páginas e ícone dos hobbies (21/12)
- Caderno: páginas (abas com renomear, mudar a ordem e apagar), seções por página, tela cheia e dois jeitos de ver para todos os cadernos: Folha solta (folha quase branca com sombra) e Página limpa (como no Notion).
- Tabela no caderno (“/tabela”): colunas de texto, número, data, caixinha e etiqueta; ordenar, mover e apagar colunas; arrastar e apagar linhas.
- Página do tópico nova: topo curto (status, marcadores, “Do que se trata”, “Meu objetivo”), Anterior/Próximo nos subtópicos, caderno como parte principal e subtópicos arrastáveis ao lado; Renomear e Excluir em “Mais opções”.
- Idiomas: “+” pequeno para novo idioma, Mapa de estudos por nível (abas A1–C2) e Acompanhamento com linhas por idioma ou nível.
- Pessoais, Curiosidades e Países: categorias em cartões iguais, Materiais e Fichário como botões, tópicos em cartões com subtópicos, Acompanhamento por partes e ordem por arrastar em tudo.
- Biblioteca de Estudos: visualizações Galeria, Estante por tópico, Lista, Tabela e Por área.
- Hobbies: ícone em GIF ou PNG (ou link) com cor de fundo no lugar da capa; a capa vira uma faixa na página. Migração `20270103000000_icone_dos_hobbies.sql`.
- Padrão novo: paginazinha com os dados em pílulas de duas colunas; janelas de criar e editar em seções (Hobby, Categoria e Idioma).
- Corrigido: “amanhã” aparecendo em coisas feitas hoje à noite.
- Corrigido: dar nome à página quando o caderno tem uma página só (continuava “Página 1”).

## Caderno com páginas no meio do texto, Países em continentes e Fichário em pasta (21/12)
- Caderno: o bloco “Página” (“/pagina”) cria uma página nova do caderno, com aba em cima, logo depois da página atual. “Virar subtópico” (no bloco ou nas opções da página) transforma a página num subtópico com o mesmo conteúdo, com Desfazer. “+ Página” já pede o nome; a aba aberta tem o lapisinho para renomear. As abas das páginas ficam numa linha própria, em cima da folha.
- Países (opção 2A): cartões de continente com bandeirinhas, contagem e barrinha de progresso; dentro, os países em blocos com bandeira, capital e status. Página do país: as informações em cartõezinhos no topo e cada seção vira uma página do caderno (os cadernos antigos passam sozinhos, sem perder nada).
- Fichário (opção 3B, pasta com divisórias): abas coloridas por área do lado, lista de fichas no meio e a ficha aberta à direita, com “Marcar como revisada” e “Abrir o caderno”. As pilhas saíram; “Para revisar N” filtra.
- Os botões Materiais e Fichário das áreas agora abrem páginas próprias, já filtradas pelo idioma, categoria ou continente. Página nova: Materiais (Estudos › Materiais).

## Fichário e Materiais de cada parte e blocos do lado sem caixa (21/12)
- Os botões Materiais e Fichário de um idioma, categoria, continente ou área abrem uma página só daquela parte (“Fichário de Inglês”, “Materiais de Idiomas”…), com “Voltar para…” e sem as outras áreas. O Fichário Geral e os Materiais de tudo continuam em Estudos.
- Página do tópico (opção 4A): Subtópicos, Materiais, Datas e Da Biblioteca e ligações sem moldura, com o título pequeno, uma linha fina em cima, o número e o “+” no canto.

## Baixar em PDF ou Word (21/12)
- Botão “Baixar” no Caderno (a página aberta, o caderno todo ou o tópico com os subtópicos) e no Fichário (tudo, a divisória aberta ou a ficha aberta), em PDF ou Word (.docx, que também abre no Google Docs). Feito no aparelho, sem enviar nada.

## Botões Materiais e Fichário mais bonitos (21/12)
- Nas páginas de Idiomas, Pessoais, Curiosidades e Países, os botões viraram pílulas discretas ao lado das abas, com ícone redondo (rosa em Materiais, azul em Fichário) e o número ao lado (opção 8B da prévia).

## Menu de Estudos e ficha editável (21/12)
- Dentro de Estudos, o menu lateral vira o menu de Estudos, no mesmo estilo do menu principal: Fichário, Materiais, Biblioteca e Calendário em cima; depois cada área como uma parte, com os idiomas/categorias/continentes, os tópicos (por nível nos idiomas) e os subtópicos em vários níveis, cada um com a sua setinha. O tópico aberto fica marcado. “Menu geral” volta ao menu de sempre (e lá “Abrir o menu de Estudos” traz de volta). Vale no computador, no tablet (menu expandido) e no menu do celular.
- Fichário: a ficha aberta agora é o próprio caderno do tópico, editável ali mesmo (com as abas das páginas); “Voltar para Estudos” em cima.
- Correção: no celular, o texto da ficha aberta aparecia com altura zero.

## Caderno em página inteira e modo leitura (21/12)
- Caderno em página inteira, como no Notion: “Página inteira” no caderno do tópico abre uma página própria (`/pilares/estudos/caderno/…`), com a árvore das páginas do lado e a página grande no meio (ícone, nome grande, caminho em cima, páginas de dentro listadas). No celular, a árvore abre no botão “Páginas”. “Voltar para …” volta ao tópico. A página aberta fica no endereço.
- Páginas dentro de páginas (até 4 níveis): “+” ao lado de cada página na árvore, “Nova página dentro desta” nas opções, “Pôr dentro da página de cima” e “Tirar de dentro”; arrastar uma página para cima de outra põe dentro dela (na beirada de cima, põe antes). Mudar de ordem leva junto as páginas de dentro; apagar ou virar subtópico sobe as de dentro um nível. Uma página criada no meio do texto (“/pagina”) já nasce dentro da página onde está.
- Modo leitura: o botão “Ler” (no caderno do tópico, na página inteira e na ficha do Fichário) mostra só a página, grande, numa folha. Setas (e as teclas ← →), as pílulas das páginas embaixo, arrastar para o lado no celular; Esc ou “Sair da leitura” fecha.
- O antigo “Tela cheia” do caderno deu lugar à “Página inteira”.

## Sobre mim, parte 2 (21/12)
- **Meu rosto:** os 6 formatos com desenhos e o que conversam (decote, brincos, óculos, cabelo); teste com a foto (contorno por cima, com tamanho e altura) e 3 perguntas; hipótese com dicas; 3 exercícios (brinco, óculos, decote); conclusões.
- **Escala e linhas:** escala (delicada, média, marcante) por altura, pulso e traços; linhas (retas, curvas, mistas) pelo rosto e pelos ombros; dicas de estampa e acessório; 3 exercícios (tamanho de estampa, colar e tipo de estampa); conclusões. A altura vem do Meu corpo quando existe.
- **Provador:** roteiro de 7 perguntas com dicas das conclusões dela, conta “a favor”, decisão (Comprar / usar, Pensar mais, Deixar) com anotação e foto opcionais; “Minhas decisões” com filtro, Rever e excluir.
- **Meu guia pessoal:** junta o que ela confirmou e as regras de cada tema, mais o resumo do Provador; baixa em PDF ou Word.
- Sem SQL: tudo fica nas tabelas que já existem (respostas e conclusões da Identidade Visual).


## Menu e guiazinho (21/12)
- Menu principal: saíram as seções Estudos e Espiritualidade lá de baixo; as duas ficam só dentro de Pilares. Saiu também o botão “Abrir o menu de Estudos” do menu principal.
- O botão “Abrir o menu de Estudos” agora fica ao lado do título das páginas de Estudos e da página de cada tópico (aparece quando o menu de Estudos está fechado, recolhido ou no celular).
- Menu de Estudos: cada categoria, idioma e continente tem o seu ícone redondo, igual às páginas (emoji, bandeira ou ícone do desenho).
- Guiazinho em todas as páginas: no topo, acima do título, o caminho até a página (Início › pilar ou grupo › página-mãe), com links.

## Fichário, Materiais e Biblioteca com divisórias (21/12)
- As três viraram páginas largas, em tela inteira (no jeito da página inteira do caderno), com as divisórias do lado: área › idioma, categoria ou continente › nível › tópico › subtópico, com setinhas.
- Cada divisória é a página daquela parte (“Fichário de Inglês”, “Materiais de Idiomas”, “Biblioteca de Países”), com o caminho em cima levando de volta a cada degrau. No menu de Estudos, Fichário Geral, Materiais e Biblioteca ganharam setinha com as áreas e os idiomas, categorias e continentes.
- O Fichário mostra todos os tópicos, até os sem anotação (mais apagadinhos), e os subtópicos na árvore. A ficha abre numa página larga, editável, com “Caderno em página inteira” e “Baixar esta ficha”.
- Arrastar a beirada muda a largura das divisórias e da ficha (fica guardado no aparelho; dois cliques voltam ao normal).

## Caderno novo (21/12)
- Saiu o modo leitura (botão Ler). No lugar: **Folhear** — o caderno folha por folha, com setas, teclas ← →, miniaturas embaixo e arrastar no celular, e dá para escrever na folha.
- **Aparência** de cada caderno: letra (Manrope, Spectral, Cormorant), tamanho P/M/G, papel (liso, pautado, quadriculado, pontilhado, Cornell, sem papel), cor do papel e cor de destaque, com o círculo de qualquer cor. “Usar em todos os cadernos” vira o padrão. O jeito de ver (Folha solta ou Página limpa) foi para dentro da Aparência.
- **Largura** da página inteira num botão discreto (↔): Estreita, Larga ou Inteira; ou arrastando a beirada da folha.
- **Cores no texto**: selecionar um trecho mostra a bolha com negrito, itálico, sublinhado, riscado, cor do texto e marca-texto (com o círculo de qualquer cor). Ctrl+B/I/U.
- **Colunas**: “/2 colunas” e “/3 colunas”, com o meio de arrastar; no celular ficam uma embaixo da outra. No PDF e no Word as colunas saem uma depois da outra.
- **Tabela**: a coluna de etiqueta virou **Cápsulas**, como no Notion (escolher ou criar a opção; lápis pequeno ao passar o mouse para mudar nome e cor ou apagar). **Filtrar** e **Agrupar** por coluna, guardados na tabela.
- **Menu**: arrastar a beirada do menu deixa ele mais largo ou mais estreito (e a página ao contrário); fica guardado no aparelho.

## Ícones, Calendário de Estudos e larguras de arrastar (21/12)
- **Ícones em Estudos**: cada tópico e subtópico pode ter o seu emoji (clicar no ícone ao lado do título); aparece no menu de Estudos, nos cartões, no Fichário e no Caderno. Os países mostram a bandeira e os continentes o contorno de cada um.
- **Calendário de Estudos** com as mesmas visualizações do Calendário geral (mês, semana, dia, lista do mês, semana em horas, linha do tempo, agenda, ano, roda da Lua, contagem, lista e tabela), só com o que é de estudo. Em cima, o resumo (feitas, planejadas, horas, cores e fichas para revisar). Clicar numa sessão abre a ficha dela.
- **Larguras de arrastar** (computador): a beirada de cada página (guardada por página), os quadros do dia no Calendário e as colunas de todas as tabelas (guardadas com a tabela). Dois cliques voltam ao tamanho de sempre. Já tinham: o menu, as divisórias e a folha do Fichário, o caderno e os blocos da página principal e das páginas.

## Ajustes de Estudos e larguras (21/12, noite)
- **Bandeiras no Windows**: o Windows mostrava duas letras (GB, BR…) no lugar das bandeiras. Agora o app traz uma fonte só de bandeiras, e elas aparecem em todo lugar (idiomas, países dentro dos continentes, cartões).
- **Ícones que faltavam**: os níveis dos idiomas (A1, A2…) e as subcategorias ganharam ícone no menu de Estudos e nas divisórias.
- **Fichário**: a folha da ficha tem o botão de largura (↔ Estreita, Larga ou Inteira), igual ao caderno em página inteira.
- **Materiais e Biblioteca**: só a página geral e as páginas por categoria (Idiomas, Estudos Pessoais, Curiosidades, Países e o que tem dentro), sem descer até cada tópico.
- **Países**: tirado o filtro de continente (os cartões já levam a cada um); dentro de um continente, o título dele fica em cima e a busca procura só nele.
- **Botões só com ícone**: Materiais e Fichário (com o número numa bolinha) e “Abrir o menu de Estudos” (o livro).
- **Calendário de Estudos**: na visão Diária, só o Resumo e os Hábitos (sem look, saúde e emoções).
- **Larguras**: as colunas da tabela do caderno também mudam arrastando; a beirada da página vale também para a Caixa de entrada, a página principal e as outras com largura própria; e aparece no tablet.

## Cofre e Materiais/Biblioteca como páginas comuns (21/12, noite)
- **Cofre** (Sistema › Cofre): guarda os seus acessos (nome, link, login, senha, categoria, ícone e observações) com criptografia feita no aparelho. Abre com a senha do VIDARI; mostrar ou copiar uma senha pede a senha de novo (conferida no Supabase e pela criptografia). Senhas escondidas (••••), a mostrada some em 20 s, a cópia é apagada em 30 s, e o cofre fecha sozinho ao sair da página, ao trocar de aba ou depois de 5 minutos parado. Categorias editáveis, busca, filtro, gerador de senha forte e chave de recuperação (para quando a senha mudar). Excluir apaga de vez. Não aparece no menu, na busca, nos blocos, nas notificações nem na Lixeira. **Precisa da migração `20270104000000_cofre.sql`.**
- **Materiais e Biblioteca de Estudos** voltaram a ser páginas comuns do app (sem as divisórias do lado): no topo, “Parte: Todas / Idiomas / Inglês / Inglês A1…”.

## Sistema em subpáginas, Configurações novas, Guia com busca e correção do Cofre (21/12, madrugada)
- **Cofre**: a aba pedia “tentar de novo” porque a migração do Cofre não dava a permissão de uso das tabelas para quem está logado (as políticas RLS estavam certas). Migração `20270105000000_cofre_permissoes.sql` (só os dois `grant … to authenticated`); validada no Postgres local (antes: “permission denied”; depois: lê; visitante continua bloqueado).
- **Sistema** virou página com 5 subpáginas (como Casa e os pilares): Aparência (/sistema/aparencia), Configurações, Lixeira, Guia e Cofre. A página Sistema mostra os cartões; o menu mostra as subpáginas embaixo de Sistema (o Cofre fica fora do menu lateral, como pedido no Cofre). A aba Ajuda saiu: as perguntas viraram “Perguntas frequentes” no Guia (respostas atualizadas). Endereços antigos (?aba=…, /configuracoes, /guia, /cofre, /ajuda) levam para a subpágina certa.
- **Aparência**: “Criar minha própria paleta” em destaque; “Da foto” e “Com as cores atuais” pequenos. No editor: “Redefinir” em cada cor (volta à original) e “Restaurar a original”. Página por página: “Uma página” ou “Várias páginas” (caixinhas por área, lista das selecionadas, Cancelar a seleção, Editar a aparência delas); o Salvar grava em todas as escolhidas, sem mexer na geral.
- **Configurações** numa página só: Idioma e região (idioma, país, fuso e moeda fixos, explicados) com três escolhas que valem no app todo e ficam na conta: horário 24 h/12 h, primeiro dia da semana (domingo/segunda: calendários, semanas da rotina, hábitos e resumos), data com números ou com o mês escrito. Conta e sessão (e-mail, quando entrou, sair), Conexão e sincronização (Supabase, tudo salvo / mudanças esperando; sem chaves), Medir lentidão, exemplos (modo local) e Sobre.
- **Guia**: busca em todos os tópicos e perguntas (sem acento), índice por área na ordem do menu (Começo, Organização, Interesses, Palavras, pilares, Sistema, Perguntas frequentes), exemplos de uso e “Abrir …” em cada tópico. Tópicos novos: Sistema, Configurações, Lixeira, Cofre e Espiritualidade.
- Testes: unitários das preferências (12 h, segunda, data escrita); e2e das subpáginas e endereços antigos, Guia, Configurações, Redefinir/Restaurar e várias páginas.
- Menu de Estudos: o nome “Estudos” no topo do menu dele ficou do mesmo tamanho dos outros nomes do menu (antes era um título grande).

## Estudos: barra igual, página do continente, materiais por tipo e galeria de ícones (22/12)
- Sistema publicado e Cofre corrigido (ela rodou o SQL de permissão: Success).
- **Barra de cima igual** em Idiomas, Estudos Pessoais, Curiosidades e Países (e dentro de uma categoria ou idioma): Buscar e Status antes dos botões de Fichário e Materiais. Com busca ou status, aparecem os tópicos encontrados (em Idiomas, também os idiomas).
- **Página de cada continente**: a setinha (←) no lugar de “← Todos os continentes”, a busca e o Status na linha de cima, os países e, embaixo, “Sobre {continente}”: status, marcadores, caderno e materiais do continente (tópico “Sobre o continente”, que não conta como país).
- **Materiais por tipo**: link de playlist, link de vídeo, e-book (novo), PDF, apostila, documentário, aula, link e outros; a página Materiais tem filtro por tipo com as quantidades e a lista em grupos. Migração `20270106000000_materiais_ebook.sql` (só a regra do tipo; validada no Postgres local).
- **Ícones nos tópicos** de Pessoais e Curiosidades (e nos de busca), com o da categoria clarinho quando não tem. **Galeria de ícones**: “Minhas imagens” em todos os seletores de ícone (Estudos, páginas e categorias, Finanças, Hobbies); a imagem enviada fica guardada para usar de novo.
- Testes: `e2e/estudos-2212.spec.ts` (barra, continente, e-book e grupos, galeria) nos 3 tamanhos.

## Sistema no menu, sem Guia, barras mais enxutas e filtros de Estudos (22/12)
- **Sistema** virou só uma categoria do menu (com título, como Organização): Aparência, Configurações, Lixeira e **Cofre** (agora no menu). Sem a página de cartões. `/sistema` e os endereços antigos levam para a página certa.
- **Guia** saiu (ela não achou útil); `/guia`, `/ajuda` e `/sistema/guia` levam para Configurações. O texto de proteção do Diário foi para o Arquivo pessoal.
- **Busca ao lado do olho** (sempre visível, mesmo sem itens): Calendário (e Calendário de Estudos), Casa, Rotina da casa e de beleza, Explorar, Filmes, Séries, Livros e Avaliações.
- **Hábitos**: a busca fica na linha da data (Diária, Semanal, Mensal).
- **Calendário**: Mini rotinas só com o ícone e Novo só com o +; o nome aparece ao passar o mouse.
- **Avaliações**: as duas réguas (Escritas/Para escrever e Lista/Tabela/…) lado a lado, com a busca e o olho na mesma linha; os filtros embaixo.
- **Guarda-roupa**: sem o botão “Guiado” no acervo (o Cadastrar peça já tem a opção).
- **Materiais e Biblioteca de Estudos**: o seletor “Parte” virou três: Categoria, Tópico e Subtópico. Na Biblioteca, busca, tipo, favoritos e a contagem subiram para a mesma linha.
- **Caderno do continente**: leva o nome do continente (os criados como “Sobre o continente” são renomeados sozinhos).

## Ocorrências: acompanhar o dia a dia + Fichário e caderno (22/12)
- **Ocorrências de saúde** (prévia aprovada): sem episódio aberto, “Está acontecendo de novo” começa um hoje (e “Registrar um episódio passado” abre a janela de sempre). Com episódio aberto, o topo da situação vira o acompanhamento: registrar o dia (intensidade 0–10, comparado ao dia anterior, se começou/trocou/parou remédio ou outro tratamento, com os remédios do episódio e da última vez para escolher, e um texto), a comparação automática com a última vez no mesmo dia do episódio (mais rápido, parecido, mais devagar; e o que ajudou), a curva da intensidade (agora × última vez), a linha do tempo dos dias (corrigir e tirar) e “Acabou”. Um registro por dia: salvar de novo no mesmo dia atualiza. “Comecei” um remédio novo entra na lista do episódio; “Parei” marca o fim dele.
- **Comparar** já funciona com 1 episódio e ganhou: intensidade do começo ao último registro, ritmo (queda por dia), dias registrados e as mudanças.
- **Fichário**: o menu das divisórias fica preso no topo ao rolar (sem o buraco branco em cima).
- **Caderno em página inteira**: a coluna das páginas do lado alarga e estreita arrastando a beirada; o Voltar volta de verdade (antes abria a página do tópico de novo e o Voltar dela caía na página inteira).
- Sem SQL novo (os campos novos ficam no JSON da evolução).
- Testes: `e2e/ocorrencias-dia.spec.ts` e as contas novas em `src/domain/occurrences.test.ts`.

## Prévia de 22/12 (parte 2), primeira leva: Ocorrências, Finanças, paletas, Hábitos, Fichário e Acompanhamento (22/12)
- **Ocorrências**: os episódios viraram cartões (data grande, em andamento/quantos dias, mini curva da intensidade, o que ajudou, gasto e alerta). Tocar abre a **paginazinha** do episódio (não mais a janela de editar); “Abrir página” leva para a **página grande** (registrar o dia se estiver em andamento, ou a curva e o dia a dia; remédios, resumo e ligações), com **Editar** e **Acabou** como botões. As ligações para um episódio também abrem a paginazinha.
- **Comparar**: as curvas de todos os escolhidos num gráfico só (dia 1 com dia 1) e um cartão por episódio, com a marquinha verde do melhor (mais curto, caiu mais rápido, menor gasto). A tabela continua lá, no botão “Tabela” (fica guardado).
- **Resumo para o médico** com cara de documento: título, data, quatro números (episódios, duração média, intensidade média no início, tempo entre um e outro), a linha do tempo dos episódios e cada episódio com a data à esquerda.
- **Despesas variáveis e fixas**: a primeira visualização agora é o **Painel do mês** (as outras continuam no olho). Variáveis: Gastei no mês, Ainda posso gastar (pelo limite do mês ou a soma dos limites das categorias), Por dia até o fim do mês, Hoje; **anotar um gasto** sem abrir janela (valor, o quê, categoria, Salvar); a tabela **por categoria** (Gastei, Limite, barra, Ainda posso com ok/perto/acima; sem limite, só o gasto) e os gastos do mês por dia. Fixas: Contas do mês, Já paguei, Falta pagar, Próximo vencimento; as contas em Atrasadas, Próximos e Pagas com **✓ Paguei** (tocar em “paga” desfaz) e a tabela por categoria (quanto já foi pago).
- **Aparência › Paletas**: ★ para favoritar e lixeira em todas. As prontas não são apagadas: a lixeira só esconde (filtro “Escondidas” traz de volta pelo olho). Filtros Favoritas e Escondidas. As suas paletas favoritas vêm primeiro.
- **Hábitos › Semanal** mais delicada: bolinhas no lugar dos quadrados, pontinho no dia que não é do hábito, linhas finas, o dia de hoje com um fundo leve, o total num anel e o lápis só ao passar o mouse.
- **Fichário**: cada ficha com o ícone do tópico (a bandeira no caso dos idiomas e países) na cor dele.
- **Acompanhamento de Estudos**: os quatro números com ícones e as linhas viraram cartões com ícone grande e a barra colorida.
- Sem SQL novo (favoritas/escondidas e a escolha da comparação ficam nas preferências).
- Testes: `e2e/financas.spec.ts` (painel das fixas e das variáveis, anotar rápido), `e2e/revisao-2112.spec.ts` (paginazinha, Editar e página grande do episódio) e os de paletas atualizados.

## Gêneros com duas subpáginas (22/12)
- No menu, **Gêneros** ganhou **Filmes, Séries e Livros** e **Músicas**. Cada subpágina mostra só os gêneros dela, com as visualizações, o olho, a busca, os favoritos e o “+ Gênero”.
- A página **Gêneros** virou a visão geral das duas: quantos gêneros e subgêneros, os **mais vistos e lidos** e os **mais ouvidos** (tocar abre a paginazinha do gênero), os favoritos e “Abrir ›” para cada subpágina. Sem gêneros, a lista pronta continua lá.
- Testes: `e2e/assistir-generos.spec.ts` (visão geral e subpáginas) e os que abriam `/generos` foram para a subpágina certa.

## Abrir as coisas, janelas de cadastrar e Montar a rotina (22/12)
- **Ao tocar, abrir:** no olho de cada página dá para escolher **Paginazinha** (o normal), **Página lateral** ou **Página grande**. A paginazinha ganhou o botão **Lateral**; a lateral tem o botão de ir para a página grande. **Editar**, com a lateral aberta, abre ao lado.
- **Guarda-roupa** (peças e looks) e **Identidade Visual** (paletas, referências e painéis) agora abrem para ver, com **Editar** — antes abriam direto a tela de editar.
- **Janelas de cadastrar:** todas ganharam a faixa de cima com a cor e o ícone da página. **Novo lugar** e **Novo episódio** foram reorganizados (o essencial em cima, o resto em “Mais detalhes”). Nas principais (lugar, episódio, hábito, desejo, meta, projeto, compromisso, música) há **Criar e abrir** e **+ outro depois** (a janela fica aberta e limpa); em livro, filme/série, hobby, entrada e conta, o **+ outro depois**.
- **Montar a rotina** no **Calendário de Estudos**: à esquerda os tópicos “estudando agora” (Já iniciei ou Em andamento), cada um com vezes na semana, duração e horário; arrasta para os dias e **Confirmar rotina** cria as sessões de estudo que se repetem.
- **Montar a rotina** no **Calendário geral**: Rotina, Casa, Beleza, Estudos e Treinos juntos, cada um na cor da página, com filtro em cima e a faixa “Todo dia”. Confirmar muda também na página de origem.
- Testes: `e2e/abrir.spec.ts`, `e2e/montar-rotina.spec.ts`, `src/domain/study-plan.test.ts`; ajustados os que preenchiam campos que foram para “Mais detalhes”.

## Finanças com painéis, Wishlist nova, tudo abre para ver e cartões das subpáginas (22/12)
- Prévia aprovada: https://claude.ai/artifact/9WSzbrmWX7phoeixbAtrqv
- Finanças › Visão geral: no lugar da faixa de 8 números, o painel do mês — saldo disponível hoje, entrou, saiu (fixas · variáveis) e guardado; “Ainda posso gastar este mês” com quanto dá por dia; “Para onde foi” por categoria (fixas e variáveis); “Vence nos próximos dias” com “Paguei”/“Recebi” e a reserva perto da meta.
- Entradas: “Painel do mês” como primeira visualização (recebido, falta receber, previsto, comparado ao mês passado; de onde veio; a receber com “Recebi”; recebidas).
- Investimentos: valor atual, total aportado, rendeu (%) e aportes no mês. Reserva: na reserva, meta (≈ quantos meses dos seus gastos, quando há 3 meses de registro), falta (com R$ 500/mês) e guardado no mês.
- Entradas, contas fixas, gastos e investimentos agora abrem a paginazinha (ou a lateral/página grande), com Editar, Recebi/Paguei e Aportar/Resgatar/Atualizar valor. Antes, tocar abria direto o editar.
- Wishlist: busca na linha de cima; “Categoria: Todas ▾” num menu (com “Editar categorias…” e “+ Nova categoria”); status numa régua; “☆ Só favoritos” com nome; “R$ X a comprar” à direita. Cartão com status e ★ na foto, loja e “comprar em”, preço, “✓ Comprei” e ⋯ (Editar, Mover para, Excluir).
- Hábitos arquivados abrem a paginazinha do hábito.
- Gêneros: os cartões das duas subpáginas no padrão do site (com os números em cápsulas), sempre visíveis; embaixo, os mais vistos/ouvidos, todos os gêneros e os favoritos. Finanças: os cartões das partes também com os números em cápsulas.
- Página lateral: o cartão de cima ficou na proporção da lateral em todos os desenhos (gênero, livro, saga, música, hobby, estudos e os demais) — antes, alguns ficavam enormes (o título do gênero chegava a quebrar letra por letra).

## Diário pessoal e Diário de leitura (22/12)
- Prévia aprovada (segunda versão, no estilo do app).
- **Palavras › Diário** (novo; o Diário terapêutico continua igual): início com o dia de hoje, a semana, dias recentes e as rotinas; **Hoje** (cada data tem a sua página, criada só quando você escreve): **Meu dia** com 38 perguntas em 6 categorias (todas editáveis: criar, renomear, reordenar, tirar; nada obrigatório; salva sozinho), título e escrita livre; **Meu emocional** (o mesmo registro do Diário emocional, sem duplicar, com a emoção principal e a intensidade de cada emoção); **Páginas extras** sem limite, com 13 modelos e o editor de blocos (galeria de fotos, vídeo/GIF, links, colunas…), renomear, duplicar, mover de dia, reordenar e excluir.
- **Caderno** (página dupla para folhear, pular dias vazios, ir para uma data), **Arquivo** (mês, ano e lista; busca; período com vários meses/anos; filtros com páginas extras, com emocional, completos e parciais) e **Retrospectiva** (mês, ano e comparar, só com os seus dados e as suas palavras).
- **Rotinas** “Preencher Diário” e “Preencher Diário terapêutico” (ligar no início do Diário; o horário fica para você escolher); na Rotina do dia ganham o botão **Abrir**.
- **Diário de leitura** (Palavras e Biblioteca, a mesma página; substitui Biblioteca › Avaliações, que continua dentro dele): Lendo agora, Livros, Linha do tempo, Estatísticas (período e comparar) e Avaliações — abas que mudam de ordem no olho. Cada livro tem a sua área com a capa no estilo da Biblioteca e as abas Linha do tempo, Registros, Frases, Impressões, Leituras e Avaliação completa, também em qualquer ordem (dá para pôr a Avaliação em segundo).
- Registro de leitura com **da página / até a página** (páginas lidas sozinhas), tempo, comentários, sentimentos, fotos e frases — as frases vão para as **Frases do livro** (uma lista só, nos dois lugares). **Impressões** por assunto. **Começar releitura** guarda a leitura terminada em “Vezes que li”, sem cadastrar outro livro.
- **Estante**: filtro **Lidos em** (meses de cada ano, pela data em que terminou) nas três visualizações.
- SQL: `20270107000000_diario_e_leitura.sql` (tabelas `journal_days` e `journal_pages`, colunas novas em `reading_entries`).
- Testes: `e2e/diarios-2212.spec.ts`, `src/domain/journal.test.ts`; ajustados `biblioteca.spec.ts`, `diario.spec.ts` e a Lixeira.

## Categoria Corpo no menu (22/12)
- Menu: nova categoria Corpo, antes dos Pilares, com Alimentação e Treinos (saíram de dentro da Saúde e continuam ligados a ela: cor, cartões da Saúde, filtros).
- Corpo mostra “Saúde” ao lado do nome; Palavras mostra “Estudos”.
- Endereços antigos dos Treinos e da Alimentação levam para os novos.

## Diário: ajustes (22/12)
- Arquivo: barra padrão do site (abas + olho; chips Todos/Completos/Parciais com contagem + busca; Período e “Mostrar” em pílula).
- Retrospectiva: mês e ano em pílula com ⌄, no formato dos outros filtros (sem a caixa de data).
- Hoje e Caderno: “ir para a data” virou um botão redondo com o calendário.
- Visão geral: “Na Rotina” virou 2 botõezinhos dentro do cartão do dia.

## Diário de leitura no formato do caderno (22/12)
- Subpáginas Lendo agora e Meu diário; página do livro em livro aberto (capa, dados e estrelinhas editáveis, avaliação completa folheável).
- Frases com “quem disse”; saíram Impressões e a aba Notas da Biblioteca; botões entre Biblioteca e Diário de leitura.
- Diário: folha lisa (sem pauta, sem amarelo); modelos de página montados de verdade + “Salvar como modelo”.

## Páginas laterais e Estudos (22/12)
- Páginas laterais com um topo só (cor, capa, pílulas, botões, dados em quadradinhos), inclusive Livro, Saga e Gênero.
- Estudos: Folhear em livro aberto; no Fichário, Folhear no lugar do caderno com menu e tela cheia; botão de largura em tópicos, subtópicos e categorias.


## Alimentação e Compras (22/12)
- Alimentação: Início (hoje e amanhã, cinco horários, comer e beber separados, alertas do que falta e do que está acabando), Refeições (dia, semana em tabela e mês; copiar dia e semana; refeição extra), Biblioteca (categorias editáveis, cartões ou tabela, Montar prato), página de cada item (estoque, compras, média real, receita com porções e o que falta, modo de preparo, histórico de uso), Estoque e Mercado.
- Compras (antiga página Mercado de Finanças): início, Compras gerais (Wishlist, Beleza e avulsos; Tabela, Lista, Kanban, Galeria e Calendário), Mercado completo e Listas.
- Comprar registra quantidade, preço, loja e data; soma ao estoque e atualiza a origem com a confirmação dela; lançamento em Finanças sem duplicar.
- Tabelas de cápsulas no visual da prévia, também em Finanças.

## 22/12 — Refeições no início, página do prato e do produto ✔
Bloco Refeições (Hoje/Amanhã) no início; estado vazio desenhado; página do prato em estilo produto (coração, feito X vezes, custo real, ingredientes com o que falta, pôr numa refeição); Montar prato com pílulas e selo do estoque; Compras com cartões de produto e página do produto; coração na Wishlist; refeições no Calendário; Progresso › Alimentação; busca com comida e compras.

## 22/12 — Integrações e Modo Hoje ✔
Listas com data no Calendário; aviso de estoque da casa e dos gatos; dia de treino no bloco Refeições; hábito ligado às refeições; inspiração vira receita; presentes para aniversários; compras selecionadas nos Planejamentos; “Neste dia” no Diário; Modo Hoje nas páginas principais.

## 22/12 — Primeira leva de melhorias em todas as páginas ✔
- Início: Céu do dia (faixa que muda com a hora e o tempo, com saudação, clima, Lua e relógio). A vela fica no canto, acima dos botões redondos.
- Clima no app todo (Open-Meteo, sem chave): próximos dias, tempo nos dias do Calendário, avisos nas páginas, clima do dia no Diário, sorteio “só lugar fechado” com chuva. Só avisa e sugere. A cidade fica na preferência `clima`, escolhida por ela.
- 55 blocos novos no Personalizar, todos começam desligados.
- Fim da piscada ao abrir as páginas; versão nova do app só entra ao abrir.
- Janelas de criar e editar no estilo da página lateral, com “Mais detalhes”, “criar outro depois” e “Criar e abrir”.
- Lápis e “+” só no traço. O caminho no topo termina na página atual, em negrito.
- Caixa de entrada em três colunas e uma barra só; Coloridas/Notion ficam no olho.
- Montar a rotina virou subpágina do Calendário, com as Mini rotinas dentro (o endereço antigo leva para lá).
- Hábitos: Diária em linhas, Semanal com as letras dos dias, Mensal com linhas em cima e calendários embaixo (um preenche o outro). O jeito de antes está no olho, em “Clássico”.
- Pendências e Catálogo por frequência refeitos, com cores.
- Metas: pontos de checagem funcionando (bolinhas no caminho, quanto falta e comemoração ao alcançar).

## 22/12 (2) — Ajustes da primeira leva, igual à prévia ✔
- Montar a rotina refeita: “Para encaixar” só com o que falta, Mini rotinas ao lado e a semana num cartão só. Os cartões das mini rotinas ficam no botão “Ver as mini rotinas em cartões”.
- Hábitos: Mensal com pontinhos e pílulas, sem deslizar; calendários brancos com bolinhas; Semanal com o nome perto das bolinhas.
- Janelas de criar e editar no centro da tela (a lateral é só para ver).
- Topo do início com a Lua da fase de hoje; em Personalizar › Aparência dá para trocar por “Tempo lá fora” ou “Minha foto”.
- Metas: nome dos pontos embaixo da barra e botão “+ ponto”. Pendências: períodos numa régua branca e “Todas as páginas” igual a “Todos os pilares” (escolhe várias).
- Catálogo: saiu “Cômodo e frequência”; tarefas em linhas separadas por frequência, com os dias em bolinhas (opção C); Por frequência com o topo cheio na cor. Caixa de entrada: filtros embaixo da régua, em cápsulas com a quantidade (opção C).
- O Catálogo de Beleza usa a mesma tela, então ganhou as mesmas linhas com bolinhas.

## 22/12 (3) — Montar a rotina igual à prévia, Casa e Beleza no mesmo desenho ✔
- Montar a rotina: título e botões na mesma linha, cores da prévia (Casa terracota, Treinos verde), sem bordas; “Para encaixar” mostra as 4 primeiras e “Mostrar mais”. O × aparece ao passar o mouse.
- Montar a rotina da Casa e da Beleza com o mesmo desenho, com Mini rotinas ao lado. O Mês continua, com os dias 1 a 31.
- Criar e editar mini rotina numa janela no centro, no modelo das outras (passos numerados, “criar outro depois”, “Criar e abrir”).
- Hábitos, Semanal: o cartão ocupa a página, com dois hábitos por linha no computador.

## Segunda leva de 22/12 ✔
- Explorar: o painel fica depois dos cartões e as categorias usam os botões do site.
- Lugar: página grande nova, com avaliação ao lado, visitas e o que já provou. “Registrar visita” escolhe os itens cadastrados no lugar, com quantidade, valor e nota. Cada item tem página pequena, lateral e grande.
- Avaliações do Explorar: lugar em cartão largo e os itens dele em cartões menores com foto. Todas as avaliações escritas do app abrem como página de diário em duas partes.
- Páginas pequenas e laterais no modelo do hábito; páginas grandes no modelo dos livros (faixa escura, capa, quadradinhos), em todo o app.
- Janelas de criar: as que faltavam ganharam “criar outro depois” e, quando a coisa tem página, “Criar e abrir”. O nome aparece grande no topo e as escolhas em cápsulas ocupam a linha.
- Caixa de entrada: tocar no item abre a página da captura. Avaliação de lugar aparece no Calendário no dia da visita.

## 23/12 — Estudos na rotina, cores dos cômodos e o tempo no Calendário ✔
- Montar a rotina geral: o “Para encaixar” mostra uma coisa de cada página por vez (os Estudos ficavam atrás do “Mostrar mais”) e ganhou “Escolher dos Estudos”: qualquer tópico, idioma, país ou categoria, mesmo sem “Já iniciei”. Também no Calendário de Estudos.
- Hábitos: a busca fica ao lado do olho na Evolução e nas outras visualizações sem navegação própria.
- Catálogo de cômodos (e o de áreas da Beleza): o topo do bloco na cor do cômodo, em Blocos, Abas e Seções. Cômodo sem cor escolhida usa uma de reserva.
- Casa › Montar a rotina: página própria no menu; saiu o botão da Rotina da casa. Na Beleza o botão continua.
- Avaliações do Explorar: o bloco largo do lugar um pouco menor.
- Calendário: símbolo do tempo e graus em cada dia, no Mensal, Semanal, Diário, Semana por hora e Lista do mês. Duas semanas para trás e 16 dias para a frente. Sem cidade, um convite para escolher.

## 23/12 — Largura das páginas, Inspirações, Explorar e Metas e projetos ✔
- Em todas as páginas dá para puxar a beirada do conteúdo, dos dois lados, e cada página guarda a sua largura.
- Inspirações: mural na cor de cada categoria, com as subcategorias e os links abrindo direto; as favoritas ficam maiores.
- Explorar: a próxima visita em destaque, contadores numa linha, categorias com ícone e os lugares em cartões com foto; embaixo, Últimos visitados, Para avaliar e Quero conhecer.
- Metas e projetos: a meta de prazo mais próximo em destaque, as metas com anel e os projetos com as etapas.

## 23/12 — Explorar em ordem e o lado de dentro das Inspirações ✔
- Explorar na ordem das outras páginas: Avaliações no topo, a próxima visita, os contadores no modelo do app, a barra, as categorias, os lugares e o painel. “Editar categorias” fica ao lado dos botões (as categorias não aparecem mais em dobro).
- Inspirações: dentro de uma categoria, a busca e os favoritos também no desenho do mural; cada link numa linha que abre direto.

## 23/12 — O topo de todas as páginas e os blocos arredondados ✔
- Topo novo no site todo, diferente para página, subpágina e subpágina da subpágina, com três jeitos em Aparência › Blocos e cartões › Topo das páginas: Faixa colorida (padrão), Símbolo ao lado e Nome no centro.
- Os blocos que ainda tinham canto reto (páginas das tarefas, hábitos e outros itens, Alimentação, Saúde, Finanças, Poemas) ficaram arredondados e com a sombra leve dos cartões.
- Inspirações e Explorar com os blocos menores: quatro por linha no computador.

## 23/12 — Avaliações todas iguais às dos lugares e filtros da Estante ✔
- Assistir, Ouvir, Biblioteca e a página geral: cartão largo de cada avaliação e, embaixo, o que vem dentro (temporadas, filmes da franquia, livros da saga, músicas do álbum). As outras visualizações ficam no olho.
- As músicas com nota entram nas Avaliações do Ouvir e também abrem na página de ler.
- Estante: Todos, Lendo, Quero ler e Lidos em botões menores, com o período em que ela leu ao lado, valendo em todas as visualizações.

## 23/12 — Interesses de cara nova: Assistir, Ouvir, Biblioteca, Gêneros, Estante e Sagas ✔
- Assistir: o que está em andamento numa tela grande, com “Vi este episódio”; os últimos vistos em pôsteres; o “Para hoje” como um ingresso; o ano com as barrinhas de cada mês.
- Ouvir: a vitrola com o último que tocou (e os outros de há pouco), os ambientes do momento, as playlists com capa e uma frequência de cada intenção.
- Biblioteca: o livro da vez aberto, com o livro de capa dura de verdade de um lado e a página de onde ela parou do outro; os últimos lidos na madeira; a citação grande (com “outra citação”); a meta com a pilha de livros.
- Gêneros: o mapa dos mais vistos e lidos, as barras dos mais ouvidos e todos os gêneros à mão. Nas duas subpáginas, cartões com as capas dela ou com o disco saindo da capa. Todo gênero mostra quantos subgêneros tem.
- Estante e Sagas: lombadas de couro com nervuras, pano ou papel, em madeira escura, sem dourado; o título cabe na lombada. Nas Coleções, cada saga na sua prateleira com o lugar do livro que falta; a Ordem de leitura virou um caminho numerado.

## 23/12 — Assistir e Ouvir por dentro, ajustes nos Interesses
- Filmes e Séries em prateleiras; nas séries, um risquinho por episódio para tocar e marcar.
- Playlists com a última tocada em destaque; Álbuns com o disco e as músicas.
- Sons com a mesa do que está tocando, cartões com símbolo, intensidade e nota; Ambientes em cenas por clima; Frequências com a onda e o número, e dá para criar as suas em cada grupo.
- Notas para sons, ambientes e frequências.
- Assistir: avaliações esperando em cartazes e gêneros em blocos. Biblioteca: últimos lidos, últimas notas e para avaliar com o livro de verdade. Gêneros em cards. Sagas menores, só com as lombadas.
- Coração no lugar da estrela em todos os favoritos. A faixa do topo não aparece mais cortada ao lado do menu.

## 24/12 — Assistir, Biblioteca e Ouvir: ajustes da revisão
- Últimos que vi, O seu ano e livros lidos no desenho escolhido.
- “Vendo agora” igual às outras prateleiras; vela em todas as páginas; painel de Ouvir menor; Sons abre nos cartões novos.
- O formulário de frequência explica que não precisa de arquivo nem link.
- Conserto: nos cartazes e álbuns as estrelas apareciam sempre cheias.
- Caixa de entrada nova: uma anotação de cada vez, com os lugares do lado e a fila embaixo.
- Correções: Caixa de entrada, Sons, Ambientes, Frequências, Playlists e Séries abrem no desenho novo mesmo com abas salvas; vela sem o fundo branco; citação da Biblioteca com título e capa.
- Avaliações: régua e busca em cima, coração e filtros embaixo à esquerda. Assistir conta só as avaliações de filmes, séries e franquias (antes somava lugares, álbuns e sagas).

## 23/12 (noite): Avaliações em duas partes, Poemas e os três diários
- Avaliações (Assistir, Biblioteca, Explorar, Ouvir e a geral): duas partes grandes no topo, já escritas e para escrever; a mais nova em destaque, as outras em linha e as que faltam em cartazes com o botão.
- Poemas e as 6 subpáginas: convite escuro, folhas coloridas, bilhetes, coleções como livros, lições numeradas, Oficina com o poema e as notas lado a lado, Mapa mais leve.
- Diário e subpáginas: caderno aberto e alto, com linhas; a cor do dia é a emoção; o Dia mostra um tema por vez.
- Diário de leitura: o livro de agora em destaque; caderno do livro mais alto, com dados ao lado da capa, notas embaixo, avaliação guiada na folha ao lado e, nas próximas, as frases. Meu diário abre folheando.
- Diário terapêutico: pergunta do dia, trilha da jornada, emoções em bolas de cor; Jornadas em portais (ou Sumário, no olho); Ferramentas e Revisões coloridas; Evolução com o antes e o agora; Arquivo como um livro por mês.

## 23/12 (noite): Hobbies, cápsula flutuante, vela nova e janelinhas
- Hobbies: o último praticado em destaque com os dias das duas últimas semanas; Praticando em quadros; Quero aprender com “Começar”; Em pausa; mural com as fotos mais novas. Sem foto, o hobby ganha um desenho do assunto.
- Os botões de Sons e da Caixa de entrada viraram uma cápsula clara só. Tocando, o nome do som aparece ao lado.
- Vela nova em todas as páginas, sem dourado; continua acendendo quando há prática espiritual no dia.
- Janelinha da Caixa de entrada: papel com linhas e as guardadas por dia embaixo. Janelinha de Sons: o que toca em cima e os ambientes em cenas.

## 23/12: ajustes depois de Hobbies ✔
- Filtro da janelinha de Sons aparece ao escolher; favoritos só com o coração em todas as páginas.
- Poemas: “Você estava escrevendo” menor; Favoritos e Rascunhos com capinhas. Laboratório com menu e lições em blocos brancos, Praticar e Experimentar coloridos.
- Diário: ontem e hoje na ordem certa e folheável; páginas extras abrem direto nos modelos; Arquivo, Retrospectiva e semana sem a cor do fundo.
- Diário de leitura: cada livro em três páginas (avaliação, frases com comentário, diário), e o Meu diário passa por todas.
- Diário terapêutico: “Registrar hoje” em botão, Sumário e Diário emocional em blocos brancos, reflexão menor e em verde claro, Arquivo pessoal sem o bloco de baixo.

## 23/12 — Treinos, Diário terapêutico, Hábitos, Metas, Inspirações e Explorar novos ✔
- Criar e editar abrem na lateral, no site inteiro, com os botões sempre embaixo; a paginazinha ficou só com o principal.
- Treinos: página principal (treino de hoje, semana em bolinhas, evolução) e as subpáginas Rotina, Catálogo de treinos, Catálogo de exercícios e Montar a rotina. “Série de treino” agora se chama “treino”.
- Diário terapêutico: mapa em trilha, caixa de ferramentas colorida, rio das emoções, marcos e Revisões anteriores em cartões com filtro (diária, semanal, mensal e por jornada).
- Hábitos com bolinhas grandes, metas com anel, passos do projeto em linha, Inspirações em mosaico, Explorar com cartões menores e “Por onde andei”.

## Receitas, Cardápio, Estoque, Mercado, Casa e Diário (23/12) ✔
- **Receitas (página nova):** galeria com filtros, e a página de cada receita com a faixa de cor (foto, notas, já fiz, vídeo do YouTube, Instagram ou TikTok), ingredientes com símbolo e modo de preparo. “Fiz” desconta do estoque e já abre a avaliação; “Pôr no cardápio”; “Pôr no mercado” manda para a próxima lista dizendo a receita. “Como ficou” resume cada vez e abre a avaliação, que também aparece na página geral de Avaliações.
- **Cardápio** (era Refeições): a semana e o mês em pratinhos; escolher da Biblioteca ou das Receitas. **Alimentação:** cardápio de hoje pequeno, amanhã e o que está acabando.
- **Estoque** em prateleiras (pote, bandeja, jarra, cesta…) e “O que posso fazer com o estoque”, que sugere tudo o que dá e põe no dia, na semana ou na próxima.
- **Mercado** em nota: peguei × preço de lá, total na hora ao lado do previsto; “Terminar compra” põe no estoque e lança em Finanças uma vez só.
- **Biblioteca** sem as receitas completas; editar categorias refeito; botões no padrão do site.
- **Casa:** Hoje (todo dia e atrasadas), Esta semana com as coisas da semana, e um cartão por cômodo com a barra da semana, que abre o Catálogo nele.
- **Diário:** folha dupla sem pauta, escrita na própria folha (cresce com o texto), setas de folhear na página, e páginas extras em folhinhas com desenhos no lugar dos símbolos.

## 23/12 (noite) — Revisão geral ✔
Páginas inteiras sem buracos e sem nada na cor do fundo; Metas com contagem em cima e cartões novos; Casa com cômodos e tarefas atrasadas; Treinos, Rotina e Calendário com os mesmos dias; Cardápio, Estoque e Biblioteca da Alimentação no padrão; Mercado por listas com histórico; Diário com o Caderno único, resumo e modelos; Oficina com Escrever e Revisar; Explorar e Biblioteca ajustados; comentário ao anotar a página do livro. Nada de SQL.

## 23/12 (ajustes) ✔
Casa: atrasadas, grandes e este mês em três blocos iguais; Estoque também na Casa, com Todos, Alimentos e Geral da casa. Tudo o que é comprado entra no estoque, até o que foi só digitado na lista. Campos e calendário arredondados (Montar prato, Gerar lista, Nova lista, Caderno). Diários na Rotina sozinhos, com o horário para escolher. Avaliação do livro escrita na própria página. Biblioteca: painel com a largura toda e mais baixo.
- Estoque: Alimentos e Geral da casa em cima de tudo, em botões grandes, e categorias editáveis. Livro: a avaliação se escreve só no Diário de leitura, na largura da página. “Me lembra”: buscar e escolher entre o que já está no app.
- Página do livro: Sinopse e Onde ler e ouvir em cartão branco, editar com o lápis, e a avaliação completa igual à do Diário de leitura.

## 27/12 (parte 1) — Tabela única e Compras ✔
- Tabela, Agrupar, Filtrar, Ordenar e Colunas iguais em Compras gerais, Finanças, Livros, Assistir, Explorar, Hobbies, Beleza, Médicos, Poemas e Estudos.
- Compras: página principal nova, Escrever e Gerar lista no mesmo estilo, itens arrastados para dentro das listas, conferir o estoque, repetir uma compra, Desfazer ao tirar um item e a origem de cada item à vista.
- Compra reconhecida: se o produto já existe no Estoque ou nos Produtos de beleza, a compra atualiza aquele produto (embalagem nova, preço, loja) e entra em Finanças uma vez.

## 27/12 (parte 2) — Início, prateleiras e o fichário de leitura ✔
- Página inicial com os 12 blocos novos: beleza, acabando no estoque (com comprar), lendo, treinos, contas, estante, estudos, continue a série e o filme, poema, espiritualidade e escrever hoje. No Personalizar ficam só esses, o Meu ano em livros e os seis de antes.
- Botão de gasto rápido entre o de sons e o da Caixa de entrada: escreve do seu jeito e vai para Despesas variáveis. Os três têm o mesmo cabeçalho.
- Estoque da casa em prateleiras por lugar, sem a divisão alimentos/geral; “abrir” mostra só aquele lugar; a embalagem aparece cheia até onde ainda tem. Produtos de beleza é a mesma página, com uma prateleira por área.
- Diário de leitura: o que está lendo em cima, para atualizar, e um caderno só, que é um fichário (divisórias do lado, argolas, passa de um livro para o outro) ou se vê pelas capas.
- Só alimento tem “Pôr no cardápio”; ingrediente tem “Criar prato”; limpeza e higiene não têm nenhum dos dois.

## 27/12 — Estudos, Fichário e Calendário ✔
- Estudos: principal nova (continue de onde parou, hoje, minha semana, últimas páginas, para revisar, quanto já andei) e a página do tópico em blocos brancos, com objetivo e sessões marcadas.
- Fichário refeito igual à prévia: coluna do lado com busca, favoritas e divisórias; página com capa, ícone, propriedades e “Página larga”; galeria, tabela e lista com Filtrar e Ordenar.
- Caderno: títulos 1 a 4, listas e títulos que encolhem, até 5 colunas, linha vertical, quadro e galeria, cápsulas com ordem. “Folhear” saiu.
- Calendário: o que mostrar virou um botão pequeno de filtro, em todos os calendários.
- Consertos: o menu de Estudos não falha mais ao abrir e encolher tópico; no celular, os botões de Hobbies não ficam mais embaixo do quadro.
- Assistir: cartaz na frente em “Continue assistindo”, “Para hoje” com vários cartazes, Coleções (página, bloco e criar escolhendo os filmes) e “Parei em __ min” na página do filme e da série.
- Blocos brancos das páginas principais com margem por dentro; o cartaz não cobre mais o quadro “Sobre”.

## 27/12 — Wishlist, Compras e Finanças ✔
- Wishlist igual à prévia: valor total e fotos no alto, “Esperando chegar” com “Chegou”, Agrupar por categoria, prioridade, status ou de onde veio, e “Comprei” com régua “Já está comigo / Está a caminho”, data de chegada e Despesas variáveis.
- Avaliações da Wishlist e das Compras (qualidade, preço, beleza e uso), também em Avaliações gerais; no Histórico do Mercado dá para avaliar só o que quiser.
- Compras: “Categorias” decide o que é do Mercado e o que é das Compras gerais; o que já está para comprar muda junto. Número “A caminho”.
- Estoque: marca em cada item (também na tabela e na busca).
- Botão do olho nas Receitas, no Catálogo de treinos (agora com busca) e no de exercícios.
- Finanças: principal com “Ainda posso gastar”, para pagar e onde foi o dinheiro; comparação e gráficos ficam recolhidos; “Anotar” junta os cinco botões. Entradas, Despesas fixas e Investimentos (aba Tudo) no mesmo estilo. Busca em todas.

## 27/12 — Saúde ✔
- Principal igual à prévia: treino, refeição e consulta de hoje com botão; Semana em que cada dia mostra o que está registrado (tocar no dia abre a lista; verde = fez, ponto azul = marcado); Para resolver com Agendar e Peguei.
- Médicos: as especialidades são cartões e cada uma tem a sua página, com + Consulta, + Exame e + Procedimento.
- Ocorrências: sem crise há, episódios, duração e o que mais ajudou, e a Linha do ano (com gasto e intensidade média).
- Progresso: quatro anéis (ou números), abas numa régua só e o período escrito por extenso.

## 27/12 — Beleza ✔
- Principal: Cuidados de hoje (com ícone e “Fiz”), Look de hoje com as fotos e Perto de acabar com “Comprar” (vai para as Compras gerais) e “Já comprei”.
- Produtos: Penteadeira, Cartões, Lista e Tabela; Em uso, Acabando, Quero comprar e Finalizados; agrupar por área, categoria ou marca.
- Identidade visual: quadro com as cores dela e “Até agora, o seu estilo parece…” (só do que ela respondeu ou aceitou); Nova paleta, Novo painel e Montar um look em destaque.
- Guarda-roupa: o começo é o Armário, com cabideiros por categoria; Cartões e Lista continuam.
- Cuidado novo: ligar a várias coisas (livro, álbum, filme…). Tarefa da casa: escolher produtos do Estoque; marcar desconta, desmarcar devolve.

## 27/12 — Aparência e Configurações ✔
- Aparência sem as sete abas: à esquerda as cores e uma lista curta (Menu, Blocos, Letras, Cores, Símbolos, Claro e escuro automático), em que cada linha abre as opções ali mesmo; à direita, uma página que muda na hora (Início, Calendário, Livros ou Finanças).
- “O app todo” ou “Escolher páginas” no alto. Criar minha paleta virou uma página, com cada cor dizendo onde aparece, antes e depois e a partir de uma foto.
- Configurações: situação da nuvem, baixar uma cópia de tudo, espaço das fotos, Lixeira, horário, semana, data e cidade do clima; e Sobre o aplicativo com versão, resposta do banco, itens em cada parte, memória, lentidão e copiar informações.

## 27/12 — Exercícios em movimento ✔
- 51 exercícios desenhados e animados aqui: academia, yoga, postura e coluna, alongamento. O músculo fica em rosa, cada etapa aparece por escrito, com Devagar e pausa.
- No fim do Catálogo de exercícios, “Já vêm prontos”: por tipo e por objetivo (ansiedade, dormir, flexibilidade, energia, cólica, costas). Só entra no catálogo o que ela guardar.
- Exercício novo ganha animação, passo a passo e cuidados pelo nome. Sem reconhecer, mostra parecidos para escolher; dá para trocar ou tirar. Foto, GIF ou vídeo dela e os passos que ela escrever valem mais.
- Vale no catálogo, na paginazinha, na página do exercício, nas miniaturas e no treino em andamento.

## 27/12 — Agrupar nos cartões e tarefas da casa e da beleza no mês ✔
- Agrupar, Filtrar e Ordenar também nos cartões e listas de Receitas, Biblioteca da Alimentação, Estoque, Compras gerais (Galeria), Poemas, Sagas, Guarda-roupa, Avaliações, Músicas, Álbuns, Biblioteca de Estudos, Catálogo de exercícios e na lista colorida de todas as páginas. A escolha fica guardada.
- Tarefa da casa ou da beleza com dia da semana marcado aparece também no mês (Calendário e Rotina delas), só nos dias marcados. As de todo dia continuam só na Diária.
- Alimento cadastrado no Estoque é o mesmo registro da Biblioteca da Alimentação, então não duplica. Produto da casa (limpeza, higiene) aparecia na Biblioteca e saiu: fica só no Estoque.

## 28/12 — Rotina, atrasadas, “Ainda posso gastar” e largura das páginas ✔
- Rotina da casa: a Diária mostra só o que é do dia e, no fim, as atrasadas (escrito “atrasada”); Semanal e Mensal deixaram de ficar vazias. Tarefa sem dia marcado fica em “Ainda sem dia” e não aparece todo dia.
- Tudo o que está na rotina (casa, beleza, estudos, treinos…) aparece no dia, na semana e no mês do Calendário; no mês, as de todo dia ficam por último.
- Botão para esconder ou mostrar as atrasadas em todas as rotinas.
- Tarefa diária que ficou de ontem não repete: é uma só, e marcar hoje marca os dois dias.
- Página inicial: Rotina sem casa nem beleza, Hábitos só os de hoje, Casa e Beleza com as tarefas do dia, “Treino”, e em Editar página os números de cima mudam de ordem.
- Finanças: “Ainda posso gastar” é o saldo disponível menos as contas a pagar (o limite só vale quando for menor), com a conta escrita embaixo. Saiu o “Hoje” ao lado de “Tudo” em Finanças e Compras.
- Botão no alto para alargar ou estreitar qualquer página, também com o menu encolhido.

## 28/12 (2) — Categorias, unidades, receitas e exercícios novos animados ✔
- Editar categorias num botão só, no jeito das Compras: Wishlist, Explorar, Hobbies, Arquivo visual e Alimentação.
- Compras gerais: Quadro, Galeria e Calendário com os mesmos Agrupar, Filtrar e Ordenar da lista.
- Quanto comprar: a quantidade e a medida (kg, g, L, ml, pacote, unidade…) nas listas e no Estoque, com a conta feita ao comprar.
- Botão “Enquadrar a foto” no campo de foto; “Virar receita” na página da refeição e “Guardar como receita” no Montar prato.
- Exercício novo ganha animação sozinho (pelo nome e pela região) e dá para trocar o movimento; a animação aparece na página do treino.
- Gêneros: criar só com o básico e escrever o resto na própria página, com exemplos e músicas escolhidos do app.
- Playlists e álbuns escolhem músicas que já existem ou criam na hora. Materiais de hobby vão para as Compras.
- Fichário: divisórias e coluna proporcionais à tela.

## 28/12 (3) — Boneca nova, pastas, caderno e Explorar ✔
- Exercícios: a boneca nova (de perfil, com rosto, rabo de cavalo ondulado e roupa de academia), com o músculo que trabalha em rosa. O corpo tem peso: respira, pisca, o cabelo balança, e andar, correr e pedalar são contínuos.
- Fichário e tópicos: as divisórias e os subtópicos são pastas coloridas, com as últimas páginas aparecendo.
- Diário de leitura: cartão do Caderno, pilha do mês e do ano, leituras em capas, livros, linha do tempo e estatísticas. O caderno ficou igual, com o menu “Meus livros” encolhido ao lado.
- Livros: contadores em pílulas e capas soltas no fundo, sem bloco em volta.
- Explorar: Quero conhecer numa fileira sem barra, Já fui, Para avaliar e o “+ categoria”.
- Botões do canto (música, gasto e captura): abrir um fecha o outro.
- “Montar a rotina” de Treinos saiu do menu; fica no botão da Rotina de treinos.
- Rotina do dia com um desenho só em todas as páginas: Geral, Casa, Beleza, Treinos e Estudos. Roda do que já foi feito, a semana para tocar e os blocos Manhã, Tarde e Noite com a faixa colorida. Na Casa e na Beleza dá para trocar entre período e cômodo ou área.
- O menu Baixar do Fichário e do Caderno abre para cima quando não cabe embaixo.

## 28/12 (4): Alimentação, Receitas, Wishlist e blocos num desenho só
- Alimentação: Hoje, Amanhã, Acabando (com "comprar"), Dá para fazer agora e Mercado (com check) em blocos iguais aos da página inicial.
- Receitas: cartão novo (foto grande, tipo em cima, tempo, pessoas e nota), lista nova e botão Categorias (nome, cor, ordem e categorias novas).
- Wishlist: sem o valor total no cabeçalho; "Agrupar por" num botão só; foto em pé com o preço em cima; títulos com a bolinha da cor. Guarda-roupa e Biblioteca de alimentos com as fotos do mesmo jeito.
- Blocos das outras páginas (Casa, Beleza, Biblioteca, Assistir, Explorar, Estudos, Saúde, Treinos...): desenho colorido no título e linhas na cor do bloco.

## 28/12 (5): Médicos, Músicas, Hobbies, Exercícios, Treino e Evolução ✔
- Médicos: subpáginas Especialidades e Profissionais; consultas em A fazer, Agendados e Realizados. Um profissional pode ter mais de uma especialidade.
- Músicas: o começo mostra o que tocou por último, as mais amadas, os álbuns com o disco e as músicas por clima.
- Hobbies: cartão com até 3 fotos, a semana em risquinhos e “Registrar prática”.
- Catálogo de exercícios num lugar só: os prontos e os dela juntos, por tipo (6 de Pilates novos). Em Musculação, filtros de músculo que ela escolhe. O pronto entra no catálogo dela quando vai para um treino ou quando ela toca em “Deixar do meu jeito”. Escolher exercícios de um treino também mostra os prontos.
- Treino: cartão grande para começar; fazendo, a animação grande, as séries em bolinhas, carga e vezes e “Terminei a série”; no fim, tempo, séries, kg no total e quanto a carga subiu.
- Evolução virou subpágina de Treinos: duas semanas lado a lado, medidas com a linha miúda, semana a semana, cargas dos exercícios, os gráficos e o histórico.
- “Enquadrar” nas fotos do caderno, da galeria, da capa das páginas, dos poemas, do hobby, do cartão das páginas, dos registros e da demonstração dos exercícios.

## 28/12 (6): consertos da lista 153–163
- Calendário, Rotina da casa e Rotina de beleza: no botão “O que mostrar”, Mensal, Semanal e Diário ligam e desligam cada um sozinho, na visão mensal e na semanal. Só o mensal mostra mesmo só o mensal.
- Página inicial: o bloco Rotina só tem o que não é de Casa, Beleza ou Espiritualidade; saiu o botão do pentagrama. Os números de cima mudam de lugar arrastando (no celular, segurar e arrastar).
- Especialidades: tocar numa abre embaixo dos cartões, na mesma página; nome e conteúdo centralizados, sem setinha.
- Músicas: saiu o bloco grande de álbuns.

## 28/12 (7): blocos da inicial, estantes, cadernos, compactos e rotina em duas partes
- Página inicial: Casa, Beleza, Espiritualidade e Treinos no mesmo desenho do bloco Rotina. Diária mostra tudo do dia; Semanal, o que é da semana e do mês; Mensal, só o que é do mês. As três na mesma lista (saíram os quadradinhos e o mini calendário).
- Treinos na inicial: cartão na cor da modalidade, com os exercícios e “Iniciar o treino”.
- Escrever hoje: dois caderninhos (Diário e Diário terapêutico).
- Rotina do dia: de um lado o que tem horário (Manhã, Tarde, Noite), do outro o Sem horário.
- Estudos: divisórias menores; os tópicos são cadernos dentro da pasta; o lápis muda nome, ícone e cor de divisórias e cadernos; o menu do Fichário encolhe.
- Diário de leitura: a pilha virou a Estante do mês e a do ano, com os livros em pé. O caderno cresce enquanto escreve e o lado de escrever ficou mais largo.
- Músicas: na Biblioteca, cada música é um disquinho com a capa do álbum no meio, que gira.
- Citações guardadas: saíram da Biblioteca e ficam no Diário de leitura (também as frases dos registros do dia a dia).

## 28/12 (8): consertos de conexão
- Página inicial: o bloco Espiritualidade leva para a página Espiritualidade. Compras: o produto de beleza que está acabando leva para Produtos.
- O endereço de um filme, série, livro ou hobby abre a página grande dele (dava “Página não encontrada”).
- Tarefa com prazo em outro dia: diz qual é o prazo, em vez de “não é dia desta atividade”.

## 28/12 (9): paisagem viva, ida ao mercado, ícones do dia e resumos por tipo ✔
- Página inicial: a paisagem do topo é um chalé de bruxa na floresta, pintado. Muda com a hora, a estação, o clima e a fase da Lua, e tudo se mexe devagar. A foto dela continua como opção em Personalizar.
- Agendar ida ao mercado (Compras, Mercado e “+” do Calendário): lista, lugar, dia, hora e repetição. Aparece no mensal, no semanal e na diária, com a lista dentro.
- Calendário: ícones do que teve em cada dia (look, diários, leitura, filme, série, hobby, treino, lugar, consulta, mercado, contas, gastos, beleza, refeição, poema e mais). No dia, “Também neste dia” abre cada coisa. Do diário terapêutico aparece só que tem registro.
- Consultas e exames marcados aparecem no Calendário nas três visões.
- Mini página, lateral e página grande: o resumo de cada tipo de coisa. Conta, entrada e gasto mostram as outras vezes.

## 28/12 (10): atrasadas em Casa e Beleza, clima e chalé de perto ✔
- Mostrar ou esconder as atrasadas: o botão aparece sempre, na página inicial (Diária, Semanal e Mensal) e em todas as páginas de Casa e Beleza (principal, Rotina e Catálogo). A escolha fica guardada.
- Clima: o céu de agora junta quatro previsões e só mostra chuva quando a maioria vê chuva caindo. Na janela do clima, “Como está agora” deixa corrigir na hora (vale 3 horas e muda a paisagem).
- Paisagem: o chalé e o altar vieram para perto, com luz de vela à noite; a faixa ficou um pouco mais alta.

## 28/12 (11) — Espiritualidade: o pilar e os quatro livros
- Páginas novas: Bruxaria, Pombagira, Calendário espiritual, Conexão espiritual, Tarô, Baralho Cigano, Sonhos, Rota do Ano e Propriedades e práticas.
- Quatro livros com capa, menu próprio, capítulos, páginas, fichas com modelos, favoritos, busca, dúvidas, fontes, histórico com versões recuperáveis e configurações.
- Livro das Sombras: cada realização de uma prática é um registro separado; a ficha não muda.
- Rotinas com dia da semana e fase da Lua juntos; ritual da Lua Cheia configurável.
- Tarô com 78 cartas e Baralho Cigano com 36, métodos, tiragens e estudos; os significados ficam em branco para ela escrever.
- Rota do Ano: Lua, Sabás e Esbás no Hemisfério Sul, com plano e relato por ano.
- Ligações com Biblioteca, Wishlist, Finanças, Lixeira e os dois calendários, com os mesmos registros.
- As coleções passam a ser lidas de mil em mil, para nada sumir quando crescem.
- SQL: `20270110000000_espiritualidade.sql`.

## 28/12 (12): Favoritos do Mês
- Página nova em Palavras: uma edição por mês, com a faixa colorida e a folha; Galeria, Lista e Tabela; favorito aberto; capa com os favoritos, uma foto ou colagem; palavra, frase, fotos, anotações e cor.
- Busca nos registros do app inteiro, com miniatura, e cadastro à mão que pode ser ligado depois. Receitas e sagas também entraram nas conexões do app.
- 8 categorias e 52 perguntas iniciais, todas editáveis; Arquivo, Comparar e Números.
- Tarefa de encerramento no Calendário (dia, semana e mês).
- Corrigido: em navegadores novos, rolar a tela ao abrir a ficha de um profissional da Saúde podia quebrar a página.
- SQL: `20270111000000_favoritos_do_mes.sql`.

## Planejamento mensal e revisão semanal (28/12)
- Página nova em Organização, abaixo do Dashboard: Visão geral, Planejamento mensal, Revisão semanal, Histórico e Configurações.
- O roteiro do mês passa por todas as páginas prontas (etapas e partes), com os registros de verdade: concluir, mudar o dia, pausar, organizar, virar projeto, pôr na lista, marcar no Calendário, com Desfazer. Depois, semana por semana, com conflitos, dias cheios e mudança de dia.
- A revisão da semana mostra o que mudou desde a última vez em que ela foi vista.
- Duas tarefas calculadas no Calendário: Planejar o próximo mês (nos últimos dias do mês) e Revisar a próxima semana (sábado, 18h). Dá para concluir, reabrir, adiar, ligar e desligar.
- Etapas em outra ordem, só no mês ou só na semana, desligadas ou criadas por ela. Página nova no menu vira etapa sozinha.
- Migração `20270112000000_planejamento.sql` (tabela `plan_cycles`).

## 28/12 (13): melhorias gerais, integrações e a cabana ✔
- Topo: cabana de bruxa natural, altar com os quatro elementos (cristais, incenso, velas e taça), céu com nascer e pôr do sol reais, Lua em 8 fases e clima do momento. Tocar no altar abre o “Altar de hoje”; cada prática feita acende uma vela.
- Clima: previsão pela soma das horas em quatro modelos e o céu de agora pela estação do aeroporto mais perto (`api/ceu.ts`).
- Quarto botão do canto: “Escreva do seu jeito”, que reconhece leitura, gasto, compromisso, hábito e compra e mostra antes de guardar.
- “Fechar o dia”: uma pergunta por vez, só do que ficou sem registro hoje.
- Integrações: hábitos que se marcam sozinhos, o que combina com os dias bons, juntar para comprar, “Quero fazer em casa”, livro/filme vira estudo, sonho/prática vira poema, som pelo clima, última vez, sonho com a Lua da noite, o que tocou no dia, fotos do mês e “Valeu a pena?”.
- Blocos “Continuar” e “Neste dia”, bolinhas da semana nos hábitos, hoje em contorno, desenhos nas páginas vazias e, em Espiritualidade, nos cabeçalhos.
- Assistir, Biblioteca e Ouvir sugerem algo da própria lista quando nada está em andamento. “O de sempre” em gastos, compromissos e emoções.
- Atalhos ao segurar o ícone e “Compartilhar” do celular para o Vidari. Sem SQL.

## 28/12 (14) — A central ✔
SQL: `20270113000000_central.sql`.
- **Pessoas** (Diário): do que gosta, presentes, o que contou, o que perguntar, momentos e aniversário no Calendário.
- **Viagens** (Explorar): roteiro, mala (escrita ou do Guarda-roupa e dos estoques de Casa, Comida e Beleza), gastos ligados a Finanças nos dois sentidos, lugares, fotos de antes e de depois.
- **Documentos** (Casa): prazo, onde está, foto cifrada no Cofre e foto virando PDF.
- **Linha da vida** (Diário): marcos dela e os que já estão no app; botão "Pôr na linha da vida".
- **Busca**: procura dentro dos textos, destaca a palavra e deixa os textos íntimos atrás de uma chave.
- **Falar em vez de digitar** no "Escreva do seu jeito".
- **Caixa de entrada** em lista, com sugestão de lugar para cada anotação e "Aceitar todas".
- **Memórias que voltam** na página inicial.
- **Avisos no celular** (Configurações): chaves, horários e silêncio. A entrega depende da função `avisos` e do agendamento no Supabase (`docs/SUPABASE.md`).
- **Cópia de segurança** (Configurações): ZIP com registros, fotos e Cofre trancado; "Trazer de volta" só acrescenta; lembrete mensal.

## 28/12 (15) — Ajustes de menus e página inicial, e Ouvir › Artistas ✔
SQL: `20270115000000_artistas.sql`.
- **Página inicial:** arte mais baixa, com os textos nos mesmos lugares; o botão das atrasadas virou um reloginho com o número; sem nada para hoje, as atrasadas entram no lugar do desenho; treinos em faixas finas, com os exercícios abrindo ao tocar.
- **Menu:** Viagens, Pessoas, Linha da vida e Artistas aparecem como subpáginas.
- **Espiritualidade e Bruxaria** com menus próprios, como Estudos. No **Fichário** e nos livros o menu some e volta com a seta na beirada esquerda (ou um toque no risquinho).
- **Ouvir › Artistas:** bandas, cantoras e cantores, com favoritos em cartazes, músicas e álbuns juntados pelo nome, integrantes, shows, notas e ligações.
- **Estudos** sem Tudo | Hoje; "Todos os meses" menor e a faixa de Favoritos do Mês na largura toda; o aviso de baixo não cobre mais o Salvar das janelas.

## 28/12 (16) — Menu encolhido de Espiritualidade, Bruxaria e Estudos ✔
Sem SQL. Encolher o menu dentro de Espiritualidade, Bruxaria ou Estudos mostrava os ícones do menu geral; agora mostra os da parte em que ela está, com o nome ao parar a seta. A seta de cima volta ao menu geral.

## 28/12 (17) — Roda do Ano nova e Estudos da Espiritualidade ✔
- **Roda do Ano:** 20 cenas animadas (trocáveis por foto ou GIF), o próximo Sabá e o próximo Esbá, filtro, pagininha e folha em fichário com Significado (cápsulas), O plano (listas), Montar o ritual, Como foi e Outros anos. Tudo sem pauta.
- Nomes novos das Luas e Lughnasadh em 1º de fevereiro (troca só o que não foi mudado por ela).
- **Estudos** (Bruxaria, Pombagira, Tarô e Baralho Cigano): os dois livros na largura toda, Mapa, Cartões e Tabela, status Pendente, Estudando e Concluído, e tópicos para criar, editar e apagar.
- Cada tópico tem um símbolo próprio, trocável por emoji ou por uma imagem enviada.

## 28/12 (18) — Tarô, Baralho Cigano, Sonhos, Propriedades e Conexão novos ✔
- **Tarô e Baralho Cigano:** as 78 cartas de 1909 (domínio público), folha de cada carta com significado, símbolos do desenho e Minha interpretação; páginas de Naipes, Significados e Tipos de tiragem (embaralhar e tirar separados), e a vista em Tabela.
- **Sonhos** virou um caderno: índice por mês, desenho montado com o que apareceu no sonho, três abas (O sonho, Significado, O que ele me diz), e o menu encolhe para a folha ficar maior.
- **Propriedades e práticas:** folha com descrição, melhor momento (Lua, hora, dia), perguntas editáveis, Correspondências coloridas e o que há no Livro das Sombras.
- **Conexão espiritual:** a vela do dia, o ano em velas, os momentos em linha ou cartões, como cheguei e como saí, o que usei e a intenção.

## 28/12 (19) — Iniciais, bibliotecas, calendários, catálogo e Montar a rotina
- Espiritualidade, Bruxaria e Pombagira com a página inicial da prévia: cartões coloridos, próximos Esbá e Sabá (não em Pombagira), Rotina de hoje, Lua, Estante do ano, Conexão da semana, Estudando agora, Carta para estudar, Último sonho, Próximas datas, Últimas páginas e os livros.
- Cada tradição tem o seu menu e as suas páginas: Estudos, Biblioteca, Calendário, Catálogo de práticas, Montar a rotina e Propriedades e práticas.
- Biblioteca espiritual, bruxa e de Pombagira em Estante, Capas e Livro (Lista, Tabela e Autor no olho).
- Catálogo de práticas por Frequência, Tipo, Automáticas, Lua e Tabela; prática automática por dia da semana e Lua, com as próximas vezes.
- Montar a rotina com Manhã, Tarde e Noite por dia em todas as páginas (geral, casa, beleza, estudos, treinos e espirituais).
- Conserto: no celular, os botões flutuantes já não cobrem o que está no fim da página.

## 29/12 — Biblioteca › Autores e Fichário no centro
- **Autores:** favoritos em cartazes, todos em fotos redondas, "Já estão nos seus livros" (um toque cadastra), paginazinha com a estante, lateral e página grande com os livros, por que eu gosto, frases, quero ler e parecidos. SQL `20270116000000_autores.sql`.
- **Fichário:** título e pastas no centro, em todas as páginas; o menu continua encolhendo.

## 29/12 — Grimórios, Livros das Sombras e menu geral ✔
- Menu geral escondido em todas as páginas: aparece ao passar a seta na beirada esquerda; o alfinete deixa ele aberto.
- Os quatro livros num padrão só: capa dura realista, sumário com a capa em cima e os tópicos embaixo de cada capítulo, menu do livro que encolhe para os símbolos.
- Folhas como as do Notion: capa larga, ícone, texto livre com blocos, divisórias em pastas coloridas, folhas em galeria ou lista, filtro, duplicar.
- Em cada folha: capa (pronta, foto, GIF ou link), ícone, outra capa para a galeria e cor.
- Campos, propriedades, estudo e ligações guardados numa parte que abre no fim da folha.
- Livro das Sombras de Tarô e do Baralho Cigano com capa. GIF em qualquer campo de foto.
- Saíram Caderno de dúvidas, Fontes e Histórico de alterações (nada foi apagado).

## Folhas dos livros como no Fichário (29/12) ✔
- Propriedades em cima, com “+ Nova propriedade”; saiu o bloco “Campos, propriedades e ligações”.
- Folha sem margem, na página toda; divisórias antes do texto.
- “Ligar a outra coisa” e “Mudar os campos” nos três pontinhos.

## Sabás, Esbás e propriedades dentro dos livros (29/12) ✔
- Cada Sabá e Esbá abre a folha dele no Grimório e no Livro das Sombras, e cada propriedade, a folha dela no Grimório.
- Botõezinhos entre a folha, o outro livro e a Roda do Ano (ou Propriedades).

## Altar de hoje e Espiritualidade (29/12) ✔
- Página inicial: floresta com altar e caldeirão; Lua com todas as fases; “Fechar o dia” pequeno.
- Altar de hoje: Lua, próxima Lua, Sabá e Esbá na ordem de quem vem primeiro, atalhos para os Grimórios e Livros das Sombras, Boas para hoje e Feito hoje.
- Vela: escolher uma prática, ritual ou folha dos Livros das Sombras, ou só um momento de conexão.
- Botões do canto: ela escolhe a ordem.
- Espiritualidade: estoque com prateleiras, tabela e lista; partes do Tarô e do Baralho Cigano; Grimório e Livro das Sombras de cada baralho; lanternas, Lua de hoje, Para comprar que anda para o lado e Roda do Ano com a roda de oito raios.
- Produtos de beleza: tabela e lista como as do estoque.
- Correção: no Livro das Sombras dos baralhos, os tipos de tiragem voltaram a aparecer na tiragem.

## 29/12: consertos
- Casa e todas as páginas com blocos: ao deslizar, o que passa por baixo não aparece mais atrás do título do bloco.
- Início › Continuar: o poema mostra a capa.
- Alimentação e Compras: os números de Cardápio e Mercado contam só o que existe (sem itens de listas apagadas ou já fechadas).

## 29/12: melhorias depois de preencher o app
- Início: Próximas contas com dia, valor e botão Pagar; a estante do mês ocupa a largura do bloco.
- Altar: Boas para hoje pela Lua, pelo dia da semana e pelo Sabá ou Esbá do dia; botão Caderno.
- Conexão espiritual › Caderno: um dia por página, no modelo do fichário, com calendário por mês e ano e busca por nome ou data. O botão Caderno do Altar abre ali.
- Casa: cada tarefa pode ter o ícone dela, também imagem ou GIF baixado.
- Compras: a lista nova escolhe itens dos estoques (Alimentação, Casa, Espiritualidade), de Beleza, da Wishlist e de Compras gerais, e a categoria e o estabelecimento entre os que já existem.
- Alimentação: Mercado com quanto comprar, há quanto tempo comprou e valor estimado; cartões com a parte das informações; cadastro de produto separado do de receita (por quanto compra, porções que rende, valor calculado).
- Montar prato: junta Biblioteca e Receitas, tem Prato inteiro e abre também em Receitas.
- Página do produto e da receita: “Receitas com…” mostra os jeitos de preparar, no que cada um vira e as receitas completas.

## 29/12: campos novos, dia do Caderno e jeito de preparar no prato
- No app inteiro (janelas e páginas): os campos e as caixas de editar perderam o bloco lilás; o nome fica em cima e o campo é branco e arredondado. Janelas da Alimentação em verde, sem dourado.
- Caderno: em O dia, um calendário escolhe qualquer dia (os que têm registro ganham um pontinho).
- Produto: dá para escrever o primeiro preço; depois da primeira compra vale a média. Estoque e valores numa faixa só, sem repetir.
- Montar prato: o produto escolhido abre os jeitos de preparar e as receitas completas com ele.

## 29/12: conserto de abertura
- Um arquivo antigo do app que já não existe responde "não encontrado" (antes vinha a página inicial no lugar, guardada por um ano). A página que não abre busca a versão nova sozinha uma vez e, se continuar, mostra o motivo.

## 29/12: páginas principais no mesmo padrão (D358)
Beleza, Saúde, Casa, Alimentação, Finanças, Estudos e Espiritualidade com atalhos em cima e blocos embaixo: rotina, pendências da página (com filtros), o que está acabando e um pouco de cada subpágina. Busca e olho em Beleza e Saúde. Velas palito na Conexão da semana. Sem “Tudo | Hoje”. Sem SQL.

## 29/12: botão “+ Jeito de preparar” (D359)
Na página do produto, no Montar prato e como campo na receita. Sem SQL.

## 29/12: Montar a rotina geral e Quero pesquisar (D360, D361)
A lista por área com busca ao lado da semana inteira, o peso de cada dia, o dia de perto e a sugestão. Em Curiosidades, a aba Quero pesquisar, com blocos em Estudos e na página inicial. Sem SQL.

## 30/12: Quanto rende pelo uso e saco de 5 kg (D362)
Preço e porções podem ficar em branco no cadastro: o preço vem das compras e as porções, do que ela usa. “Compro por” ganhou saco, e as embalagens dizem quanto vem dentro. Botão Usei na página do produto. Sem SQL.

## 30/12: Montar o café e o lanche, com a bebida (D363)
Montar prato começa pelo horário; no café e no lanche tem Para comer (sanduíche, tapioca, frutas, já pronto) e Para beber (vitamina, café, suco, já pronto), com a quantidade de cada coisa. Almoço e jantar no mesmo estilo. Bandeja e pote em “Compro por”, e “Onde aparece” no cadastro. Sem SQL.

## 30/12: Temperos (D364)
Categoria Temperos na Biblioteca, “Também é” para o mesmo produto ficar em duas categorias, e Temperos separados dos ingredientes na receita. Sem SQL.

## 30/12: Biblioteca, receitas e prato (D365)
- Biblioteca: categorias prontas (Frutas; Leite, queijos e frios; Pães e tapioca; Café e chá; Farinha, açúcar e fermento; Chocolate, caldas e coberturas; Pronto para comer); só aparecem as que têm item, com “Ver todas as categorias”. “Onde coloco?” e “Cadastrar vários”.
- Cadastro: “O que é?” com botões (um ou mais, já sugeridos pelo nome) e “Só tem ou acabou” para sal, açúcar, fermento.
- Receitas: o tipo primeiro, “Feita com”, ingrediente escrito do jeito dela (“2 dentes de alho”) e o resto em Mais detalhes. Tipos novos: Sanduíche, Tapioca, Bolos e cookies, Feitos em casa.
- Feitos em casa: “Fiz” desconta os ingredientes e põe o que rendeu no estoque; depois entra em outra receita e no café.
- Montar prato: nada obrigatório, partes vazias em botões pequenos, a receita do produto escolhida ali (Frango xadrez, com peito de frango), a cebola como legume e tempero no mesmo prato, sobremesa com as receitas de doce.
- Conferência antes de publicar: pratos montados saíram da Biblioteca e têm filtro próprio em Receitas; sal, leite e afins mostram “Onde entra” (e não “como preparar”); “só tem ou acabou” entra 1 vez na lista de compras, sem conta de colheres; feito em casa não vai para o cardápio nem para “o que posso fazer”; a tela de baixa ficou alinhada; desenhos certos para açúcar, chantilly, gelo de café e café gelado.

## 30/12/2026 — Exercícios de musculação que ela listou (D366)
- 49 exercícios novos no catálogo, com animação, passo a passo, cuidado, séries e músculo; os que já existiam ficaram com o nome que ela usa (Afundo, Tríceps francês, Rosca direta, Superman…). Todos em Musculação.
- A boneca agora também aparece de frente, de costas e de cima, para elevação lateral, sumô, curva lateral, toque de calcanhar e parecidos.
- Pontapé de burro, boca de incêndio, glúteo em pé e ponte com perna elevada têm lado direito e esquerdo.
- Filtro de músculos: Quadríceps, Posterior, Tríceps e Bíceps separados; o que trabalha mais aquele músculo vem primeiro.

## 30/12/2026 — Revisão do app inteiro, preenchendo de verdade (D367)
- 129 páginas abertas vazias e cheias, e 26 formulários preenchidos (dados "(exemplo)", só no teste): nenhum erro ao abrir ou salvar.
- Rotina: a atividade semanal ou mensal criada hoje não aparece mais como atrasada de um dia em que ainda não existia.
- Saúde e Médicos: o compromisso do tipo Consulta marcado no Calendário aparece em "Próxima consulta" e em Agendados.
- Estoque: o + Produto pergunta "É comida?" (o nome já escolhe); limpeza e higiene não entram mais na Biblioteca de alimentos. No Estoque de Espiritualidade a prateleira segue o nome (antes tudo caía em Ervas).
- Finanças: o aviso do saldo que falta vem em cima, com o botão "Informar o saldo"; "Para pagar e receber" quando há entrada na lista; a categoria não é pedida duas vezes no gasto.
- Evolução com uma semana só não compara a semana com ela mesma. Avaliações do Explorar avisa quando há lugar esperando.
- Formulários: Documento, Pessoa, Marco e Viagem ganharam Cancelar (e "criar outro depois"); em Artista e Autor o nome vem primeiro; a senha do Cofre local vem antes da repetição.
- Páginas vazias: a frase fica num cartão, e a Biblioteca e as Receitas vazias não mostram os filtros zerados.

## Consertos do diagnóstico ✔ (31/12, sem SQL)
O app abre e atualiza mais rápido, funciona sem internet e não perde escrita feita em dois aparelhos; Diário e Diário terapêutico preenchem um ao outro nas perguntas iguais; contas avisam no dia e se atrasarem; próxima consulta e retorno nascem sozinhos; baixa no estoque em qualquer lugar; revisão dos estudos com data; 106 animações de exercícios corrigidas. Detalhes em D368.

## 31/12 — Tudo que escrevi e vínculo com o Livro das Sombras (D369) ✔
- Diário › Tudo que escrevi: diários, leitura, avaliações, sonhos, conexão, livros, tiragens, poemas, hobbies e estudos, por dia, em caderno ou calendário, com filtro de origem.
- Momento de conexão ↔ página do Livro das Sombras ou do Grimório, quando ela quiser. Sem SQL.

## Cartão, remédios, consulta única e botão de adicionar (31/12) ✔
- **Cartão de crédito** (Finanças): cartões por apelido, compras em até 12 vezes, fatura do mês, próximas faturas e “Paguei esta fatura” (D370).
- **Remédios e vacinas** (Saúde): o que tomar hoje, quanto tem na caixa, a semana, aviso no celular com “Tomei” e “Daqui a pouco”, vacinas com a foto da carteirinha (D371).
- **Consulta única:** a mesma consulta no Calendário e em Médicos; mudar num lado muda no outro (D372).
- **Botão +** no celular e escrever rotina, hábito, pendência e parcelas do seu jeito (D373).
- Migração `20270117000000_cartao_remedios_consulta.sql`.

## Receita, Biblioteca, Tudo que escrevi e página inicial (31/12) ✔
- Receita com **+ Ingrediente** e **+ Tempero** em listas separadas; revisão de nomes, medidas e desenhos da Biblioteca e das Receitas (D374).
- **Tudo que escrevi** virou página de Palavras (D375).
- Página inicial espera os blocos dela chegarem e nunca grava o padrão por cima (D376). Sem SQL.

## Treinos por modalidade (31/12) ✔
- Catálogos de treinos e de exercícios com as modalidades em cartões, lápis em cada uma e **+ Modalidade** (nome, cor, tipos e partes do corpo) (D377).
- Yoga com tipos (Hatha, Vinyasa, Yin, Restaurativa, Respiração); músculos em cápsulas brancas em todas as modalidades (D377).
- Mais 299 exercícios com animação: Yoga 97, Pilates 80, Postura 82, Alongamento 74, Musculação 78 (D378).
- Os treinos de yoga cadastrados só com o nome ganham as posturas, na ordem (D379). Sem SQL.

## Presente, viagem e desejo da casa ligados (01/01) ✔
- A ideia de presente (Pessoas) vai para a Wishlist; **Antes de viajar** na viagem são pendências de verdade; desejo da casa comprado entra no Estoque (D380). Sem SQL.

## Yoga em fluxo, hábitos ligados e ajustes (01/01)
- **Yoga em fluxo:** iniciar um treino de yoga abre uma tela calma, sem séries nem carga. A boneca passa de uma postura para a outra, com a respiração guiada, sino, ritmo e “Eu passo”. Termina no resumo de sempre e vai para o histórico.
- **Hábito ligado ao que ela faz:** “Marcar sozinho quando eu fizer” aceita uma ou mais coisas: uma modalidade, um treino, um idioma, uma atividade da rotina, um hobby, leitura, diários, poemas, práticas, refeições, remédios, beleza e casa. O nome do hábito já sugere a ligação.
- **Tudo que escrevi:** primeira página de Palavras no menu, com ícone próprio (ficava logo abaixo do Diário terapêutico e parecia parte dele).
- **Dois treinos de postura:** alinhar a coluna e alinhar a lombar, com 9 exercícios do Catálogo cada.
- **Treinos de hoje:** blocos mais baixos. **Especialidades:** blocos do mesmo tamanho, ocupando a largura da tela.
