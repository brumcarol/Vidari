/**
 * Favoritos do Mês (28/12): as categorias e perguntas iniciais do pedido. São criadas uma vez e depois são dela.
 * Depois do “>” vem de onde sai cada coisa (as etiquetas de `FavSource.tags`); sem “>”, a busca olha todas as páginas.
 */
export const FAV_CATEGORIES: { key: string; name: string; subs: string[] }[] = [
  {
    key: 'cultura',
    name: 'Cultura e entretenimento',
    subs: ['Livro>livro', 'Filme>filme', 'Série>serie', 'Temporada ou episódio>temporada', 'Documentário>titulo', 'Animação ou anime>titulo', 'Saga ou coleção>saga,franquia', 'Conto>livro,poema', 'Poesia>poema,fragmento', 'Personagem>personagem', 'Casal fictício', 'Universo fictício>saga,franquia', 'Cena>cena', 'Frase ou trecho>trecho,fragmento', 'Trilha sonora>trilha,album,playlist', 'Peça de teatro', 'Jogo'],
  },
  { key: 'musica', name: 'Música e áudio', subs: ['Música>musica', 'Álbum>album', 'Playlist>playlist', 'Artista', 'Banda', 'Show>lugar,compromisso', 'Versão ao vivo>musica', 'Podcast', 'Episódio de podcast', 'Letra de música>musica', 'Descoberta musical>musica,album,playlist'] },
  {
    key: 'gastronomia',
    name: 'Gastronomia',
    subs: ['Comida>item:comida,receita', 'Prato>item:comida,receita', 'Bebida>item:bebida,receita', 'Doce>item:comida,receita', 'Sobremesa>item:comida,receita', 'Receita>receita', 'Lanche>item:comida,receita', 'Café da manhã>item:comida,receita', 'Restaurante>lugar', 'Cafeteria>lugar', 'Estabelecimento>lugar', 'Combinação de sabores', 'Ingrediente>ingrediente', 'Descoberta gastronômica>item,receita,ingrediente'],
  },
  {
    key: 'cotidiano',
    name: 'Cotidiano e lazer',
    subs: ['Hobby>hobby', 'Hábito>habito', 'Atividade>atividade,tarefa,hobby', 'Passeio>lugar', 'Lugar>lugar', 'Experiência>item:experiencia,lugar', 'Viagem>lugar', 'Programa de fim de semana>lugar,compromisso', 'Aplicativo', 'Site', 'Ferramenta', 'Compra>compra,desejo,gasto,item:produto', 'Produto>item:produto,produto,compra,desejo', 'Descoberta', 'Pequeno prazer', 'Rotina>atividade', 'Método de organização', 'Objeto>desejo,compra', 'Presente>desejo,compra'],
  },
  {
    key: 'memorias',
    name: 'Memórias e afetos',
    subs: ['Dia favorito>dia', 'Momento favorito>dia,compromisso', 'Experiência especial>lugar,item:experiencia,dia', 'Conquista>meta,projeto', 'Lembrança>dia', 'Pessoa especial', 'Conversa marcante>dia', 'Surpresa', 'Celebração>compromisso', 'Pequena vitória>meta,tarefa', 'Fotografia', 'Frase marcante>trecho,fragmento', 'Momento engraçado', 'Momento de paz', 'Algo pelo qual senti gratidão', 'Algo que quero lembrar deste mês'],
  },
  {
    key: 'estudos',
    name: 'Estudos e desenvolvimento',
    subs: ['Assunto estudado>estudo', 'Aula>material,estudo', 'Curso>material,estudo_grupo', 'Caderno>estudo', 'Conteúdo>estudo,material', 'Livro de estudo>livro,material', 'Técnica de aprendizagem', 'Descoberta intelectual>estudo', 'Conceito>estudo', 'Conhecimento adquirido>estudo', 'Projeto>projeto', 'Ferramenta de estudo', 'Evolução pessoal>meta', 'Melhor material>material', 'Aprendizado mais importante>estudo', 'Habilidade desenvolvida>estudo_grupo,hobby'],
  },
  { key: 'beleza', name: 'Beleza e autocuidado', subs: ['Produto de cabelo>produto', 'Produto de pele>produto', 'Maquiagem>produto', 'Perfume>produto', 'Look>look,combinacao', 'Acessório>peca', 'Penteado>referencia', 'Ritual de autocuidado>beleza', 'Produto de beleza>produto', 'Serviço', 'Descoberta de beleza>produto,referencia'] },
  {
    key: 'espiritualidade',
    name: 'Bruxaria e espiritualidade',
    subs: ['Feitiço>e:feitico,e:feiticos', 'Ritual>e:ritual,e:rituais', 'Poção>e:pocao,e:pocoes', 'Spray>e:spray,e:sprays', 'Óleo>e:oleo,e:oleos', 'Banho>e:banho,e:banhos', 'Amuleto>e:amuleto,e:amuletos,e:talisma,e:talismas', 'Erva>e:ervas', 'Cristal>e:cristais', 'Incenso>e:incensos', 'Vela>e:velas,e:velas-e-consagracao', 'Oferenda>e:oferendas', 'Prática espiritual>e:pratica,e:realizacao', 'Estudo espiritual>e:ficha,e:pagina', 'Descoberta>espirito,espirito_registro', 'Momento espiritual>espirito_registro', 'Experiência espiritual>espirito_registro', 'Intuição>e:tiragem,e:sonho', 'Simbolismo>e:simbolos,e:carta', 'Conexão>espirito_registro', 'Prática de bruxaria>e:bruxaria-pratica', 'Prática relacionada à Pombagira>e:pombagira-pratica', 'Prática relacionada à Wicca>e:bruxaria-pratica', 'Celebração espiritual>e:celebracao,e:ano'],
  },
]

/** As que já vêm ligadas aparecem primeiro; as outras ela liga em “Categorias e perguntas”. */
export const FAV_QUESTIONS: { cat?: string; scope?: 'edicao'; list: string[] }[] = [
  { list: ['O que mais gostei nele?', 'O que o tornou especial neste mês?', 'Como me fez sentir?', 'O que aprendi?', 'Qual detalhe mais me marcou?', 'Eu escolheria novamente?', 'Eu recomendaria?', 'Quero repetir essa experiência?', 'Que palavra define esse favorito?', 'Qual frase representa essa escolha?', 'Há algo que quero lembrar sobre ele?'] },
  { cat: 'cultura', list: ['Qual trecho mais me marcou?', 'Qual personagem mais gostei?', 'Qual cena ficou na minha memória?', 'O que achei da história?', 'Qual foi a maior surpresa?', 'O que aprendi com essa obra?', 'Quero reler ou assistir novamente?', 'Que emoção ficou depois de terminar?'] },
  { cat: 'musica', list: ['Por que ouvi tanto essa música?', 'Qual trecho da letra me representa?', 'Em que momento costumo ouvi-la?', 'Que lembrança ela desperta?', 'Qual álbum mais ouvi?', 'Que artista descobri neste mês?'] },
  { cat: 'gastronomia', list: ['O que mais gostei no sabor?', 'Qual ingrediente ou detalhe se destacou?', 'Quero comer ou preparar novamente?', 'Onde experimentei?', 'O que tornou essa comida especial?'] },
  { cat: 'cotidiano', list: ['O que mais gostei do lugar?', 'Qual foi o melhor detalhe?', 'Com quem fui?', 'Quero voltar?', 'O que tornaria a experiência ainda melhor?'] },
  { cat: 'estudos', list: ['O que aprendi?', 'Qual conhecimento foi mais útil?', 'Qual assunto despertou minha curiosidade?', 'Como posso aplicar esse conhecimento?', 'O que quero aprofundar?'] },
  { cat: 'espiritualidade', list: ['Qual foi a prática escolhida?', 'Por que foi especial?', 'Qual intenção estava envolvida?', 'O que percebi ou senti?', 'Que elemento, erva, cristal ou símbolo se destacou?', 'Quero repetir essa prática?', 'Qual descoberta espiritual quero preservar?'] },
  { cat: 'memorias', list: ['O que aconteceu?', 'Por que quero me lembrar disso?', 'Quem estava presente?', 'Qual detalhe tornou esse momento especial?', 'Que foto representa essa lembrança?'] },
]
