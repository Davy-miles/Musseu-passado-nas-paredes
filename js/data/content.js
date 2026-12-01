/* =============================================================================
   content.js — textos do museu (painéis, quiz, linha do tempo, conquistas, ajuda)
   -----------------------------------------------------------------------------
   Só dados. As obras ficam em artworks.js e os livros em books.js.
   ========================================================================== */
'use strict';

/* ---------- painéis de parede e totens informativos ----------
   x, z = posição no piso; ry = rotação (0 = texto voltado para +z/sul); h0 = altura da base
   kind: 'wall' (placa presa à parede) ou 'stand' (totem de pé, como nos museus) */
const PANELS = [
  { kind: 'stand', x: -5.2, z: 9.2, ry: 0.35, head: 'O CLASSICISMO',
    body: 'Entre os séculos XVI e XVIII, artistas e escritores europeus voltaram-se à Antiguidade greco-romana como modelo de beleza, razão e equilíbrio. Valorizavam a clareza, a harmonia das proporções, a imitação dos antigos e o domínio da emoção pela razão. Em Portugal, o Classicismo começa por volta de 1527, com a volta de Sá de Miranda da Itália, e vai até 1580, ano da morte de Camões.' },
  { kind: 'stand', x: 5.2, z: 9.2, ry: -0.35, head: 'DO CLÁSSICO AO NEOCLÁSSICO',
    body: 'Em meados do século XVIII, as escavações de Herculano (1738) e Pompeia (1748) e as ideias de Winckelmann reacenderam o fascínio pela Antiguidade. O Neoclassicismo reagiu ao exagero do Barroco e do Rococó com formas nítidas, temas históricos e virtudes cívicas. Siga para a pintura a oeste, o mito e a paisagem a leste, as letras ao fundo e as três salas do Anexo Norte.' },
  { kind: 'wall', x: 0, y: F + 8.7, z: -33.9, ry: 0, w: 5.4, h: 2.1, head: 'AS REGRAS DO CLASSICISMO',
    body: 'Imitação dos modelos antigos; clareza e equilíbrio da forma; verossimilhança; decoro; unidades de tempo, lugar e ação no teatro; a razão controlando a emoção. Na literatura, o ideal se expressa na epopeia, na tragédia, na comédia e no soneto.' },
  { kind: 'stand', x: -15.2, z: -12.2, ry: Math.PI / 2 + 0.5, head: 'PINTURA NEOCLÁSSICA',
    body: 'Jacques-Louis David e seus alunos transformaram a pintura de história em escola de virtude: composições em friso, desenho firme, cores sóbrias e heróis da Roma republicana. Depois de 1789, a mesma linguagem serviu à Revolução e ao Império de Napoleão.' },
  { kind: 'stand', x: 15.2, z: -12.2, ry: -Math.PI / 2 - 0.5, head: 'MITO, PAISAGEM E FILOSOFIA',
    body: 'Rafael reuniu os filósofos antigos num templo ideal; Poussin e Claude Lorrain compuseram paisagens ordenadas como um teatro, com ruínas e luz dourada. A Antiguidade aparece aqui como lugar da razão, da memória e da harmonia entre homem e natureza.' },
  { kind: 'stand', x: -9.5, z: -25.2, ry: 0.6, head: 'A GALERIA DAS LETRAS',
    body: 'Nas vitrines estão as obras que definiram o Classicismo literário, de Petrarca a Boileau. Aproxime-se e aperte E para ler os livros: os textos originais estão em domínio público e vêm acompanhados de tradução e comentário. As estantes ao fundo guardam a biblioteca completa.' },
  { kind: 'stand', x: -15.6, z: -38.6, ry: -Math.PI / 2 - 0.6, head: 'O RETORNO À ANTIGUIDADE',
    body: 'No Renascimento, humanistas e artistas redescobrem textos e esculturas gregos e romanos. A perspectiva, a proporção e o mito antigo viram a base de uma nova arte, financiada por mecenas como os Médici, em Florença.' },
  { kind: 'stand', x: -4.6, z: -38.2, ry: 0.2, head: 'O GRANDE SÉCULO',
    body: 'Na França de Luís XIV, o ideal clássico se torna doutrina: razão, ordem e decoro. A Academia Francesa (1635) e a Academia de Pintura (1648) fixam regras; Poussin e Claude pintam paisagens ordenadas, e Corneille, Molière e Racine dão forma ao teatro clássico. Toque o cravo para ouvir a música da época.' },
  { kind: 'stand', x: 15.6, z: -38.6, ry: Math.PI / 2 + 0.6, head: 'NEOCLASSICISMO',
    body: 'Reação ao excesso do Rococó, inspirada em Herculano e Pompeia: linhas puras, temas heroicos e cívicos, cores sóbrias. Da harmonia de Rafael à pintura de história de David, o ideal clássico passou de modelo de beleza a linguagem de virtude, de mito e até de propaganda de Estado.' }
];

/* ---------- quiz geral (os livros acrescentam perguntas próprias em books.js) ----------
   [pergunta, [opções], índice da correta] */
const QUIZ_BASE = [
  ['Em que época Sá de Miranda volta da Itália, marcando o início do Classicismo em Portugal?', ['Por volta de 1500', 'Por volta de 1527', 'Em 1572', 'Em 1580'], 1],
  ['Qual acontecimento costuma marcar o fim do Classicismo português?', ['A publicação de Os Lusíadas', 'A morte de Camões, em 1580', 'A Revolução Francesa', 'A chegada de Cabral ao Brasil'], 1],
  ['Quem escreveu Os Lusíadas, publicado em 1572?', ['Sá de Miranda', 'Luís de Camões', 'Molière', 'Racine'], 1],
  ['A Arte Poética (1674), que resumiu o ideal clássico francês, é de:', ['Boileau', 'Corneille', 'Molière', 'Voltaire'], 0],
  ['As "três unidades" do teatro clássico são:', ['Amor, honra e morte', 'Tempo, lugar e ação', 'Verso, rima e métrica', 'Prólogo, ato e epílogo'], 1],
  ['Qual peça de Corneille provocou a famosa "Querela" sobre as regras clássicas?', ['Le Cid', 'Fedra', 'Tartufo', 'O Avarento'], 0],
  ['Quem pintou "O Juramento dos Horácios" (1784)?', ['Ingres', 'Poussin', 'Jacques-Louis David', 'Claude Lorrain'], 2],
  ['Quem definiu a arte grega como "nobre simplicidade e serena grandeza"?', ['Winckelmann', 'Boileau', 'Canova', 'Rafael'], 0],
  ['As escavações de Pompeia começaram em:', ['1538', '1748', '1848', '1648'], 1],
  ['Qual comédia de Molière tem como protagonista Alceste, que não tolera a hipocrisia social?', ['O Misantropo', 'O Avarento', 'Tartufo', 'Don Juan'], 0],
  ['Qual era o grande modelo do Classicismo?', ['A Idade Média', 'O Barroco', 'A Antiguidade greco-romana', 'O Romantismo'], 2],
  ['"A Escola de Atenas" é um afresco de:', ['Rafael Sanzio', 'Mengs', 'David', 'Ingres'], 0],
  ['Que forma poética Sá de Miranda trouxe da Itália para Portugal?', ['A redondilha', 'O soneto', 'A cantiga de amigo', 'O haicai'], 1],
  ['Quem pintou "O Nascimento de Vênus", exposto na Sala do Renascimento?', ['Sandro Botticelli', 'Ticiano', 'Leonardo da Vinci', 'Poussin'], 0],
  ['O Neoclassicismo reagiu principalmente contra:', ['O Barroco e o Rococó', 'O Renascimento', 'A arte grega', 'O Romantismo'], 0],
  ['Em que museu está hoje "A Coroação de Napoleão", de David?', ['Museu do Prado', 'Museu do Louvre', 'Galeria Uffizi', 'National Gallery'], 1]
];

/* ---------- linha do tempo ---------- */
const TIMELINE = [
  ['1304–1374', 'Vida de Petrarca, cujo Canzoniere fixou o soneto como modelo da lírica europeia.'],
  ['c. 1484–1486', 'Botticelli pinta "O Nascimento de Vênus", mito antigo no centro da arte florentina.'],
  ['1497', 'Mantegna pinta o "Parnaso" para o estúdio de Isabella d’Este, em Mântua.'],
  ['1506', 'Descoberta do grupo Laocoonte em Roma: a escultura antiga volta a ser modelo para os artistas.'],
  ['1509–1511', 'Rafael pinta "A Escola de Atenas", no Vaticano.'],
  ['c. 1527', 'Sá de Miranda volta da Itália trazendo o soneto e o decassílabo: início do Classicismo em Portugal.'],
  ['1528', 'Publicação de "O Cortesão", de Baldassare Castiglione, retratado por Rafael.'],
  ['1572', 'Camões publica Os Lusíadas.'],
  ['1580', 'Morre Camões: fim do período clássico português.'],
  ['1635', 'O cardeal Richelieu funda a Academia Francesa.'],
  ['1637', 'Estreia de Le Cid, de Corneille, e a "Querela do Cid".'],
  ['c. 1638', 'Poussin pinta "Et in Arcadia ego" (segunda versão).'],
  ['1648', 'Fundação da Academia Real de Pintura e Escultura; Claude Lorrain pinta o "Embarque da Rainha de Sabá".'],
  ['1666', 'Molière estreia O Misantropo.'],
  ['1667 e 1677', 'Racine: Andrômaca e Fedra.'],
  ['1674', 'Boileau publica a Arte Poética.'],
  ['1682', 'Luís XIV instala a corte em Versalhes.'],
  ['1701', 'Hyacinthe Rigaud pinta o retrato oficial de Luís XIV.'],
  ['1738 e 1748', 'Escavações de Herculano e de Pompeia reacendem o gosto pela Antiguidade.'],
  ['1755', 'Winckelmann publica as "Reflexões sobre a imitação das obras gregas": "nobre simplicidade e serena grandeza".'],
  ['1764', 'Winckelmann publica a "História da Arte da Antiguidade".'],
  ['1784', 'David pinta "O Juramento dos Horácios".'],
  ['1789', 'Revolução Francesa; David expõe "Os Lictores Levam a Brutus os Corpos de seus Filhos".'],
  ['1793', 'David pinta "A Morte de Marat".'],
  ['1805–1807', 'David pinta "A Coroação de Napoleão".'],
  ['1814', 'Ingres pinta "A Grande Odalisca".'],
  ['1827', 'Ingres pinta "A Apoteose de Homero", que reúne poetas antigos e modernos.']
];

/* ---------- conquistas: chave → [nome, descrição] ---------- */
const ACHIEVEMENTS = {
  first: ['Primeiro olhar', 'Inspecione sua primeira obra'],
  half: ['Visitante atento', 'Inspecione metade das obras'],
  all: ['Colecionador', 'Inspecione todas as obras'],
  reader: ['Leitor', 'Abra três livros diferentes'],
  library: ['Biblioteca completa', 'Abra todos os livros do museu'],
  stamps: ['Passaporte carimbado', 'Visite todas as salas do museu'],
  quiz: ['Erudito', 'Acerte 12 questões no quiz'],
  music: ['Música de câmara', 'Toque o cravo da Sala do Grande Século'],
  globe: ['Navegador', 'Gire um dos globos'],
  rest: ['Descanso merecido', 'Sente-se num banco do museu'],
  photo: ['Fotógrafo', 'Salve uma foto no modo foto'],
  night: ['Coruja do museu', 'Inspecione uma obra à noite'],
  rain: ['Sob a chuva', 'Fique na esplanada durante uma chuva'],
  tour: ['Passeio completo', 'Termine a visita guiada'],
  scan: ['Olhar 3D', 'Abra um escaneamento 3D real']
};

/* ---------- escaneamentos 3D reais (Sketchfab, abertos em janela) ---------- */
const SCANS = [
  { t: 'Jasão com o Velocino de Ouro (Thorvaldsen)', uid: '6d73443765a443879156e63f4988e1cd' },
  { t: 'Laocoonte e seus Filhos (Antiguidade que inspirou o Classicismo)', uid: '649111a9a7b74ddab3937292be5545fc' }
];

/* ---------- ajuda: [título, [[ação, teclas]]] ---------- */
const HELP = [
  ['Movimento', [
    ['Andar', '[W][A][S][D] ou setas'],
    ['Correr · agachar · pular', '[Shift] · [C] · [Espaço]'],
    ['Olhar', 'mouse (clique na tela para capturar o cursor) · no celular, arraste na metade direita'],
    ['Zoom (binóculo)', '[Z] segurando, ou roda do mouse'],
    ['Lanterna', '[F]']
  ]],
  ['Interação', [
    ['Interagir', '[E] ou clique mirando: inspecionar obras, ler livros, sentar, girar globos, tocar o cravo, abrir baús'],
    ['Na inspeção', 'arraste: girar a escultura / mover o foco da pintura · roda: zoom · [W][S] aproxima/afasta · [E] volta'],
    ['Ler', 'no livro: [←][→] viram a página · [T] sumário · [Esc] fecha'],
    ['Favoritar · áudio-guia', '[V] · [G]'],
    ['Escaneamento 3D', '[B] na inspeção de uma obra que tenha um (ou pelo menu Mapa)']
  ]],
  ['Mundo e menus', [
    ['Hora do dia', '[ e ] ±1 h · [T] liga/desliga o tempo correndo'],
    ['Clima', '[R] alterna céu aberto / nublado / chuva'],
    ['Modo foto', '[P] (Enter salva PNG; 1–5 trocam o filtro)'],
    ['Visita guiada', '[N]'],
    ['Menus', '[Tab] menu · [J] passaporte · [K] biblioteca · [Q] quiz · [L] linha do tempo · [M] mapa · [H] ajuda']
  ]],
  ['Controle (Xbox / PlayStation)', [
    ['Movimento', 'analógico esquerdo anda · direito olha · RT corre · LT zoom · R3 agacha'],
    ['Botões', 'A interage/pula · B volta · X lanterna · Y áudio-guia · LB/RB hora do dia · Start menu · Select modo foto'],
    ['Direcional', '↑ visita guiada · ↓ clima · ← favoritar · → escaneamento 3D · no livro: ← → viram páginas']
  ]]
];
