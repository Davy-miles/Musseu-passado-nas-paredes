# Passado nas Paredes — Museu do Classicismo

Museu virtual 3D, em português, sobre o Classicismo do Renascimento ao
Neoclassicismo: pinturas reais em tamanho real, livros para ler, esculturas,
jardins, clima, ciclo de dia e noite e áudio procedural.

## Como abrir

Dê dois cliques no `index.html` (Chrome, Edge ou Firefox). Não precisa de
servidor nem de instalar nada, só de internet: three.js, texturas Poly Haven
e pinturas do Wikimedia Commons vêm da rede.

Mantenha as pastas `css/` e `js/` ao lado do `index.html`. Se baixou o `.zip`
do GitHub, extraia a pasta inteira antes de abrir.

Escolha a qualidade na tela inicial: **Baixa** para notebooks simples,
**Ultra (RTX)** para placas de vídeo dedicadas.

## Controles

| Ação | Teclado / mouse | Controle |
|---|---|---|
| Andar · correr · agachar · pular | W A S D · Shift · C · Espaço | analógico esquerdo · RT |
| Olhar | mouse (clique na tela para capturar) | analógico direito |
| Interagir: inspecionar, ler, sentar, tocar o cravo, girar o globo | E ou clique | A |
| Zoom (binóculo) / zoom na inspeção | Z ou roda do mouse | LT |
| Menu · biblioteca · ajuda · passaporte · mapa | Tab · B · H · J · M | Start · Y |
| Favoritar obra · áudio-guia | V · G | |
| Modo foto (filtros 1–5, ← → hora, Enter salva) | P | |
| Visita guiada · lanterna · clima · tempo correndo | N · F · R · T | |
| Leitor de livros | ← → virar · + − letra · S sumário · Esc fecha | B fecha |

No celular: arraste à esquerda para andar, à direita para olhar, toque para interagir.

## O que há no museu

- **Pinturas reais** (58 obras de David, Ingres, Rafael, Poussin, Kauffmann…)
  com medidas reais, moldura no estilo de cada sala, ficha e imagem em alta
  resolução na inspeção. Catálogo com fontes em `js/data/artworks.js`.
- **10 livros legíveis**: Os Lusíadas, sonetos de Camões, Sá de Miranda,
  Le Cid, O Misantropo, Andrômaca, A Arte Poética (Boileau e Horácio),
  Canzoniere e Winckelmann. Texto original do Wikisource, tradução livre,
  comentários e perguntas.
- **Iluminação “RTX”**: reflexos planares no piso, oclusão de ambiente, bloom,
  sondas de reflexo por sala e exposição adaptativa. São efeitos WebGL que
  imitam ray tracing; não é ray tracing por hardware.
- **Mecânicas**: portas, sentar nos bancos, cravo tocável, globos, baús,
  passaporte com carimbos das salas, conquistas, quiz, visita guiada, modo
  foto, chuva/nublado, hora do dia e escaneamentos 3D (Sketchfab).

## Organização do código

```
index.html          estrutura da página (só HTML)
css/                base (cores, fontes) · start · hud · menu · reader
js/boot.js          carrega three.js e os scripts na ordem certa
js/core/            utilitários, renderer, cena, qualidade, estado (G)
js/data/            planta e colisões, conteúdo, obras, livros
js/world/           materiais PBR, geometria, arquitetura, galeria,
                    biblioteca, decoração, jardim, clima, modelos 3D
js/render/          reflexos, luzes, pós-processamento
js/audio/           áudio procedural (passos, sinos, cravo, chuva…)
js/player/          entrada, movimento e colisão, interação e progresso
js/ui/              HUD, menu, leitor de livros, modos especiais
js/main.js          inicialização e laço principal
docs/CREDITOS.md    fontes e licenças de obras, textos, texturas e modelos
passado-nas-paredes-v11.html   versão anterior (arquivo único), mantida como referência
```

Cada arquivo começa com um comentário explicando o que faz e o que exporta.
`tests/audio-demo.html` toca os sons isoladamente.

## Testes feitos

No Chrome headless (renderização por software), abrindo o `index.html` direto
do disco e também por servidor local:

- carrega sem erros no console; 58 obras penduradas, 10 livros nas vitrines;
- caminhar e colidir funcionam (o visitante para na borda da fonte);
- o leitor abre, pagina e vira páginas pelo teclado;
- o menu da biblioteca abre os livros.

Ainda não verificado: desempenho e aparência com placa de vídeo real e celular.

## Limitações conhecidas

- A cena faz cerca de 2.100 chamadas de desenho mesmo na qualidade Baixa; em
  computadores fracos, use Baixa.
- O mármore da fonte fica estourado (branco demais) sob sol forte.
- *A Apoteose de Homero* (Ingres) não cabe na parede prevista e fica de fora.
- *Castro* (António Ferreira) não tem transcrição no Wikisource e não entrou na biblioteca.
