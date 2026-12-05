/** Textos curtos da caixa "Como usar" de cada página (o Guia tem tudo em detalhe). */
export interface HelpTip {
  title: string
  text: string
}

export const PAGE_HELP: Record<string, HelpTip[]> = {
  dashboard: [
    { title: 'O resumo do seu dia', text: 'Os números do topo e os blocos puxam das outras páginas. Marcar algo aqui marca lá também, e vice-versa.' },
    { title: 'Rotina', text: 'No bloco Rotina, escolha Diária (o que é de hoje), Semanal (a semana em quadradinhos) ou Mensal (o mês, com quanto foi feito em cada dia).' },
    { title: 'Vela e Lua', text: 'A vela acende quando você registra uma prática espiritual no dia e, acesa, acompanha todas as páginas em cima dos botões redondos. Toque na Lua para ver a fase, o signo da Lua e as suas etiquetas de cada fase (energia, correspondências, feitiços, rituais e banhos), com uma cor para cada fase.' },
    { title: 'Personalizar e editar', text: 'O botão redondo dividido tem a engrenagem (Personalizar: blocos de qualquer página, os números do topo e o jeito deles, botões redondos, arrumações salvas e aparência) e o lápis (Editar página: arraste a alça para mover, puxe a borda para mudar o tamanho, ⋯ para mais opções). O dadinho abre o Sorteio.' },
  ],
  inbox: [
    { title: 'Para não esquecer', text: 'Tudo o que você anota rápido (no campo do topo ou no botão de pena) cai aqui, sem precisar decidir na hora onde vai.' },
    { title: 'Organizar', text: 'Depois, “Organizar” transforma o item numa tarefa de uma página ou num compromisso do Calendário, e ele sai daqui.' },
    { title: 'Resolvido', text: 'O ✓ é para o que não precisa ir para lugar nenhum.' },
  ],
  calendario: [
    { title: 'Mensal', text: 'O mês inteiro com o que tem data marcada: compromissos, tarefas com prazo e o que é mensal (rotina do mês, coisas de todo mês ou todo ano).' },
    { title: 'Semanal', text: 'Tudo da Mensal mais o que é de um dia da semana: “toda segunda”, rotina e hábitos de dias fixos.' },
    { title: 'Diária', text: 'Tudo, inclusive a rotina do dia (com os passos) e os hábitos de todo dia, separado em Manhã, Tarde, Noite e Sem horário.' },
    { title: 'Você escolhe', text: 'Ao criar ou editar, “Aparece no Calendário” fica em Automático (a regra acima). Se quiser, marque à mão em quais das 3 visões o item aparece.' },
  ],
  habitos: [
    { title: 'Hábito', text: 'O que você quer fazer com frequência (todo dia, X vezes por semana ou no mês) e acompanhar a constância.' },
    { title: 'Diária, Semanal e Mensal', text: 'O check de hoje, a semana em grade e o mês em quadradinhos. Dias que não são do hábito ficam cinza.' },
    { title: 'Evolução', text: 'Quanto foi feito na semana, no mês ou no ano, as sequências e o que precisa de atenção.' },
    { title: 'Diferente da rotina', text: 'Rotina é o que já faz parte do seu dia (com horário e passos). Hábito é o que você está construindo e quer ver a sequência.' },
  ],
  pendencias: [
    { title: 'Tudo o que falta fazer', text: 'Junta as tarefas de todas as páginas. A Lista abre no dia, com as atrasadas primeiro.' },
    { title: 'Prazo', text: '“Com data” aparece no Calendário e pode atrasar. “Sem prazo” fica em “Quando der” e nunca atrasa.' },
    { title: 'Trocar na hora', text: 'As etiquetas com borda tracejada (pilar, status, prioridade, prazo) trocam ali mesmo. O nome abre a mini página.' },
    { title: 'Jeitos de ver', text: 'Kanban por status, Matriz importante × urgente, Foco do dia (as 3 mais importantes) e outras, em “Visualizações”.' },
  ],
  casa: [
    { title: 'O resumo da casa', text: 'O que fazer hoje, a semana por cômodo, o que é do mês e a wishlist da casa, separada por cômodo.' },
    { title: 'Catálogo de cômodos', text: 'É a lista de tudo o que existe para fazer em cada cômodo. Lá você também escolhe a cor de cada cômodo.' },
    { title: 'Rotina da casa', text: 'Só o que está “na rotina” entra lá, no Calendário e aqui, com check.' },
  ],
  'casa-catalogo': [
    { title: 'Tudo o que existe para fazer', text: 'Cada cômodo tem tarefas de todo dia, toda semana e todo mês, com passo a passo, produtos, tempo e dicas.' },
    { title: 'Pôr na rotina', text: 'Uma tarefa só entra na Rotina da casa e no Calendário quando você toca em “+ pôr na rotina”.' },
    { title: 'Cor do cômodo', text: 'Escolha o cômodo › Editar › Cor. As tarefas dele aparecem nessa cor no Calendário e na página principal.' },
  ],
  'casa-rotina': [
    { title: 'O que você faz na casa', text: 'As tarefas do Catálogo que estão na rotina, com check. “+ Do catálogo” traz mais.' },
    { title: 'Diária, Semanal e Mensal', text: 'A Diária agrupa por cômodo ou por período e mostra as atrasadas. Na Semanal, as de todo dia ficam numa linha só.' },
    { title: 'No Calendário', text: 'Essas tarefas aparecem também no Calendário, na cor do cômodo.' },
  ],
  metas: [
    { title: 'Meta', text: 'Um resultado que você quer alcançar (ex.: ler 20 livros, guardar R$ 5.000). Pode contar sozinha pelo que você já faz: hábitos, rotina, pendências ou tarefas da casa.' },
    { title: 'Projeto', text: 'Um trabalho com começo e fim, dividido em etapas (ex.: organizar a festa). Cada etapa vira uma pendência e, com prazo, aparece no Calendário.' },
    { title: 'Juntos', text: 'Um projeto pode ser ligado a uma meta: ele é o caminho, a meta é o resultado.' },
    { title: 'Filtros', text: 'Pendentes (ainda não começou), Em progresso, Concluídas e Todas.' },
  ],
  explorar: [
    { title: 'Lugares para conhecer', text: '“+ Novo lugar” guarda fotos, tipo, cidade, endereço, preço e notas.' },
    { title: 'Os números são filtros', text: 'Quero conhecer, Planejados, Visitados e Todos: toque num número para ver só aqueles.' },
    { title: 'Visita', text: '“Agendar visita” põe no Calendário. Depois de ir, marque “Já visitei” e dê a nota.' },
  ],
  inspiracoes: [
    { title: 'Suas pastas e playlists', text: 'Organize o que você salva no Instagram, TikTok, Pinterest e YouTube: categoria › subcategoria.' },
    { title: 'Categorias', text: 'Toque num cartão para entrar. “‹ Todas as categorias” volta.' },
    { title: 'Links', text: 'As bolinhas coloridas abrem o link. As apagadas são redes sem link: tocar põe um.' },
  ],
  generos: [
    { title: 'Gênero e subgênero', text: 'Toque num cartão para ver os subgêneros, a descrição, a vibe, as referências e o que você já viu e leu dele.' },
    { title: 'Ligar aos títulos', text: 'Na página do filme ou da série, em Editar informações, escolha o gênero e o subgênero. Eles aparecem aqui sozinhos.' },
    { title: 'Favoritos', text: 'A estrela favorita um gênero ou subgênero; “★ Favoritos” mostra só eles.' },
  ],
  assistir: [
    { title: 'O resumo', text: 'Atalhos para Filmes, Séries e Avaliações, o que você está assistindo e os números do seu ano.' },
    { title: '+1 episódio', text: 'Em “Continuar assistindo”, o botão marca o próximo episódio como visto.' },
  ],
  'assistir-filmes': [
    { title: 'Contadores', text: 'Os números do topo também filtram: Todos, Quero assistir, Assistindo e Finalizados.' },
    { title: 'A página do filme', text: 'Toque no pôster para abrir: nota (com meia estrela), review guiada, personagens, trilha sonora, favoritos e créditos.' },
    { title: 'Franquias', text: 'Em Editar informações, diga de qual franquia o filme faz parte e a ordem. A franquia tem a página dela, com a review geral.' },
  ],
  'assistir-series': [
    { title: 'Temporadas e episódios', text: 'Na página da série, marque cada episódio visto. No primeiro ela vira Assistindo; no último, Finalizada.' },
    { title: 'Reviews', text: 'A série inteira, cada temporada e cada episódio têm nota e review próprias.' },
    { title: 'Contadores', text: 'Os números do topo também filtram: Todas, Quero assistir, Assistindo e Finalizadas.' },
  ],
  'assistir-avaliacoes': [
    { title: 'Duas abas', text: 'Em cima: Escritas (as prontas, com filtros de gênero, nota e ano) e Para escrever (o que você terminou e ainda não avaliou).' },
    { title: 'A escrita guiada', text: 'Abre em etapas de perguntas. Pule, esconda as que não quiser e crie as suas em “+ minha pergunta”. Salva sozinha.' },
    { title: 'Jeito de escrever', text: 'Conversa ou Cartão: escolha no botãozinho “Jeito de escrever”. Vale para todas as avaliações.' },
    { title: 'Me lembra', text: 'Em cada pergunta, “me lembra” liga uma música, um filme, um livro, um lugar ou o que quiser.' },
  ],
  'biblioteca-avaliacoes': [
    { title: 'Duas abas', text: 'Escritas (as prontas, com filtros de gênero, nota e ano) e Para escrever (os livros lidos sem avaliação).' },
    { title: 'A escrita guiada', text: 'Etapas de perguntas que você pode pular, esconder ou trocar pelas suas. O jeito de escrever muda no botãozinho.' },
  ],
  avaliacoes: [
    { title: 'Tudo junto', text: 'Filmes, séries, livros e lugares num lugar só. Os chips Tudo, Filmes, Séries, Livros e Lugares filtram.' },
    { title: 'Duas abas', text: 'Escritas (as prontas, com filtros de gênero, nota, ano e busca) e Para escrever (o que falta avaliar).' },
    { title: 'Jeitos de ver', text: 'Nas Escritas, escolha Lista, Tabela, Pôsteres ou Cartões. O app lembra a sua escolha.' },
  ],
  'explorar-avaliacoes': [
    { title: 'Lugares visitados', text: 'Quando você marca “Fui!”, o lugar aparece aqui pedindo a avaliação guiada.' },
    { title: 'A escrita guiada', text: 'Ambiente, atendimento, preço, dicas e o que o lugar te lembra. A nota vai também para o cartão do lugar.' },
  ],
  biblioteca: [
    { title: 'Atalhos', text: 'Livros, Estante e Avaliações, com os números de cada uma.' },
    { title: 'Lendo agora', text: 'Anote a página em que parou e ela entra no diário de leitura. “Terminei” marca o livro como lido.' },
    { title: 'O seu ano', text: 'Livros lidos, páginas e nota média deste ano, e os gêneros que você mais leu.' },
  ],
  'biblioteca-livros': [
    { title: 'Novo livro', text: 'Busque pelo ISBN (atrás do livro, perto do código de barras) ou pelo título: os dados e a capa se preenchem sozinhos.' },
    { title: 'Contadores', text: 'Os números do topo também filtram: Todos, Quero ler, Lendo e Lidos.' },
    { title: 'Visualizações', text: 'Capas, Tabela (com colunas que você liga e desliga), Lista, Kanban e Por ano.' },
    { title: 'Página do livro', text: 'Toque no livro: status, nota, a página em que está, review guiada, diário de leitura, citações e o jeito dele na Estante.' },
  ],
  'biblioteca-estante': [
    { title: 'Sozinha', text: 'Os livros marcados como Lido entram aqui na ordem em que você leu, no tamanho de verdade.' },
    { title: 'Arrumar a estante', text: 'Escolha se cada livro fica em pé, inclinado ou deitado em pilha (e em cima de qual).' },
    { title: 'Enfeites', text: '“+ Enfeite” põe vaso, vela, cristais, plantinha ou uma foto sua, na prateleira, no lugar e no tamanho que quiser. Toque num enfeite para mudar ou tirar.' },
    { title: 'Lombada', text: 'A cor vem da capa. Na página do livro, em “Na estante”, troque a cor, a letra ou mande uma foto da lombada de verdade.' },
  ],
  hobbies: [
    { title: 'Contadores', text: 'Os números do topo também filtram: Todos, Quero aprender, Praticando e Pausados.' },
    { title: 'Visualizações', text: 'Cards (com a foto de capa), Tabela e Galeria de fotos (tudo o que você fez, junto).' },
    { title: 'Página do hobby', text: 'Toque no hobby: diário guiado, materiais em etiquetas, wishlist, links para aprender, horário no Calendário e as fotos do que você fez, com data e legenda.' },
    { title: 'Diário guiado', text: 'O que fez, o que aprendeu, como se sentiu, o tempo, a próxima coisa para tentar e uma foto. O jeito de escrever muda no botãozinho.' },
    { title: 'Pôr no Calendário', text: 'Só uma vez, dias da semana, a cada N dias ou todo mês, com horário e “até” quando quiser.' },
    { title: '✦ Sortear', text: 'Não sabe o que praticar? O Sorteio tira uma carta entre os seus hobbies. “Bora!” passa para Praticando.' },
  ],
  ouvir: [
    { title: 'Duas páginas', text: 'Ouvir tem a Música (suas músicas, álbuns e playlists) e os Sons (sons, ambientes e frequências). Os atalhos levam direto para cada parte.' },
    { title: 'Favoritos', text: 'Os ambientes, playlists e músicas com ★ ficam aqui para tocar com um toque.' },
    { title: 'Tocados há pouco', text: 'O que você tocou por último, para tocar de novo.' },
  ],
  musica: [
    { title: 'Abas', text: 'Resumo, Músicas, Álbuns e Playlists. O número ao lado de cada aba é quantos você tem.' },
    { title: 'Tocar', text: 'Com o link do Spotify ou do YouTube, o ▶ toca aqui dentro, no player do botão de música. Trocar de página não para.' },
    { title: 'Playlists', text: 'Junte as suas músicas na ordem que quiser: arraste pelo ⋮⋮ ou use ↑ ↓.' },
  ],
  sons: [
    { title: 'Sons', text: 'Toque nos sons para misturar, separados por grupos. Em “Tocando agora”: volume de cada um, timer e “Salvar ambiente”.' },
    { title: 'Ambientes', text: 'Misturas prontas e as suas. Todos podem ser editados (até os prontos) e excluídos; os tirados ficam em “Tirados” para trazer de volta. ★ favorita.' },
    { title: 'Frequências', text: 'Geradas pelo app. As marcadas “fone” precisam de fone. “Editar” troca o texto.' },
  ],
  wishlist: [
    { title: 'Tudo junto', text: 'Os desejos da Casa, de cada Hobby e os outros, separados por área. Os chips Casa, Hobbies e Outros filtram.' },
    { title: 'Contadores', text: 'Quero, Pesquisando, Comprado e Todos também filtram. O total mostra quanto falta comprar.' },
    { title: 'Mini página', text: 'Toque num item: status, preço e loja, link, de onde ele é. “Editar” muda tudo; a mesma mini página abre na Casa e nos Hobbies.' },
  ],
}
