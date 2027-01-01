export const MANUAL: { id: string; titulo: string; itens: string[] }[] = [
  {
    id: 'ligar',
    titulo: 'Ligar e desligar',
    itens: [
      'Aperte Home para ligar.',
      'Segure Home por 3 segundos para desligar.',
      'Se o controle travar, segure Home por 8 segundos para forçar o desligamento.',
    ],
  },
  {
    id: 'botoes',
    titulo: 'O que cada botão faz',
    itens: [
      'A, B, X e Y: ações principais dos jogos.',
      'Direcional: andar em menus e em jogos 2D.',
      'LB e RB: botões de ombro. LT e RT: gatilhos, que medem o quanto você aperta.',
      'Analógicos: mover e olhar. Apertar o analógico para dentro é outro botão (L3 e R3).',
      'Menos (−): o Voltar/Exibir do Xbox; nos jogos costuma abrir mapa ou inventário.',
      'Mais (+): o Menu/Iniciar do Xbox; costuma pausar o jogo.',
      'Home: o coração no meio. Liga o controle; no Windows costuma abrir a Xbox Game Bar.',
      'Quadrado: copia botões para L4, R4, PL e PR (veja Botões L4, R4, PL e PR). O app não o remapeia.',
      'Star (★): comanda o turbo e as luzes (veja Turbo e Luzes).',
      'Perfil: o botão oval abaixo do Home troca o perfil.',
      'L4, R4, PL e PR: botões extras, que você escolhe o que fazem.',
    ],
  },
  {
    id: 'conexoes',
    titulo: 'Conexões e chaves traseiras',
    itens: [
      'A chave de modo, atrás do controle, escolhe entre 2.4G e Bluetooth (BT).',
      'Windows (10 versão 1903 ou mais novo), sem fio: chave em 2.4G, receptor na porta USB e aperte Home.',
      'Windows, com fio: ligue o cabo USB e espere o sistema reconhecer.',
      'Android (13 ou mais novo): chave em BT e pareie por Bluetooth.',
      'As outras duas chaves atrás do controle mudam o modo de cada gatilho.',
    ],
  },
  {
    id: 'parear',
    titulo: 'Parear',
    itens: [
      'Receptor 2.4G: chave em 2.4G, ligue o controle e segure o botão Pair (em cima) por 3 segundos, até o LED de status piscar rápido. Conecte o receptor ao computador e espere o LED ficar fixo.',
      'Bluetooth: chave em BT, ligue o controle e segure Pair por 3 segundos (só na primeira vez). No aparelho, pareie com "8BitDo Ultimate 2 Wireless".',
    ],
  },
  {
    id: 'perfis',
    titulo: 'Perfis',
    itens: [
      'O botão de perfil é o oval no meio da frente, abaixo do Home. Cada aperto passa para o próximo perfil.',
      'No app, o ponto ao lado de Perfil 1, 2 ou 3 mostra qual está ativo no controle.',
      'Perfil vazio precisa ser criado e gravado antes (aba Perfil).',
      'Por Bluetooth o botão de perfil não troca: use o cabo ou o receptor 2.4G.',
    ],
  },
  {
    id: 'modos',
    titulo: 'Modos XInput e DInput',
    itens: [
      'XInput é o modo normal no Windows e o único em que este app configura o controle.',
      'DInput (só pelo receptor 2.4G): desligue o controle, segure B e ligue com o Home. Essa combinação vem de relatos de usuários, não do manual oficial.',
      'Para voltar ao XInput, desligue e ligue só com o Home.',
      'Em DInput o app lê L4, R4, PL e PR na aba Teste ao vivo.',
    ],
  },
  {
    id: 'turbo',
    titulo: 'Turbo',
    itens: [
      'O turbo faz um botão se repetir sozinho, várias vezes por segundo, como se você apertasse sem parar.',
      'Serve para tiro que exige um aperto por disparo ou para passar diálogos. Jogos online podem proibir.',
      'No turbo simples a repetição acontece enquanto você segura o botão; no automático, continua sem segurar.',
      'Ligar: segure o botão desejado e aperte Star.',
      'Turbo automático: segure o botão e aperte Star duas vezes.',
      'Desligar: segure o botão e aperte Star uma vez, até o LED de mapeamento apagar.',
      'Não funciona no direcional, no Home nem no clique dos analógicos.',
      'O turbo não fica salvo: some quando o controle desliga ou desconecta.',
    ],
  },
  {
    id: 'extras',
    titulo: 'Botões L4, R4, PL e PR',
    itens: [
      'Para copiar um botão: segure o extra (L4, R4, PL ou PR), depois o botão ou botões desejados, e aperte Quadrado.',
      'Para limpar: segure o extra e aperte Quadrado.',
      'O clique dos analógicos não pode ser copiado.',
    ],
  },
  {
    id: 'luzes',
    titulo: 'Luzes',
    itens: [
      'Aperte Star para alternar: rastro de luz, anel de fogo, arco-íris, desligado.',
      'Brilho (rastro e arco-íris): segure Star e aperte o direcional para cima ou para baixo.',
      'Velocidade (anel de fogo): segure Star e aperte o direcional para cima ou para baixo.',
      'Cor: segure Star e aperte o direcional para a esquerda ou direita.',
    ],
  },
  {
    id: 'bateria',
    titulo: 'Bateria',
    itens: [
      '1000 mAh: cerca de 25 horas no Bluetooth e 20 horas no 2.4G. A carga leva 4 horas.',
      'LED de energia piscando: bateria fraca. Fixo: carregando. Apagado durante a carga: completa.',
      'Desliga sozinho se não conectar em 1 minuto ou se ficar 15 minutos parado. No cabo, não desliga.',
    ],
  },
  {
    id: 'calibrar',
    titulo: 'Calibrar analógicos e gatilhos',
    itens: [
      'Com o controle ligado, segure LB + RB + Menos + Mais por 8 segundos, até o LED de status piscar.',
      'Leve os analógicos até a borda e gire devagar, 2 a 3 vezes.',
      'Aperte os gatilhos devagar até o fim, 2 a 3 vezes.',
      'Aperte LB + RB + Menos + Mais de novo para concluir.',
      'Zona morta zero: com o controle ligado, segure Menos + Mais por 5 segundos para ligar ou desligar.',
    ],
  },
  {
    id: 'teclado',
    titulo: 'Como teclado e mouse (pelo app)',
    itens: [
      'Na aba Controle virtual, escolha Teclado e mouse e ligue a chave. Vale só com o app aberto e o controle no modo XInput.',
      'Cada botão vira uma tecla ou um clique; cada analógico move o mouse, rola a página ou age como W A S D ou setas.',
      'Segure Menos (−) + Mais (+) por 2 segundos para pausar e retomar. Por 5 segundos o próprio controle também troca a zona morta zero.',
      'Jogos online podem proibir e punir. Programas abertos como administrador não recebem os comandos.',
      'L4, R4, PL e PR repetem a função que o controle deu a eles. Segurar não repete a tecla. Não há teclado na tela para escrever textos.',
    ],
  },
  {
    id: 'seguranca',
    titulo: 'Segurança',
    itens: [
      'O controle tem luzes piscantes: quem tem epilepsia ou fotossensibilidade deve desligar os efeitos.',
      'Não desmonte, não perfure e não amasse o controle nem a bateria.',
      'Use carregador e acessórios do fabricante.',
    ],
  },
]
