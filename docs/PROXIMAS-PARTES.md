# Próximas partes (já aprovadas pela usuária em 03/12/2026)

Prévia aprovada: https://claude.ai/artifact/6Uaf8cgMZ3JUmCsFKEXuK8 (arquivos Paletas-Fontes, Menu, Botoes, Main, Ornamentos, Visualizacoes).
Não é preciso nova prévia: implementar, testar (vitest + e2e nos 3 tamanhos) e publicar direto na `main`.
Se precisar de SQL novo: mandar o SQL para ela rodar no Supabase e só fazer o push depois que ela confirmar.
Ordem combinada: Parte 4 (feita), 3 (feita), 5 (feita). Depois delas: as páginas que faltam, incluindo 4 páginas novas criadas do zero (a usuária vai explicar quais). Tudo em português do Brasil.

## Parte 4 — Paletas e fontes ✔ FEITA (ver CHANGELOG)
- 16 paletas claras novas: Pêssego e sálvia, Lavanda e creme, Céu da manhã, Terracota suave, Chá verde, Areia e ouro, Quartzo rosa, Nuvem, Lilás e prata, Coral e creme, Menta e lavanda, Baunilha, Ameixa clara, Azul porcelana, Oliva e linho, Pôr do sol.
- 10 paletas escuras: Noite de lua, Ametista profunda, Vinho e ouro, Floresta noturna, Oceano à meia-noite, Grafite e rosa, Céu estrelado, Chocolate e cobre, Musgo e ouro, Berinjela.
- Modo "Automático": claro de dia, escuro à noite (horário de Brasília).
- Nas paletas escuras, as cores dos pilares ficam mais claras (legíveis).
- Os valores hex estão no arquivo Paletas-Fontes.dc.html da prévia (ler o artefato).
- Fontes de título novas: EB Garamond, Libre Baskerville, Crimson Pro, Spectral, Marcellus, DM Serif Display, Prata, Gilda Display, Cardo, Bellefair, Petrona, Old Standard TT, Noto Serif Display (além das atuais).
- Fontes de texto novas: Jost, DM Sans, Lexend, Nunito, Work Sans, Source Sans 3, Figtree, Karla, Mulish, Outfit, Plus Jakarta Sans, Rubik, Open Sans (além das atuais).
- Fontes em `src/design-system/tokens/fonts.ts` (fontsource, carregadas sob demanda); paletas em `src/design-system/tokens/presets.ts`.

## Parte 3 — Visual ✔ FEITA (ver CHANGELOG)
- Botões estilo B:
  - principal: pílula, `linear-gradient(135deg,#c96aa0 0%,#9c3570 60%,#7a1f52 100%)`, texto branco, sombra `inset 0 1px 0 rgba(255,255,255,.35), 0 10px 22px -10px rgba(122,31,82,.8)`;
  - secundário: pílula, `linear-gradient(180deg,#fff,#f6eef5)`, sombra `inset 0 1px 0 #fff, 0 0 0 1px #e6d4e6`;
  - discreto: raio 14, fundo #f4e8f1, cor #8a3264;
  - pequeno: raio 12, branco com borda 1px;
  - só ícone: 40px, raio 14, branco em degradê;
  - perigo: raio 16, fundo #fbe9ec, cor #b3263e (o perigo principal nas confirmações usa degradê #e0607a→#b3263e);
  - abas: caixa raio 18, fundo #f6eef5; aba ativa branca, raio 14, cor #8a3264, sombra `0 2px 8px -3px rgba(122,31,82,.35)`;
  - chips de filtro: raio 12; ativo branco com `0 0 0 1.5px #c96aa0`; inativo fundo #f6eef5.
  - As cores devem seguir a paleta escolhida (tokens), não ficar fixas.
- Menu A, claro e etéreo:
  - fundo em degradê #fbf3f8→#f3e7f1; item ativo em pílula com degradê malva;
  - grupos que recolhem com setinha, e o estado fica salvo;
  - Espiritualidade com as subpáginas Bruxaria, Pombagira, Calendário espiritual e Conexão espiritual (marcadas "em construção");
  - menu recolhido mostra só os ícones; passar o mouse ou tocar mostra as subpáginas; no celular, o mesmo menu numa gaveta.
- Ícones duotom (círculo tingido + traço), na cor do pilar nas páginas de pilar e malva nas outras:
  - Dashboard: grade; Caixa de entrada: bandeja; Calendário: calendário; Rotina: sol; Hábitos: setas de repetir; Pendências: checklist;
  - Casa: casa; Metas: alvo; Mercado: cesta; Finanças: carteira; Saúde: coração; Estudos: livro aberto;
  - Espiritualidade: lua com estrela; Bruxaria: caldeirão; Pombagira: rosa; Calendário espiritual: calendário com lua; Conexão espiritual: vela;
  - Beleza: brilho; Wishlist: presente; Explorar: bússola; Inspirações: pena; Assistir: claquete; Hobbies: paleta de pintura;
  - Biblioteca: livros; Gêneros: etiquetas; Cofre: chave; Configurações: engrenagem; Guia: livro com marcador; Ajuda: balão de ajuda.
  - A usuária pode trocar o ícone de qualquer página em Personalizar.
- Dashboard:
  - saudação "Bom dia" (5h–12h), "Boa tarde" (12h–18h), "Boa noite" (18h–5h), com relógio grande e "horário de Brasília"; o relógio pode ser escondido em Personalizar;
  - fase da Lua numa faixa fina: Lua de 30px, nome em serifa 18px, texto tipo "26% · nova em 8/12", borda leve, sem sombra pesada; tocar abre os detalhes da Lua;
  - ao lado, fora da faixa: vela de cera acesa (54×68) num castiçal de ferro simples com alça e filete dourado; a chama balança e o brilho pulsa (CSS); sem texto embaixo, só a dica "Registrar conexão espiritual"; tocar abre o registro da conexão espiritual. O SVG está em Main.dc.html da prévia;
  - o botão de pena da Caixa de entrada continua igual.
- Ornamentos:
  - 11 novos em linha dourada fina: Lua e estrelas, Olho místico, Lavanda, Vela, Cristais, Mariposa, Lótus, Sol e Lua, Carta de tarô, Constelação, Rosa dos ventos;
  - "Adicionar o seu" (PNG/SVG do aparelho);
  - escolher por página (cabeçalho e estado vazio) em Personalizar › Ornamentos.

## Parte 5 — Catálogo de visualizações ✔ FEITA (ver CHANGELOG)
- 12 novas, no mesmo catálogo das atuais: Linha do tempo, Agenda corrida, Roda lunar, Ano inteiro, Matriz importante×urgente, Foco do dia, Diário de bolinhas, Por pilar, Mapa de calor do ano, Corrente, Equilíbrio dos pilares, Contagem regressiva.
- O botão "Visualizações" de cada página lista todas as que fazem sentido; ela escolhe quais viram abas.
- Calendário: Mensal, Semanal, Diária, Linha do tempo, Agenda, Ano, Roda lunar, Contagem, Lista, Tabela.
- Pendências: as 9 atuais + Mensal, Semanal, Diária, Linha do tempo, Agenda, Ano, Matriz, Foco, Bolinhas, Por pilar, Contagem.
- Hábitos: Diária, Semanal, Mensal, Evolução, Mapa de calor, Corrente, Ano, Equilíbrio, Tabela, Cards.
- Rotina: agora dentro do Calendário (Melhorias 2), com Lista e Tabela da rotina nas do Calendário.

## Melhorias ✔ FEITAS (ver CHANGELOG)
Prévia aprovada: https://claude.ai/artifact/3ZGM1rKev7gKhCGEuvLgXL

## Melhorias 2 ✔ FEITAS (ver CHANGELOG), com os ajustes do Calendário (sem filtros, Diária em lista por período)
Prévia aprovada: https://claude.ai/artifact/VHqbdegz7WaaYGrnm7jrvX

## Próximo
- As páginas que faltam, incluindo 4 páginas novas criadas do zero (a usuária vai explicar quais).

## Depois (não agora)
- Espiritualidade: cor de cada fase da Lua.
