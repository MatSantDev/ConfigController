# Configurador para 8BitDo Ultimate 2: desenho

Data: 2026-12-25. Situação: implementado. A interface passou a usar o design do projeto de origem; ver ../../ARQUITETURA.md.

## Objetivo

Substituir o 8BitDo Ultimate Software V2, que o usuário considera ruim, por uma
interface própria, em português, usada principalmente no Windows e também no
Linux. Ao apertar um botão no controle, a tela mostra qual foi, em tempo real.

## Abordagens

Quanto à base:

1. **Interface nova sobre o protocolo já descoberto (escolhida pelo usuário).**
2. Usar o projeto existente como está: mais rápido, mas a interface não é nossa.
3. Engenharia reversa do zero: mesmo resultado, muito mais trabalho.

Quanto à forma do programa (escolha proposta, a confirmar na aprovação):

1. **App web com WebHID (proposta).** Um só código para Windows e Linux, sem
   instalador, pode ser "instalado" como app pelo navegador e funciona offline.
   Só roda no Chrome ou Edge.
2. App de desktop (Tauri ou Python): janela própria, mas exige reescrever o
   acesso ao controle para o Windows e gerar um instalador por sistema.

Base reaproveitada: a parte de protocolo da versão web de
`MiguelSanzBr/8bitdo-ultimate2-linux` (licença MIT, aviso de copyright mantido).

## Aparelho e conexões

Premissa: o controle é o Ultimate 2 Wireless (no Linux aparece como
`2dc8:6013`, o receptor 2.4G).

| Conexão | Configurar | Ver botões |
|---|---|---|
| Cabo USB (XInput) | sim | sim |
| Receptor 2.4G (XInput) | sim | sim |
| Receptor 2.4G (DInput) | não | sim, se o navegador reconhecer |
| Bluetooth | não (ninguém demonstrou) | sim, se o navegador reconhecer |

## Telas

1. **Conectar:** botão "Conectar controle", estado da conexão e, quando não der
   para configurar, o motivo e o que fazer.
2. **Teste:** desenho do controle; cada botão acende ao ser apertado e o nome
   aparece em uma lista dos últimos acionados. Sticks e gatilhos mostram a
   posição e o valor. Sticks e gatilhos também acendem quando movidos ou
   apertados, e entram na lista. É a tela inicial.
3. **Botões:** remapear clicando no desenho do controle.
4. **Sticks e gatilhos:** zonas mortas.
5. **Vibração e luzes.**
6. **Perfis e backup:** alternar entre os 3 perfis, exportar e restaurar.

7. **Manual:** página separada com o guia do controle em português, escrito com
   palavras próprias a partir do manual oficial, com link para ele.

8. **Macros:** gravar e editar sequências de botões (só no modo XInput).
9. **Giroscópio:** usar o movimento como analógico esquerdo ou direito.

## Regras de segurança

- Antes da primeira gravação, salvar um backup da configuração atual.
- Nada é gravado sem o botão "Salvar no controle".
- Depois de gravar, reler e conferir.
- Sem atualização de firmware nem pareamento de receptor.

## Fora da primeira versão

Atualização de firmware, configuração por Bluetooth,
outros modelos de controle.

## Limitações conhecidas

- A leitura de botões usa a Gamepad API do navegador, que não informa Star,
  L4/R4 e PL/PR. Quando remapeados, aparecem como o botão de destino.
- O funcionamento no Windows não é afirmado pelo projeto de origem.
- O protocolo não é oficial; uma atualização de firmware pode quebrá-lo.

## Riscos a verificar antes de construir

Testar no Windows do usuário, com a versão web existente
(https://miguelsanzbr.github.io/8bitdo-ultimate2-linux/), se o controle conecta
e a configuração é lida. Se falhar, rever a forma do programa.

Resultado parcial (2026-12-25): os botões são lidos, mas "Conectar" termina em
"nenhum controle escolhido". A parte de configuração fica bloqueada até
descobrir como o Windows expõe o controle.

## Ajuste na forma de entrega

A primeira versão é um único arquivo HTML, aberto com dois cliques, em vez de
app instalável pelo navegador (que exigiria publicar o app em um endereço).

## Testes

Testes automáticos do protocolo com um controle simulado; teste manual com o
controle real no Windows (usuário) e no Linux.

## A cargo de quem constrói

Organização do código, visual das telas e textos em português.
