/* =============================================================================
   books.js — livros legíveis do museu (textos em domínio público)
   -----------------------------------------------------------------------------
   Script clássico (não é módulo ES): define a constante global BOOKS, que o
   leitor de livros pagina e desenha bloco a bloco. Só contém dados.

   Esquema de cada livro
     id            slug ASCII único (vitrine ↔ leitor)
     title         título original da obra
     author        autor · authorDates: datas de vida
     year          data da obra (texto livre: '1572', 'c. 19 a.C.')
     lang          idioma do texto original: pt | fr | it | la | de
     genre         gênero literário (pt-BR)
     cover         { color, accent }: couro da capa e douração (hex)
     blurb         resumo de 1–2 frases (plaquinha da vitrine)
     sections[]    { title, blocks[] }: capítulos do sumário do leitor
     quiz[]        [pergunta, [opções], índice da opção correta]

   Tipos de bloco (campo t) — sempre texto puro, sem HTML nem markdown
     'title'        folha de rosto: { title, subtitle, author, imprint }
     'h'            subtítulo: { text }
     'p'            parágrafo: { text }
     'poem'         { lang, source, lines[] } — '' em lines = quebra de estrofe
     'dialog'       teatro: { lang, source, speeches: [{ who, lines[] }] }
     'translation'  { lang: 'pt', lines[] | text } — vai logo abaixo do
                    original, com o rótulo "Tradução livre"
     'note'         comentário: { text }
     'quote'        citação em prosa: { text, cite } (+ lang e source
                    opcionais quando a citação está no idioma original)
     'list'         { items[] }

   Fontes e critérios
     · Todo trecho no idioma original foi copiado do Wikisource (URL em
       source), com a grafia da edição transcrita: grafia atualizada em
       Os Lusíadas; edições de 1516, 1843 e 1885 nos demais textos
       portugueses; edições francesas de 1854–1912.
     · As traduções são livres e originais deste projeto.
     · Tipografia: aspas “ ”, apóstrofo ’ e travessão —; nos textos franceses,
       espaço inseparável (U+00A0) antes de ; : ! ?, como na fonte.
   ========================================================================== */
'use strict';

const BOOKS = Object.freeze([
  // ── 1 · Os Lusíadas — Luís de Camões (1572) ───────────────────────────────────
  {
    id: 'lusiadas',
    title: 'Os Lusíadas',
    author: 'Luís de Camões',
    authorDates: 'c. 1524–1580',
    year: '1572',
    lang: 'pt',
    genre: 'Epopeia',
    cover: { color: '#5a1a22', accent: '#c9a24a' },
    blurb: 'Epopeia em dez cantos que narra a viagem de Vasco da Gama à Índia e, com ela, toda a história de Portugal, misturando navegação, mitologia e reflexão.',
    sections: [
      {
        title: 'Folha de rosto',
        blocks: [
          { t: 'title', title: 'Os Lusíadas', subtitle: 'Poema épico em dez cantos', author: 'Luís de Camões', imprint: 'Lisboa · 1572' }
        ]
      },
      {
        title: 'Sobre a obra',
        blocks: [
          { t: 'p', text: 'Publicado em Lisboa em 1572, Os Lusíadas é a grande epopeia do Classicismo português. Luís de Camões (c. 1524–1580) toma como modelos a Odisseia, de Homero, e a Eneida, de Virgílio, mas escolhe como herói não um indivíduo, e sim um povo: os “lusíadas”, isto é, os portugueses, descendentes míticos de Luso.' },
          { t: 'p', text: 'O fio da narrativa é a viagem de Vasco da Gama à Índia (1497–1499). No meio dela, o próprio Gama conta ao rei de Melinde a história de Portugal (cantos III a V), enquanto os deuses do Olimpo se dividem: Baco tenta impedir os navegantes e Vênus os protege.' },
          { t: 'p', text: 'São 1.102 estrofes em oitava rima (esquema ABABABCC), com versos decassílabos heroicos: dez sílabas poéticas, com acentos principais na 6ª e na 10ª. O poema segue as partes clássicas da epopeia: proposição, invocação, dedicatória (ao rei D. Sebastião), narração e epílogo.' },
          { t: 'p', text: 'Os trechos seguem a transcrição em grafia atualizada do Wikisource; algumas formas antigas foram mantidas, como “fermoso” (formoso) e “dino” (digno).' }
        ]
      },
      {
        title: 'Canto I · Proposição (estrofes 1–3)',
        blocks: [
          {
            t: 'poem',
            lang: 'pt',
            source: 'https://pt.wikisource.org/wiki/Os_Lusíadas_(grafia_atualizada)/I',
            lines: [
              'As armas e os barões assinalados,',
              'Que da ocidental praia Lusitana,',
              'Por mares nunca de antes navegados,',
              'Passaram ainda além da Taprobana,',
              'Em perigos e guerras esforçados,',
              'Mais do que prometia a força humana,',
              'E entre gente remota edificaram',
              'Novo Reino, que tanto sublimaram;',
              '',
              'E também as memórias gloriosas',
              'Daqueles Reis, que foram dilatando',
              'A Fé, o Império, e as terras viciosas',
              'De África e de Ásia andaram devastando;',
              'E aqueles, que por obras valerosas',
              'Se vão da lei da morte libertando;',
              'Cantando espalharei por toda parte,',
              'Se a tanto me ajudar o engenho e arte.',
              '',
              'Cessem do sábio Grego e do Troiano',
              'As navegações grandes que fizeram;',
              'Cale-se de Alexandro e de Trajano',
              'A fama das vitórias que tiveram;',
              'Que eu canto o peito ilustre Lusitano,',
              'A quem Neptuno e Marte obedeceram:',
              'Cesse tudo o que a Musa antiga canta,',
              'Que outro valor mais alto se alevanta.'
            ]
          },
          { t: 'note', text: 'Na proposição o poeta anuncia o assunto: os navegadores e os reis que expandiram “a Fé, o Império”. Observe a oitava rima na estrofe 1 (assinalados/navegados/esforçados; Lusitana/Taprobana/humana; edificaram/sublimaram). Na estrofe 3, o “sábio Grego” (Ulisses, da Odisseia) e o “Troiano” (Eneias, da Eneida) devem calar-se diante do “peito ilustre Lusitano”: imitar os antigos para superá-los é uma atitude típica do Classicismo.' }
        ]
      },
      {
        title: 'Canto I · Invocação às Tágides (estrofes 4–5)',
        blocks: [
          {
            t: 'poem',
            lang: 'pt',
            source: 'https://pt.wikisource.org/wiki/Os_Lusíadas_(grafia_atualizada)/I',
            lines: [
              'E vós, Tágides minhas, pois criado',
              'Tendes em mim um novo engenho ardente,',
              'Se sempre em verso humilde celebrado',
              'Foi de mim vosso rio alegremente,',
              'Dai-me agora um som alto e sublimado,',
              'Um estilo grandíloquo e corrente,',
              'Porque de vossas águas, Febo ordene',
              'Que não tenham inveja às de Hipocrene.',
              '',
              'Dai-me uma fúria grande e sonorosa,',
              'E não de agreste avena ou frauta ruda,',
              'Mas de tuba canora e belicosa,',
              'Que o peito acende e a cor ao gesto muda;',
              'Dai-me igual canto aos feitos da famosa',
              'Gente vossa, que a Marte tanto ajuda;',
              'Que se espalhe e se cante no universo,',
              'Se tão sublime preço cabe em verso.'
            ]
          },
          { t: 'note', text: 'Em vez das Musas gregas, o poeta invoca as Tágides, ninfas do rio Tejo, e pede um estilo “grandíloquo”. Não quer a “agreste avena” (a flauta dos pastores, símbolo da poesia bucólica), e sim a “tuba canora e belicosa”, a trombeta da poesia épica. Febo é Apolo, deus da poesia; Hipocrene, a fonte das Musas.' }
        ]
      },
      {
        title: 'Canto III · Inês de Castro (estrofes 118–121)',
        blocks: [
          {
            t: 'poem',
            lang: 'pt',
            source: 'https://pt.wikisource.org/wiki/Os_Lusíadas_(grafia_atualizada)/III',
            lines: [
              '“Passada esta tão próspera vitória,',
              'Tornando Afonso à Lusitana terra,',
              'A se lograr da paz com tanta glória',
              'Quanta soube ganhar na dura guerra,',
              'O caso triste, e dino da memória,',
              'Que do sepulcro os homens desenterra,',
              'Aconteceu da mísera e mesquinha',
              'Que depois de ser morta foi Rainha.',
              '',
              '“Tu só, tu, puro Amor, com força crua,',
              'Que os corações humanos tanto obriga,',
              'Deste causa à molesta morte sua,',
              'Como se fora pérfida inimiga.',
              'Se dizem, fero Amor, que a sede tua',
              'Nem com lágrimas tristes se mitiga,',
              'É porque queres, áspero e tirano,',
              'Tuas aras banhar em sangue humano.',
              '',
              '“Estavas, linda Inês, posta em sossego,',
              'De teus anos colhendo doce fruto,',
              'Naquele engano da alma, ledo e cego,',
              'Que a fortuna não deixa durar muito,',
              'Nos saudosos campos do Mondego,',
              'De teus fermosos olhos nunca enxuto,',
              'Aos montes ensinando e às ervinhas',
              'O nome que no peito escrito tinhas.',
              '',
              '“Do teu Príncipe ali te respondiam',
              'As lembranças que na alma lhe moravam,',
              'Que sempre ante seus olhos te traziam,',
              'Quando dos teus fermosos se apartavam:',
              'De noite em doces sonhos, que mentiam,',
              'De dia em pensamentos, que voavam.',
              'E quanto enfim cuidava, e quanto via,',
              'Eram tudo memórias de alegria.'
            ]
          },
          { t: 'note', text: 'Episódio lírico dentro da epopeia: Inês de Castro, amada do príncipe D. Pedro, foi executada em 1355 por razões de Estado. As aspas no início de cada estrofe indicam que é Vasco da Gama quem narra a história ao rei de Melinde. “Que depois de ser morta foi Rainha” alude à tradição de que D. Pedro, já rei, a fez reconhecer como rainha depois de morta.' }
        ]
      },
      {
        title: 'Canto IV · O Velho do Restelo (estrofes 94–97)',
        blocks: [
          {
            t: 'poem',
            lang: 'pt',
            source: 'https://pt.wikisource.org/wiki/Os_Lusíadas_(grafia_atualizada)/IV',
            lines: [
              '“Mas um velho d’aspeito venerando,',
              'Que ficava nas praias, entre a gente,',
              'Postos em nós os olhos, meneando',
              'Três vezes a cabeça, descontente,',
              'A voz pesada um pouco alevantando,',
              'Que nós no mar ouvimos claramente,',
              'C’um saber só de experiências feito,',
              'Tais palavras tirou do experto peito:',
              '',
              '— “Ó glória de mandar! Ó vã cobiça',
              'Desta vaidade, a quem chamamos Fama!',
              'Ó fraudulento gosto, que se atiça',
              'C’uma aura popular, que honra se chama!',
              'Que castigo tamanho e que justiça',
              'Fazes no peito vão que muito te ama!',
              'Que mortes, que perigos, que tormentas,',
              'Que crueldades neles experimentas!',
              '',
              '— “Dura inquietação d’alma e da vida,',
              'Fonte de desamparos e adultérios,',
              'Sagaz consumidora conhecida',
              'De fazendas, de reinos e de impérios:',
              'Chamam-te ilustre, chamam-te subida,',
              'Sendo dina de infames vitupérios;',
              'Chamam-te Fama e Glória soberana,',
              'Nomes com quem se o povo néscio engana!',
              '',
              '— “A que novos desastres determinas',
              'De levar estes reinos e esta gente?',
              'Que perigos, que mortes lhe destinas',
              'Debaixo dalgum nome preminente?',
              'Que promessas de reinos, e de minas',
              'D’ouro, que lhe farás tão facilmente?',
              'Que famas lhe prometerás? que histórias?',
              'Que triunfos, que palmas, que vitórias?'
            ]
          },
          { t: 'note', text: 'Na partida da armada, na praia do Restelo, em Lisboa, um velho condena a “glória de mandar” e a “vã cobiça”. É a voz crítica dentro da epopeia: o poema celebra as navegações, mas também mostra o seu custo em mortes, perigos e famílias desamparadas. “Experto” significa experiente.' }
        ]
      },
      {
        title: 'Canto V · O Gigante Adamastor (estrofes 39–41)',
        blocks: [
          {
            t: 'poem',
            lang: 'pt',
            source: 'https://pt.wikisource.org/wiki/Os_Lusíadas_(grafia_atualizada)/V',
            lines: [
              '“Não acabava, quando uma figura',
              'Se nos mostra no ar, robusta e válida,',
              'De disforme e grandíssima estatura,',
              'O rosto carregado, a barba esquálida,',
              'Os olhos encovados, e a postura',
              'Medonha e má, e a cor terrena e pálida,',
              'Cheios de terra e crespos os cabelos,',
              'A boca negra, os dentes amarelos.',
              '',
              '“Tão grande era de membros, que bem posso',
              'Certificar-te, que este era o segundo',
              'De Rodes estranhíssimo Colosso,',
              'Que um dos sete milagres foi do mundo:',
              'Com um tom de voz nos fala horrendo e grosso,',
              'Que pareceu sair do mar profundo:',
              'Arrepiam-se as carnes e o cabelo',
              'A mi e a todos, só de ouvi-lo e vê-lo.',
              '',
              '“E disse: — “Ó gente ousada, mais que quantas',
              'No mundo cometeram grandes cousas,',
              'Tu, que por guerras cruas, tais e tantas,',
              'E por trabalhos vãos nunca repousas,',
              'Pois os vedados términos quebrantas,',
              'E navegar meus longos mares ousas,',
              'Que eu tanto tempo há já que guardo e tenho,',
              'Nunca arados d’estranho ou próprio lenho:'
            ]
          },
          { t: 'note', text: 'Ao se aproximarem do cabo das Tormentas (depois chamado da Boa Esperança), os navegantes veem surgir o gigante Adamastor, personificação dos perigos do mar desconhecido. A comparação com o Colosso de Rodes, uma das sete maravilhas do mundo antigo, mostra como Camões funde referências clássicas e a experiência real das navegações.' }
        ]
      },
      {
        title: 'Para refletir',
        blocks: [
          {
            t: 'list',
            items: [
              'Por que Camões afirma, na proposição, que o seu canto supera os de Homero e de Virgílio?',
              'O Velho do Restelo critica as navegações dentro de um poema que as celebra. Que efeito essa voz contrária produz?',
              'Como a mitologia (Tágides, Febo, Adamastor) se mistura à história de Portugal nos trechos lidos?'
            ]
          }
        ]
      }
    ],
    quiz: [
      ['Qual é o esquema de rimas da oitava rima usada em Os Lusíadas?', ['AABBCCDD', 'ABABABCC', 'ABBAABBA', 'ABCABCDD'], 1],
      [
        'Quem são as Tágides, invocadas pelo poeta no Canto I?',
        ['As Musas do monte Olimpo', 'As ninfas do rio Tejo', 'As sereias do cabo das Tormentas', 'As deusas da guerra'],
        1
      ]
    ]
  },

  // ── 2 · Rimas — Luís de Camões (1595) ─────────────────────────────────────────
  {
    id: 'sonetos-camoes',
    title: 'Rimas',
    author: 'Luís de Camões',
    authorDates: 'c. 1524–1580',
    year: '1595',
    lang: 'pt',
    genre: 'Poesia lírica (sonetos)',
    cover: { color: '#1f3b2c', accent: '#cfae62' },
    blurb: 'A lírica de Camões, reunida após a sua morte. Nos sonetos, o amor aparece como experiência contraditória, contada em antíteses e paradoxos à maneira de Petrarca.',
    sections: [
      {
        title: 'Folha de rosto',
        blocks: [
          { t: 'title', title: 'Rimas', subtitle: 'Sonetos', author: 'Luís de Camões', imprint: 'Lisboa · 1595' }
        ]
      },
      {
        title: 'Sobre a obra',
        blocks: [
          { t: 'p', text: 'Em vida, Camões publicou quase só Os Lusíadas. A maior parte da sua poesia lírica circulava em cópias manuscritas e só foi reunida depois da sua morte, nas Rimas (1595), edição ampliada nos anos seguintes. Por isso, a autoria de alguns sonetos ainda é discutida pelos estudiosos.' },
          { t: 'p', text: 'O soneto — catorze versos decassílabos, divididos em dois quartetos e dois tercetos — veio da Itália, onde Petrarca o consagrou no século XIV; foi Sá de Miranda quem trouxe essa “medida nova” para Portugal. Camões a domina como ninguém: usa antíteses (ideias opostas lado a lado) e paradoxos (afirmações que parecem absurdas) para mostrar que o amor é, ao mesmo tempo, prazer e sofrimento.' },
          { t: 'p', text: 'Os textos seguem a edição das Obras completas de 1843 (org. Barreto Feio e J. G. Monteiro), que conserva a grafia antiga: “he” = é, “hum” = um, “Ceo” = céu, “Deos” = Deus, “annos” = anos, “pae” = pai.' }
        ]
      },
      {
        title: 'Soneto · “Amor é um fogo que arde sem se ver”',
        blocks: [
          {
            t: 'poem',
            lang: 'pt',
            source: 'https://pt.wikisource.org/wiki/Amor_he_hum_fogo_que_arde_sem_se_ver',
            lines: [
              'Amor he hum fogo que arde sem se ver;',
              'He ferida que doe e não se sente;',
              'He hum contentamento descontente;',
              'He dor que desatina sem doer;',
              '',
              'He hum não querer mais que bem querer;',
              'He solitario andar por entre a gente;',
              'He hum não contentar-se de contente;',
              'He cuidar que se ganha em se perder;',
              '',
              'He hum estar-se preso por vontade;',
              'He servir a quem vence o vencedor;',
              'He hum ter com quem nos mata lealdade.',
              '',
              'Mas como causar póde o seu favor',
              'Nos mortaes corações conformidade,',
              'Sendo a si tão contrário o mesmo Amor?'
            ]
          },
          { t: 'note', text: 'Conhecido também como “Amor é fogo que arde sem se ver”, o soneto define o amor por uma série de antíteses e paradoxos: “ferida que doe e não se sente”, “contentamento descontente”. No último terceto vem a pergunta: se o amor é tão contraditório, como pode unir os corações? Compare com o soneto 134 de Petrarca, “Pace non trovo”, construído da mesma maneira.' }
        ]
      },
      {
        title: 'Soneto · “Alma minha gentil, que te partiste”',
        blocks: [
          {
            t: 'poem',
            lang: 'pt',
            source: 'https://pt.wikisource.org/wiki/Obras_completas_de_Luis_de_Camões/Alma_minha_gentil,_que_te_partiste',
            lines: [
              'Alma minha gentil, que te partiste',
              'Tão cedo desta vida descontente,',
              'Repousa lá no Ceo eternamente,',
              'E viva eu cá na terra sempre triste.',
              '',
              'Se lá no assento Ethereo, onde subiste,',
              'Memoria desta vida se consente,',
              'Não te esqueças de aquelle amor ardente,',
              'Que ja nos olhos meus tão puro viste.',
              '',
              'E se vires que póde merecer-te',
              'Algũa cousa a dor que me ficou',
              'Da mágoa, sem remedio, de perder-te;',
              '',
              'Roga a Deos que teus annos encurtou,',
              'Que tão cedo de cá me leve a ver-te,',
              'Quão cedo de meus olhos te levou.'
            ]
          },
          { t: 'note', text: 'Soneto de luto: o eu lírico fala com a amada morta, que está no “assento Ethereo” (o céu), e pede a Deus que o leve logo para junto dela. Repare no paralelismo final: “Que tão cedo de cá me leve a ver-te” responde a “Quão cedo de meus olhos te levou”. A amada que morreu jovem e espera o amante no céu também é tema da segunda parte do Canzoniere de Petrarca.' }
        ]
      },
      {
        title: 'Soneto · “Mudam-se os tempos, mudam-se as vontades”',
        blocks: [
          {
            t: 'poem',
            lang: 'pt',
            source: 'https://pt.wikisource.org/wiki/Mudão-se_os_tempos,_mudão-se_as_vontades',
            lines: [
              'Mudão-se os tempos, mudão-se as vontades,',
              'Muda-se o ser, muda-se a confiança:',
              'Todo o mundo he composto de mudança,',
              'Tomando sempre novas qualidades.',
              '',
              'Continuamente vemos novidades,',
              'Differentes em tudo da esperança:',
              'Do mal ficão as mágoas na lembrança,',
              'E do bem (se algum houve) as saudades.',
              '',
              'O tempo cobre o chão de verde manto,',
              'Que ja coberto foi de neve fria,',
              'E em mi converte em chôro o doce canto.',
              '',
              'E afora este mudar-se cada dia,',
              'Outra mudança faz de mor espanto,',
              'Que não se muda ja como sohia.'
            ]
          },
          { t: 'note', text: 'O tema é a mudança: tudo no mundo muda. A natureza se renova (a “neve fria” dá lugar ao “verde manto”), mas o poeta só muda para pior: o canto vira choro. No fim, até a própria mudança já não acontece como “sohia” (costumava). Repare na repetição do verbo “mudar” ao longo do poema.' }
        ]
      },
      {
        title: 'Soneto · “Sete anos de pastor Jacob servia”',
        blocks: [
          {
            t: 'poem',
            lang: 'pt',
            source: 'https://pt.wikisource.org/wiki/Sete_annos_de_pastor_Jacob_servia',
            lines: [
              'Sete annos de pastor Jacob servia',
              'Labão, pae de Raquel, serrana bella:',
              'Mas não servia ao pae, servia a ella,',
              'Que a ella só por premio pertendia.',
              '',
              'Os dias na esperança de hum só dia',
              'Passava, contentando-se com vella:',
              'Porém o pae, usando de cautella,',
              'Em lugar de Raquel lhe deo a Lia.',
              '',
              'Vendo o triste Pastor que com enganos',
              'Assi lhe era negada a sua Pastora,',
              'Como se a não tivera merecida;',
              '',
              'Começou a servir outros sete annos,',
              'Dizendo: Mais servíra, senão fôra',
              'Para tão longo amor tão curta a vida.'
            ]
          },
          { t: 'note', text: 'Camões reescreve uma história bíblica (Gênesis 29): Jacó trabalha sete anos para Labão a fim de casar com Raquel, mas recebe Lia em seu lugar; aceita então servir mais sete anos. O verso final — “Para tão longo amor tão curta a vida” — transforma o episódio num elogio da fidelidade amorosa.' }
        ]
      },
      {
        title: 'Soneto · “Transforma-se o amador na cousa amada”',
        blocks: [
          {
            t: 'poem',
            lang: 'pt',
            source: 'https://pt.wikisource.org/wiki/Transforma-se_o_amador_na_cousa_amada',
            lines: [
              'Transforma-se o amador na cousa amada,',
              'Por virtude do muito imaginar:',
              'Não tenho logo mais que desejar,',
              'Pois em mim tenho a parte desejada.',
              '',
              'Se nella está minha alma transformada,',
              'Que mais deseja o corpo de alcançar?',
              'Em si somente póde descansar,',
              'Pois com elle tal alma está liada.',
              '',
              'Mas esta linda e pura semidea,',
              'Que como o accidente em seu sojeito,',
              'Assi com a alma minha se confórma;',
              '',
              'Está no pensamento como idea;',
              'E o vivo e puro amor de que sou feito,',
              'Como a materia simples busca a fórma.'
            ]
          },
          { t: 'note', text: 'Soneto de inspiração platônica: pela força da imaginação, o amante (“amador”) se transforma na amada e passa a tê-la dentro de si; por isso nada mais precisa desejar. Os termos “accidente”, “sojeito”, “idea”, “materia” e “fórma” vêm da filosofia de Platão e Aristóteles e mostram o lado intelectual da lírica camoniana.' }
        ]
      },
      {
        title: 'Para refletir',
        blocks: [
          {
            t: 'list',
            items: [
              'Escolha uma antítese do soneto “Amor é um fogo que arde sem se ver” e explique a contradição que ela expressa.',
              'Em “Mudam-se os tempos”, a mudança da natureza e a do poeta são iguais? Por quê?',
              'O que a forma fixa do soneto (14 versos e rimas regulares) acrescenta a sentimentos tão intensos?'
            ]
          }
        ]
      }
    ],
    quiz: [
      ['Qual recurso domina o soneto “Amor é um fogo que arde sem se ver”?', ['Onomatopeia', 'Antítese e paradoxo', 'Aliteração', 'Eufemismo'], 1],
      ['Quantos versos tem um soneto?', ['10', '12', '14', '16'], 2]
    ]
  },

  // ── 3 · Obras de Sá de Miranda — Francisco de Sá de Miranda (1595) ────────────
  {
    id: 'sa-de-miranda',
    title: 'Obras de Sá de Miranda',
    author: 'Francisco de Sá de Miranda',
    authorDates: '1481–1558',
    year: '1595',
    lang: 'pt',
    genre: 'Poesia lírica',
    cover: { color: '#4a3020', accent: '#b98f4e' },
    blurb: 'Sá de Miranda trouxe da Itália o soneto e o verso decassílabo — a “medida nova” — e deu início ao Classicismo em Portugal, sem abandonar as redondilhas da tradição.',
    sections: [
      {
        title: 'Folha de rosto',
        blocks: [
          { t: 'title', title: 'Obras de Sá de Miranda', subtitle: 'Sonetos e cantigas', author: 'Francisco de Sá de Miranda', imprint: 'Lisboa · 1595' }
        ]
      },
      {
        title: 'Sobre a obra',
        blocks: [
          { t: 'p', text: 'Francisco de Sá de Miranda (1481–1558) viveu na Itália entre 1521 e 1526, onde conheceu de perto a poesia renascentista inspirada em Petrarca. De volta a Portugal (c. 1526–1527), introduziu o soneto, a canção, a écloga e o verso decassílabo: a chamada “medida nova”. Essa volta costuma marcar o início do Classicismo português.' },
          { t: 'p', text: 'Antes da viagem, ele já escrevia na “medida velha”: as redondilhas (versos de cinco ou sete sílabas) da poesia de corte, reunidas no Cancioneiro Geral de Garcia de Resende (1516). Depois passou a usar as duas medidas e escreveu também em castelhano, como era comum entre os poetas portugueses da época.' },
          { t: 'p', text: 'Retirado da corte para as suas terras no Minho, escreveu cartas em verso em que critica a vaidade e a cobiça dos cortesãos. As suas obras só foram reunidas em livro depois da sua morte, em Lisboa, em 1595. Os sonetos aqui seguem a edição de Carolina Michaëlis de Vasconcelos (1885); a cantiga, a grafia do Cancioneiro Geral.' }
        ]
      },
      {
        title: 'Soneto · “O sol é grande, caem com calma as aves”',
        blocks: [
          {
            t: 'poem',
            lang: 'pt',
            source: 'https://pt.wikisource.org/wiki/Poesias_de_Sá_de_Miranda_(1885)/Parte_Primeira/Soneto_XX',
            lines: [
              'O sol é grande, caem com calma as aves',
              'Em tal sazão que soía de ser fria.',
              'Esta agua que cai de alto acordar me hia',
              'De sono não, mas de cuidados graves.',
              '',
              'Oh cousas todas vãs, todas mudaveis,',
              'Qual é o coração que em vos confia?',
              'E passa um dia assi, passa outro dia,',
              'Incertos muito mais que ó vento as naves?',
              '',
              'Eu vira ja aquí sombras, vira flores,',
              'Eu vira fruita ja, verde e madura;',
              'Ensordecía o cantar dos ruiseñores!',
              '',
              'Agora tudo é seco e de mistura:',
              'Tambem mudando me eu, fiz outras côres.',
              'E tudo o mais renova: isto é sem cura.'
            ]
          },
          { t: 'note', text: 'Soneto na medida nova. O poeta contrasta a natureza, que se renova a cada estação, consigo mesmo, que também mudou, mas sem volta: “isto é sem cura”. “Calma” quer dizer calor forte (um dos manuscritos traz “coa calma”, isto é, com a calma); “soía” = costumava; “ruiseñores”, em castelhano, = rouxinóis.' }
        ]
      },
      {
        title: 'Cantiga · “Comigo me desavim” (medida velha)',
        blocks: [
          {
            t: 'poem',
            lang: 'pt',
            source: 'https://pt.wikisource.org/wiki/Comiguo_me_desavym',
            lines: [
              'Comiguo me desavym,',
              'vejo-m’ em grande perygo,',
              'nam posso vyver comyguo,',
              'nem posso fogir de mym.',
              '',
              'Antes qu’ este mal tevesse,',
              'da outra gente fugya;',
              'aguora ja fugyrya',
              'de mym, se de mym podesse.',
              'Que cabo espero, ou que fym',
              'deste cuydado que syguo?',
              'pois traguo a mym comiguo,',
              'tamanho imiguo de mym.'
            ]
          },
          { t: 'note', text: 'Cantiga em redondilha maior (versos de sete sílabas) publicada no Cancioneiro Geral (1516): um mote de quatro versos e uma volta que o desenvolve. O tema é o conflito interior — o poeta não consegue fugir de si mesmo. Em grafia atual, o mote diz: “Comigo me desavim, / vejo-me em grande perigo, / não posso viver comigo, / nem posso fugir de mim.”' }
        ]
      },
      {
        title: 'Soneto · “Quando eu, senhora, em vós os olhos ponho”',
        blocks: [
          {
            t: 'poem',
            lang: 'pt',
            source: 'https://pt.wikisource.org/wiki/Poesias_de_Sá_de_Miranda_(1885)/Parte_Quarta/Soneto_XXXI',
            lines: [
              'Quando eu, senhora, em vos os olhos ponho',
              'E vejo o que não vi nunca, nem cri',
              'Que houvesse ca, recolhe se a alma a si',
              'E vou tresvaliando como em sonho.',
              '',
              'Isto passado, quando me desponho',
              'E me quero afirmar se foi assi,',
              'Pasmado e duvidoso do que vi,',
              'M’espanto ás vezes, outras m’avergonho.',
              '',
              'Que, tornando ante vos, senhora, tal,',
              'Quando m’era mister tant’ outra ajuda,',
              'De que me valerei se a alma não val?',
              '',
              'Esperando por ela que me acuda,',
              '(E não me acode, e está cuidando em al!)',
              'Afronta o coração, a lingua é muda.'
            ]
          },
          { t: 'note', text: 'Soneto amoroso à maneira de Petrarca: diante da amada, “recolhe se a alma a si” (a alma se fecha em si mesma), o poeta fica pasmado e, no fim, “a lingua é muda”. É a mesma experiência de êxtase e confusão que Camões levaria ao auge. “Tresvaliando” = delirando; “al” = outra coisa; “mister” = necessidade.' }
        ]
      },
      {
        title: 'Para refletir',
        blocks: [
          {
            t: 'list',
            items: [
              'Compare o ritmo da cantiga (versos de sete sílabas) com o dos sonetos (versos de dez sílabas). Qual soa mais musical? Qual soa mais reflexivo?',
              'Nos três poemas o eu lírico está em conflito consigo mesmo. Que imagens mostram esse conflito?'
            ]
          }
        ]
      }
    ],
    quiz: [
      [
        'O que Sá de Miranda trouxe da Itália para a poesia portuguesa?',
        ['A redondilha e o vilancete', 'O soneto e o verso decassílabo (medida nova)', 'O romance de cavalaria', 'O auto religioso'],
        1
      ],
      [
        'Em que medida está escrita a cantiga “Comigo me desavim”?',
        ['Medida velha (redondilha)', 'Medida nova (decassílabo)', 'Verso alexandrino', 'Verso livre'],
        0
      ]
    ]
  },

  // ── 4 · Le Cid — Pierre Corneille (1637) ──────────────────────────────────────
  {
    id: 'le-cid',
    title: 'Le Cid',
    author: 'Pierre Corneille',
    authorDates: '1606–1684',
    year: '1637',
    lang: 'fr',
    genre: 'Tragicomédia',
    cover: { color: '#1d3a6e', accent: '#e2c37a' },
    blurb: 'Rodrigo precisa escolher entre o amor de Ximena e a honra do pai. O sucesso da peça provocou a “Querela do Cid”, debate decisivo sobre as regras do teatro clássico.',
    sections: [
      {
        title: 'Folha de rosto',
        blocks: [
          { t: 'title', title: 'Le Cid', subtitle: 'Tragicomédia em cinco atos, em versos alexandrinos', author: 'Pierre Corneille', imprint: 'Paris · 1637' }
        ]
      },
      {
        title: 'Sobre a obra',
        blocks: [
          { t: 'p', text: 'Pierre Corneille (1606–1684) estreou Le Cid em Paris no início de 1637, inspirado numa peça espanhola de Guillén de Castro, Las mocedades del Cid. A ação se passa em Sevilha: Dom Diego (Don Diègue), pai de Rodrigo, é esbofeteado pelo Conde, pai de Ximena (Chimène). Para vingar a honra da família, Rodrigo precisa enfrentar o pai da mulher que ama.' },
          { t: 'p', text: 'O sucesso foi enorme, mas a peça provocou a “Querela do Cid”: críticos como Georges de Scudéry acusaram Corneille de desrespeitar a verossimilhança e o decoro — a peça termina sugerindo o casamento de Ximena com o homem que matou o seu pai — e de amontoar acontecimentos demais em vinte e quatro horas. A Academia Francesa, criada pelo cardeal Richelieu em 1635, foi chamada a julgar a obra e, em seus “Sentimentos sobre o Cid”, deu razão em grande parte aos críticos.' },
          { t: 'p', text: 'A polêmica ajudou a fixar as regras do teatro clássico francês: as três unidades (ação, tempo e lugar), a verossimilhança e o decoro. A peça é escrita em alexandrinos (versos de doze sílabas) rimados dois a dois; mais tarde Corneille passou a chamá-la de tragédia. Os trechos seguem a edição escolar de 1912 (org. Colbert Searles), com ortografia modernizada.' }
        ]
      },
      {
        title: 'Ato I, cena 4 · O lamento de Dom Diego',
        blocks: [
          {
            t: 'dialog',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Le_Cid/Édition_Ginn/Acte_I',
            speeches: [
              {
                who: 'DON DIÈGUE',
                lines: [
                  'Ô rage ! ô désespoir ! ô vieillesse ennemie !',
                  'N’ai-je donc tant vécu que pour cette infamie ?',
                  'Et ne suis-je blanchi dans les travaux guerriers',
                  'Que pour voir en un jour flétrir tant de lauriers ?',
                  'Mon bras, qu’avec respect toute l’Espagne admire,',
                  'Mon bras, qui tant de fois a sauvé cet empire,',
                  'Tant de fois affermi le trône de son roi,',
                  'Trahit donc ma querelle, et ne fait rien pour moi ?',
                  'Ô cruel souvenir de ma gloire passée !',
                  'Œuvre de tant de jours en un jour effacée !',
                  'Nouvelle dignité, fatale à mon bonheur !',
                  'Précipice élevé d’où tombe mon honneur !',
                  'Faut-il de votre éclat voir triompher le comte,',
                  'Et mourir sans vengeance, ou vivre dans la honte ?'
                ]
              }
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Ó raiva! ó desespero! ó velhice inimiga!',
              'Terei vivido tanto só para esta infâmia?',
              'E terei embranquecido nos trabalhos da guerra',
              'só para ver, num só dia, murcharem tantos louros?',
              'Meu braço, que toda a Espanha admira com respeito,',
              'meu braço, que tantas vezes salvou este império',
              'e tantas vezes firmou o trono do seu rei,',
              'trai então a minha causa e nada faz por mim?',
              'Ó cruel lembrança da minha glória passada!',
              'Obra de tantos dias, apagada num só dia!',
              'Nova dignidade, fatal à minha felicidade!',
              'Precipício elevado de onde cai a minha honra!',
              'Terei de ver o Conde triunfar sobre o vosso brilho,',
              'e morrer sem vingança, ou viver na vergonha?'
            ]
          },
          { t: 'note', text: 'Velho demais para lutar, Dom Diego acaba de ser esbofeteado pelo Conde, que o desarmou. As exclamações e as perguntas retóricas mostram o choque entre a glória passada e a humilhação presente; a “nova dignidade” é o cargo de preceptor do príncipe, que o rei lhe deu e que despertou a inveja do Conde. Na cena seguinte, ele passará a vingança ao filho.' }
        ]
      },
      {
        title: 'Ato I, cena 6 · As estâncias de Rodrigo',
        blocks: [
          {
            t: 'dialog',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Le_Cid/Édition_Ginn/Acte_I',
            speeches: [
              {
                who: 'DON RODRIGUE',
                lines: [
                  'Percé jusques au fond du cœur',
                  'D’une atteinte imprévue aussi bien que mortelle,',
                  'Misérable vengeur d’une juste querelle,',
                  'Et malheureux objet d’une injuste rigueur,',
                  'Je demeure immobile, et mon âme abattue',
                  'Cède au coup qui me tue.',
                  'Si près de voir mon feu récompensé,',
                  'Ô Dieu, l’étrange peine !',
                  'En cet affront mon père est l’offensé,',
                  'Et l’offenseur le père de Chimène !',
                  '',
                  'Que je sens de rudes combats !',
                  'Contre mon propre honneur mon amour s’intéresse :',
                  'Il faut venger un père, et perdre une maîtresse :',
                  'L’un m’anime le cœur, l’autre retient mon bras.',
                  'Réduit au triste choix ou de trahir ma flamme,',
                  'Ou de vivre en infâme,',
                  'Des deux côtés mon mal est infini.',
                  'Ô Dieu, l’étrange peine !',
                  'Faut-il laisser un affront impuni ?',
                  'Faut-il punir le père de Chimène ?'
                ]
              }
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Ferido até o fundo do coração',
              'por um golpe tão imprevisto quanto mortal,',
              'mísero vingador de uma causa justa',
              'e infeliz alvo de um rigor injusto,',
              'fico imóvel, e minha alma abatida',
              'cede ao golpe que me mata.',
              'Tão perto de ver o meu amor recompensado,',
              'ó Deus, que estranha pena!',
              'Nesta afronta, meu pai é o ofendido,',
              'e o ofensor é o pai de Ximena!',
              '',
              'Que rudes combates eu sinto!',
              'Contra a minha própria honra toma partido o meu amor:',
              'é preciso vingar um pai e perder a amada.',
              'Um me inflama o coração, o outro me detém o braço.',
              'Reduzido à triste escolha de trair o meu amor',
              'ou de viver na infâmia,',
              'dos dois lados o meu mal é infinito.',
              'Ó Deus, que estranha pena!',
              'Devo deixar impune uma afronta?',
              'Devo punir o pai de Ximena?'
            ]
          },
          { t: 'note', text: 'As estâncias (stances) são um monólogo lírico em estrofes com versos de tamanhos diferentes, algo raro no teatro clássico. Cada estrofe termina com o nome de Chimène, rimando com “peine” (pena): é o dilema entre o amor e a honra, que a tradição chama de “dilema corneliano”.' }
        ]
      },
      {
        title: 'Ato II, cena 2 · Rodrigo desafia o Conde',
        blocks: [
          {
            t: 'dialog',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Le_Cid/Édition_Ginn/Acte_II',
            speeches: [
              { who: 'DON RODRIGUE', lines: ['À moi, comte, deux mots.'] },
              { who: 'LE COMTE', lines: ['Parle.'] },
              {
                who: 'DON RODRIGUE',
                lines: [
                  'Ôte-moi d’un doute.',
                  'Connais-tu bien don Diègue ?'
                ]
              },
              { who: 'LE COMTE', lines: ['Oui.'] },
              {
                who: 'DON RODRIGUE',
                lines: [
                  'Parlons bas ; écoute.',
                  'Sais-tu que ce vieillard fut la même vertu,',
                  'La vaillance et l’honneur de son temps ? le sais-tu ?'
                ]
              },
              { who: 'LE COMTE', lines: ['Peut-être.'] },
              {
                who: 'DON RODRIGUE',
                lines: [
                  'Cette ardeur que dans les yeux je porte,',
                  'Sais-tu que c’est son sang ? le sais-tu ?'
                ]
              },
              { who: 'LE COMTE', lines: ['Que m’importe ?'] },
              { who: 'DON RODRIGUE', lines: ['À quatre pas d’ici je te le fais savoir.'] },
              { who: 'LE COMTE', lines: ['Jeune présomptueux !'] },
              {
                who: 'DON RODRIGUE',
                lines: [
                  'Parle sans t’émouvoir.',
                  'Je suis jeune, il est vrai ; mais aux âmes bien nées',
                  'La valeur n’attend point le nombre des années.'
                ]
              },
              {
                who: 'LE COMTE',
                lines: [
                  'Te mesurer à moi ! qui t’a rendu si vain,',
                  'Toi qu’on n’a jamais vu les armes à la main ?'
                ]
              },
              {
                who: 'DON RODRIGUE',
                lines: [
                  'Mes pareils à deux fois ne se font point connaître,',
                  'Et pour leurs coups d’essai veulent des coups de maître.'
                ]
              }
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'RODRIGO — A mim, Conde, duas palavras.',
              'O CONDE — Fala.',
              'RODRIGO — Tira-me uma dúvida.',
              'Conheces bem Dom Diego?',
              'O CONDE — Sim.',
              'RODRIGO — Falemos baixo; escuta.',
              'Sabes que esse velho foi a própria virtude,',
              'a bravura e a honra do seu tempo? Sabes?',
              'O CONDE — Talvez.',
              'RODRIGO — Este ardor que trago nos olhos,',
              'sabes que é o sangue dele? Sabes?',
              'O CONDE — Que me importa?',
              'RODRIGO — A quatro passos daqui eu te farei saber.',
              'O CONDE — Jovem presunçoso!',
              'RODRIGO — Fala sem te exaltares.',
              'Sou jovem, é verdade; mas, nas almas bem-nascidas,',
              'o valor não espera o número dos anos.',
              'O CONDE — Medir-te comigo! Quem te fez tão vaidoso,',
              'a ti, que nunca foste visto de armas na mão?',
              'RODRIGO — Os da minha linhagem não se dão a conhecer duas vezes:',
              'já na estreia querem golpes de mestre.'
            ]
          },
          {
            t: 'dialog',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Le_Cid/Édition_Ginn/Acte_II',
            speeches: [
              {
                who: 'LE COMTE',
                lines: [
                  'Ne cherche point à faire un coup d’essai fatal ;',
                  'Dispense ma valeur d’un combat inégal ;',
                  'Trop peu d’honneur pour moi suivrait cette victoire :',
                  'À vaincre sans péril, on triomphe sans gloire.'
                ]
              }
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Não procures fazer uma estreia fatal;',
              'poupa o meu valor de um combate desigual:',
              'essa vitória me traria honra pequena demais.',
              'Vencer sem perigo é triunfar sem glória.'
            ]
          },
          { t: 'note', text: 'As réplicas curtíssimas, que às vezes dividem um mesmo verso entre os dois personagens, dão ao diálogo o ritmo de um duelo de espadas. Dois versos viraram provérbios: “aux âmes bien nées / La valeur n’attend point le nombre des années” e, na resposta do Conde, “À vaincre sans péril, on triomphe sans gloire”.' }
        ]
      },
      {
        title: 'Ato III, cena 4 · “Va, je ne te hais point”',
        blocks: [
          {
            t: 'dialog',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Le_Cid/Édition_Ginn/Acte_III',
            speeches: [
              {
                who: 'DON RODRIGUE',
                lines: [
                  'Rigoureux point d’honneur ! hélas ! quoi que je fasse,',
                  'Ne pourrai-je à la fin obtenir cette grâce ?',
                  'Au nom d’un père mort, ou de notre amitié,',
                  'Punis-moi par vengeance, ou du moins par pitié.',
                  'Ton malheureux amant aura bien moins de peine',
                  'À mourir par ta main qu’à vivre avec ta haine.'
                ]
              },
              { who: 'CHIMÈNE', lines: ['Va, je ne te hais point.'] },
              { who: 'DON RODRIGUE', lines: ['Tu le dois.'] },
              { who: 'CHIMÈNE', lines: ['Je ne puis.'] },
              {
                who: 'DON RODRIGUE',
                lines: [
                  'Crains-tu si peu le blâme, et si peu les faux bruits ?',
                  'Quand on saura mon crime, et que ta flamme dure,',
                  'Que ne publieront point l’envie et l’imposture !',
                  'Force-les au silence, et, sans plus discourir,',
                  'Sauve ta renommée en me faisant mourir.'
                ]
              },
              {
                who: 'CHIMÈNE',
                lines: [
                  'Elle éclate bien mieux en te laissant la vie ;',
                  'Et je veux que la voix de la plus noire envie',
                  'Élève au ciel ma gloire et plaigne mes ennuis,',
                  'Sachant que je t’adore et que je te poursuis.'
                ]
              }
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'RODRIGO — Rigoroso ponto de honra! ai de mim! faça eu o que fizer,',
              'não poderei, enfim, obter esta graça?',
              'Em nome de um pai morto, ou do nosso amor,',
              'pune-me por vingança, ou ao menos por piedade.',
              'O teu infeliz amante sofrerá muito menos',
              'morrendo pela tua mão do que vivendo com o teu ódio.',
              'XIMENA — Vai, eu não te odeio.',
              'RODRIGO — É o teu dever.',
              'XIMENA — Não consigo.',
              'RODRIGO — Temes tão pouco a censura e os falsos boatos?',
              'Quando souberem do meu crime, e que a tua chama dura,',
              'o que não vão espalhar a inveja e a calúnia!',
              'Obriga-as ao silêncio e, sem mais discutir,',
              'salva a tua reputação fazendo-me morrer.',
              'XIMENA — Ela brilha muito mais se eu te deixar a vida;',
              'e quero que a voz da inveja mais negra',
              'eleve ao céu a minha glória e lamente as minhas dores,',
              'sabendo que eu te adoro e que te persigo na justiça.'
            ]
          },
          { t: 'note', text: 'Depois de matar o Conde em duelo, Rodrigo vai até Ximena e lhe oferece a própria vida. Ela deveria exigir a morte dele para honrar o pai, mas confessa: “Va, je ne te hais point” (“Vai, eu não te odeio”). A frase é um exemplo clássico de lítotes: diz pouco para sugerir muito — na verdade, ela o ama.' }
        ]
      },
      {
        title: 'Para refletir',
        blocks: [
          {
            t: 'list',
            items: [
              'Rodrigo escolhe a honra da família antes do amor. Você concorda? O que faria no lugar dele?',
              'Por que os críticos do século XVII acharam a peça pouco verossímil e pouco decorosa?',
              'Explique por que “Va, je ne te hais point” diz mais do que parece.'
            ]
          }
        ]
      }
    ],
    quiz: [
      [
        'O que foi a “Querela do Cid”?',
        [
          'Uma guerra entre a França e a Espanha',
          'Um debate sobre se a peça respeitava as regras clássicas',
          'Uma briga entre Corneille e Molière por um papel',
          'Um processo da censura religiosa'
        ],
        1
      ],
      [
        'Na frase “Va, je ne te hais point”, Ximena usa qual figura de linguagem?',
        ['Hipérbole', 'Lítotes (atenuação)', 'Onomatopeia', 'Metonímia'],
        1
      ]
    ]
  },

  // ── 5 · Le Misanthrope — Molière (1666) ───────────────────────────────────────
  {
    id: 'misantropo',
    title: 'Le Misanthrope',
    author: 'Molière',
    authorDates: '1622–1673',
    year: '1666',
    lang: 'fr',
    genre: 'Comédia',
    cover: { color: '#3d2a4a', accent: '#d6c08a' },
    blurb: 'Alceste exige sinceridade absoluta; o amigo Philinte defende a cortesia e a moderação. Uma comédia de caracteres sobre a hipocrisia da vida social.',
    sections: [
      {
        title: 'Folha de rosto',
        blocks: [
          { t: 'title', title: 'Le Misanthrope', subtitle: 'Comédia em cinco atos, em versos', author: 'Molière', imprint: 'Paris, Palais-Royal · 1666' }
        ]
      },
      {
        title: 'Sobre a obra',
        blocks: [
          { t: 'p', text: 'Molière, nome artístico de Jean-Baptiste Poquelin (1622–1673), foi ator, chefe de companhia e o maior autor de comédias do Classicismo francês. Le Misanthrope estreou em 4 de junho de 1666, no teatro do Palais-Royal, em Paris.' },
          { t: 'p', text: 'Alceste, o “misantropo” (aquele que detesta a humanidade), não suporta os elogios falsos da vida na corte e exige franqueza total. O amigo Philinte responde com moderação: é preciso aceitar os homens como eles são. Para complicar, Alceste ama Célimène, uma jovem viúva que adora justamente a vida social que ele condena.' },
          { t: 'p', text: 'É uma comédia de caracteres escrita em alexandrinos e fiel às três unidades. O riso nasce do contraste entre os personagens; para Molière, a comédia devia corrigir os vícios dos homens divertindo-os. Texto da edição Louandre (1910).' }
        ]
      },
      {
        title: 'Ato I, cena 1 · “Moi, votre ami ?”',
        blocks: [
          {
            t: 'dialog',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Le_Misanthrope/Édition_Louandre,_1910/Acte_I',
            speeches: [
              { who: 'PHILINTE', lines: ['Qu’est-ce donc ? Qu’avez-vous ?'] },
              { who: 'ALCESTE, assis', lines: ['Laissez-moi, je vous prie.'] },
              { who: 'PHILINTE', lines: ['Mais encor, dites-moi, quelle bizarrerie…'] },
              { who: 'ALCESTE', lines: ['Laissez-moi là, vous dis-je, et courez vous cacher.'] },
              { who: 'PHILINTE', lines: ['Mais on entend les gens au moins sans se fâcher.'] },
              { who: 'ALCESTE', lines: ['Moi, je veux me fâcher, et ne veux point entendre.'] },
              {
                who: 'PHILINTE',
                lines: [
                  'Dans vos brusques chagrins je ne puis vous comprendre ;',
                  'Et, quoique amis enfin, je suis tout des premiers…'
                ]
              },
              {
                who: 'ALCESTE, se levant brusquement',
                lines: [
                  'Moi, votre ami ? Rayez cela de vos papiers.',
                  'J’ai fait jusques ici profession de l’être ;',
                  'Mais, après ce qu’en vous je viens de voir paraître,',
                  'Je vous déclare net que je ne le suis plus,',
                  'Et ne veux nulle place en des cœurs corrompus.'
                ]
              },
              { who: 'PHILINTE', lines: ['Je suis donc bien coupable, Alceste, à votre compte ?'] },
              {
                who: 'ALCESTE',
                lines: [
                  'Allez, vous devriez mourir de pure honte ;',
                  'Une telle action ne saurait s’excuser,',
                  'Et tout homme d’honneur s’en doit scandaliser.',
                  'Je vous vois accabler un homme de caresses,',
                  'Et témoigner pour lui les dernières tendresses ;',
                  'De protestations, d’offres, et de serments,',
                  'Vous chargez la fureur de vos embrassements :',
                  'Et quand je vous demande après quel est cet homme,',
                  'À peine pouvez-vous dire comme il se nomme ;',
                  'Votre chaleur pour lui tombe en vous séparant,',
                  'Et vous me le traitez, à moi, d’indifférent !',
                  'Morbleu ! c’est une chose indigne, lâche, infâme,',
                  'De s’abaisser ainsi jusqu’à trahir son âme ;',
                  'Et si, par un malheur, j’en avais fait autant,',
                  'Je m’irais, de regret, pendre tout à l’instant.'
                ]
              },
              {
                who: 'PHILINTE',
                lines: [
                  'Je ne vois pas, pour moi, que le cas soit pendable ;',
                  'Et je vous supplierai d’avoir pour agréable,',
                  'Que je me fasse un peu grâce sur votre arrêt,',
                  'Et ne me pende pas pour cela, s’il vous plaît.'
                ]
              },
              { who: 'ALCESTE', lines: ['Que la plaisanterie est de mauvaise grâce !'] },
              { who: 'PHILINTE', lines: ['Mais, sérieusement, que voulez-vous qu’on fasse ?'] },
              {
                who: 'ALCESTE',
                lines: [
                  'Je veux qu’on soit sincère, et qu’en homme d’honneur',
                  'On ne lâche aucun mot qui ne parte du cœur.'
                ]
              }
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'FILINTO — Que foi? O que o senhor tem?',
              'ALCESTE (sentado) — Deixe-me, por favor.',
              'FILINTO — Mas diga-me ao menos que esquisitice…',
              'ALCESTE — Deixe-me em paz, já disse, e vá se esconder.',
              'FILINTO — Mas pode-se ao menos ouvir as pessoas sem se zangar.',
              'ALCESTE — Pois eu quero me zangar, e não quero ouvir nada.',
              'FILINTO — Não consigo entender esses seus maus humores repentinos;',
              'e, afinal, embora amigos, eu sou dos primeiros…',
              'ALCESTE (levantando-se bruscamente) — Eu, seu amigo? Pode riscar isso da sua lista.',
              'Até agora fiz profissão de sê-lo;',
              'mas, depois do que acabo de ver o senhor fazer,',
              'declaro-lhe sem rodeios que não o sou mais',
              'e não quero lugar nenhum em corações corrompidos.',
              'FILINTO — Então, nas suas contas, Alceste, sou muito culpado?',
              'ALCESTE — Ora, o senhor deveria morrer de pura vergonha;',
              'uma ação dessas não tem desculpa,',
              'e todo homem de honra deve escandalizar-se com ela.',
              'Vejo o senhor cobrir um homem de carinhos',
              'e mostrar por ele as maiores ternuras;',
              'de declarações, ofertas e juramentos',
              'o senhor enche a fúria dos seus abraços;',
              'e, quando depois pergunto quem é esse homem,',
              'mal consegue dizer como ele se chama;',
              'o seu entusiasmo por ele esfria assim que se separam,',
              'e diante de mim o senhor o trata como um indiferente!',
              'Com mil diabos! É uma coisa indigna, covarde, infame,',
              'rebaixar-se assim a ponto de trair a própria alma;',
              'e se, por desgraça, eu tivesse feito o mesmo,',
              'iria me enforcar de remorso neste mesmo instante.',
              'FILINTO — De minha parte, não vejo que o caso seja de forca;',
              'e vou lhe suplicar que tenha a bondade',
              'de me deixar abrandar um pouco a sua sentença',
              'e não me enforcar por isso, se não se importa.',
              'ALCESTE — Como essa brincadeira é sem graça!',
              'FILINTO — Mas, falando sério, o que o senhor quer que se faça?',
              'ALCESTE — Quero que se seja sincero e que, como homem de honra,',
              'não se solte uma só palavra que não venha do coração.'
            ]
          },
          { t: 'note', text: 'A peça começa no meio de uma briga: Alceste viu Philinte cobrir de abraços e elogios um homem de quem mal sabia o nome. O exagero de Alceste (“Je m’irais, de regret, pendre”) e a ironia de Philinte (“que le cas soit pendable”) produzem o cômico. Note como as falas curtas do início dividem os versos entre os dois amigos.' }
        ]
      },
      {
        title: 'Ato I, cena 1 · A virtude “tratável” de Philinte',
        blocks: [
          {
            t: 'dialog',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Le_Misanthrope/Édition_Louandre,_1910/Acte_I',
            speeches: [
              {
                who: 'PHILINTE',
                lines: [
                  'Mon Dieu ! des mœurs du temps mettons-nous moins en peine,',
                  'Et faisons un peu grâce à la nature humaine ;',
                  'Ne l’examinons point dans la grande rigueur,',
                  'Et voyons ses défauts avec quelque douceur.',
                  'Il faut, parmi le monde, une vertu traitable ;',
                  'À force de sagesse, on peut être blâmable ;',
                  'La parfaite raison fuit toute extrémité,',
                  'Et veut que l’on soit sage avec sobriété.',
                  'Cette grande raideur des vertus des vieux âges',
                  'Heurte trop notre siècle et les communs usages ;',
                  'Elle veut aux mortels trop de perfection :',
                  'Il faut fléchir au temps sans obstination ;',
                  'Et c’est une folie à nulle autre seconde,',
                  'De vouloir se mêler de corriger le monde.'
                ]
              }
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Meu Deus! Com os costumes do tempo, preocupemo-nos menos',
              'e sejamos um pouco indulgentes com a natureza humana;',
              'não a examinemos com todo o rigor',
              'e vejamos os seus defeitos com alguma brandura.',
              'No convívio social é preciso uma virtude tratável;',
              'de tanto querer ser sábio, pode-se merecer censura;',
              'a razão perfeita foge de todo extremo',
              'e quer que sejamos sábios com moderação.',
              'Essa grande rigidez das virtudes de antigamente',
              'choca demais o nosso século e os costumes comuns;',
              'ela exige dos mortais perfeição demais:',
              'é preciso ceder ao tempo sem obstinação;',
              'e é uma loucura sem igual',
              'querer meter-se a corrigir o mundo.'
            ]
          },
          { t: 'note', text: 'Philinte expõe o ideal clássico do “justo meio”: “La parfaite raison fuit toute extrémité” (a razão perfeita foge de todo extremo). É o mesmo equilíbrio que Boileau pedia na sua Arte Poética e que se via na arquitetura e na pintura da época.' }
        ]
      },
      {
        title: 'Para refletir',
        blocks: [
          {
            t: 'list',
            items: [
              'Quem tem razão: Alceste, que exige sinceridade total, ou Philinte, que defende a cortesia? Existe um meio-termo?',
              'Dê um exemplo atual de elogios falsos como os que Alceste critica — nas redes sociais, por exemplo.'
            ]
          }
        ]
      }
    ],
    quiz: [
      [
        'O que Alceste exige das pessoas no início de Le Misanthrope?',
        ['Que sejam ricas e nobres', 'Que sejam sinceras e falem com o coração', 'Que obedeçam ao rei', 'Que leiam os autores antigos'],
        1
      ],
      [
        'Segundo Philinte, “la parfaite raison fuit toute extrémité”. Isso significa que:',
        [
          'A razão perfeita evita os extremos',
          'A razão deve ser levada ao extremo',
          'Os extremos são sempre racionais',
          'A razão não serve para a vida social'
        ],
        0
      ]
    ]
  },

  // ── 6 · Andromaque — Jean Racine (1667) ───────────────────────────────────────
  {
    id: 'andromaca',
    title: 'Andromaque',
    author: 'Jean Racine',
    authorDates: '1639–1699',
    year: '1667',
    lang: 'fr',
    genre: 'Tragédia',
    cover: { color: '#23201d', accent: '#bfa76a' },
    blurb: 'Orestes ama Hermíone, que ama Pirro, que ama Andrômaca, fiel ao marido morto, Heitor: uma cadeia de paixões que a razão não consegue conter.',
    sections: [
      {
        title: 'Folha de rosto',
        blocks: [
          { t: 'title', title: 'Andromaque', subtitle: 'Tragédia em cinco atos', author: 'Jean Racine', imprint: 'Paris · 1667' }
        ]
      },
      {
        title: 'Sobre a obra',
        blocks: [
          { t: 'p', text: 'Jean Racine (1639–1699) foi o grande autor trágico do Classicismo francês. Andromaque estreou em novembro de 1667 e foi o seu primeiro triunfo. A história se passa logo depois da Guerra de Troia, no Épiro, reino de Pirro (Pyrrhus), filho de Aquiles.' },
          { t: 'p', text: 'Os personagens formam uma corrente de amores não correspondidos: Orestes ama Hermíone; Hermíone ama Pirro, o seu noivo; Pirro ama Andrômaca, sua prisioneira troiana; e Andrômaca continua fiel à memória do marido, Heitor, e só quer salvar o filho, Astíanax. Ninguém consegue controlar a própria paixão, e a peça termina em assassinato, suicídio e loucura.' },
          { t: 'p', text: 'Racine segue rigorosamente as três unidades: uma só ação, num só dia, num só lugar (uma sala do palácio de Pirro). Escreve em alexandrinos — doze sílabas com uma pausa no meio — rimados dois a dois. A forma regular contrasta com a violência das paixões: a razão organiza o verso, mas não governa os personagens.' }
        ]
      },
      {
        title: 'Ato I, cena 1 · Orestes chega ao Épiro',
        blocks: [
          {
            t: 'dialog',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Andromaque_(Racine,_éditions_Didot,_1854)/Acte_I',
            speeches: [
              {
                who: 'ORESTE',
                lines: [
                  'Oui, puisque je retrouve un ami si fidèle,',
                  'Ma fortune va prendre une face nouvelle ;',
                  'Et déjà son courroux semble s’être adouci',
                  'Depuis qu’elle a pris soin de nous rejoindre ici.',
                  'Qui l’eût dit, qu’un rivage à mes vœux si funeste,',
                  'Présenterait d’abord Pylade aux yeux d’Oreste ;',
                  'Qu’après plus de six mois que je t’avais perdu,',
                  'À la cour de Pyrrhus tu me serais rendu ?'
                ]
              }
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Sim, já que reencontro um amigo tão fiel,',
              'a minha sorte vai tomar uma face nova;',
              'e a sua cólera já parece ter-se abrandado',
              'desde que ela tratou de nos reunir aqui.',
              'Quem diria que uma praia tão funesta aos meus desejos',
              'mostraria logo de início Pílades aos olhos de Orestes;',
              'que, depois de mais de seis meses em que eu te perdera,',
              'na corte de Pirro tu me serias devolvido?'
            ]
          },
          {
            t: 'dialog',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Andromaque_(Racine,_éditions_Didot,_1854)/Acte_I',
            speeches: [
              {
                who: 'ORESTE',
                lines: [
                  'Hélas ! qui peut savoir le destin qui m’amène ?',
                  'L’amour me fait ici chercher une inhumaine ;',
                  'Mais qui sait ce qu’il doit ordonner de mon sort,',
                  'Et si je viens chercher ou la vie ou la mort ?'
                ]
              }
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Ai! Quem pode saber o destino que me traz?',
              'O amor me faz procurar aqui uma desumana;',
              'mas quem sabe o que ele há de decidir da minha sorte,',
              'e se venho buscar a vida ou a morte?'
            ]
          },
          { t: 'note', text: 'Os primeiros versos da peça já apresentam a situação: Orestes reencontra o amigo Pílades e confessa que veio ao Épiro movido pelo amor por Hermíone, a “inhumaine” que o rejeita. Ele não sabe se encontrará “a vida ou a morte”: o espectador já pressente a tragédia.' }
        ]
      },
      {
        title: 'Ato IV, cena 5 · A fúria de Hermíone',
        blocks: [
          {
            t: 'dialog',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Andromaque_(Racine,_éditions_Didot,_1854)/Acte_IV',
            speeches: [
              {
                who: 'HERMIONE',
                lines: [
                  'Je ne t’ai point aimé, cruel ! Qu’ai-je donc fait ?',
                  'J’ai dédaigné pour toi les vœux de tous nos princes ;',
                  'Je t’ai cherché moi-même au fond de tes provinces ;',
                  'J’y suis encor, malgré tes infidélités,',
                  'Et malgré tous mes Grecs honteux de mes bontés.',
                  'Je leur ai commandé de cacher mon injure ;',
                  'J’attendais en secret le retour d’un parjure ;',
                  'J’ai cru que tôt ou tard, à ton devoir rendu,',
                  'Tu me rapporterais un cœur qui m’était dû.',
                  'Je t’aimais inconstant, qu’aurais-je fait fidèle ?',
                  'Et même en ce moment où ta bouche cruelle',
                  'Vient si tranquillement m’annoncer le trépas,',
                  'Ingrat, je doute encor si je ne t’aime pas.',
                  'Mais, seigneur, s’il le faut, si le ciel en colère',
                  'Réserve à d’autres yeux la gloire de vous plaire,',
                  'Achevez votre hymen, j’y consens ; mais du moins',
                  'Ne forcez pas mes yeux d’en être les témoins.',
                  'Pour la dernière fois je vous parle peut-être.',
                  'Différez-le d’un jour, demain vous serez maître…',
                  'Vous ne répondez point ! Perfide, je le voi,',
                  'Tu comptes les moments que tu perds avec moi !',
                  'Ton cœur, impatient de revoir ta Troyenne,',
                  'Ne souffre qu’à regret qu’un autre t’entretienne.',
                  'Tu lui parles du cœur, tu la cherches des yeux.',
                  'Je ne te retiens plus, sauve-toi de ces lieux ;',
                  'Va lui jurer la foi que tu m’avais jurée ;',
                  'Va profaner des dieux la majesté sacrée :',
                  'Ces dieux, ces justes dieux n’auront pas oublié',
                  'Que les mêmes serments avec moi t’ont lié.',
                  'Porte aux pieds des autels ce cœur qui m’abandonne ;',
                  'Va, cours ; mais crains encor d’y trouver Hermione.'
                ]
              }
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Eu não te amei, cruel! Então o que foi que eu fiz?',
              'Desprezei por ti os pedidos de todos os nossos príncipes;',
              'eu mesma te procurei no fundo das tuas províncias;',
              'aqui ainda estou, apesar das tuas infidelidades',
              'e apesar de todos os meus gregos, envergonhados da minha bondade.',
              'Ordenei-lhes que escondessem a minha afronta;',
              'esperava em segredo a volta de um perjuro;',
              'acreditei que, cedo ou tarde, de volta ao teu dever,',
              'tu me trarias um coração que me era devido.',
              'Eu te amava infiel; o que não teria feito se fosses fiel?',
              'E mesmo neste momento em que a tua boca cruel',
              'vem tão tranquilamente anunciar a minha morte,',
              'ingrato, ainda duvido se não te amo.',
              'Mas, senhor, se assim tem de ser, se o céu em cólera',
              'reserva a outros olhos a glória de vos agradar,',
              'concluí o vosso casamento, eu consinto; mas ao menos',
              'não obrigueis os meus olhos a serem testemunhas.',
              'Talvez seja a última vez que vos falo.',
              'Adiai-o por um dia; amanhã fareis o que quiserdes…',
              'Não respondeis! Pérfido, bem vejo:',
              'contas os momentos que perdes comigo!',
              'O teu coração, impaciente por rever a tua troiana,',
              'só a contragosto suporta que outra te fale.',
              'Falas com ela no coração, procuras por ela com os olhos.',
              'Não te retenho mais: foge deste lugar;',
              'vai jurar a ela a fé que me havias jurado;',
              'vai profanar a majestade sagrada dos deuses:',
              'esses deuses, esses deuses justos não terão esquecido',
              'que os mesmos juramentos te ligaram a mim.',
              'Leva ao pé dos altares esse coração que me abandona;',
              'vai, corre; mas teme ainda encontrar lá Hermíone.'
            ]
          },
          { t: 'note', text: 'Pirro acaba de anunciar a Hermíone que vai se casar com Andrômaca. Repare na passagem do “tu” (intimidade e raiva) para o “vous” (formalidade) e de volta ao “tu”: a mudança de tratamento mostra as oscilações entre paixão e orgulho. O verso “Je t’aimais inconstant, qu’aurais-je fait fidèle ?” resume o desespero da personagem.' }
        ]
      },
      {
        title: 'Ato V, cena 5 · A loucura de Orestes',
        blocks: [
          {
            t: 'dialog',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Andromaque_(Racine,_éditions_Didot,_1854)/Acte_V',
            speeches: [
              {
                who: 'ORESTE',
                lines: [
                  'Grâce aux dieux, mon malheur passe mon espérance !',
                  'Oui, je te loue, ô ciel, de ta persévérance !',
                  'Appliqué sans relâche au soin de me punir,',
                  'Au comble des douleurs tu m’as fait parvenir ;',
                  'Ta haine a pris plaisir à former ma misère ;',
                  'J’étais né pour servir d’exemple à ta colère,',
                  'Pour être du malheur un modèle accompli.',
                  'Eh bien ! je meurs content, et mon sort est rempli.',
                  'Où sont ces deux amants ? Pour couronner ma joie,',
                  'Dans leur sang, dans le mien, il faut que je me noie ;',
                  'L’un et l’autre en mourant je les veux regarder :',
                  'Réunissons trois cœurs qui n’ont pu s’accorder…',
                  'Mais quelle épaisse nuit tout à coup m’environne ?',
                  'De quel côté sortir ? D’où vient que je frissonne ?',
                  'Quelle horreur me saisit ? Grâce au ciel, j’entrevoi…',
                  'Dieux ! quels ruisseaux de sang coulent autour de moi !'
                ]
              }
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Graças aos deuses, a minha desgraça supera a minha esperança!',
              'Sim, eu te louvo, ó céu, pela tua perseverança!',
              'Empenhado sem descanso em me punir,',
              'ao cúmulo das dores tu me fizeste chegar;',
              'o teu ódio teve prazer em construir a minha miséria;',
              'eu nasci para servir de exemplo à tua cólera,',
              'para ser da desgraça um modelo perfeito.',
              'Pois bem! Morro contente, e o meu destino está cumprido.',
              'Onde estão esses dois amantes? Para coroar a minha alegria,',
              'no sangue deles e no meu é preciso que eu me afogue;',
              'quero olhar para um e para o outro ao morrer:',
              'reunamos três corações que não puderam se entender…',
              'Mas que noite espessa de repente me envolve?',
              'Por onde sair? Por que estou tremendo?',
              'Que horror me toma? Graças ao céu, entrevejo…',
              'Deuses! Que rios de sangue correm à minha volta!'
            ]
          },
          {
            t: 'dialog',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Andromaque_(Racine,_éditions_Didot,_1854)/Acte_V',
            speeches: [
              {
                who: 'ORESTE',
                lines: [
                  'Eh bien ! filles d’enfer, vos mains sont-elles prêtes ?',
                  'Pour qui sont ces serpents qui sifflent sur vos têtes ?',
                  'À qui destinez-vous l’appareil qui vous suit ?',
                  'Venez-vous m’enlever dans l’éternelle nuit ?'
                ]
              }
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Pois bem! Filhas do inferno, as vossas mãos estão prontas?',
              'Para quem são essas serpentes que silvam sobre as vossas cabeças?',
              'A quem destinais o cortejo que vos segue?',
              'Vindes arrastar-me para a noite eterna?'
            ]
          },
          { t: 'note', text: 'Pirro foi morto pelos gregos de Orestes, a pedido de Hermíone; mas ela renega Orestes e se mata sobre o corpo de Pirro. Orestes enlouquece e vê as Fúrias (Erínias), divindades da vingança com serpentes nos cabelos. Em “Pour qui sont ces serpents qui sifflent sur vos têtes ?”, a repetição do som de “s” (aliteração) imita o silvo das serpentes.' }
        ]
      },
      {
        title: 'Para refletir',
        blocks: [
          {
            t: 'list',
            items: [
              'Desenhe a “corrente” de amores da peça (quem ama quem). Por que ninguém é correspondido?',
              'Como a forma regular do alexandrino contrasta com a desordem das paixões de Hermíone e de Orestes?',
              'Racine respeita as três unidades. Por que isso aumenta a sensação de que os personagens estão presos?'
            ]
          }
        ]
      }
    ],
    quiz: [
      ['Em Andromaque, quem Hermíone ama?', ['Orestes', 'Pirro', 'Heitor', 'Pílades'], 1],
      ['Quantas sílabas poéticas tem o verso alexandrino usado por Racine?', ['Dez', 'Oito', 'Doze', 'Sete'], 2]
    ]
  },

  // ── 7 · L’Art poétique — Nicolas Boileau (1674) ───────────────────────────────
  {
    id: 'arte-poetica',
    title: 'L’Art poétique',
    author: 'Nicolas Boileau',
    authorDates: '1636–1711',
    year: '1674',
    lang: 'fr',
    genre: 'Poema didático',
    cover: { color: '#7a5a2a', accent: '#e3cf96' },
    blurb: 'Em quatro cantos de alexandrinos, Boileau resume as regras do bom gosto clássico: razão, clareza, trabalho paciente, verossimilhança e as três unidades do teatro.',
    sections: [
      {
        title: 'Folha de rosto',
        blocks: [
          { t: 'title', title: 'L’Art poétique', subtitle: 'Poema em quatro cantos', author: 'Nicolas Boileau-Despréaux', imprint: 'Paris · 1674' }
        ]
      },
      {
        title: 'Sobre a obra',
        blocks: [
          { t: 'p', text: 'Nicolas Boileau-Despréaux (1636–1711), poeta e crítico, era amigo de Racine e de Molière. Em 1674 publicou L’Art poétique, um poema didático em quatro cantos, escrito em alexandrinos, que reúne as regras do “bom gosto” clássico francês.' },
          { t: 'p', text: 'Boileau segue o modelo da Arte Poética de Horácio: a poesia deve obedecer à razão e ao bom senso, imitar a natureza, ser clara e ser trabalhada com paciência. No Canto III ele trata dos grandes gêneros, como a tragédia e a epopeia, e defende as três unidades do teatro.' },
          { t: 'p', text: 'A frase “Rien n’est beau que le vrai” (“Nada é belo senão o verdadeiro”), muitas vezes atribuída à Arte Poética, está na verdade na Epístola IX, de 1675 — veja a penúltima seção. Os trechos seguem uma edição de 1872, que conserva grafias antigas como “poëte”, “sauroit” e “saisiroient”.' }
        ]
      },
      {
        title: 'Canto I · O dom e a vocação',
        blocks: [
          {
            t: 'poem',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Boileau_-_Œuvres_poétiques/L’Art_poétique/Chant_I',
            lines: [
              'C’est en vain qu’au Parnasse un téméraire auteur',
              'Pense de l’art des vers atteindre la hauteur :',
              'S’il ne sent point du ciel l’influence secrète,',
              'Si son astre en naissant ne l’a formé poëte,',
              'Dans son génie étroit il est toujours captif ;',
              'Pour lui Phébus est sourd, et Pégase est rétif.',
              'Ô vous donc qui, brûlant d’une ardeur périlleuse,',
              'Courez du bel esprit la carrière épineuse,',
              'N’allez pas sur des vers sans fruit vous consumer,',
              'Ni prendre pour génie un amour de rimer :',
              'Craignez d’un vain plaisir les trompeuses amorces,',
              'Et consultez longtemps votre esprit et vos forces.'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'É em vão que, no Parnaso, um autor temerário',
              'pensa alcançar a altura da arte dos versos:',
              'se não sente a influência secreta do céu,',
              'se o seu astro, ao nascer, não o fez poeta,',
              'fica sempre cativo do seu gênio estreito;',
              'para ele, Febo é surdo, e Pégaso, rebelde.',
              'Ó vós que, ardendo de um entusiasmo perigoso,',
              'percorreis a carreira espinhosa das letras,',
              'não vos consumais em versos sem proveito,',
              'nem tomeis por gênio uma simples mania de rimar:',
              'temei as iscas enganosas de um prazer vão',
              'e consultai longamente o vosso espírito e as vossas forças.'
            ]
          },
          { t: 'note', text: 'Na abertura, Boileau afirma que sem talento natural — a “influência secreta” do céu — não há poeta: Febo (Apolo) fica surdo, e Pégaso, o cavalo alado das Musas, se recusa a voar. Mas logo em seguida ele exige reflexão e autocrítica de quem quer escrever.' }
        ]
      },
      {
        title: 'Canto I · A rima obedece à razão',
        blocks: [
          {
            t: 'poem',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Boileau_-_Œuvres_poétiques/L’Art_poétique/Chant_I',
            lines: [
              'Quelque sujet qu’on traite, ou plaisant, ou sublime,',
              'Que toujours le bon sens s’accorde avec la rime :',
              'L’un l’autre vainement ils semblent se haïr ;',
              'La rime est une esclave, et ne doit qu’obéir.',
              'Lorsqu’à la bien chercher d’abord on s’évertue,',
              'L’esprit à la trouver aisément s’habitue ;',
              'Au joug de la raison sans peine elle fléchit,',
              'Et, loin de la gêner, la sert et l’enrichit.',
              'Mais lorsqu’on la néglige, elle devient rebelle ;',
              'Et pour la rattraper le sens court après elle.',
              'Aimez donc la raison : que toujours vos écrits',
              'Empruntent d’elle seule et leur lustre et leur prix.'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Seja qual for o assunto, divertido ou sublime,',
              'que o bom senso sempre concorde com a rima:',
              'em vão parecem odiar-se um ao outro;',
              'a rima é uma escrava e só deve obedecer.',
              'Quando, desde o início, nos esforçamos em procurá-la bem,',
              'o espírito se acostuma a encontrá-la com facilidade;',
              'ao jugo da razão ela se dobra sem esforço',
              'e, longe de atrapalhá-la, a serve e a enriquece.',
              'Mas, quando é descuidada, torna-se rebelde,',
              'e para alcançá-la o sentido tem de correr atrás dela.',
              'Amai, pois, a razão: que os vossos escritos',
              'tirem sempre só dela o seu brilho e o seu valor.'
            ]
          },
          { t: 'note', text: 'Para Boileau, a rima é uma “escrava”: deve obedecer ao sentido, e não o contrário. “Aimez donc la raison” resume o credo clássico — é a razão que dá às obras o seu brilho (“lustre”) e o seu valor (“prix”).' }
        ]
      },
      {
        title: 'Canto I · Pensar antes de escrever',
        blocks: [
          {
            t: 'poem',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Boileau_-_Œuvres_poétiques/L’Art_poétique/Chant_I',
            lines: [
              'Il est certains esprits dont les sombres pensées',
              'Sont d’un nuage épais toujours embarrassées ;',
              'Le jour de la raison ne le sauroit percer.',
              'Avant donc que d’écrire apprenez à penser.',
              'Selon que notre idée est plus ou moins obscure,',
              'L’expression la suit, ou moins nette, ou plus pure.',
              'Ce que l’on conçoit bien s’énonce clairement,',
              'Et les mots pour le dire arrivent aisément.'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Há certos espíritos cujos pensamentos sombrios',
              'estão sempre envoltos numa nuvem espessa;',
              'a luz da razão não consegue atravessá-la.',
              'Antes, pois, de escrever, aprendei a pensar.',
              'Conforme a nossa ideia é mais ou menos obscura,',
              'a expressão a acompanha, menos nítida ou mais pura.',
              'O que se concebe bem se enuncia com clareza,',
              'e as palavras para dizê-lo chegam com facilidade.'
            ]
          },
          {
            t: 'poem',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Boileau_-_Œuvres_poétiques/L’Art_poétique/Chant_I',
            lines: [
              'Travaillez à loisir, quelque ordre qui vous presse.',
              'Et ne vous piquez point d’une folle vitesse :',
              'Un style si rapide, et qui court en rimant,',
              'Marque moins trop d’esprit, que peu de jugement.',
              'J’aime mieux un ruisseau qui, sur la molle arène,',
              'Dans un pré plein de fleurs lentement se promène,',
              'Qu’un torrent débordé qui, d’un cours orageux,',
              'Roule, plein de gravier, sur un terrain fangeux.',
              'Hâtez-vous lentement ; et, sans perdre courage,',
              'Vingt fois sur le métier remettez votre ouvrage :',
              'Polissez-le sans cesse et le repolissez ;',
              'Ajoutez quelquefois, et souvent effacez.'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Trabalhai com calma, por mais que uma ordem vos apresse,',
              'e não vos orgulheis de uma rapidez louca:',
              'um estilo tão veloz, que corre rimando,',
              'mostra menos excesso de espírito do que falta de juízo.',
              'Prefiro um riacho que, sobre a areia macia,',
              'passeia lentamente num prado cheio de flores',
              'a uma torrente transbordante que, num curso tempestuoso,',
              'rola cheia de cascalho sobre um terreno lamacento.',
              'Apressai-vos devagar e, sem perder a coragem,',
              'vinte vezes recolocai a vossa obra no tear:',
              'poli-a sem cessar e tornai a poli-la;',
              'acrescentai às vezes, e apagai muitas vezes.'
            ]
          },
          { t: 'note', text: 'Dois conselhos que viraram provérbios: “Ce que l’on conçoit bien s’énonce clairement” (o que se pensa bem se diz com clareza) e “Hâtez-vous lentement” (apressai-vos devagar), versão do lema latino festina lente. A imagem do riacho tranquilo oposto à torrente lamacenta resume o ideal de equilíbrio.' }
        ]
      },
      {
        title: 'Canto III · As três unidades',
        blocks: [
          {
            t: 'poem',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Boileau_-_Œuvres_poétiques/L’Art_poétique/Chant_III',
            lines: [
              'Un rimeur, sans péril, delà les Pyrénées,',
              'Sur la scène en un jour renferme des années :',
              'Là souvent le héros d’un spectacle grossier,',
              'Enfant au premier acte, est barbon au dernier.',
              'Mais nous, que la raison à ses règles engage,',
              'Nous voulons qu’avec art l’action se ménage ;',
              'Qu’en un lieu, qu’en un jour, un seul fait accompli',
              'Tienne jusqu’à la fin le théâtre rempli.',
              'Jamais au spectateur n’offrez rien d’incroyable :',
              'Le vrai peut quelquefois n’être pas vraisemblable.',
              'Une merveille absurde est pour moi sans appas :',
              'L’esprit n’est point ému de ce qu’il ne croit pas.',
              'Ce qu’on ne doit point voir, qu’un récit nous l’expose :',
              'Les yeux en le voyant saisiroient mieux la chose ;',
              'Mais il est des objets que l’art judicieux',
              'Doit offrir à l’oreille et reculer des yeux.'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Um rimador, sem risco, além dos Pireneus,',
              'encerra no palco, num só dia, anos inteiros:',
              'lá, muitas vezes, o herói de um espetáculo grosseiro',
              'é criança no primeiro ato e velho no último.',
              'Mas nós, a quem a razão prende às suas regras,',
              'queremos que a ação seja conduzida com arte;',
              'que num só lugar, num só dia, um só fato realizado',
              'mantenha o teatro cheio até o fim.',
              'Nunca ofereçais ao espectador nada de inacreditável:',
              'o verdadeiro pode às vezes não ser verossímil.',
              'Uma maravilha absurda não tem encanto para mim:',
              'o espírito não se comove com aquilo em que não crê.',
              'O que não se deve ver, que um relato nos conte:',
              'os olhos, vendo, entenderiam melhor a coisa;',
              'mas há coisas que a arte judiciosa',
              'deve oferecer ao ouvido e afastar dos olhos.'
            ]
          },
          { t: 'note', text: 'Boileau zomba do teatro espanhol (“além dos Pireneus”), em que o herói é criança no primeiro ato e velho no último. Contra isso, defende as três unidades — um só lugar, um só dia, uma só ação — e a verossimilhança: o verdadeiro pode às vezes não ser verossímil. Cenas violentas devem ser contadas num relato, e não mostradas.' }
        ]
      },
      {
        title: 'Epístola IX (1675) · “Rien n’est beau que le vrai”',
        blocks: [
          {
            t: 'poem',
            lang: 'fr',
            source: 'https://fr.wikisource.org/wiki/Épîtres_(Boileau)/09',
            lines: [
              'Rien n’est beau que le vrai : le vrai seul est aimable ;',
              'Il doit régner partout, et même dans la fable.'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Nada é belo senão o verdadeiro: só o verdadeiro é amável;',
              'ele deve reinar em toda parte, até mesmo na fábula.'
            ]
          },
          { t: 'note', text: 'Estes versos não pertencem à Arte Poética: estão na Epístola IX, dirigida ao marquês de Seignelay em 1675. Mesmo assim resumem a mesma ideia — a beleza depende da verdade, até na ficção (a “fábula”).' }
        ]
      },
      {
        title: 'Para refletir',
        blocks: [
          {
            t: 'list',
            items: [
              'Você concorda que “o que se pensa bem se diz com clareza”? Dê um exemplo da sua vida escolar.',
              'Por que Boileau prefere o riacho à torrente? O que isso diz sobre o ideal clássico?',
              'Le Cid foi criticado por não respeitar bem as unidades. Relendo o Canto III, que regras a peça teria quebrado?'
            ]
          }
        ]
      }
    ],
    quiz: [
      [
        'Segundo Boileau, qual deve ser o papel da rima?',
        ['Comandar o sentido do verso', 'Obedecer à razão, como uma escrava', 'Ser evitada sempre', 'Imitar a música italiana'],
        1
      ],
      [
        'A frase “Rien n’est beau que le vrai” está em qual obra de Boileau?',
        ['Na Arte Poética (1674), Canto I', 'Na Epístola IX (1675)', 'Em Le Cid', 'Na Ars Poetica de Horácio'],
        1
      ]
    ]
  },

  // ── 8 · Canzoniere — Francesco Petrarca (1374) ────────────────────────────────
  {
    id: 'canzoniere',
    title: 'Canzoniere',
    author: 'Francesco Petrarca',
    authorDates: '1304–1374',
    year: '1374',
    lang: 'it',
    genre: 'Poesia lírica',
    cover: { color: '#8a3a22', accent: '#e6c77f' },
    blurb: 'Os 366 poemas de Petrarca para Laura fixaram o soneto como a forma ideal da poesia amorosa e serviram de modelo a Sá de Miranda, a Camões e a toda a lírica do Renascimento.',
    sections: [
      {
        title: 'Folha de rosto',
        blocks: [
          { t: 'title', title: 'Canzoniere', subtitle: 'Rerum vulgarium fragmenta', author: 'Francesco Petrarca', imprint: 'Itália · século XIV' }
        ]
      },
      {
        title: 'Sobre a obra',
        blocks: [
          { t: 'p', text: 'Francesco Petrarca (1304–1374), poeta e humanista italiano, reuniu num único livro 366 poemas em língua vulgar — o italiano, e não o latim —, quase todos dedicados a Laura, a mulher que ele diz ter visto pela primeira vez em 6 de abril de 1327, numa igreja de Avignon. Ele chamou a coleção de Rerum vulgarium fragmenta (“fragmentos de coisas em vulgar”); o nome Canzoniere veio depois.' },
          { t: 'p', text: 'O livro se divide em poemas escritos “em vida” e “em morte” de Laura, que morreu na peste de 1348, e Petrarca o revisou até o fim da vida. Dos 366 poemas, 317 são sonetos.' },
          { t: 'p', text: 'Petrarca transformou o soneto na forma por excelência da poesia amorosa e criou um repertório de imagens copiado em toda a Europa: os cabelos de ouro, os olhos como sol, o amor como fogo e gelo ao mesmo tempo. Na grafia do texto, “et” = e; “ò” e “à” = ho e ha (tenho, tem); “capei” = cabelos.' }
        ]
      },
      {
        title: 'Soneto 1 · “Voi ch’ascoltate in rime sparse il suono”',
        blocks: [
          {
            t: 'poem',
            lang: 'it',
            source: 'https://it.wikisource.org/wiki/Canzoniere_(Rerum_vulgarium_fragmenta)/Voi_ch\'ascoltate_in_rime_sparse_il_suono',
            lines: [
              'Voi ch’ascoltate in rime sparse il suono',
              'di quei sospiri ond’io nudriva ’l core',
              'in sul mio primo giovenile errore',
              'quand’era in parte altr’uom da quel ch’i’ sono,',
              '',
              'del vario stile in ch’io piango et ragiono',
              'fra le vane speranze e ’l van dolore,',
              'ove sia chi per prova intenda amore,',
              'spero trovar pietà, nonché perdono.',
              '',
              'Ma ben veggio or sì come al popol tutto',
              'favola fui gran tempo, onde sovente',
              'di me medesmo meco mi vergogno;',
              '',
              'et del mio vaneggiar vergogna è ’l frutto,',
              'e ’l pentersi, e ’l conoscer chiaramente',
              'che quanto piace al mondo è breve sogno.'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Vós que ouvis, em rimas esparsas, o som',
              'daqueles suspiros com que eu nutria o coração',
              'no tempo do meu primeiro erro de juventude,',
              'quando eu era, em parte, outro homem do que sou,',
              '',
              'pelo estilo variado com que choro e raciocino',
              'entre as vãs esperanças e a vã dor,',
              'onde houver quem conheça o amor por experiência,',
              'espero encontrar piedade, e não apenas perdão.',
              '',
              'Mas bem vejo agora como, para toda a gente,',
              'fui por muito tempo assunto de falatório; por isso, muitas vezes,',
              'de mim mesmo, comigo, me envergonho;',
              '',
              'e do meu delírio a vergonha é o fruto,',
              'e o arrependimento, e o saber claramente',
              'que tudo o que agrada ao mundo é breve sonho.'
            ]
          },
          { t: 'note', text: 'Soneto de abertura: o poeta maduro olha para os amores da juventude (“il mio primo giovenile errore”) como um erro de que se envergonha. O livro é apresentado como “rimas esparsas”, fragmentos de uma vida, e a conclusão é moral: tudo o que agrada ao mundo é “breve sogno”.' }
        ]
      },
      {
        title: 'Soneto 90 · “Erano i capei d’oro a l’aura sparsi”',
        blocks: [
          {
            t: 'poem',
            lang: 'it',
            source: 'https://it.wikisource.org/wiki/Canzoniere_(Rerum_vulgarium_fragmenta)/Erano_i_capei_d\'oro_a_l\'aura_sparsi',
            lines: [
              'Erano i capei d’oro a l’aura sparsi',
              'che ’n mille dolci nodi gli avolgea,',
              'e ’l vago lume oltra misura ardea',
              'di quei begli occhi, ch’or ne son sì scarsi;',
              '',
              'e ’l viso di pietosi color’ farsi,',
              'non so se vero o falso, mi parea:',
              'i’ che l’esca amorosa al petto avea,',
              'qual meraviglia se di sùbito arsi?',
              '',
              'Non era l’andar suo cosa mortale,',
              'ma d’angelica forma; e le parole',
              'sonavan altro che, pur voce umana;',
              '',
              'uno spirto celeste, un vivo sole',
              'fu quel ch’i’ vidi: e se non fosse or tale,',
              'piagha per allentar d’arco non sana'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Estavam os cabelos de ouro soltos à brisa,',
              'que os enrolava em mil doces nós,',
              'e a luz graciosa ardia sem medida',
              'naqueles belos olhos, que agora são tão avaros dela;',
              '',
              'e o rosto parecia-me tomar cores de piedade,',
              'não sei se de verdade ou não:',
              'eu, que tinha no peito a isca do amor,',
              'que espanto se de repente me incendiei?',
              '',
              'O seu andar não era coisa mortal,',
              'mas de forma angélica; e as palavras',
              'soavam diferentes de uma simples voz humana:',
              '',
              'um espírito celeste, um sol vivo',
              'foi o que eu vi; e, se agora já não é assim,',
              'a ferida não sara porque se afrouxa o arco.'
            ]
          },
          { t: 'note', text: 'Retrato idealizado de Laura: cabelos de ouro soltos ao vento (“l’aura”, num trocadilho com o nome Laura), olhos que brilham, andar de anjo, voz que não parece humana. Mesmo que essa beleza tenha passado, a ferida do amor não sara: afrouxar o arco não cura a chaga que a flecha já abriu.' }
        ]
      },
      {
        title: 'Soneto 134 · “Pace non trovo, et non ò da far guerra”',
        blocks: [
          {
            t: 'poem',
            lang: 'it',
            source: 'https://it.wikisource.org/wiki/Canzoniere_(Rerum_vulgarium_fragmenta)/Pace_non_trovo,_et_non_ò_da_far_guerra',
            lines: [
              'Pace non trovo, et non ò da far guerra;',
              'e temo, et spero; et ardo, et son un ghiaccio;',
              'et volo sopra ’l cielo, et giaccio in terra;',
              'et nulla stringo, et tutto ’l mondo abbraccio.',
              '',
              'Tal m’à in pregion, che non m’apre né serra,',
              'né per suo mi riten né scioglie il laccio;',
              'et non m’ancide Amore, et non mi sferra;',
              'né mi vuol vivo, né mi trae d’impaccio.',
              '',
              'Veggio senza occhi, et non ò lingua et grido;',
              'et bramo di perir, et cheggio aita;',
              'et ò in odio me stesso, et amo altrui.',
              '',
              'Pascomi di dolor, piangendo rido;',
              'egualmente mi spiace morte et vita:',
              'in questo stato son, donna, per voi.'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Paz não encontro, e não tenho com que fazer guerra;',
              'e temo, e espero; e ardo, e sou de gelo;',
              'e voo acima do céu, e jazo por terra;',
              'e nada aperto, e o mundo inteiro abraço.',
              '',
              'Alguém me tem numa prisão que não me abre nem fecha,',
              'nem me retém como seu, nem me solta o laço;',
              'e o Amor não me mata, e não me tira os ferros;',
              'nem me quer vivo, nem me livra do embaraço.',
              '',
              'Vejo sem olhos, e não tenho língua, e grito;',
              'e desejo morrer, e peço socorro;',
              'e tenho ódio de mim mesmo, e amo outra pessoa.',
              '',
              'Alimento-me de dor, chorando rio;',
              'igualmente me desagradam a morte e a vida:',
              'neste estado estou, senhora, por vossa causa.'
            ]
          },
          { t: 'note', text: 'Todo o soneto é feito de antíteses: paz e guerra, ardor e gelo, voar e jazer, rir e chorar. É o modelo direto de “Amor é um fogo que arde sem se ver”, de Camões, que também define o amor por contradições. Compare os dois poemas!' }
        ]
      },
      {
        title: 'Para refletir',
        blocks: [
          {
            t: 'list',
            items: [
              'Liste as antíteses de “Pace non trovo” e compare-as com as do soneto de Camões “Amor é um fogo que arde sem se ver”.',
              'Por que a amada aparece tão idealizada (cabelos de ouro, voz celestial)? Ela parece uma pessoa real?'
            ]
          }
        ]
      }
    ],
    quiz: [
      ['Como se chama a mulher a quem Petrarca dedica o Canzoniere?', ['Beatriz', 'Laura', 'Natércia', 'Dinamene'], 1],
      ['Que figura de linguagem estrutura o soneto “Pace non trovo”?', ['Antítese', 'Onomatopeia', 'Eufemismo', 'Catacrese'], 0]
    ]
  },

  // ── 9 · Ars Poetica — Horácio (c. 19 a.C.) ────────────────────────────────────
  {
    id: 'arte-poetica-horacio',
    title: 'Ars Poetica',
    author: 'Horácio',
    authorDates: '65–8 a.C.',
    year: 'c. 19 a.C.',
    lang: 'la',
    genre: 'Epístola em verso',
    cover: { color: '#d8ccb0', accent: '#6b4f2a' },
    blurb: 'Numa carta em versos à família romana dos Pisões, Horácio dá conselhos sobre a arte de escrever: unidade, coerência, começar “no meio da ação” e unir o útil ao agradável.',
    sections: [
      {
        title: 'Folha de rosto',
        blocks: [
          { t: 'title', title: 'Ars Poetica', subtitle: 'Epistula ad Pisones · Epístola aos Pisões', author: 'Quinto Horácio Flaco', imprint: 'Roma · c. 19 a.C.' }
        ]
      },
      {
        title: 'Sobre a obra',
        blocks: [
          { t: 'p', text: 'Quinto Horácio Flaco (65–8 a.C.) foi um dos maiores poetas latinos, protegido de Mecenas no tempo do imperador Augusto. A chamada Arte Poética é, na verdade, uma carta em hexâmetros dirigida a um pai e seus dois filhos, da família romana dos Pisões. A data é discutida: costuma-se situá-la por volta de 19 a.C., mas há quem proponha anos posteriores.' },
          { t: 'p', text: 'Em 476 versos, Horácio dá conselhos práticos: a obra deve ter unidade e coerência; o poeta deve conhecer bem o seu assunto, adequar o estilo a cada personagem e trabalhar muito o texto antes de publicá-lo.' },
          { t: 'p', text: 'Redescoberta e comentada no Renascimento, a Arte Poética tornou-se, ao lado da Poética de Aristóteles, a base da teoria literária clássica; Boileau a imitou diretamente em sua L’Art poétique (1674). O texto latino segue a edição de H. A. Dalton (Londres, 1884), que escreve “j” em vez de “i” consonantal (Jungere, cujus) e usa o trema em “poëtae”.' }
        ]
      },
      {
        title: 'Versos 1–13 · O quadro monstruoso',
        blocks: [
          {
            t: 'poem',
            lang: 'la',
            source: 'https://la.wikisource.org/wiki/Ars_poetica',
            lines: [
              'Humano capiti cervicem pictor equinam',
              'Jungere si velit et varias inducere plumas',
              'Undique collatis membris, ut turpiter atrum',
              'Desinat in piscem mulier formosa superne,',
              'Spectatum admissi risum teneatis, amici?',
              'Credite, Pisones, isti tabulae fore librum',
              'Persimilem, cujus velut aegri somnia vanae',
              'Fingentur species; ut nec pes nec caput uni',
              'Reddatur formae. “Pictoribus atque poëtis',
              'Quidlibet audendi semper fuit aequa potestas.”',
              'Scimus, et hanc veniam petimusque damusque vicissim,',
              'Sed non ut placidis coëant immitia, non ut',
              'Serpentes avibus geminentur, tigribus agni.'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Se um pintor quisesse unir a uma cabeça humana',
              'um pescoço de cavalo e aplicar penas de várias cores',
              'a membros trazidos de toda parte, de modo que',
              'uma bela mulher em cima terminasse, horrivelmente, num peixe negro,',
              'admitidos a ver o quadro, conteríeis o riso, amigos?',
              'Acreditai, Pisões: a esse quadro será',
              'muito semelhante o livro cujas imagens vãs forem inventadas',
              'como os sonhos de um doente, de modo que nem o pé nem a cabeça',
              'se ajustem a uma só forma. “Aos pintores e aos poetas',
              'sempre se concedeu o mesmo direito de tudo ousar.”',
              'Sabemos, e essa licença nós a pedimos e a damos por nossa vez,',
              'mas não a ponto de se unirem o manso e o feroz, nem de',
              'se emparelharem serpentes com aves, cordeiros com tigres.'
            ]
          },
          { t: 'note', text: 'Horácio abre com uma imagem absurda — cabeça humana, pescoço de cavalo, penas de ave e cauda de peixe — para defender a unidade da obra. A liberdade do artista existe, mas não permite juntar o que não combina, como “serpentes com aves, cordeiros com tigres”.' }
        ]
      },
      {
        title: 'Versos 140–152 · Começar “in medias res”',
        blocks: [
          {
            t: 'poem',
            lang: 'la',
            source: 'https://la.wikisource.org/wiki/Ars_poetica',
            lines: [
              'Quanto rectius hic, qui nil molitur inepte:',
              '“Dic mihi, Musa, virum, captae post tempora Trojae',
              'Qui mores hominum multorum vidit et urbes.”',
              'Non fumum ex fulgore, sed ex fumo dare lucem',
              'Cogitat, ut speciosa dehinc miracula promat,',
              'Antiphaten Scyllamque et cum Cyclope Charybdin;',
              'Nec reditum Diomedis ab interitu Meleagri,',
              'Nec gemino bellum Trojanum orditur ab ovo;',
              'Semper ad eventum festinat, et in medias res',
              'Non secus ac notas auditorem rapit, et, quae',
              'Desperat tractata nitescere posse, relinquit,',
              'Atque ita mentitur, sic veris falsa remiscet,',
              'Primo ne medium, medio ne discrepet imum.'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Quanto melhor age aquele que nada empreende sem acerto:',
              '“Dize-me, Musa, o homem que, depois da tomada de Troia,',
              'viu os costumes de muitos povos e as suas cidades.”',
              'Ele não pensa em tirar fumaça de um clarão, mas luz da fumaça,',
              'para depois apresentar maravilhas brilhantes:',
              'Antífates e Cila, e Caríbdis com o Ciclope.',
              'Não começa o retorno de Diomedes pela morte de Meleagro,',
              'nem a Guerra de Troia pelo ovo duplo;',
              'sempre se apressa rumo ao desfecho e, para o meio dos acontecimentos,',
              'como se já fossem conhecidos, arrasta o ouvinte; e o que',
              'não espera que possa brilhar ao ser tratado, deixa de lado;',
              'e de tal modo inventa, de tal modo mistura o falso ao verdadeiro,',
              'que o meio não destoa do início, nem o fim do meio.'
            ]
          },
          { t: 'note', text: 'Elogio de Homero, cuja Odisseia Horácio cita em latim: em vez de contar a Guerra de Troia desde o “ovo duplo” (o ovo de Leda, de onde nasceu Helena), o poeta leva o leitor direto “ao meio dos acontecimentos” — in medias res. Os Lusíadas fazem o mesmo: começam com a frota de Vasco da Gama já navegando no oceano Índico.' }
        ]
      },
      {
        title: 'Versos 333–334 e 343–344 · O útil e o agradável',
        blocks: [
          {
            t: 'poem',
            lang: 'la',
            source: 'https://la.wikisource.org/wiki/Ars_poetica',
            lines: [
              'Aut prodesse volunt aut delectare poëtae,',
              'Aut simul et jucunda et idonea dicere vitae.'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Os poetas querem ser úteis ou deleitar,',
              'ou dizer ao mesmo tempo coisas agradáveis e proveitosas para a vida.'
            ]
          },
          {
            t: 'poem',
            lang: 'la',
            source: 'https://la.wikisource.org/wiki/Ars_poetica',
            lines: [
              'Omne tulit punctum, qui miscuit utile dulci',
              'Lectorem delectando pariterque monendo;'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Leva todos os votos quem mistura o útil ao agradável,',
              'deleitando o leitor e, ao mesmo tempo, aconselhando-o;'
            ]
          },
          { t: 'note', text: 'Os poetas querem ser úteis (prodesse), agradar (delectare) ou as duas coisas ao mesmo tempo. Quem mistura o útil ao doce (utile dulci) conquista todos os votos — a fórmula “instruir deleitando” foi repetida por todos os autores clássicos.' }
        ]
      },
      {
        title: 'Versos 361–365 · “Ut pictura poesis”',
        blocks: [
          {
            t: 'poem',
            lang: 'la',
            source: 'https://la.wikisource.org/wiki/Ars_poetica',
            lines: [
              'Ut pictura, poësis; erit, quae, si propius stes,',
              'Te capiat magis, et quaedam, si longius abstes;',
              'Haec amat obscurum, volet haec sub luce videri,',
              'Judicis argutum quae non formidat acumen;',
              'Haec placuit semel, haec decies repetita placebit.'
            ]
          },
          {
            t: 'translation',
            lang: 'pt',
            lines: [
              'Como a pintura é a poesia: haverá uma que, se ficares mais perto,',
              'te cativará mais, e outra, se ficares mais longe;',
              'esta ama a penumbra, aquela quer ser vista em plena luz,',
              'sem temer o olhar agudo do crítico;',
              'esta agradou uma vez, aquela, repetida dez vezes, sempre agradará.'
            ]
          },
          { t: 'note', text: '“A poesia é como a pintura”: algumas obras agradam de perto, outras de longe; algumas pedem penumbra, outras luz. A comparação inspirou séculos de debates sobre as artes — e combina com este museu, onde livros e quadros dividem as mesmas paredes.' }
        ]
      },
      {
        title: 'Para refletir',
        blocks: [
          {
            t: 'list',
            items: [
              'Que exemplos atuais de “monstros” (obras sem unidade) você conhece em filmes, séries ou jogos?',
              'Por que começar uma história “in medias res” prende a atenção do leitor?',
              'Pense num livro ou filme que seja ao mesmo tempo útil e agradável. Por que ele funciona?'
            ]
          }
        ]
      }
    ],
    quiz: [
      [
        'O que significa a expressão latina “in medias res”?',
        ['No fim da história', 'No meio dos acontecimentos', 'Antes do nascimento do herói', 'Fora do assunto'],
        1
      ],
      [
        'Segundo Horácio, quem “leva todos os votos” (omne tulit punctum)?',
        ['Quem escreve muito depressa', 'Quem mistura o útil ao agradável', 'Quem imita só os gregos', 'Quem escreve só para os ricos'],
        1
      ]
    ]
  },

  // ── 10 · Gedanken über die Nachahmung der griechischen Werke — Johann Joachim Winckelmann (1755) ───
  {
    id: 'winckelmann',
    title: 'Gedanken über die Nachahmung der griechischen Werke',
    author: 'Johann Joachim Winckelmann',
    authorDates: '1717–1768',
    year: '1755',
    lang: 'de',
    genre: 'Ensaio (teoria da arte)',
    cover: { color: '#3c4a52', accent: '#d9d2bd' },
    blurb: 'O pequeno ensaio de 1755 em que Winckelmann pediu aos artistas que imitassem os gregos e definiu a arte antiga pela “nobre simplicidade e serena grandeza”, lema do Neoclassicismo.',
    sections: [
      {
        title: 'Folha de rosto',
        blocks: [
          { t: 'title', title: 'Gedanken über die Nachahmung der griechischen Werke', subtitle: 'in der Malerei und Bildhauerkunst · Reflexões sobre a imitação das obras gregas na pintura e na escultura', author: 'Johann Joachim Winckelmann', imprint: 'Dresden · 1755' }
        ]
      },
      {
        title: 'Sobre a obra',
        blocks: [
          { t: 'p', text: 'Johann Joachim Winckelmann (1717–1768), filho de um sapateiro de Stendal, na Prússia, tornou-se um dos fundadores da história da arte e da arqueologia clássica. Na primavera de 1755, em Dresden, publicou um pequeno ensaio, as Reflexões sobre a imitação das obras gregas na pintura e na escultura, com vinhetas do pintor Adam Friedrich Oeser. Pouco depois mudou-se para Roma, onde passou o resto da vida; morreu assassinado em Trieste, durante uma viagem, em 1768.' },
          { t: 'p', text: 'A ideia central é que os artistas modernos só se tornariam grandes imitando os antigos, sobretudo os gregos. Winckelmann admira na escultura grega a “nobre simplicidade e serena grandeza”: mesmo no sofrimento extremo, as figuras mantêm a alma calma. Seu exemplo mais famoso é o grupo do Laocoonte, o sacerdote troiano atacado com os filhos por serpentes: segundo ele, Laocoonte não grita como na Eneida de Virgílio, apenas deixa escapar um suspiro contido — como o fundo do mar, que permanece tranquilo enquanto a superfície se agita.' },
          { t: 'p', text: 'O ensaio coincidiu com a redescoberta da Antiguidade: as escavações de Herculano (desde 1738) e de Pompeia (desde 1748) revelavam pinturas, estátuas e objetos romanos, sobre os quais Winckelmann também escreveu. As suas ideias inspiraram o Neoclassicismo de Jacques-Louis David, de Antonio Canova e dos arquitetos que voltaram às colunas e aos frontões gregos.' },
          { t: 'p', text: 'O texto integral do ensaio ainda não está transcrito no Wikisource; as frases originais reunidas aqui foram citadas por Julius Vogel no verbete sobre Winckelmann da Allgemeine Deutsche Biographie (1898), em alemão da época.' }
        ]
      },
      {
        title: 'A tese de 1755 · imitar os antigos',
        blocks: [
          { t: 'quote', text: 'Der einzige Weg für uns groß, ja wenn es möglich ist, unnachahmlich zu werden, ist die Nachahmung der Alten, und was jemand vom Homer gesagt, daß derjenige ihn bewundern lernet, der ihn wohl verstehen gelernet, gilt auch von den Kunstwerken der Alten, sonderlich der Griechen.', cite: 'J. J. Winckelmann, Gedanken über die Nachahmung… (1755), citado por Julius Vogel, verbete “Winckelmann, Johann Joachim”, Allgemeine Deutsche Biographie, v. 43 (1898)', lang: 'de', source: 'https://de.wikisource.org/wiki/ADB:Winckelmann,_Johann_Joachim' },
          { t: 'translation', lang: 'pt', text: 'O único caminho para nos tornarmos grandes — e, se possível, inimitáveis — é a imitação dos antigos; e o que alguém disse de Homero, que aprende a admirá-lo quem aprendeu a compreendê-lo bem, vale também para as obras de arte dos antigos, sobretudo dos gregos.' },
          { t: 'note', text: 'É a frase mais conhecida do ensaio. O paradoxo é proposital: para se tornar “inimitável”, é preciso imitar. A comparação com Homero lembra que admirar exige compreender.' }
        ]
      },
      {
        title: '“Edle Einfalt und stille Größe”',
        blocks: [
          { t: 'quote', text: 'Hier wird zum ersten Male (Ges. W. I, 35) das berühmt gewordene Wort von der „edlen Einfalt und stillen Größe der griechischen Statuen“ ausgesprochen […]', cite: 'Julius Vogel, verbete “Winckelmann, Johann Joachim”, Allgemeine Deutsche Biographie, v. 43 (1898)', lang: 'de', source: 'https://de.wikisource.org/wiki/ADB:Winckelmann,_Johann_Joachim' },
          { t: 'translation', lang: 'pt', text: 'Aqui é pronunciada pela primeira vez (Obras reunidas, v. I, p. 35) a expressão que se tornaria célebre: a “nobre simplicidade e serena grandeza das estátuas gregas” […]' },
          { t: 'note', text: 'Nobre simplicidade (formas claras, sem enfeites) e serena grandeza (calma interior mesmo na dor): a fórmula virou o lema do Neoclassicismo. Pelo museu, observe a postura das estátuas — o peso apoiado numa perna, o rosto sereno, nenhum gesto exagerado.' }
        ]
      },
      {
        title: 'Imitar não é copiar (1759)',
        blocks: [
          { t: 'quote', text: 'Gegen das eigene Denken setzt er das Nachahmen, nicht die Nachahmung; unter jener versteht er eine knechtische Folge, „in dieser aber kann das Nachgeahmte, wenn es mit Vernunft geführet wird, gleichsam eine andere Natur annehmen, und etwas eigenes werden“.', cite: 'Julius Vogel, verbete “Winckelmann, Johann Joachim”, Allgemeine Deutsche Biographie, v. 43 (1898), resumindo e citando um ensaio de Winckelmann de 1759', lang: 'de', source: 'https://de.wikisource.org/wiki/ADB:Winckelmann,_Johann_Joachim' },
          { t: 'translation', lang: 'pt', text: 'Ao pensamento próprio ele opõe o copiar (das Nachahmen), e não a imitação (die Nachahmung); pelo primeiro entende uma submissão servil, “mas nesta [a imitação] o que é imitado, se for conduzido com razão, pode como que adquirir outra natureza e tornar-se algo próprio”.' },
          { t: 'quote', text: 'In Worten definirt er sie als bestehend „in der Mannichfaltigkeit im Einfachen“. „Die Linie, die das Schöne beschreibt, ist elliptisch, und in derselben ist das Einfache und eine beständige Veränderung: denn sie kann mit keinem Zirkel beschrieben werden und verändert in allen Punkten ihre Richtung.“', cite: 'Julius Vogel, verbete “Winckelmann, Johann Joachim”, Allgemeine Deutsche Biographie, v. 43 (1898)', lang: 'de', source: 'https://de.wikisource.org/wiki/ADB:Winckelmann,_Johann_Joachim' },
          { t: 'translation', lang: 'pt', text: 'Em palavras, ele define a beleza como consistindo “na variedade dentro do simples”. “A linha que descreve o belo é elíptica, e nela estão o simples e uma mudança constante: pois não pode ser traçada com nenhum compasso e muda de direção em todos os seus pontos.”' },
          { t: 'note', text: 'Num pequeno ensaio de 1759 sobre como contemplar as obras de arte, Winckelmann distingue a cópia servil (das Nachahmen) da imitação inteligente (die Nachahmung), que transforma o modelo em algo próprio. A beleza, para ele, é variedade dentro da simplicidade — como uma elipse, que muda de direção a cada ponto.' }
        ]
      },
      {
        title: 'Para refletir',
        blocks: [
          {
            t: 'list',
            items: [
              'O que Winckelmann quer dizer com “imitar para se tornar inimitável”? Isso é uma contradição?',
              'Procure no museu uma escultura que mostre “nobre simplicidade e serena grandeza”. Que detalhes justificam a sua escolha?',
              'Qual é a diferença entre copiar um modelo e imitá-lo de forma criativa?'
            ]
          }
        ]
      }
    ],
    quiz: [
      [
        'Como Winckelmann caracterizou as obras-primas gregas?',
        ['Movimento e exagero dramático', 'Nobre simplicidade e serena grandeza', 'Cores vivas e luxo', 'Mistério e escuridão'],
        1
      ],
      [
        'Segundo Winckelmann, qual é o único caminho para os modernos se tornarem grandes?',
        ['Imitar a natureza diretamente', 'Imitar os antigos, sobretudo os gregos', 'Inventar formas totalmente novas', 'Copiar a arte francesa'],
        1
      ]
    ]
  }
]);
